import { Router } from 'express';
import { pinataService, type ScoreNFTData } from '../../services/pinata';
import { storage } from '../../storage';

interface StorageWithNFT {
  getNFTData(tokenId: number): Promise<ScoreNFTData | null>;
  getNextNFTTokenId(): Promise<number>;
}

const nftStorage = storage as unknown as StorageWithNFT;

const router = Router();

router.get('/image/:tokenId', async (req, res) => {
  try {
    const tokenId = parseInt(req.params.tokenId);
    
    if (isNaN(tokenId) || tokenId < 0) {
      return res.status(400).json({ error: 'Invalid token ID' });
    }

    const nftData = await nftStorage.getNFTData(tokenId);
    
    if (!nftData) {
      const demoData: ScoreNFTData = {
        tokenId,
        score: 50000 + (tokenId * 1000),
        level: 5 + tokenId,
        enemiesDefeated: 100 + (tokenId * 10),
        timestamp: Math.floor(Date.now() / 1000),
        playerAddress: '0x1234567890123456789012345678901234567890'
      };
      
      const svg = pinataService.generateSVG(demoData);
      res.setHeader('Content-Type', 'image/svg+xml');
      res.setHeader('Cache-Control', 'public, max-age=31536000');
      return res.send(svg);
    }

    const svg = pinataService.generateSVG(nftData);
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=31536000');
    return res.send(svg);
  } catch (error) {
    console.error('Error generating NFT image:', error);
    return res.status(500).json({ error: 'Failed to generate image' });
  }
});

router.get('/metadata/:tokenId', async (req, res) => {
  try {
    const tokenId = parseInt(req.params.tokenId);
    
    if (isNaN(tokenId) || tokenId < 0) {
      return res.status(400).json({ error: 'Invalid token ID' });
    }

    const nftData = await nftStorage.getNFTData(tokenId);
    
    if (!nftData) {
      const demoData: ScoreNFTData = {
        tokenId,
        score: 50000 + (tokenId * 1000),
        level: 5 + tokenId,
        enemiesDefeated: 100 + (tokenId * 10),
        timestamp: Math.floor(Date.now() / 1000),
        playerAddress: '0x1234567890123456789012345678901234567890'
      };
      
      const metadata = pinataService.generateMetadata(demoData);
      res.setHeader('Content-Type', 'application/json');
      return res.json(metadata);
    }

    const metadata = pinataService.generateMetadata(nftData);
    res.setHeader('Content-Type', 'application/json');
    return res.json(metadata);
  } catch (error) {
    console.error('Error generating NFT metadata:', error);
    return res.status(500).json({ error: 'Failed to generate metadata' });
  }
});

router.post('/prepare-mint', async (req, res) => {
  try {
    const { score, level, enemiesDefeated, playerAddress, uploadToIpfs } = req.body;

    if (!score || !level || !playerAddress) {
      return res.status(400).json({ error: 'Missing required fields: score, level, playerAddress' });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const screenshotHash = pinataService.generateScreenshotHash({
      score,
      level,
      enemiesDefeated: enemiesDefeated || 0,
      timestamp,
      playerAddress
    });

    const nextTokenId = await nftStorage.getNextNFTTokenId();

    const nftData: ScoreNFTData = {
      tokenId: nextTokenId,
      score,
      level,
      enemiesDefeated: enemiesDefeated || 0,
      timestamp,
      playerAddress,
      screenshotHash
    };

    let response: any = {
      tokenId: nextTokenId,
      screenshotHash,
      rarity: pinataService.calculateRarity(score),
      timestamp,
      metadata: pinataService.generateMetadata(nftData)
    };

    if (uploadToIpfs && pinataService.isConfigured()) {
      try {
        const ipfsResult = await pinataService.uploadNFTAssets(nftData);
        response = {
          ...response,
          ipfs: {
            imageHash: ipfsResult.imageHash,
            metadataHash: ipfsResult.metadataHash,
            imageUrl: ipfsResult.imageUrl,
            metadataUrl: ipfsResult.metadataUrl
          }
        };
      } catch (ipfsError) {
        console.error('IPFS upload failed:', ipfsError);
        response.ipfsError = 'Failed to upload to IPFS';
      }
    }

    return res.json(response);
  } catch (error) {
    console.error('Error preparing mint:', error);
    return res.status(500).json({ error: 'Failed to prepare mint data' });
  }
});

router.post('/upload-to-ipfs', async (req, res) => {
  try {
    const { tokenId, score, level, enemiesDefeated, playerAddress, timestamp } = req.body;

    if (!pinataService.isConfigured()) {
      return res.status(503).json({ 
        error: 'IPFS service not configured',
        message: 'Set PINATA_JWT or PINATA_API_KEY and PINATA_API_SECRET environment variables'
      });
    }

    const nftData: ScoreNFTData = {
      tokenId,
      score,
      level,
      enemiesDefeated: enemiesDefeated || 0,
      timestamp: timestamp || Math.floor(Date.now() / 1000),
      playerAddress,
      screenshotHash: pinataService.generateScreenshotHash({
        score,
        level,
        enemiesDefeated: enemiesDefeated || 0,
        timestamp: timestamp || Math.floor(Date.now() / 1000),
        playerAddress
      })
    };

    const result = await pinataService.uploadNFTAssets(nftData);
    
    return res.json({
      success: true,
      ...result,
      ipfsMetadataUri: `ipfs://${result.metadataHash}`,
      ipfsImageUri: `ipfs://${result.imageHash}`
    });
  } catch (error) {
    console.error('Error uploading to IPFS:', error);
    return res.status(500).json({ error: 'Failed to upload to IPFS' });
  }
});

router.get('/preview/:score/:level/:enemies', (req, res) => {
  try {
    const score = parseInt(req.params.score);
    const level = parseInt(req.params.level);
    const enemies = parseInt(req.params.enemies);

    const demoData: ScoreNFTData = {
      tokenId: 0,
      score,
      level,
      enemiesDefeated: enemies,
      timestamp: Math.floor(Date.now() / 1000),
      playerAddress: '0x0000000000000000000000000000000000000000'
    };

    const svg = pinataService.generateSVG(demoData);
    res.setHeader('Content-Type', 'image/svg+xml');
    return res.send(svg);
  } catch (error) {
    console.error('Error generating preview:', error);
    return res.status(500).json({ error: 'Failed to generate preview' });
  }
});

export default router;
