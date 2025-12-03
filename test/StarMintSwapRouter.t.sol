// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../contracts/StarMintSwapRouter.sol";
import "../contracts/StarMintToken.sol";

contract MockWETH {
    mapping(address => uint256) public balanceOf;
    
    function deposit() external payable {
        balanceOf[msg.sender] += msg.value;
    }
    
    function withdraw(uint256 amount) external {
        require(balanceOf[msg.sender] >= amount, "Insufficient balance");
        balanceOf[msg.sender] -= amount;
        payable(msg.sender).transfer(amount);
    }
    
    function approve(address, uint256) external pure returns (bool) {
        return true;
    }
    
    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "Insufficient balance");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }
    
    receive() external payable {
        balanceOf[msg.sender] += msg.value;
    }
}

contract MockUSDC {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    
    function decimals() external pure returns (uint8) {
        return 6;
    }
    
    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }
    
    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }
    
    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "Insufficient balance");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }
    
    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(balanceOf[from] >= amount, "Insufficient balance");
        require(allowance[from][msg.sender] >= amount, "Insufficient allowance");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        allowance[from][msg.sender] -= amount;
        return true;
    }
}

contract StarMintSwapRouterTest is Test {
    StarMintSwapRouter public router;
    StarMintToken public token;
    MockWETH public weth;
    MockUSDC public usdc;
    
    address public owner;
    address public treasury;
    address public user1;
    
    uint256 constant INITIAL_ETH_LIQUIDITY = 10 ether;
    uint256 constant INITIAL_TOKEN_LIQUIDITY = 100_000 * 10**18;
    uint256 constant INITIAL_USDC_LIQUIDITY = 35000 * 10**6;

    function setUp() public {
        owner = address(this);
        treasury = address(0x100);
        user1 = address(0x1);
        
        weth = new MockWETH();
        usdc = new MockUSDC();
        
        router = new StarMintSwapRouter(
            address(weth),
            address(usdc),
            address(0x2626664c2603336E57B271c5C0b26F421741e481),
            treasury,
            owner
        );
        
        token = new StarMintToken(owner);
        
        router.setStarMintToken(address(token));
        
        token.mint(owner, INITIAL_TOKEN_LIQUIDITY * 2);
        token.approve(address(router), INITIAL_TOKEN_LIQUIDITY * 2);
        
        router.addLiquidityETH{value: INITIAL_ETH_LIQUIDITY}(INITIAL_TOKEN_LIQUIDITY);
        
        vm.deal(user1, 100 ether);
    }

    function testInitialState() public view {
        assertEq(router.WETH(), address(weth));
        assertEq(router.USDC(), address(usdc));
        assertEq(router.treasury(), treasury);
        assertEq(router.starMintToken(), address(token));
        assertTrue(router.starMintLaunched());
    }

    function testCalculateFeeFlat() public view {
        (uint256 fee, string memory feeType) = router.calculateFee(100); // $1
        assertEq(fee, 10); // $0.10
        assertEq(keccak256(bytes(feeType)), keccak256(bytes("flat")));
    }

    function testCalculateFeePercent() public view {
        (uint256 fee, string memory feeType) = router.calculateFee(100000); // $1000
        assertEq(fee, 100); // 0.1% of $1000 = $1
        assertEq(keccak256(bytes(feeType)), keccak256(bytes("percent")));
    }

    function testCalculateFeeThreshold() public view {
        (uint256 fee1,) = router.calculateFee(49999); // Just under $500
        assertEq(fee1, 10); // Flat fee
        
        (uint256 fee2,) = router.calculateFee(50000); // Exactly $500
        assertEq(fee2, 50); // 0.1% = $0.50
    }

    function testGetAmountOut() public view {
        uint256 amountIn = 1 ether;
        uint256 amountOut = router.getAmountOut(amountIn, INITIAL_ETH_LIQUIDITY, INITIAL_TOKEN_LIQUIDITY);
        
        assertTrue(amountOut > 0);
        assertTrue(amountOut < INITIAL_TOKEN_LIQUIDITY);
    }

    function testSwapETHForStarMint() public {
        uint256 swapAmount = 0.1 ether;
        uint256 minOut = 1;
        
        uint256 initialBalance = token.balanceOf(user1);
        uint256 initialTreasuryBalance = treasury.balance;
        
        vm.prank(user1);
        uint256 amountOut = router.swapETHForStarMint{value: swapAmount}(minOut);
        
        assertTrue(amountOut > 0);
        assertEq(token.balanceOf(user1), initialBalance + amountOut);
        assertTrue(treasury.balance > initialTreasuryBalance);
    }

    function testSwapStarMintForETH() public {
        token.mint(user1, 1000 * 10**18);
        
        vm.startPrank(user1);
        token.approve(address(router), 1000 * 10**18);
        
        uint256 initialETH = user1.balance;
        
        uint256 amountOut = router.swapStarMintForETH(1000 * 10**18, 1);
        vm.stopPrank();
        
        assertTrue(amountOut > 0);
        assertTrue(user1.balance > initialETH);
    }

    function testLiquidityManagement() public {
        uint256 initialETH = router.starMintReserveETH();
        uint256 initialToken = router.starMintReserveToken();
        
        token.mint(owner, 10000 * 10**18);
        token.approve(address(router), 10000 * 10**18);
        router.addLiquidityETH{value: 1 ether}(10000 * 10**18);
        
        assertEq(router.starMintReserveETH(), initialETH + 1 ether);
        assertEq(router.starMintReserveToken(), initialToken + 10000 * 10**18);
    }

    function testPauseSwaps() public {
        router.pause();
        
        vm.prank(user1);
        vm.expectRevert();
        router.swapETHForStarMint{value: 0.1 ether}(1);
    }

    function testUnpauseSwaps() public {
        router.pause();
        router.unpause();
        
        vm.prank(user1);
        uint256 amountOut = router.swapETHForStarMint{value: 0.1 ether}(1);
        assertTrue(amountOut > 0);
    }

    function testOnlyOwnerCanSetToken() public {
        StarMintSwapRouter newRouter = new StarMintSwapRouter(
            address(weth),
            address(usdc),
            address(0x2626664c2603336E57B271c5C0b26F421741e481),
            treasury,
            owner
        );
        
        vm.prank(user1);
        vm.expectRevert();
        newRouter.setStarMintToken(address(token));
    }

    function testCannotSetTokenTwice() public {
        vm.expectRevert("Already launched");
        router.setStarMintToken(address(token));
    }

    function testEmergencyWithdraw() public {
        uint256 routerBalance = address(router).balance;
        uint256 ownerBalanceBefore = owner.balance;
        
        router.emergencyWithdraw(address(0));
        
        assertEq(address(router).balance, 0);
    }

    function testGetQuote() public view {
        (uint256 amountOut, uint256 feeAmount, string memory feeType) = router.getQuote(
            address(0),
            address(token),
            1 ether
        );
        
        assertTrue(amountOut > 0);
        assertTrue(feeAmount > 0);
        assertTrue(bytes(feeType).length > 0);
    }

    function testSlippageProtection() public {
        uint256 swapAmount = 0.1 ether;
        
        (uint256 expectedOut,,) = router.getQuote(address(0), address(token), swapAmount);
        
        vm.prank(user1);
        vm.expectRevert("Slippage too high");
        router.swapETHForStarMint{value: swapAmount}(expectedOut * 2);
    }

    function testUpdateEthPrice() public {
        uint256 newPrice = 400000; // $4000
        router.updateEthPrice(newPrice);
        assertEq(router.ethPriceUSD(), newPrice);
    }

    function testSetTreasury() public {
        address newTreasury = address(0x999);
        router.setTreasury(newTreasury);
        assertEq(router.treasury(), newTreasury);
    }

    receive() external payable {}
}
