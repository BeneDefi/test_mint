// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Strings.sol";
import "@openzeppelin/contracts/utils/Base64.sol";

contract ScoreNFT is ERC721, ERC721Enumerable, Ownable {
    using Strings for uint256;
    using Strings for address;
    
    uint256 public tokenIdCounter;
    string public baseExternalUrl;
    string public ipfsBaseUri;
    bool public useIpfsMetadata;
    
    struct ScoreData {
        uint256 score;
        uint256 level;
        uint256 enemiesDefeated;
        uint256 timestamp;
        address player;
        bytes32 screenshotHash;
        string rarity;
    }
    
    mapping(uint256 => ScoreData) public scores;
    mapping(address => bool) public authorizedMinters;
    
    event ScoreMinted(
        uint256 indexed tokenId,
        address indexed player,
        uint256 score,
        uint256 level,
        uint256 enemiesDefeated,
        string rarity
    );
    
    event MinterUpdated(address indexed minter, bool authorized);
    event BaseUriUpdated(string newUri, bool useIpfs);
    
    modifier onlyMinter() {
        require(authorizedMinters[msg.sender] || msg.sender == owner(), "Not authorized to mint");
        _;
    }
    
    constructor(string memory _baseExternalUrl) ERC721("STARMINT High Score", "STARMINT") Ownable(msg.sender) {
        baseExternalUrl = _baseExternalUrl;
        authorizedMinters[msg.sender] = true;
    }
    
    function setMinter(address minter, bool authorized) external onlyOwner {
        authorizedMinters[minter] = authorized;
        emit MinterUpdated(minter, authorized);
    }
    
    function setBaseExternalUrl(string memory _url) external onlyOwner {
        baseExternalUrl = _url;
    }
    
    function setIpfsBaseUri(string memory _uri) external onlyOwner {
        ipfsBaseUri = _uri;
        useIpfsMetadata = bytes(_uri).length > 0;
        emit BaseUriUpdated(_uri, useIpfsMetadata);
    }
    
    function mintScore(
        address to,
        uint256 score,
        uint256 level,
        uint256 enemiesDefeated,
        bytes32 screenshotHash
    ) external onlyMinter returns (uint256) {
        uint256 tokenId = tokenIdCounter++;
        _safeMint(to, tokenId);
        
        string memory rarity = _calculateRarity(score);
        
        scores[tokenId] = ScoreData({
            score: score,
            level: level,
            enemiesDefeated: enemiesDefeated,
            timestamp: block.timestamp,
            player: to,
            screenshotHash: screenshotHash,
            rarity: rarity
        });
        
        emit ScoreMinted(tokenId, to, score, level, enemiesDefeated, rarity);
        return tokenId;
    }
    
    function getScoreData(uint256 tokenId) external view returns (ScoreData memory) {
        _requireOwned(tokenId);
        return scores[tokenId];
    }
    
    function _calculateRarity(uint256 score) internal pure returns (string memory) {
        if (score >= 500000) return "Legendary";
        if (score >= 200000) return "Epic";
        if (score >= 100000) return "Rare";
        if (score >= 50000) return "Uncommon";
        return "Common";
    }
    
    function _getRarityColor(string memory rarity) internal pure returns (string memory) {
        bytes32 rarityHash = keccak256(bytes(rarity));
        if (rarityHash == keccak256(bytes("Legendary"))) return "#FFD700";
        if (rarityHash == keccak256(bytes("Epic"))) return "#A855F7";
        if (rarityHash == keccak256(bytes("Rare"))) return "#3B82F6";
        if (rarityHash == keccak256(bytes("Uncommon"))) return "#22C55E";
        return "#9CA3AF";
    }
    
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        
        if (useIpfsMetadata && bytes(ipfsBaseUri).length > 0) {
            return string(abi.encodePacked(ipfsBaseUri, tokenId.toString(), ".json"));
        }
        
        return _generateOnChainMetadata(tokenId);
    }
    
    function _generateOnChainMetadata(uint256 tokenId) internal view returns (string memory) {
        ScoreData memory data = scores[tokenId];
        string memory svg = _generateSVG(tokenId, data);
        
        string memory json = string(abi.encodePacked(
            '{"name":"Space Shooter High Score #',
            tokenId.toString(),
            '","description":"Proof of your epic run in the STARMINT Space Shooter mini app. Score: ',
            data.score.toString(),
            ' points. Achieved on ',
            _formatTimestamp(data.timestamp),
            '. Part of the Base ecosystem.",',
            '"image":"data:image/svg+xml;base64,',
            Base64.encode(bytes(svg)),
            '","external_url":"',
            baseExternalUrl,
            '/score/',
            tokenId.toString(),
            '","background_color":"000000",',
            _generateAttributes(data),
            '}'
        ));
        
        return string(abi.encodePacked(
            "data:application/json;base64,",
            Base64.encode(bytes(json))
        ));
    }
    
    function _generateSVG(uint256 tokenId, ScoreData memory data) internal view returns (string memory) {
        string memory rarityColor = _getRarityColor(data.rarity);
        
        return string(abi.encodePacked(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">',
            '<defs>',
            '<linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">',
            '<stop offset="0%" style="stop-color:#0a0a1a"/>',
            '<stop offset="50%" style="stop-color:#1a1a3a"/>',
            '<stop offset="100%" style="stop-color:#0a0a2a"/>',
            '</linearGradient>',
            '<radialGradient id="glow" cx="50%" cy="30%" r="50%">',
            '<stop offset="0%" style="stop-color:',
            rarityColor,
            ';stop-opacity:0.3"/>',
            '<stop offset="100%" style="stop-color:transparent"/>',
            '</radialGradient>',
            '</defs>',
            '<rect width="400" height="400" fill="url(#bg)"/>',
            '<rect width="400" height="400" fill="url(#glow)"/>',
            _generateStars(),
            _generateScoreText(tokenId, data, rarityColor),
            '</svg>'
        ));
    }
    
    function _generateStars() internal pure returns (string memory) {
        return string(abi.encodePacked(
            '<circle cx="50" cy="60" r="1" fill="white" opacity="0.8"/>',
            '<circle cx="120" cy="40" r="1.5" fill="white" opacity="0.6"/>',
            '<circle cx="200" cy="80" r="1" fill="white" opacity="0.9"/>',
            '<circle cx="280" cy="30" r="2" fill="white" opacity="0.7"/>',
            '<circle cx="350" cy="70" r="1" fill="white" opacity="0.8"/>',
            '<circle cx="80" cy="150" r="1.5" fill="white" opacity="0.5"/>',
            '<circle cx="320" cy="120" r="1" fill="white" opacity="0.9"/>',
            '<circle cx="180" cy="350" r="1.5" fill="white" opacity="0.6"/>',
            '<circle cx="60" cy="300" r="1" fill="white" opacity="0.7"/>',
            '<circle cx="340" cy="280" r="2" fill="white" opacity="0.8"/>'
        ));
    }
    
    function _generateScoreText(uint256 tokenId, ScoreData memory data, string memory rarityColor) internal pure returns (string memory) {
        return string(abi.encodePacked(
            '<text x="200" y="60" font-family="monospace" font-size="14" fill="',
            rarityColor,
            '" text-anchor="middle" font-weight="bold">STARMINT</text>',
            '<text x="200" y="85" font-family="monospace" font-size="10" fill="#888" text-anchor="middle">HIGH SCORE ACHIEVEMENT</text>',
            '<text x="200" y="150" font-family="monospace" font-size="48" fill="white" text-anchor="middle" font-weight="bold">',
            _formatNumber(data.score),
            '</text>',
            '<text x="200" y="180" font-family="monospace" font-size="12" fill="#888" text-anchor="middle">POINTS</text>',
            '<rect x="50" y="210" width="300" height="1" fill="#333"/>',
            '<text x="80" y="250" font-family="monospace" font-size="11" fill="#aaa">Level:</text>',
            '<text x="320" y="250" font-family="monospace" font-size="11" fill="white" text-anchor="end">',
            data.level.toString(),
            '</text>',
            '<text x="80" y="275" font-family="monospace" font-size="11" fill="#aaa">Enemies:</text>',
            '<text x="320" y="275" font-family="monospace" font-size="11" fill="white" text-anchor="end">',
            data.enemiesDefeated.toString(),
            '</text>',
            '<text x="80" y="300" font-family="monospace" font-size="11" fill="#aaa">Rarity:</text>',
            '<text x="320" y="300" font-family="monospace" font-size="11" fill="',
            rarityColor,
            '" text-anchor="end" font-weight="bold">',
            data.rarity,
            '</text>',
            '<text x="200" y="340" font-family="monospace" font-size="10" fill="#666" text-anchor="middle">Token #',
            tokenId.toString(),
            '</text>',
            '<text x="200" y="370" font-family="monospace" font-size="8" fill="#444" text-anchor="middle">BASE NETWORK</text>'
        ));
    }
    
    function _generateAttributes(ScoreData memory data) internal pure returns (string memory) {
        return string(abi.encodePacked(
            '"attributes":[',
            '{"trait_type":"Score","value":',
            data.score.toString(),
            ',"display_type":"number"},',
            '{"trait_type":"Date Achieved","value":',
            data.timestamp.toString(),
            ',"display_type":"date"},',
            '{"trait_type":"Level Reached","value":',
            data.level.toString(),
            '},',
            '{"trait_type":"Enemies Defeated","value":',
            data.enemiesDefeated.toString(),
            '},',
            '{"trait_type":"Screenshot Hash","value":"',
            _bytes32ToHexString(data.screenshotHash),
            '"},',
            '{"trait_type":"Rarity","value":"',
            data.rarity,
            '"},',
            '{"trait_type":"Player","value":"',
            Strings.toHexString(uint160(data.player), 20),
            '"}]'
        ));
    }
    
    function _formatTimestamp(uint256 timestamp) internal pure returns (string memory) {
        return timestamp.toString();
    }
    
    function _formatNumber(uint256 num) internal pure returns (string memory) {
        if (num >= 1000000) {
            return string(abi.encodePacked((num / 1000000).toString(), ".", ((num % 1000000) / 100000).toString(), "M"));
        }
        if (num >= 1000) {
            return string(abi.encodePacked((num / 1000).toString(), ".", ((num % 1000) / 100).toString(), "K"));
        }
        return num.toString();
    }
    
    function _bytes32ToHexString(bytes32 data) internal pure returns (string memory) {
        bytes memory alphabet = "0123456789abcdef";
        bytes memory str = new bytes(66);
        str[0] = "0";
        str[1] = "x";
        for (uint256 i = 0; i < 32; i++) {
            str[2 + i * 2] = alphabet[uint8(data[i] >> 4)];
            str[3 + i * 2] = alphabet[uint8(data[i] & 0x0f)];
        }
        return string(str);
    }
    
    function getPlayerScores(address player) external view returns (uint256[] memory) {
        uint256 balance = balanceOf(player);
        uint256[] memory tokenIds = new uint256[](balance);
        for (uint256 i = 0; i < balance; i++) {
            tokenIds[i] = tokenOfOwnerByIndex(player, i);
        }
        return tokenIds;
    }
    
    function getLeaderboard(uint256 limit) external view returns (
        uint256[] memory tokenIds,
        uint256[] memory topScores,
        address[] memory players
    ) {
        uint256 total = tokenIdCounter;
        uint256 count = limit > total ? total : limit;
        
        tokenIds = new uint256[](count);
        topScores = new uint256[](count);
        players = new address[](count);
        
        uint256[] memory allTokenIds = new uint256[](total);
        uint256[] memory allScores = new uint256[](total);
        
        for (uint256 i = 0; i < total; i++) {
            allTokenIds[i] = i;
            allScores[i] = scores[i].score;
        }
        
        for (uint256 i = 0; i < count; i++) {
            uint256 maxIdx = i;
            for (uint256 j = i + 1; j < total; j++) {
                if (allScores[j] > allScores[maxIdx]) {
                    maxIdx = j;
                }
            }
            if (maxIdx != i) {
                (allTokenIds[i], allTokenIds[maxIdx]) = (allTokenIds[maxIdx], allTokenIds[i]);
                (allScores[i], allScores[maxIdx]) = (allScores[maxIdx], allScores[i]);
            }
            tokenIds[i] = allTokenIds[i];
            topScores[i] = allScores[i];
            players[i] = scores[allTokenIds[i]].player;
        }
        
        return (tokenIds, topScores, players);
    }
    
    function supportsInterface(bytes4 interfaceId) public view override(ERC721, ERC721Enumerable) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
    
    function _update(address to, uint256 tokenId, address auth) internal override(ERC721, ERC721Enumerable) returns (address) {
        return super._update(to, tokenId, auth);
    }
    
    function _increaseBalance(address account, uint128 value) internal override(ERC721, ERC721Enumerable) {
        super._increaseBalance(account, value);
    }
}
