// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../contracts/ScoreNFT.sol";

contract DeployScoreNFT is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        string memory baseExternalUrl = vm.envOr("BASE_EXTERNAL_URL", string("https://starmint.app"));
        
        console.log("Deploying ScoreNFT to Base Mainnet...");
        console.log("Base External URL:", baseExternalUrl);
        console.log("Deployer address:", vm.addr(deployerPrivateKey));
        
        vm.startBroadcast(deployerPrivateKey);
        
        ScoreNFT scoreNFT = new ScoreNFT(baseExternalUrl);
        
        console.log("");
        console.log("========================================");
        console.log("ScoreNFT deployed to:", address(scoreNFT));
        console.log("========================================");
        console.log("");
        console.log("Next steps:");
        console.log("1. Verify contract on BaseScan");
        console.log("2. Set IPFS base URI if using IPFS metadata");
        console.log("3. Add authorized minters if needed");
        
        vm.stopBroadcast();
    }
}

contract VerifyScoreNFT is Script {
    function run() external view {
        address contractAddress = vm.envAddress("SCORE_NFT_ADDRESS");
        ScoreNFT scoreNFT = ScoreNFT(contractAddress);
        
        console.log("ScoreNFT Contract Verification");
        console.log("==============================");
        console.log("Address:", contractAddress);
        console.log("Name:", scoreNFT.name());
        console.log("Symbol:", scoreNFT.symbol());
        console.log("Total Supply:", scoreNFT.tokenIdCounter());
        console.log("Base External URL:", scoreNFT.baseExternalUrl());
        console.log("Uses IPFS Metadata:", scoreNFT.useIpfsMetadata());
    }
}

contract SetIPFSUri is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address contractAddress = vm.envAddress("SCORE_NFT_ADDRESS");
        string memory ipfsUri = vm.envString("IPFS_BASE_URI");
        
        console.log("Setting IPFS Base URI...");
        console.log("Contract:", contractAddress);
        console.log("New IPFS URI:", ipfsUri);
        
        vm.startBroadcast(deployerPrivateKey);
        
        ScoreNFT scoreNFT = ScoreNFT(contractAddress);
        scoreNFT.setIpfsBaseUri(ipfsUri);
        
        console.log("IPFS Base URI set successfully!");
        
        vm.stopBroadcast();
    }
}

contract AddMinter is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address contractAddress = vm.envAddress("SCORE_NFT_ADDRESS");
        address newMinter = vm.envAddress("NEW_MINTER_ADDRESS");
        
        console.log("Adding authorized minter...");
        console.log("Contract:", contractAddress);
        console.log("New Minter:", newMinter);
        
        vm.startBroadcast(deployerPrivateKey);
        
        ScoreNFT scoreNFT = ScoreNFT(contractAddress);
        scoreNFT.setMinter(newMinter, true);
        
        console.log("Minter added successfully!");
        
        vm.stopBroadcast();
    }
}
