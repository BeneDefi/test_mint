import { useState, useEffect, useCallback } from 'react';
import { useAccount, useBalance, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther, parseUnits, formatEther, formatUnits } from 'viem';
import { useMiniKit } from '../lib/miniapp/minikit';

export interface SwapConfig {
  chainId: number;
  tokens: {
    ETH: { address: string; decimals: number; symbol: string };
    WETH: { address: string; decimals: number; symbol: string };
    USDC: { address: string; decimals: number; symbol: string };
    STARMINT: { address: string; decimals: number; symbol: string; launched: boolean };
  };
  contracts: {
    swapRouter: string;
    uniswapRouter: string;
  };
  fees: {
    flatFeeUSD: number;
    percentFeeBps: number;
    thresholdUSD: number;
  };
  points: {
    pointsPerUSD: number;
    redemptionRate: number;
  };
}

export interface SwapQuote {
  amountOut: string;
  feeAmount: number;
  feeType: 'flat' | 'percent';
  pointsEarned: number;
  priceImpact: number;
}

const SWAP_ROUTER_ABI = [
  {
    name: 'swapETHForUSDC',
    type: 'function',
    stateMutability: 'payable',
    inputs: [{ name: 'minAmountOut', type: 'uint256' }],
    outputs: [{ name: 'amountOut', type: 'uint256' }],
  },
  {
    name: 'swapUSDCForETH',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'amountIn', type: 'uint256' },
      { name: 'minAmountOut', type: 'uint256' },
    ],
    outputs: [{ name: 'amountOut', type: 'uint256' }],
  },
  {
    name: 'swapETHForStarMint',
    type: 'function',
    stateMutability: 'payable',
    inputs: [{ name: 'minAmountOut', type: 'uint256' }],
    outputs: [{ name: 'amountOut', type: 'uint256' }],
  },
  {
    name: 'swapStarMintForETH',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'amountIn', type: 'uint256' },
      { name: 'minAmountOut', type: 'uint256' },
    ],
    outputs: [{ name: 'amountOut', type: 'uint256' }],
  },
  {
    name: 'swapUSDCForStarMint',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'amountIn', type: 'uint256' },
      { name: 'minAmountOut', type: 'uint256' },
    ],
    outputs: [{ name: 'amountOut', type: 'uint256' }],
  },
  {
    name: 'swapStarMintForUSDC',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'amountIn', type: 'uint256' },
      { name: 'minAmountOut', type: 'uint256' },
    ],
    outputs: [{ name: 'amountOut', type: 'uint256' }],
  },
  {
    name: 'getQuote',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'tokenIn', type: 'address' },
      { name: 'tokenOut', type: 'address' },
      { name: 'amountIn', type: 'uint256' },
    ],
    outputs: [
      { name: 'amountOut', type: 'uint256' },
      { name: 'feeAmount', type: 'uint256' },
      { name: 'feeType', type: 'string' },
    ],
  },
  {
    name: 'calculateFee',
    type: 'function',
    stateMutability: 'pure',
    inputs: [{ name: 'usdNotionalCents', type: 'uint256' }],
    outputs: [
      { name: 'fee', type: 'uint256' },
      { name: 'feeType', type: 'string' },
    ],
  },
] as const;

const ERC20_ABI = [
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    name: 'allowance',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'balanceOf',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
] as const;

export function useSwapConfig() {
  const [config, setConfig] = useState<SwapConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchConfig() {
      try {
        const response = await fetch('/api/swap/config');
        if (!response.ok) throw new Error('Failed to fetch swap config');
        const data = await response.json();
        setConfig(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    }
    fetchConfig();
  }, []);

  return { config, loading, error };
}

export function useSwapPoints(fid?: number) {
  const [points, setPoints] = useState({ totalPoints: 0, lifetimeEarned: 0, lifetimeRedeemed: 0 });
  const [loading, setLoading] = useState(true);

  const fetchPoints = useCallback(async () => {
    if (!fid) {
      setLoading(false);
      return;
    }
    
    try {
      const response = await fetch(`/api/swap/points/${fid}`);
      if (response.ok) {
        const data = await response.json();
        setPoints(data);
      }
    } catch (err) {
      console.error('Failed to fetch points:', err);
    } finally {
      setLoading(false);
    }
  }, [fid]);

  useEffect(() => {
    fetchPoints();
  }, [fetchPoints]);

  return { points, loading, refetch: fetchPoints };
}

export function useSwapHistory(fid?: number) {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchHistory() {
      if (!fid) {
        setLoading(false);
        return;
      }
      
      try {
        const response = await fetch(`/api/swap/history/${fid}`);
        if (response.ok) {
          const data = await response.json();
          setHistory(data.history || []);
        }
      } catch (err) {
        console.error('Failed to fetch swap history:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchHistory();
  }, [fid]);

  return { history, loading };
}

export interface BackendQuote {
  fromToken: string;
  toToken: string;
  amountIn: string;
  amountOut: string;
  usdNotionalCents: number;
  feeAmountCents: number;
  feeAmountUSD: string;
  feeType: 'flat' | 'percent';
  pointsEarned: number;
  priceImpact: string;
  ethPriceUSD: number;
  starMintPriceUSD: number;
  minAmountOut: string;
}

export async function fetchQuoteFromBackend(
  fromToken: string,
  toToken: string,
  amountIn: string
): Promise<BackendQuote | null> {
  try {
    const response = await fetch('/api/swap/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fromToken, toToken, amountIn }),
    });
    
    if (!response.ok) {
      throw new Error('Failed to fetch quote');
    }
    
    return await response.json();
  } catch (err) {
    console.error('Failed to fetch quote:', err);
    return null;
  }
}

export function useSwap() {
  const { address, isConnected } = useAccount();
  const { user } = useMiniKit();
  const { config } = useSwapConfig();
  const { points, refetch: refetchPoints } = useSwapPoints(user?.fid);
  
  const [isSwapping, setIsSwapping] = useState(false);
  const [swapError, setSwapError] = useState<string | null>(null);
  const [lastTxHash, setLastTxHash] = useState<string | null>(null);
  const [lastSwapDetails, setLastSwapDetails] = useState<{
    fromToken: string;
    toToken: string;
    fromAmount: string;
    toAmount: string;
    usdNotionalCents: number;
    feeAmountCents: number;
    feeType: 'flat' | 'percent';
  } | null>(null);

  const { writeContract, data: hash, isPending } = useWriteContract();
  
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const getQuote = useCallback(async (
    fromToken: string,
    toToken: string,
    amountIn: string
  ): Promise<BackendQuote | null> => {
    if (!amountIn || parseFloat(amountIn) <= 0) return null;
    return fetchQuoteFromBackend(fromToken, toToken, amountIn);
  }, []);

  const calculateQuote = useCallback((
    fromToken: string,
    toToken: string,
    amountIn: string,
    ethPriceUSD: number = 3500
  ): SwapQuote | null => {
    if (!amountIn || parseFloat(amountIn) === 0 || !config) return null;

    const amount = parseFloat(amountIn);
    let usdNotional = 0;
    const starMintPriceUSD = 0.035;

    if (fromToken === 'ETH') {
      usdNotional = amount * ethPriceUSD;
    } else if (fromToken === 'USDC') {
      usdNotional = amount;
    } else if (fromToken === 'STARMINT') {
      usdNotional = amount * starMintPriceUSD;
    }

    const usdNotionalCents = Math.floor(usdNotional * 100);
    let feeAmountCents: number;
    let feeType: 'flat' | 'percent';

    if (usdNotionalCents < 50000) {
      feeAmountCents = 10;
      feeType = 'flat';
    } else {
      feeAmountCents = Math.floor((usdNotionalCents * 10) / 10000);
      feeType = 'percent';
    }

    const feeInUSD = feeAmountCents / 100;
    let feeInFromToken: number;
    if (fromToken === 'ETH') {
      feeInFromToken = feeInUSD / ethPriceUSD;
    } else if (fromToken === 'USDC') {
      feeInFromToken = feeInUSD;
    } else {
      feeInFromToken = feeInUSD / starMintPriceUSD;
    }

    const amountAfterFee = amount - feeInFromToken;
    
    let amountOut: number;
    if (fromToken === 'ETH' && toToken === 'USDC') {
      amountOut = amountAfterFee * ethPriceUSD;
    } else if (fromToken === 'USDC' && toToken === 'ETH') {
      amountOut = amountAfterFee / ethPriceUSD;
    } else if (fromToken === 'ETH' && toToken === 'STARMINT') {
      amountOut = (amountAfterFee * ethPriceUSD) / starMintPriceUSD;
    } else if (fromToken === 'STARMINT' && toToken === 'ETH') {
      amountOut = (amountAfterFee * starMintPriceUSD) / ethPriceUSD;
    } else if (fromToken === 'USDC' && toToken === 'STARMINT') {
      amountOut = amountAfterFee / starMintPriceUSD;
    } else if (fromToken === 'STARMINT' && toToken === 'USDC') {
      amountOut = amountAfterFee * starMintPriceUSD;
    } else {
      amountOut = amountAfterFee;
    }

    const pointsEarned = Math.floor(usdNotionalCents / 1000);

    return {
      amountOut: amountOut.toFixed(fromToken === 'USDC' || toToken === 'USDC' ? 2 : 6),
      feeAmount: feeAmountCents / 100,
      feeType,
      pointsEarned,
      priceImpact: 0.3,
    };
  }, [config]);

  const executeSwap = useCallback(async (
    fromToken: string,
    toToken: string,
    amountIn: string,
    minAmountOut: string,
    quote?: BackendQuote | null
  ) => {
    if (!config || !address || !isConnected) {
      setSwapError('Wallet not connected');
      return;
    }

    setIsSwapping(true);
    setSwapError(null);
    
    if (quote) {
      setLastSwapDetails({
        fromToken,
        toToken,
        fromAmount: amountIn,
        toAmount: quote.amountOut,
        usdNotionalCents: quote.usdNotionalCents,
        feeAmountCents: quote.feeAmountCents,
        feeType: quote.feeType,
      });
    }

    try {
      const routerAddress = config.contracts.swapRouter as `0x${string}`;
      
      if (fromToken === 'ETH' && toToken === 'USDC') {
        writeContract({
          address: routerAddress,
          abi: SWAP_ROUTER_ABI,
          functionName: 'swapETHForUSDC',
          args: [parseUnits(minAmountOut, 6)],
          value: parseEther(amountIn),
        });
      } else if (fromToken === 'USDC' && toToken === 'ETH') {
        writeContract({
          address: routerAddress,
          abi: SWAP_ROUTER_ABI,
          functionName: 'swapUSDCForETH',
          args: [parseUnits(amountIn, 6), parseEther(minAmountOut)],
        });
      } else if (fromToken === 'ETH' && toToken === 'STARMINT') {
        writeContract({
          address: routerAddress,
          abi: SWAP_ROUTER_ABI,
          functionName: 'swapETHForStarMint',
          args: [parseEther(minAmountOut)],
          value: parseEther(amountIn),
        });
      } else if (fromToken === 'STARMINT' && toToken === 'ETH') {
        writeContract({
          address: routerAddress,
          abi: SWAP_ROUTER_ABI,
          functionName: 'swapStarMintForETH',
          args: [parseEther(amountIn), parseEther(minAmountOut)],
        });
      } else if (fromToken === 'USDC' && toToken === 'STARMINT') {
        writeContract({
          address: routerAddress,
          abi: SWAP_ROUTER_ABI,
          functionName: 'swapUSDCForStarMint',
          args: [parseUnits(amountIn, 6), parseEther(minAmountOut)],
        });
      } else if (fromToken === 'STARMINT' && toToken === 'USDC') {
        writeContract({
          address: routerAddress,
          abi: SWAP_ROUTER_ABI,
          functionName: 'swapStarMintForUSDC',
          args: [parseEther(amountIn), parseUnits(minAmountOut, 6)],
        });
      }
    } catch (err) {
      setSwapError(err instanceof Error ? err.message : 'Swap failed');
      setIsSwapping(false);
      setLastSwapDetails(null);
    }
  }, [config, address, isConnected, writeContract]);

  useEffect(() => {
    if (hash) {
      setLastTxHash(hash);
    }
  }, [hash]);

  useEffect(() => {
    if (isSuccess && lastTxHash && user?.fid && address && lastSwapDetails) {
      fetch('/api/swap/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          txHash: lastTxHash,
          fromToken: lastSwapDetails.fromToken,
          toToken: lastSwapDetails.toToken,
          fromAmount: lastSwapDetails.fromAmount,
          toAmount: lastSwapDetails.toAmount,
          usdNotionalCents: lastSwapDetails.usdNotionalCents,
          feeAmountCents: lastSwapDetails.feeAmountCents,
          feeType: lastSwapDetails.feeType,
          walletAddress: address,
          farcasterFid: user.fid,
        }),
      }).then(() => {
        refetchPoints();
        setLastSwapDetails(null);
      }).catch(err => {
        console.error('Failed to record swap:', err);
      });
      
      setIsSwapping(false);
    }
  }, [isSuccess, lastTxHash, user, address, lastSwapDetails, refetchPoints]);

  return {
    config,
    points,
    isSwapping: isSwapping || isPending || isConfirming,
    swapError,
    lastTxHash,
    isSuccess,
    calculateQuote,
    getQuote,
    executeSwap,
    refetchPoints,
  };
}

export function useTokenBalances() {
  const { address } = useAccount();
  const { config } = useSwapConfig();

  const { data: ethBalance } = useBalance({
    address,
  });

  return {
    ETH: ethBalance ? formatEther(ethBalance.value) : '0',
    USDC: '0',
    STARMINT: '0',
  };
}
