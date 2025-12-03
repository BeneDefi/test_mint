// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../contracts/StarMintSwapRouter.sol";
import "../contracts/StarMintToken.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract SetupSwapRouter is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address starMintTokenAddress = vm.envAddress("STARMINT_TOKEN_ADDRESS");
        address swapRouterAddress = vm.envAddress("SWAP_ROUTER_ADDRESS");
        
        console.log("Setting up Swap Router...");
        console.log("StarMint Token:", starMintTokenAddress);
        console.log("Swap Router:", swapRouterAddress);
        
        vm.startBroadcast(deployerPrivateKey);
        
        StarMintSwapRouter router = StarMintSwapRouter(payable(swapRouterAddress));
        
        router.setStarMintToken(starMintTokenAddress);
        
        console.log("StarMint token set successfully!");
        console.log("StarMint launched:", router.starMintLaunched());
        
        vm.stopBroadcast();
    }
}
