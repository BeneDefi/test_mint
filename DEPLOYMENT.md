# StarMint Swap System - Deployment Guide

This guide covers deploying the StarMint smart contracts to Base Mainnet using Foundry.

## Prerequisites

1. **Foundry installed** - The project uses forge, cast, and anvil
2. **Base Mainnet RPC URL** - Get from Alchemy, Infura, or use public endpoint
3. **Deployer private key** - Wallet with sufficient ETH for gas fees
4. **Initial liquidity** - ETH for gas and initial StarMint token liquidity

## Environment Variables

Set these environment variables before deployment:

```bash
export BASE_RPC_URL="https://mainnet.base.org"
export PRIVATE_KEY="0x..."  # Your deployer private key
export ETHERSCAN_API_KEY="..."  # For contract verification (BaseScan)
```

## Smart Contracts

### 1. StarMintToken (ERC20)

The StarMint token is an ERC20 with:
- Max supply: 1 billion tokens (1,000,000,000)
- Authorized minters system (owner can add/remove minters)
- Pausable (owner can pause in emergencies)
- 18 decimals
- ERC20Permit support for gasless approvals

**Constructor:** `StarMintToken(address initialOwner)`

### 2. StarMintSwapRouter

The swap router handles:
- ETH ↔ USDC swaps (via Uniswap V3)
- ETH ↔ STARMINT swaps (internal AMM after launch)
- USDC ↔ STARMINT swaps (internal AMM after launch)

**Constructor:** `StarMintSwapRouter(address _weth, address _usdc, address _uniswapRouter, address _treasury, address _initialOwner)`

## Fee Structure

| Swap Size | Fee |
|-----------|-----|
| < $500 | $0.10 flat fee |
| >= $500 | 0.1% of transaction |

## Base Mainnet Addresses

| Contract | Address |
|----------|---------|
| WETH | 0x4200000000000000000000000000000000000006 |
| USDC | 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 |
| Uniswap V3 SwapRouter | 0x2626664c2603336E57B271c5C0b26F421741e481 |

## Deployment Steps

### Step 1: Compile Contracts

```bash
forge build
```

### Step 2: Run Tests

```bash
forge test -vvv
```

All 31 tests should pass before deployment.

### Step 3: Deploy StarMint Token

```bash
# Replace <DEPLOYER_ADDRESS> with your wallet address
forge create contracts/StarMintToken.sol:StarMintToken \
  --rpc-url $BASE_RPC_URL \
  --private-key $PRIVATE_KEY \
  --constructor-args "<DEPLOYER_ADDRESS>"
```

Note the deployed token address (STARMINT_TOKEN_ADDRESS).

### Step 4: Deploy StarMint Swap Router

```bash
# Use these Base Mainnet addresses
WETH="0x4200000000000000000000000000000000000006"
USDC="0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
UNISWAP_ROUTER="0x2626664c2603336E57B271c5C0b26F421741e481"
TREASURY="<YOUR_TREASURY_ADDRESS>"  # Can be same as deployer
OWNER="<DEPLOYER_ADDRESS>"

forge create contracts/StarMintSwapRouter.sol:StarMintSwapRouter \
  --rpc-url $BASE_RPC_URL \
  --private-key $PRIVATE_KEY \
  --constructor-args $WETH $USDC $UNISWAP_ROUTER $TREASURY $OWNER
```

Note the deployed router address (SWAP_ROUTER_ADDRESS).

### Step 5: Verify Contracts on BaseScan

```bash
# Verify StarMint Token
forge verify-contract <STARMINT_TOKEN_ADDRESS> contracts/StarMintToken.sol:StarMintToken \
  --chain base \
  --constructor-args $(cast abi-encode "constructor(address)" "<DEPLOYER_ADDRESS>")

# Verify Swap Router
forge verify-contract <SWAP_ROUTER_ADDRESS> contracts/StarMintSwapRouter.sol:StarMintSwapRouter \
  --chain base \
  --constructor-args $(cast abi-encode "constructor(address,address,address,address,address)" \
    "0x4200000000000000000000000000000000000006" \
    "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" \
    "0x2626664c2603336E57B271c5C0b26F421741e481" \
    "<TREASURY_ADDRESS>" \
    "<OWNER_ADDRESS>")
```

### Step 6: Launch StarMint Token in Router

```bash
# Set the StarMint token address in the router
cast send <SWAP_ROUTER_ADDRESS> \
  "setStarMintToken(address)" \
  <STARMINT_TOKEN_ADDRESS> \
  --rpc-url $BASE_RPC_URL \
  --private-key $PRIVATE_KEY
```

### Step 7: Mint Initial Token Supply

```bash
# Mint tokens to treasury (e.g., 500 million for liquidity)
cast send <STARMINT_TOKEN_ADDRESS> \
  "mint(address,uint256)" \
  <TREASURY_ADDRESS> \
  500000000000000000000000000 \
  --rpc-url $BASE_RPC_URL \
  --private-key $PRIVATE_KEY
```

### Step 8: Add Router as Authorized Minter

```bash
# Allow router to mint tokens for rewards
cast send <STARMINT_TOKEN_ADDRESS> \
  "addMinter(address)" \
  <SWAP_ROUTER_ADDRESS> \
  --rpc-url $BASE_RPC_URL \
  --private-key $PRIVATE_KEY
```

### Step 9: Add Initial Liquidity

```bash
# Approve router to spend StarMint tokens
cast send <STARMINT_TOKEN_ADDRESS> \
  "approve(address,uint256)" \
  <SWAP_ROUTER_ADDRESS> \
  500000000000000000000000000 \
  --rpc-url $BASE_RPC_URL \
  --private-key $PRIVATE_KEY

# Add liquidity (tokens + ETH)
cast send <SWAP_ROUTER_ADDRESS> \
  "addLiquidity(uint256)" \
  500000000000000000000000000 \
  --value 10000000000000000000 \
  --rpc-url $BASE_RPC_URL \
  --private-key $PRIVATE_KEY
```

### Step 10: Update Environment Variables

Add these to your Replit Secrets:

- `STARMINT_TOKEN_ADDRESS` - Deployed StarMint token address
- `SWAP_ROUTER_ADDRESS` - Deployed swap router address

## Post-Deployment Checklist

- [ ] StarMint Token deployed and verified on BaseScan
- [ ] Swap Router deployed and verified on BaseScan  
- [ ] StarMint token set in router (`setStarMintToken`)
- [ ] Router added as authorized minter
- [ ] Initial liquidity added
- [ ] Environment variables updated in Replit Secrets
- [ ] API `/api/swap/config` returns correct addresses
- [ ] Test ETH/USDC swap on frontend
- [ ] Test ETH/STARMINT swap on frontend

## Deployed Contract Addresses

| Contract | Address |
|----------|---------|
| StarMint Token | `<UPDATE AFTER DEPLOYMENT>` |
| StarMint Swap Router | `<UPDATE AFTER DEPLOYMENT>` |

## Security Considerations

1. **Owner key security** - Store deployer private key securely, consider multisig
2. **Authorized minters** - Only router and trusted addresses should mint
3. **Fee recipient** - Fees accumulate in treasury, can be withdrawn by owner
4. **Emergency pause** - Owner can pause router in emergencies
5. **Slippage protection** - All swap functions require `minAmountOut` parameter

## Points System

The off-chain points system tracks swap activity:

- 1 point per $10 swapped (floor division)
- Points stored in PostgreSQL database
- Redemption rate: 1 point = 10 STARMINT tokens

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/swap/config` | GET | Get contract addresses and config |
| `/api/swap/quote` | POST | Get swap quote with fees |
| `/api/swap/record` | POST | Record a completed swap |
| `/api/swap/history/:fid` | GET | Get user's swap history |
| `/api/swap/points/:fid` | GET | Get user's points balance |
| `/api/swap/redeem` | POST | Redeem points for tokens |

## Troubleshooting

### Deployment fails with "insufficient funds"
- Ensure your wallet has enough ETH for gas (at least 0.1 ETH recommended)

### Verification fails
- Wait a few minutes after deployment before verifying
- Ensure constructor args are correctly encoded
- Check that ETHERSCAN_API_KEY is set

### Swaps fail with "StarMint not launched"
- Call `setStarMintToken` on the router before attempting STARMINT swaps

### "Not authorized to mint" error
- Ensure the caller is the owner or an authorized minter
- Call `addMinter` to add new authorized addresses
