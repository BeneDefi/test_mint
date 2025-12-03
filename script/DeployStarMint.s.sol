// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../contracts/StarMintToken.sol";

contract DeployStarMint is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        
        console.log("Deploying StarMint Token...");
        console.log("Deployer:", deployer);
        
        vm.startBroadcast(deployerPrivateKey);
        
        StarMintToken token = new StarMintToken(deployer);
        
        console.log("StarMint Token deployed at:", address(token));
        console.log("Owner:", token.owner());
        console.log("Max Supply:", token.MAX_SUPPLY());
        
        vm.stopBroadcast();
    }
}
