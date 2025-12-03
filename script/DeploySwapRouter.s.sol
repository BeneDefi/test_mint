// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../contracts/StarMintSwapRouter.sol";

contract DeploySwapRouter is Script {
    address constant WETH_BASE = 0x4200000000000000000000000000000000000006;
    address constant USDC_BASE = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    address constant UNISWAP_ROUTER_BASE = 0x2626664c2603336E57B271c5C0b26F421741e481;
    
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        address treasury = vm.envOr("TREASURY_ADDRESS", deployer);
        
        console.log("Deploying StarMint Swap Router...");
        console.log("Deployer:", deployer);
        console.log("Treasury:", treasury);
        console.log("WETH:", WETH_BASE);
        console.log("USDC:", USDC_BASE);
        console.log("Uniswap Router:", UNISWAP_ROUTER_BASE);
        
        vm.startBroadcast(deployerPrivateKey);
        
        StarMintSwapRouter router = new StarMintSwapRouter(
            WETH_BASE,
            USDC_BASE,
            UNISWAP_ROUTER_BASE,
            treasury,
            deployer
        );
        
        console.log("StarMint Swap Router deployed at:", address(router));
        console.log("Owner:", router.owner());
        
        vm.stopBroadcast();
    }
}
