import crypto from 'crypto';

export interface NFTMetadata {
  name: string;
  description: string;
  image: string;
  external_url: string;
  background_color: string;
  attributes: Array<{
    trait_type: string;
    value: string | number;
    display_type?: string;
  }>;
}

export interface ScoreNFTData {
  tokenId: number;
  score: number;
  level: number;
  enemiesDefeated: number;
  timestamp: number;
  playerAddress: string;
  screenshotHash?: string;
}

export class PinataService {
  private apiKey: string;
  private apiSecret: string;
  private jwt: string;
  private gateway: string;

  constructor() {
    this.apiKey = process.env.PINATA_API_KEY || '';
    this.apiSecret = process.env.PINATA_API_SECRET || '';
    this.jwt = process.env.PINATA_JWT || '';
    this.gateway = process.env.PINATA_GATEWAY || 'https://gateway.pinata.cloud/ipfs';
  }

  isConfigured(): boolean {
    return !!(this.jwt || (this.apiKey && this.apiSecret));
  }

  private getAuthHeaders(): Record<string, string> {
    if (this.jwt) {
      return { Authorization: `Bearer ${this.jwt}` };
    }
    return {
      pinata_api_key: this.apiKey,
      pinata_secret_api_key: this.apiSecret,
    };
  }

  calculateRarity(score: number): string {
    if (score >= 500000) return 'Legendary';
    if (score >= 200000) return 'Epic';
    if (score >= 100000) return 'Rare';
    if (score >= 50000) return 'Uncommon';
    return 'Common';
  }

  getRarityColor(rarity: string): string {
    switch (rarity) {
      case 'Legendary': return '#FFD700';
      case 'Epic': return '#A855F7';
      case 'Rare': return '#3B82F6';
      case 'Uncommon': return '#22C55E';
      default: return '#9CA3AF';
    }
  }

  generateSVG(data: ScoreNFTData): string {
    const rarity = this.calculateRarity(data.score);
    const rarityColor = this.getRarityColor(rarity);
    const formattedScore = this.formatNumber(data.score);
    const date = new Date(data.timestamp * 1000).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });

    const stars = this.generateStarField(data.tokenId);

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#0a0a1a"/>
      <stop offset="50%" style="stop-color:#1a1a3a"/>
      <stop offset="100%" style="stop-color:#0a0a2a"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="30%" r="50%">
      <stop offset="0%" style="stop-color:${rarityColor};stop-opacity:0.4"/>
      <stop offset="100%" style="stop-color:transparent"/>
    </radialGradient>
    <filter id="textGlow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
      <feMerge>
        <feMergeNode in="coloredBlur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  
  <rect width="400" height="400" fill="url(#bg)"/>
  <rect width="400" height="400" fill="url(#glow)"/>
  
  ${stars}
  
  <!-- Border -->
  <rect x="10" y="10" width="380" height="380" fill="none" stroke="${rarityColor}" stroke-width="2" rx="10" opacity="0.5"/>
  
  <!-- Header -->
  <text x="200" y="50" font-family="Arial, sans-serif" font-size="16" fill="${rarityColor}" text-anchor="middle" font-weight="bold" filter="url(#textGlow)">STARMINT</text>
  <text x="200" y="70" font-family="Arial, sans-serif" font-size="9" fill="#888" text-anchor="middle" letter-spacing="2">HIGH SCORE ACHIEVEMENT</text>
  
  <!-- Spaceship Icon -->
  <g transform="translate(200, 110)">
    <polygon points="0,-25 -15,15 0,5 15,15" fill="${rarityColor}" opacity="0.8"/>
    <polygon points="0,-20 -10,10 0,2 10,10" fill="#fff" opacity="0.3"/>
  </g>
  
  <!-- Score -->
  <text x="200" y="175" font-family="Arial, sans-serif" font-size="42" fill="white" text-anchor="middle" font-weight="bold" filter="url(#textGlow)">${formattedScore}</text>
  <text x="200" y="195" font-family="Arial, sans-serif" font-size="11" fill="#888" text-anchor="middle">POINTS</text>
  
  <!-- Divider -->
  <line x1="60" y1="220" x2="340" y2="220" stroke="#333" stroke-width="1"/>
  
  <!-- Stats -->
  <text x="70" y="250" font-family="Arial, sans-serif" font-size="10" fill="#aaa">Level Reached</text>
  <text x="330" y="250" font-family="Arial, sans-serif" font-size="10" fill="white" text-anchor="end" font-weight="bold">${data.level}</text>
  
  <text x="70" y="275" font-family="Arial, sans-serif" font-size="10" fill="#aaa">Enemies Defeated</text>
  <text x="330" y="275" font-family="Arial, sans-serif" font-size="10" fill="white" text-anchor="end" font-weight="bold">${data.enemiesDefeated}</text>
  
  <text x="70" y="300" font-family="Arial, sans-serif" font-size="10" fill="#aaa">Date Achieved</text>
  <text x="330" y="300" font-family="Arial, sans-serif" font-size="10" fill="white" text-anchor="end">${date}</text>
  
  <text x="70" y="325" font-family="Arial, sans-serif" font-size="10" fill="#aaa">Rarity</text>
  <text x="330" y="325" font-family="Arial, sans-serif" font-size="10" fill="${rarityColor}" text-anchor="end" font-weight="bold">${rarity}</text>
  
  <!-- Footer -->
  <line x1="60" y1="350" x2="340" y2="350" stroke="#333" stroke-width="1"/>
  <text x="200" y="370" font-family="Arial, sans-serif" font-size="9" fill="#666" text-anchor="middle">Token #${data.tokenId} • BASE NETWORK</text>
  <text x="200" y="385" font-family="monospace" font-size="7" fill="#444" text-anchor="middle">${data.playerAddress.slice(0, 10)}...${data.playerAddress.slice(-8)}</text>
</svg>`;
  }

  private generateStarField(seed: number): string {
    const stars: string[] = [];
    const random = this.seededRandom(seed);
    
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(random() * 380) + 10;
      const y = Math.floor(random() * 380) + 10;
      const r = (random() * 1.5) + 0.5;
      const opacity = (random() * 0.5) + 0.3;
      stars.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="white" opacity="${opacity}"/>`);
    }
    
    return stars.join('\n  ');
  }

  private seededRandom(seed: number): () => number {
    let s = seed;
    return () => {
      s = Math.sin(s) * 10000;
      return s - Math.floor(s);
    };
  }

  private formatNumber(num: number): string {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toLocaleString();
  }

  generateMetadata(data: ScoreNFTData, imageIpfsHash?: string): NFTMetadata {
    const rarity = this.calculateRarity(data.score);
    const date = new Date(data.timestamp * 1000).toISOString().split('T')[0];
    
    const baseUrl = process.env.BASE_EXTERNAL_URL || 'https://starmint.app';

    return {
      name: `Space Shooter High Score #${data.tokenId}`,
      description: `Proof of your epic run in the STARMINT Space Shooter mini app. Score: ${data.score.toLocaleString()} points. Achieved on ${date}. Part of the Base ecosystem.`,
      image: imageIpfsHash 
        ? `ipfs://${imageIpfsHash}` 
        : `${baseUrl}/api/nft/image/${data.tokenId}`,
      external_url: `${baseUrl}/score/${data.tokenId}`,
      background_color: '000000',
      attributes: [
        {
          trait_type: 'Score',
          value: data.score,
          display_type: 'number'
        },
        {
          trait_type: 'Date Achieved',
          value: data.timestamp,
          display_type: 'date'
        },
        {
          trait_type: 'Level Reached',
          value: data.level
        },
        {
          trait_type: 'Enemies Defeated',
          value: data.enemiesDefeated
        },
        {
          trait_type: 'Screenshot Hash',
          value: data.screenshotHash || '0x0'
        },
        {
          trait_type: 'Rarity',
          value: rarity
        },
        {
          trait_type: 'Player',
          value: data.playerAddress
        }
      ]
    };
  }

  async pinJSON(data: object, name: string): Promise<{ ipfsHash: string; url: string }> {
    if (!this.isConfigured()) {
      throw new Error('Pinata is not configured. Set PINATA_JWT or PINATA_API_KEY and PINATA_API_SECRET.');
    }

    const response = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.getAuthHeaders(),
      },
      body: JSON.stringify({
        pinataContent: data,
        pinataMetadata: {
          name: name,
          keyvalues: {
            app: 'starmint',
            type: 'nft-metadata'
          }
        }
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Pinata pin failed: ${error}`);
    }

    const result = await response.json() as { IpfsHash: string };
    return {
      ipfsHash: result.IpfsHash,
      url: `${this.gateway}/${result.IpfsHash}`
    };
  }

  async pinFile(fileContent: string, name: string, mimeType: string = 'image/svg+xml'): Promise<{ ipfsHash: string; url: string }> {
    if (!this.isConfigured()) {
      throw new Error('Pinata is not configured. Set PINATA_JWT or PINATA_API_KEY and PINATA_API_SECRET.');
    }

    const formData = new FormData();
    const blob = new Blob([fileContent], { type: mimeType });
    formData.append('file', blob, name);
    formData.append('pinataMetadata', JSON.stringify({
      name: name,
      keyvalues: {
        app: 'starmint',
        type: 'nft-image'
      }
    }));

    const response = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: formData,
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Pinata file pin failed: ${error}`);
    }

    const result = await response.json() as { IpfsHash: string };
    return {
      ipfsHash: result.IpfsHash,
      url: `${this.gateway}/${result.IpfsHash}`
    };
  }

  async uploadNFTAssets(data: ScoreNFTData): Promise<{
    imageHash: string;
    metadataHash: string;
    imageUrl: string;
    metadataUrl: string;
  }> {
    const svg = this.generateSVG(data);
    
    const imageResult = await this.pinFile(
      svg,
      `starmint-score-${data.tokenId}.svg`,
      'image/svg+xml'
    );

    const metadata = this.generateMetadata(data, imageResult.ipfsHash);
    
    const metadataResult = await this.pinJSON(
      metadata,
      `starmint-metadata-${data.tokenId}.json`
    );

    return {
      imageHash: imageResult.ipfsHash,
      metadataHash: metadataResult.ipfsHash,
      imageUrl: imageResult.url,
      metadataUrl: metadataResult.url
    };
  }

  generateScreenshotHash(gameData: {
    score: number;
    level: number;
    enemiesDefeated: number;
    timestamp: number;
    playerAddress: string;
  }): string {
    const data = JSON.stringify({
      score: gameData.score,
      level: gameData.level,
      enemies: gameData.enemiesDefeated,
      ts: gameData.timestamp,
      player: gameData.playerAddress.toLowerCase()
    });
    
    return '0x' + crypto.createHash('sha256').update(data).digest('hex');
  }
}

export const pinataService = new PinataService();
