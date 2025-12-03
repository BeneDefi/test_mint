# STARMINT High Score NFT - Base Mainnet Deployment Guide

This comprehensive guide walks you through deploying the ScoreNFT smart contract to Base mainnet. The contract enables players to mint their high scores as NFTs with dynamic on-chain SVG images and rich metadata.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Environment Setup](#environment-setup)
3. [Wallet Setup](#wallet-setup)
4. [Contract Deployment](#contract-deployment)
5. [Contract Verification](#contract-verification)
6. [Post-Deployment Configuration](#post-deployment-configuration)
7. [IPFS Setup (Optional)](#ipfs-setup-optional)
8. [Frontend Integration](#frontend-integration)
9. [Testing Your Deployment](#testing-your-deployment)
10. [Troubleshooting](#troubleshooting)

---

## Prerequisites

Before you begin, make sure you have:

- **ETH on Base Mainnet** - You'll need approximately 0.01-0.05 ETH for deployment and verification
- **Node.js 18+** installed
- **Foundry** installed (we'll install it if you don't have it)
- A **MetaMask** or other Web3 wallet with your private key
- A **BaseScan API key** for contract verification

### Installing Foundry

If you don't have Foundry installed, run:

```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

Verify installation:

```bash
forge --version
```

---

## Environment Setup

### Step 1: Create Environment File

Create a `.env` file in your project root (NEVER commit this file!):

```bash
# Your wallet private key (without 0x prefix)
PRIVATE_KEY=your_private_key_here

# Your app's public URL
BASE_EXTERNAL_URL=https://your-app-domain.com

# BaseScan API key for verification
BASESCAN_API_KEY=your_basescan_api_key

# Optional: Pinata for IPFS
PINATA_JWT=your_pinata_jwt_token
```

### Step 2: Get Your Private Key

**CRITICAL SECURITY STEPS:**

1. **Create a NEW wallet** specifically for deployment (recommended)
2. Export the private key from your wallet
3. Store it securely and NEVER share it

For MetaMask:
- Click the 3 dots menu → Account details → Export Private Key
- Enter your password
- Copy the key (without the 0x prefix)

### Step 3: Fund Your Wallet

You need ETH on Base mainnet:

1. **Bridge from Ethereum**: Use [Base Bridge](https://bridge.base.org)
2. **Buy directly**: Use exchanges that support Base network
3. **Faucets for testnet**: Use [Base Sepolia Faucet](https://www.coinbase.com/faucets/base-sepolia-faucet)

Check your balance:
```bash
cast balance $YOUR_WALLET_ADDRESS --rpc-url https://mainnet.base.org
```

### Step 4: Get BaseScan API Key

1. Go to [BaseScan](https://basescan.org)
2. Sign up / Log in
3. Go to API Keys section
4. Create a new API key
5. Add it to your `.env` file

---

## Wallet Setup

### Importing Your Wallet to Foundry

```bash
# Load environment variables
source .env

# Test your wallet address
cast wallet address --private-key $PRIVATE_KEY
```

---

## Contract Deployment

### Step 1: Install Dependencies

```bash
# Install forge-std for testing
forge install foundry-rs/forge-std --no-commit

# Install OpenZeppelin contracts (already in node_modules)
npm install
```

### Step 2: Build the Contract

```bash
forge build
```

You should see output like:
```
[⠢] Compiling...
[⠆] Compiling 1 files with 0.8.20
[⠰] Solc 0.8.20 finished in 2.45s
Compiler run successful
```

### Step 3: Deploy to Base Sepolia (Testnet) First!

**ALWAYS test on testnet before mainnet!**

```bash
# Deploy to Base Sepolia testnet
forge script script/DeployScoreNFT.s.sol:DeployScoreNFT \
  --rpc-url https://sepolia.base.org \
  --broadcast \
  --verify \
  --etherscan-api-key $BASESCAN_API_KEY \
  -vvvv
```

### Step 4: Deploy to Base Mainnet

Once you've tested on Sepolia and everything works:

```bash
# Deploy to Base Mainnet
forge script script/DeployScoreNFT.s.sol:DeployScoreNFT \
  --rpc-url https://mainnet.base.org \
  --broadcast \
  --verify \
  --etherscan-api-key $BASESCAN_API_KEY \
  -vvvv
```

**Save the deployed contract address!** You'll see output like:
```
== Return ==
ScoreNFT deployed to: 0x1234567890abcdef...
```

---

## Contract Verification

If automatic verification failed during deployment:

```bash
forge verify-contract \
  --chain-id 8453 \
  --compiler-version v0.8.20+commit.a1b79de6 \
  --num-of-optimizations 200 \
  --constructor-args $(cast abi-encode "constructor(string)" "https://your-app.com") \
  YOUR_CONTRACT_ADDRESS \
  contracts/ScoreNFT.sol:ScoreNFT \
  --etherscan-api-key $BASESCAN_API_KEY
```

---

## Post-Deployment Configuration

### Step 1: Update Frontend Contract Address

Edit `client/src/lib/web3/scoreNFTAbi.ts`:

```typescript
export const SCORE_NFT_ADDRESS = {
  baseMainnet: '0xYOUR_MAINNET_CONTRACT_ADDRESS',
  baseSepolia: '0xYOUR_TESTNET_CONTRACT_ADDRESS',
} as const;
```

### Step 2: Set Up IPFS Base URI (Optional)

If you want to use IPFS for metadata:

```bash
# Set IPFS base URI
forge script script/DeployScoreNFT.s.sol:SetIPFSUri \
  --rpc-url https://mainnet.base.org \
  --broadcast \
  -vvvv
```

Set these environment variables first:
```bash
export SCORE_NFT_ADDRESS=0xYourContractAddress
export IPFS_BASE_URI=ipfs://your-ipfs-cid/
```

### Step 3: Add Authorized Minters (If Needed)

If you want other addresses to mint:

```bash
export NEW_MINTER_ADDRESS=0xMinterAddress

forge script script/DeployScoreNFT.s.sol:AddMinter \
  --rpc-url https://mainnet.base.org \
  --broadcast \
  -vvvv
```

---

## IPFS Setup (Optional)

For permanent, decentralized metadata storage:

### Step 1: Set Up Pinata Account

1. Go to [Pinata](https://pinata.cloud)
2. Sign up for a free account
3. Generate an API key or JWT token
4. Add to your `.env` file:

```bash
PINATA_JWT=your_jwt_token_here
PINATA_GATEWAY=https://gateway.pinata.cloud/ipfs
```

### Step 2: Configure Server

Add these environment variables to your Replit Secrets:
- `PINATA_JWT`: Your Pinata JWT token
- `PINATA_GATEWAY`: `https://gateway.pinata.cloud/ipfs`

### Step 3: Upload Batch Metadata

The system will automatically upload metadata to IPFS when you use the `/api/nft/upload-to-ipfs` endpoint.

---

## Frontend Integration

### Basic Minting Flow

```typescript
import { scoreNFTService } from '@/lib/web3/scoreNFTService';

async function mintHighScore(score: number, level: number, enemiesDefeated: number) {
  // 1. Get player's wallet address
  const [address] = await window.ethereum.request({ 
    method: 'eth_requestAccounts' 
  });
  
  // 2. Mint the NFT
  const result = await scoreNFTService.mintScore(address, {
    score,
    level,
    enemiesDefeated
  });
  
  console.log('Minted! TX:', result.txHash);
  console.log('Token ID:', result.tokenId);
  
  // 3. Show user their NFT
  const openSeaUrl = scoreNFTService.getOpenSeaUrl(result.tokenId);
  window.open(openSeaUrl, '_blank');
}
```

### Preview NFT Before Minting

```typescript
// Show a preview of what the NFT will look like
const previewUrl = await scoreNFTService.getNFTPreviewUrl(
  playerScore,
  playerLevel,
  enemiesKilled
);
// Use this URL in an <img> tag
```

---

## Testing Your Deployment

### 1. Verify Contract on BaseScan

Visit: `https://basescan.org/address/YOUR_CONTRACT_ADDRESS`

Check that:
- ✅ Contract is verified
- ✅ Source code is visible
- ✅ Read/Write contract tabs work

### 2. Test Minting (Use Testnet First!)

```bash
# Cast a test mint transaction
cast send $CONTRACT_ADDRESS \
  "mintScore(address,uint256,uint256,uint256,bytes32)" \
  $YOUR_WALLET \
  50000 \
  5 \
  100 \
  0x0000000000000000000000000000000000000000000000000000000000000000 \
  --rpc-url https://sepolia.base.org \
  --private-key $PRIVATE_KEY
```

### 3. Check Token Metadata

```bash
# Get token URI
cast call $CONTRACT_ADDRESS \
  "tokenURI(uint256)" \
  0 \
  --rpc-url https://mainnet.base.org
```

### 4. View on OpenSea

For testnet: `https://testnets.opensea.io/assets/base-sepolia/CONTRACT/TOKEN_ID`
For mainnet: `https://opensea.io/assets/base/CONTRACT/TOKEN_ID`

---

## Troubleshooting

### Common Issues

**"Insufficient funds"**
- Make sure you have enough ETH on Base
- Check: `cast balance YOUR_ADDRESS --rpc-url https://mainnet.base.org`

**"Contract verification failed"**
- Double-check your BASESCAN_API_KEY
- Ensure constructor arguments match exactly
- Try manual verification on BaseScan website

**"Transaction reverted"**
- Check if you're an authorized minter
- Verify the contract isn't paused
- Check BaseScan for the revert reason

**"IPFS upload failed"**
- Verify your Pinata JWT is correct
- Check Pinata dashboard for rate limits
- Ensure metadata format is correct

### Getting Help

1. Check the [Base documentation](https://docs.base.org)
2. Join the [Base Discord](https://discord.gg/buildonbase)
3. Review [Foundry Book](https://book.getfoundry.sh)

---

## Security Checklist

Before going live:

- [ ] Private key stored securely (NOT in code!)
- [ ] Contract tested on testnet
- [ ] Contract verified on BaseScan
- [ ] Ownership transferred to multisig (for production)
- [ ] Emergency pause function tested
- [ ] Minter permissions configured correctly

---

## Contract Addresses

After deployment, update this section:

| Network | Contract Address | Explorer |
|---------|-----------------|----------|
| Base Mainnet | `0x...` | [BaseScan](https://basescan.org/address/0x...) |
| Base Sepolia | `0x...` | [BaseScan Sepolia](https://sepolia.basescan.org/address/0x...) |

---

## Metadata Structure

Each minted NFT contains:

```json
{
  "name": "Space Shooter High Score #0",
  "description": "Proof of your epic run in the STARMINT Space Shooter mini app. Score: 50,000 points. Achieved on 2024-01-15. Part of the Base ecosystem.",
  "image": "data:image/svg+xml;base64,...",
  "external_url": "https://starmint.app/score/0",
  "background_color": "000000",
  "attributes": [
    { "trait_type": "Score", "value": 50000, "display_type": "number" },
    { "trait_type": "Date Achieved", "value": 1705276800, "display_type": "date" },
    { "trait_type": "Level Reached", "value": 5 },
    { "trait_type": "Enemies Defeated", "value": 100 },
    { "trait_type": "Rarity", "value": "Uncommon" },
    { "trait_type": "Screenshot Hash", "value": "0x..." },
    { "trait_type": "Player", "value": "0x..." }
  ]
}
```

---

## Rarity Tiers

| Tier | Score Threshold | Color |
|------|----------------|-------|
| Common | < 50,000 | Gray |
| Uncommon | 50,000+ | Green |
| Rare | 100,000+ | Blue |
| Epic | 200,000+ | Purple |
| Legendary | 500,000+ | Gold |

---

Congratulations! Your High Score NFT contract is now live on Base! 🚀
