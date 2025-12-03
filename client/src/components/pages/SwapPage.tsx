import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, RefreshCw, ArrowUpDown, Wallet, AlertCircle, Loader2, Gift } from "lucide-react";
import { useAccount, useConnect, useDisconnect } from 'wagmi';
import { useSwap, useTokenBalances, useSwapConfig, useSwapPoints, BackendQuote, fetchQuoteFromBackend } from '../../hooks/useSwap';
import { useMiniKit } from '../../lib/miniapp/minikit';
import Toast from '../Toast';

interface SwapPageProps {
  onBack: () => void;
}

type TokenSymbol = 'ETH' | 'USDC' | 'STARMINT';

interface Token {
  symbol: TokenSymbol;
  name: string;
  icon: string;
  color: string;
  decimals: number;
}

const TOKENS: Token[] = [
  { symbol: 'ETH', name: 'Ethereum', icon: '⟠', color: 'bg-blue-500', decimals: 18 },
  { symbol: 'USDC', name: 'USD Coin', icon: '$', color: 'bg-green-500', decimals: 6 },
  { symbol: 'STARMINT', name: 'StarMint Token', icon: '⭐', color: 'bg-cyan-400', decimals: 18 },
];

export default function SwapPage({ onBack }: SwapPageProps) {
  const { address, isConnected } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const { user } = useMiniKit();
  const { config, loading: configLoading } = useSwapConfig();
  const { points } = useSwapPoints(user?.fid);
  const { executeSwap, isSwapping, swapError, isSuccess, lastTxHash } = useSwap();
  const balances = useTokenBalances();

  const [fromToken, setFromToken] = useState<TokenSymbol>('ETH');
  const [toToken, setToToken] = useState<TokenSymbol>('USDC');
  const [fromAmount, setFromAmount] = useState('');
  const [slippage, setSlippage] = useState(0.5);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [showTokenSelect, setShowTokenSelect] = useState<'from' | 'to' | null>(null);
  const [quote, setQuote] = useState<BackendQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);

  const fetchQuote = useCallback(async () => {
    if (!fromAmount || parseFloat(fromAmount) <= 0) {
      setQuote(null);
      return;
    }
    
    setQuoteLoading(true);
    try {
      const newQuote = await fetchQuoteFromBackend(fromToken, toToken, fromAmount);
      setQuote(newQuote);
    } catch (err) {
      console.error('Failed to fetch quote:', err);
      setQuote(null);
    } finally {
      setQuoteLoading(false);
    }
  }, [fromAmount, fromToken, toToken]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchQuote();
    }, 300);
    
    return () => clearTimeout(timeoutId);
  }, [fetchQuote]);

  const handleSwapTokens = () => {
    const temp = fromToken;
    setFromToken(toToken);
    setToToken(temp);
    setFromAmount('');
    setQuote(null);
  };

  const handleTokenSelect = (token: TokenSymbol, type: 'from' | 'to') => {
    if (type === 'from') {
      if (token === toToken) {
        setToToken(fromToken);
      }
      setFromToken(token);
    } else {
      if (token === fromToken) {
        setFromToken(toToken);
      }
      setToToken(token);
    }
    setShowTokenSelect(null);
    setFromAmount('');
    setQuote(null);
  };

  const handleSwap = async () => {
    if (!quote || !fromAmount) return;
    
    const minAmountOut = quote.minAmountOut;
    
    try {
      await executeSwap(fromToken, toToken, fromAmount, minAmountOut, quote);
    } catch (err) {
      console.error('Swap failed:', err);
    }
  };

  useEffect(() => {
    if (isSuccess && lastTxHash) {
      setToastMessage(`Swap successful! Points earned: ${quote?.pointsEarned || 0}`);
      setShowToast(true);
      setFromAmount('');
      setQuote(null);
    }
  }, [isSuccess, lastTxHash, quote?.pointsEarned]);

  useEffect(() => {
    if (swapError) {
      setToastMessage(`Swap failed: ${swapError}`);
      setShowToast(true);
    }
  }, [swapError]);

  const getTokenBalance = (symbol: TokenSymbol) => {
    return balances[symbol] || '0';
  };

  const isStarMintLaunched = config?.tokens?.STARMINT?.launched || false;

  const canSwap = isConnected && 
    fromAmount && 
    parseFloat(fromAmount) > 0 && 
    quote && 
    parseFloat(quote.amountOut) > 0 &&
    (fromToken !== 'STARMINT' && toToken !== 'STARMINT' || isStarMintLaunched);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-800 relative overflow-hidden">
      <div className="absolute inset-0 bg-black/40" />
      <div className="absolute top-10 right-20 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl" />
      <div className="absolute bottom-0 right-0 w-80 h-80 bg-cyan-400/30 rounded-full blur-2xl" />
      
      {Array.from({ length: 30 }, (_, i) => (
        <div
          key={i}
          className="absolute w-1 h-1 bg-white rounded-full animate-pulse"
          style={{
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            animationDelay: `${Math.random() * 3}s`,
          }}
        />
      ))}

      <div className="relative z-10 p-3 sm:p-4 h-screen flex flex-col">
        <div className="flex items-center justify-between mb-4 sm:mb-6">
          <div className="flex items-center space-x-2 sm:space-x-4">
            <button
              onClick={onBack}
              className="bg-slate-800/80 backdrop-blur-sm rounded-xl p-2 sm:p-3 border border-cyan-500/30 hover:border-cyan-400/60 transition-all duration-300 min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-400" />
            </button>
            <div className="flex items-center space-x-2">
              <RefreshCw className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-400" />
              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white">SWAP</h1>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            {points.totalPoints > 0 && (
              <div className="bg-yellow-500/20 border border-yellow-500/50 rounded-lg px-3 py-1 flex items-center space-x-1">
                <Gift className="w-4 h-4 text-yellow-400" />
                <span className="text-yellow-400 font-bold text-sm">{points.totalPoints} pts</span>
              </div>
            )}
            
            {isConnected ? (
              <button
                onClick={() => disconnect()}
                className="bg-green-500/20 border border-green-500/50 rounded-lg px-3 py-2 flex items-center space-x-2"
              >
                <Wallet className="w-4 h-4 text-green-400" />
                <span className="text-green-400 text-xs sm:text-sm truncate max-w-[80px]">
                  {address?.slice(0, 6)}...{address?.slice(-4)}
                </span>
              </button>
            ) : (
              <button
                onClick={() => connect({ connector: connectors[0] })}
                className="bg-cyan-500/20 border border-cyan-500/50 rounded-lg px-3 py-2 flex items-center space-x-2 hover:bg-cyan-500/30 transition-colors"
              >
                <Wallet className="w-4 h-4 text-cyan-400" />
                <span className="text-cyan-400 text-xs sm:text-sm">Connect</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 sm:space-y-4">
          <div className="bg-slate-800/60 backdrop-blur-sm rounded-xl p-4 sm:p-6 border border-cyan-500/30">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg sm:text-xl font-bold text-white">Swap Tokens</h3>
              <div className="flex items-center space-x-2 text-xs text-gray-400">
                <span>Slippage: {slippage}%</span>
              </div>
            </div>
            
            <div className="bg-slate-700/50 rounded-xl p-4 mb-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-gray-400 text-sm">From</span>
                <span className="text-gray-400 text-sm">
                  Balance: {parseFloat(getTokenBalance(fromToken)).toFixed(6)}
                </span>
              </div>
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => setShowTokenSelect('from')}
                  className="flex items-center space-x-2 bg-slate-600/50 hover:bg-slate-600 rounded-lg px-3 py-2 transition-colors"
                >
                  <div className={`w-6 h-6 ${TOKENS.find(t => t.symbol === fromToken)?.color} rounded-full flex items-center justify-center text-white text-xs font-bold`}>
                    {TOKENS.find(t => t.symbol === fromToken)?.icon}
                  </div>
                  <span className="text-white font-bold">{fromToken}</span>
                  <ArrowUpDown className="w-3 h-3 text-gray-400" />
                </button>
                <input
                  type="number"
                  value={fromAmount}
                  onChange={(e) => setFromAmount(e.target.value)}
                  placeholder="0.00"
                  className="flex-1 bg-transparent text-right text-xl font-bold text-white outline-none"
                />
              </div>
              {fromAmount && (
                <div className="mt-2 text-right text-sm text-gray-400">
                  ≈ ${(parseFloat(fromAmount) * (fromToken === 'ETH' ? ETH_PRICE_USD : fromToken === 'USDC' ? 1 : 0.035)).toFixed(2)}
                </div>
              )}
            </div>

            <div className="flex justify-center -my-1 relative z-10">
              <button 
                onClick={handleSwapTokens}
                className="bg-slate-800 border border-cyan-500/50 rounded-full p-3 hover:border-cyan-400 hover:rotate-180 transition-all duration-300"
              >
                <ArrowUpDown className="w-5 h-5 text-cyan-400" />
              </button>
            </div>

            <div className="bg-slate-700/50 rounded-xl p-4 mt-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-gray-400 text-sm">To</span>
                <span className="text-gray-400 text-sm">
                  Balance: {parseFloat(getTokenBalance(toToken)).toFixed(6)}
                </span>
              </div>
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => setShowTokenSelect('to')}
                  className="flex items-center space-x-2 bg-slate-600/50 hover:bg-slate-600 rounded-lg px-3 py-2 transition-colors"
                >
                  <div className={`w-6 h-6 ${TOKENS.find(t => t.symbol === toToken)?.color} rounded-full flex items-center justify-center text-white text-xs font-bold`}>
                    {TOKENS.find(t => t.symbol === toToken)?.icon}
                  </div>
                  <span className="text-white font-bold">{toToken}</span>
                  <ArrowUpDown className="w-3 h-3 text-gray-400" />
                </button>
                <input
                  type="text"
                  value={quote?.amountOut || ''}
                  placeholder="0.00"
                  className="flex-1 bg-transparent text-right text-xl font-bold text-white outline-none"
                  readOnly
                />
              </div>
              {quote && (
                <div className="mt-2 text-right text-sm text-gray-400">
                  ≈ ${(parseFloat(quote.amountOut) * (toToken === 'ETH' ? ETH_PRICE_USD : toToken === 'USDC' ? 1 : 0.035)).toFixed(2)}
                </div>
              )}
            </div>

            {quote && (
              <div className="mt-4 p-3 bg-slate-700/30 rounded-lg space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-400">Exchange Rate</span>
                  <span className="text-white">
                    1 {fromToken} = {(parseFloat(quote.amountOut) / parseFloat(fromAmount)).toFixed(6)} {toToken}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-400">Network Fee</span>
                  <span className="text-white">
                    ${quote.feeAmount.toFixed(2)} ({quote.feeType === 'flat' ? 'flat' : '0.1%'})
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-400">Price Impact</span>
                  <span className="text-green-400">&lt;0.3%</span>
                </div>
                <div className="flex items-center justify-between text-sm border-t border-slate-600 pt-2">
                  <span className="text-yellow-400 flex items-center space-x-1">
                    <Gift className="w-4 h-4" />
                    <span>Points Earned</span>
                  </span>
                  <span className="text-yellow-400 font-bold">+{quote.pointsEarned} pts</span>
                </div>
              </div>
            )}

            {(fromToken === 'STARMINT' || toToken === 'STARMINT') && !isStarMintLaunched && (
              <div className="mt-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg flex items-center space-x-2">
                <AlertCircle className="w-5 h-5 text-yellow-400 shrink-0" />
                <span className="text-yellow-400 text-sm">
                  StarMint token not launched yet. Swap will be available after launch.
                </span>
              </div>
            )}

            <button 
              onClick={isConnected ? handleSwap : () => connect({ connector: connectors[0] })}
              disabled={isConnected && (!canSwap || isSwapping)}
              className={`w-full mt-4 font-bold py-4 rounded-xl transition-all duration-200 flex items-center justify-center space-x-2 ${
                !isConnected
                  ? 'bg-cyan-500 hover:bg-cyan-400 text-black'
                  : canSwap && !isSwapping
                    ? 'bg-cyan-500 hover:bg-cyan-400 text-black'
                    : 'bg-slate-600 text-gray-400 cursor-not-allowed'
              }`}
            >
              {isSwapping ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Swapping...</span>
                </>
              ) : !isConnected ? (
                <>
                  <Wallet className="w-5 h-5" />
                  <span>Connect Wallet</span>
                </>
              ) : !fromAmount || parseFloat(fromAmount) <= 0 ? (
                <span>Enter Amount</span>
              ) : (
                <span>Swap {fromToken} for {toToken}</span>
              )}
            </button>
          </div>

          <div className="bg-slate-800/60 backdrop-blur-sm rounded-xl p-4 sm:p-6 border border-cyan-500/30">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center space-x-2">
              <Gift className="w-5 h-5 text-yellow-400" />
              <span>Swap Points</span>
            </h3>
            
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-700/50 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-yellow-400">{points.totalPoints}</div>
                <div className="text-xs text-gray-400">Available</div>
              </div>
              <div className="bg-slate-700/50 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-green-400">{points.lifetimeEarned}</div>
                <div className="text-xs text-gray-400">Earned</div>
              </div>
              <div className="bg-slate-700/50 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-purple-400">{points.lifetimeRedeemed}</div>
                <div className="text-xs text-gray-400">Redeemed</div>
              </div>
            </div>
            
            <div className="mt-4 p-3 bg-slate-700/30 rounded-lg">
              <p className="text-sm text-gray-400">
                Earn 1 point for every $10 swapped. Points can be redeemed for StarMint tokens!
              </p>
            </div>
          </div>

          <div className="bg-slate-800/60 backdrop-blur-sm rounded-xl p-4 sm:p-6 border border-cyan-500/30">
            <h3 className="text-lg font-bold text-white mb-4">Fee Structure</h3>
            
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg">
                <span className="text-gray-300">Swaps under $500</span>
                <span className="text-cyan-400 font-bold">$0.10 flat fee</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg">
                <span className="text-gray-300">Swaps $500 and above</span>
                <span className="text-cyan-400 font-bold">0.1% fee</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showTokenSelect && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 rounded-2xl p-4 w-full max-w-sm border border-cyan-500/30">
            <h3 className="text-lg font-bold text-white mb-4">Select Token</h3>
            <div className="space-y-2">
              {TOKENS.map((token) => (
                <button
                  key={token.symbol}
                  onClick={() => handleTokenSelect(token.symbol, showTokenSelect)}
                  disabled={
                    (showTokenSelect === 'from' && token.symbol === toToken) ||
                    (showTokenSelect === 'to' && token.symbol === fromToken)
                  }
                  className={`w-full flex items-center space-x-3 p-3 rounded-lg transition-colors ${
                    (showTokenSelect === 'from' && token.symbol === fromToken) ||
                    (showTokenSelect === 'to' && token.symbol === toToken)
                      ? 'bg-cyan-500/20 border border-cyan-500'
                      : 'bg-slate-700/50 hover:bg-slate-700'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  <div className={`w-8 h-8 ${token.color} rounded-full flex items-center justify-center text-white font-bold`}>
                    {token.icon}
                  </div>
                  <div className="flex-1 text-left">
                    <div className="text-white font-bold">{token.symbol}</div>
                    <div className="text-gray-400 text-sm">{token.name}</div>
                  </div>
                  {token.symbol === 'STARMINT' && !isStarMintLaunched && (
                    <span className="text-xs text-yellow-400 bg-yellow-500/20 px-2 py-1 rounded">Soon</span>
                  )}
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowTokenSelect(null)}
              className="w-full mt-4 text-gray-400 hover:text-white transition-colors py-2"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      
      <Toast
        message={toastMessage}
        isVisible={showToast}
        onClose={() => setShowToast(false)}
      />
    </div>
  );
}
