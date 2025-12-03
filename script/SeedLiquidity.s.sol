// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../contracts/StarMintSwapRouter.sol";
import "../contracts/StarMintToken.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract SeedLiquidity is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        address starMintTokenAddress = vm.envAddress("STARMINT_TOKEN_ADDRESS");
        address swapRouterAddress = vm.envAddress("SWAP_ROUTER_ADDRESS");
        
        uint256 ethAmount = vm.envOr("ETH_LIQUIDITY", uint256(1 ether));
        uint256 starMintForETH = vm.envOr("STARMINT_FOR_ETH", uint256(100_000 * 10**18));
        uint256 usdcAmount = vm.envOr("USDC_LIQUIDITY", uint256(3500 * 10**6)); // $3500 USDC
        uint256 starMintForUSDC = vm.envOr("STARMINT_FOR_USDC", uint256(100_000 * 10**18));
        
        console.log("Seeding liquidity...");
        console.log("ETH Amount:", ethAmount);
        console.log("StarMint for ETH pool:", starMintForETH);
        console.log("USDC Amount:", usdcAmount);
        console.log("StarMint for USDC pool:", starMintForUSDC);
        
        vm.startBroadcast(deployerPrivateKey);
        
        StarMintToken token = StarMintToken(starMintTokenAddress);
        StarMintSwapRouter router = StarMintSwapRouter(payable(swapRouterAddress));
        
        uint256 totalStarMint = starMintForETH + starMintForUSDC;
        token.mint(deployer, totalStarMint);
        console.log("Minted StarMint tokens:", totalStarMint);
        
        token.approve(swapRouterAddress, totalStarMint);
        console.log("Approved router to spend tokens");
        
        router.addLiquidityETH{value: ethAmount}(starMintForETH);
        console.log("Added ETH/StarMint liquidity");
        
        console.log("ETH Reserve:", router.starMintReserveETH());
        console.log("Token Reserve (ETH pool):", router.starMintReserveToken());
        
        vm.stopBroadcast();
    }
}
