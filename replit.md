# STARMINT - Farcaster Space Shooter Game

## Overview

STARMINT is a Web3-enabled space shooter game built as a Farcaster MiniApp. It combines classic arcade gameplay with modern social features, NFT rewards, and token swapping capabilities. Players can compete on leaderboards, earn achievements, mint their scores as NFTs on Base network, and participate in a token economy through the StarMint (STARMINT) token.

The application integrates with Farcaster's social graph for authentication and sharing, uses Web3 wallets for blockchain interactions, and provides a seamless gaming experience across web and mobile platforms.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**React + TypeScript SPA**
- **Framework**: React 18 with TypeScript for type safety
- **Build Tool**: Vite for fast development and optimized production builds
- **Styling**: Tailwind CSS with custom design system using CSS variables for theming
- **State Management**: Custom Zustand stores for game state, audio, vibration, and player statistics
- **Routing**: Client-side routing with custom page components (no traditional router library)

**UI Component System**
- Radix UI primitives for accessible, unstyled components
- Custom wrapper components in `client/src/components/ui/` directory
- Shadcn-style design patterns for consistent UX
- Phosphor Icons for visual elements

**Game Engine**
- Custom canvas-based game engine (`GameEngine` class)
- 60 FPS game loop with requestAnimationFrame
- Entity-component pattern for game objects (player, enemies, bullets, power-ups)
- Progressive difficulty system with 5 levels
- Touch controls for mobile devices with haptic feedback

**Accessibility Features**
- High contrast mode support
- Reduced motion preferences
- Keyboard navigation
- Screen reader compatibility
- Focus management system
- Font size scaling

### Backend Architecture

**Express.js API Server**
- **Runtime**: Node.js with ES modules
- **Framework**: Express with TypeScript
- **Development**: tsx for hot reloading in development
- **Production**: Compiled with esbuild to dist/index.js

**API Routes Structure**
- `/api/farcaster/user` - Farcaster user data fetching with caching
- `/api/nft/metadata` - NFT metadata and SVG generation
- `/api/share/image` - Dynamic social sharing images
- Authentication middleware using JWT tokens
- Input validation with express-validator
- Rate limiting with express-rate-limit

**Security**
- Helmet.js for HTTP security headers
- CORS configuration for cross-origin requests
- Content Security Policy (CSP) with frame-ancestors for Farcaster embedding
- Game state encryption using CryptoJS with environment-specific keys
- JWT-based authentication with bcrypt password hashing

### Data Storage Solutions

**PostgreSQL Database**
- **ORM**: Drizzle ORM for type-safe database queries
- **Driver**: Dual support for Neon serverless (production) and standard PostgreSQL (development)
- **Connection Pooling**: Automatic detection and configuration based on database URL
- **Schema Location**: `shared/schema.ts` for shared types between frontend and backend

**Database Schema**
- `users` - User accounts with Farcaster FID integration
- `player_stats` - Aggregate player statistics and progression
- `game_sessions` - Individual game session records with validation
- `high_scores` - Leaderboard entries
- `player_rankings` - Computed rankings by category and timeframe
- `user_achievements` - Achievement unlock tracking
- `daily_logins` - Login streak tracking
- `purchase_history` - In-game purchases
- `swap_transactions` - Token swap records
- `swap_points` - Points earned from swaps
- `swap_points_balance` - User point balances
- `points_redemptions` - Point spending records
- `nft_mints` - NFT minting history

**Caching Strategy**
- In-memory caching for Farcaster API responses (5-minute TTL)
- Map-based cache implementation for user data

### Authentication and Authorization

**Farcaster Integration**
- MiniApp SDK for Farcaster authentication and context
- Farcaster Frame protocol support for embeds
- Account association with signature verification
- FID-based user identification

**Web3 Wallet Authentication**
- Wagmi v2 for wallet connection management
- Custom Farcaster connector for seamless wallet linking
- Base network (Optimism L2) support
- EIP-1193 provider integration

**Session Management**
- JWT tokens stored in HTTP-only cookies (implied by credentials: "include")
- Token verification middleware for protected routes
- Automatic token refresh on API requests

### External Dependencies

**Blockchain & Web3**
- **Network**: Base Mainnet (Coinbase L2)
- **Wallet Libraries**: 
  - wagmi v2 for React hooks and wallet management
  - viem for Ethereum interactions
  - @farcaster/miniapp-wagmi-connector for Farcaster wallet integration
- **Smart Contracts**:
  - ScoreNFT contract for minting achievement NFTs
  - StarMintToken (ERC20) for in-game token
  - StarMintSwapRouter for ETH ↔ USDC ↔ STARMINT swaps
  - OpenZeppelin contracts for ERC20/ERC721 standards

**Farcaster Ecosystem**
- **@farcaster/miniapp-sdk**: MiniApp context and authentication
- **@neynar/nodejs-sdk**: Server-side Farcaster API client
- **@neynar/react**: React hooks for Farcaster features
- Warpcast API for user data and social graph
- Frame protocol for rich embeds in Farcaster clients

**NFT & Metadata Storage**
- Pinata IPFS service for NFT metadata and images
- On-chain SVG generation for dynamic NFT images
- Server-side SVG rendering with score/stats embedded

### High Score NFT System

**Smart Contract** (`contracts/ScoreNFT.sol`)
- ERC721Enumerable with comprehensive metadata
- Score, level, enemies defeated, rarity, screenshot hash
- Dynamic on-chain SVG generation with starfield background
- IPFS base URI support for optional off-chain metadata
- Authorized minters system with owner controls
- Leaderboard and player scores query functions

**Rarity Tiers** (based on score)
- Common: < 10,000 points
- Rare: 10,000 - 50,000 points  
- Epic: 50,000 - 100,000 points
- Legendary: > 100,000 points

**API Endpoints** (`server/api/nft/metadata.ts`)
- `GET /api/nft/image/:tokenId` - Dynamic SVG generation
- `GET /api/nft/metadata/:tokenId` - JSON metadata for OpenSea
- `POST /api/nft/prepare-mint` - Pre-mint data preparation
- `POST /api/nft/upload-to-ipfs` - IPFS upload via Pinata
- `GET /api/nft/preview/:score/:level/:enemies` - Preview endpoint

**Deployment**
- See `DEPLOYMENT_GUIDE.md` for full Base mainnet deployment instructions
- Requires Foundry for smart contract deployment
- Environment variables: PINATA_JWT, PINATA_GATEWAY, SCORE_NFT_ADDRESS

**Database**
- Neon serverless PostgreSQL for production (neon.tech domain)
- Standard PostgreSQL for local development
- WebSocket support for Neon via ws package

**Development Tools**
- Foundry for smart contract development and testing
- Hardhat toolbox for contract verification
- Drizzle Kit for database migrations
- TypeScript for full-stack type safety

**UI & Styling**
- Radix UI for accessible component primitives
- Tailwind CSS for utility-first styling
- Framer Motion for animations
- @react-three/drei for 3D graphics (if used)
- GLSL shader support via vite-plugin-glsl

**Social & Sharing**
- Custom share image generation system
- Open Graph metadata management
- Social leaderboard with friend rankings
- Push notification system (browser notifications)

**Audio & Haptics**
- Browser Audio API for sound effects and music
- Vibration API for haptic feedback
- Custom audio management stores

**API & HTTP**
- express for server framework
- cors for cross-origin support
- helmet for security headers
- bcrypt for password hashing
- jsonwebtoken for JWT authentication
- crypto-js for game state encryption

**Deployment**
- Render.com as primary hosting platform (starmint.onrender.com)
- Environment variable configuration for secrets
- Static asset serving from dist directory
- Vite preview mode for production builds