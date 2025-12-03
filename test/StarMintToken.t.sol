// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../contracts/StarMintToken.sol";

contract StarMintTokenTest is Test {
    StarMintToken public token;
    address public owner;
    address public user1;
    address public user2;
    address public minter;

    function setUp() public {
        owner = address(this);
        user1 = address(0x1);
        user2 = address(0x2);
        minter = address(0x3);
        
        token = new StarMintToken(owner);
    }

    function testInitialState() public view {
        assertEq(token.name(), "StarMint");
        assertEq(token.symbol(), "STARMINT");
        assertEq(token.decimals(), 18);
        assertEq(token.totalSupply(), 0);
        assertEq(token.MAX_SUPPLY(), 1_000_000_000 * 10**18);
        assertEq(token.owner(), owner);
        assertTrue(token.authorizedMinters(owner));
    }

    function testMint() public {
        uint256 amount = 1000 * 10**18;
        token.mint(user1, amount);
        
        assertEq(token.balanceOf(user1), amount);
        assertEq(token.totalSupply(), amount);
    }

    function testMintForRewards() public {
        uint256 amount = 500 * 10**18;
        token.mintForRewards(user1, amount, "game_reward");
        
        assertEq(token.balanceOf(user1), amount);
    }

    function testMintToTreasury() public {
        uint256 amount = 10000 * 10**18;
        token.mintToTreasury(amount);
        
        assertEq(token.balanceOf(owner), amount);
    }

    function testAddMinter() public {
        assertFalse(token.authorizedMinters(minter));
        
        token.addMinter(minter);
        
        assertTrue(token.authorizedMinters(minter));
    }

    function testRemoveMinter() public {
        token.addMinter(minter);
        assertTrue(token.authorizedMinters(minter));
        
        token.removeMinter(minter);
        
        assertFalse(token.authorizedMinters(minter));
    }

    function testMinterCanMint() public {
        token.addMinter(minter);
        
        vm.prank(minter);
        token.mint(user1, 100 * 10**18);
        
        assertEq(token.balanceOf(user1), 100 * 10**18);
    }

    function testNonMinterCannotMint() public {
        vm.prank(user1);
        vm.expectRevert("Not authorized to mint");
        token.mint(user2, 100 * 10**18);
    }

    function testMaxSupplyLimit() public {
        token.mint(user1, token.MAX_SUPPLY());
        
        vm.expectRevert("Exceeds max supply");
        token.mint(user2, 1);
    }

    function testBurn() public {
        uint256 amount = 1000 * 10**18;
        token.mint(user1, amount);
        
        vm.prank(user1);
        token.burn(500 * 10**18);
        
        assertEq(token.balanceOf(user1), 500 * 10**18);
    }

    function testPause() public {
        token.pause();
        assertTrue(token.paused());
        
        vm.expectRevert();
        token.mint(user1, 100 * 10**18);
    }

    function testUnpause() public {
        token.pause();
        token.unpause();
        
        assertFalse(token.paused());
        token.mint(user1, 100 * 10**18);
        assertEq(token.balanceOf(user1), 100 * 10**18);
    }

    function testTransfer() public {
        uint256 amount = 1000 * 10**18;
        token.mint(user1, amount);
        
        vm.prank(user1);
        token.transfer(user2, 400 * 10**18);
        
        assertEq(token.balanceOf(user1), 600 * 10**18);
        assertEq(token.balanceOf(user2), 400 * 10**18);
    }

    function testApproveAndTransferFrom() public {
        uint256 amount = 1000 * 10**18;
        token.mint(user1, amount);
        
        vm.prank(user1);
        token.approve(user2, 500 * 10**18);
        
        vm.prank(user2);
        token.transferFrom(user1, user2, 500 * 10**18);
        
        assertEq(token.balanceOf(user1), 500 * 10**18);
        assertEq(token.balanceOf(user2), 500 * 10**18);
    }
}
