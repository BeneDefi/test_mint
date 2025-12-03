import { createPublicClient, createWalletClient, http, custom, type Address, keccak256, toBytes, type Chain } from 'viem';
import { SCORE_NFT_ABI, SCORE_NFT_ADDRESS } from './scoreNFTAbi';

declare global {
  interface Window {
    ethereum?: any;
  }
}

const base: Chain = {
  id: 8453,
  name: 'Base',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://mainnet.base.org'] },
  },
  blockExplorers: {
    default: { name: 'BaseScan', url: 'https://basescan.org' },
  },
};

const baseSepolia: Chain = {
  id: 84532,
  name: 'Base Sepolia',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://sepolia.base.org'] },
  },
  blockExplorers: {
    default: { name: 'BaseScan', url: 'https://sepolia.basescan.org' },
  },
  testnet: true,
};

export interface MintScoreParams {
  score: number;
  level: number;
  enemiesDefeated: number;
  screenshotHash?: string;
}

export interface ScoreNFTData {
  tokenId: bigint;
  score: bigint;
  level: bigint;
  enemiesDefeated: bigint;
  timestamp: bigint;
  player: Address;
  screenshotHash: `0x${string}`;
  rarity: string;
}

export interface PreparedMintData {
  tokenId: number;
  screenshotHash: string;
  rarity: string;
  timestamp: number;
  metadata: any;
  ipfs?: {
    imageHash: string;
    metadataHash: string;
    imageUrl: string;
    metadataUrl: string;
  };
}

export class ScoreNFTService {
  private static instance: ScoreNFTService;
  private network: 'mainnet' | 'testnet' = 'mainnet';

  static getInstance(): ScoreNFTService {
    if (!ScoreNFTService.instance) {
      ScoreNFTService.instance = new ScoreNFTService();
    }
    return ScoreNFTService.instance;
  }

  getContractAddress(): Address {
    return this.network === 'mainnet' 
      ? SCORE_NFT_ADDRESS.baseMainnet as Address
      : SCORE_NFT_ADDRESS.baseSepolia as Address;
  }

  getChain() {
    return this.network === 'mainnet' ? base : baseSepolia;
  }

  setNetwork(network: 'mainnet' | 'testnet') {
    this.network = network;
  }

  private getPublicClient() {
    return createPublicClient({
      chain: this.getChain(),
      transport: http(),
    });
  }

  private getWalletClient() {
    if (typeof window === 'undefined' || !window.ethereum) {
      throw new Error('Ethereum provider not found');
    }
    return createWalletClient({
      chain: this.getChain(),
      transport: custom(window.ethereum),
    });
  }

  generateScreenshotHash(data: {
    score: number;
    level: number;
    enemiesDefeated: number;
    timestamp: number;
    playerAddress: string;
  }): `0x${string}` {
    const hashInput = JSON.stringify({
      score: data.score,
      level: data.level,
      enemies: data.enemiesDefeated,
      ts: data.timestamp,
      player: data.playerAddress.toLowerCase()
    });
    return keccak256(toBytes(hashInput));
  }

  calculateRarity(score: number): string {
    if (score >= 500000) return 'Legendary';
    if (score >= 200000) return 'Epic';
    if (score >= 100000) return 'Rare';
    if (score >= 50000) return 'Uncommon';
    return 'Common';
  }

  async prepareMint(
    playerAddress: string,
    params: MintScoreParams,
    uploadToIpfs: boolean = false
  ): Promise<PreparedMintData> {
    const response = await fetch('/api/nft/prepare-mint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        score: params.score,
        level: params.level,
        enemiesDefeated: params.enemiesDefeated,
        playerAddress,
        uploadToIpfs
      })
    });

    if (!response.ok) {
      throw new Error('Failed to prepare mint data');
    }

    return response.json();
  }

  async mintScore(
    playerAddress: Address,
    params: MintScoreParams
  ): Promise<{ txHash: `0x${string}`; tokenId: bigint }> {
    const walletClient = this.getWalletClient();
    const publicClient = this.getPublicClient();

    const preparedData = await this.prepareMint(playerAddress, params);
    
    const screenshotHash = preparedData.screenshotHash as `0x${string}`;

    const { request } = await publicClient.simulateContract({
      address: this.getContractAddress(),
      abi: SCORE_NFT_ABI,
      functionName: 'mintScore',
      args: [
        playerAddress,
        BigInt(params.score),
        BigInt(params.level),
        BigInt(params.enemiesDefeated),
        screenshotHash
      ],
      account: playerAddress,
    });

    const txHash = await walletClient.writeContract(request);

    const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
    
    const mintEvent = receipt.logs.find((log: { topics: readonly string[] }) => {
      try {
        return log.topics[0] === keccak256(toBytes('ScoreMinted(uint256,address,uint256,uint256,uint256,string)'));
      } catch {
        return false;
      }
    });

    let tokenId = BigInt(preparedData.tokenId);
    if (mintEvent && mintEvent.topics[1]) {
      tokenId = BigInt(mintEvent.topics[1]);
    }

    return { txHash, tokenId };
  }

  async getScoreData(tokenId: bigint): Promise<ScoreNFTData> {
    const publicClient = this.getPublicClient();

    const data = await publicClient.readContract({
      address: this.getContractAddress(),
      abi: SCORE_NFT_ABI,
      functionName: 'getScoreData',
      args: [tokenId],
    });

    return data as ScoreNFTData;
  }

  async getPlayerScores(playerAddress: Address): Promise<bigint[]> {
    const publicClient = this.getPublicClient();

    const tokenIds = await publicClient.readContract({
      address: this.getContractAddress(),
      abi: SCORE_NFT_ABI,
      functionName: 'getPlayerScores',
      args: [playerAddress],
    });

    return tokenIds as bigint[];
  }

  async getLeaderboard(limit: number = 10): Promise<{
    tokenIds: bigint[];
    scores: bigint[];
    players: Address[];
  }> {
    const publicClient = this.getPublicClient();

    const [tokenIds, scores, players] = await publicClient.readContract({
      address: this.getContractAddress(),
      abi: SCORE_NFT_ABI,
      functionName: 'getLeaderboard',
      args: [BigInt(limit)],
    }) as [bigint[], bigint[], Address[]];

    return { tokenIds, scores, players };
  }

  async getTokenURI(tokenId: bigint): Promise<string> {
    const publicClient = this.getPublicClient();

    const uri = await publicClient.readContract({
      address: this.getContractAddress(),
      abi: SCORE_NFT_ABI,
      functionName: 'tokenURI',
      args: [tokenId],
    });

    return uri as string;
  }

  async getTotalMinted(): Promise<bigint> {
    const publicClient = this.getPublicClient();

    const count = await publicClient.readContract({
      address: this.getContractAddress(),
      abi: SCORE_NFT_ABI,
      functionName: 'tokenIdCounter',
    });

    return count as bigint;
  }

  getOpenSeaUrl(tokenId: bigint): string {
    const address = this.getContractAddress();
    if (this.network === 'mainnet') {
      return `https://opensea.io/assets/base/${address}/${tokenId}`;
    }
    return `https://testnets.opensea.io/assets/base-sepolia/${address}/${tokenId}`;
  }

  getBaseScanUrl(txHash: string): string {
    if (this.network === 'mainnet') {
      return `https://basescan.org/tx/${txHash}`;
    }
    return `https://sepolia.basescan.org/tx/${txHash}`;
  }

  async getNFTPreviewUrl(score: number, level: number, enemies: number): Promise<string> {
    return `/api/nft/preview/${score}/${level}/${enemies}`;
  }
}

export const scoreNFTService = ScoreNFTService.getInstance();
