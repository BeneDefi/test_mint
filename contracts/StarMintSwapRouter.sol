// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface ISwapRouter {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256 amountOut);
}

interface IWETH {
    function deposit() external payable;
    function withdraw(uint256) external;
    function approve(address spender, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

interface IPriceFeed {
    function getLatestPrice() external view returns (int256);
}

contract StarMintSwapRouter is Ownable, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    address public immutable WETH;
    address public immutable USDC;
    address public starMintToken;
    address public immutable uniswapRouter;
    address public treasury;
    
    uint256 public constant FLAT_FEE_USD = 10; // $0.10 in cents (10 cents)
    uint256 public constant PERCENT_FEE_BPS = 10; // 0.1% = 10 basis points
    uint256 public constant FEE_THRESHOLD_USD = 50000; // $500 in cents (50000 cents)
    uint256 public constant BPS_DENOMINATOR = 10000;
    
    uint24 public uniswapPoolFee = 500; // 0.05% Uniswap pool fee tier
    
    uint256 public starMintReserveETH;
    uint256 public starMintReserveUSDC;
    uint256 public starMintReserveToken;
    
    uint256 public ethPriceUSD = 350000; // $3500 in cents, can be updated by oracle
    
    bool public starMintLaunched;
    
    event SwapExecuted(
        address indexed user,
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        uint256 usdNotional,
        uint256 feeAmount,
        string feeType
    );
    
    event StarMintLaunched(address tokenAddress);
    event LiquidityAdded(address token, uint256 amount);
    event LiquidityRemoved(address token, uint256 amount);
    event PriceUpdated(uint256 newEthPriceUSD);
    event PoolFeeUpdated(uint24 newFee);
    
    constructor(
        address _weth,
        address _usdc,
        address _uniswapRouter,
        address _treasury,
        address _initialOwner
    ) Ownable(_initialOwner) {
        require(_weth != address(0), "Invalid WETH");
        require(_usdc != address(0), "Invalid USDC");
        require(_uniswapRouter != address(0), "Invalid router");
        require(_treasury != address(0), "Invalid treasury");
        
        WETH = _weth;
        USDC = _usdc;
        uniswapRouter = _uniswapRouter;
        treasury = _treasury;
    }
    
    function setStarMintToken(address _token) external onlyOwner {
        require(_token != address(0), "Invalid token");
        require(!starMintLaunched, "Already launched");
        starMintToken = _token;
        starMintLaunched = true;
        emit StarMintLaunched(_token);
    }
    
    function setTreasury(address _treasury) external onlyOwner {
        require(_treasury != address(0), "Invalid treasury");
        treasury = _treasury;
    }
    
    function setPoolFee(uint24 _fee) external onlyOwner {
        require(_fee == 100 || _fee == 500 || _fee == 3000 || _fee == 10000, "Invalid fee tier");
        uniswapPoolFee = _fee;
        emit PoolFeeUpdated(_fee);
    }
    
    function updateEthPrice(uint256 _priceInCents) external onlyOwner {
        require(_priceInCents > 0, "Invalid price");
        ethPriceUSD = _priceInCents;
        emit PriceUpdated(_priceInCents);
    }
    
    function calculateFee(uint256 usdNotionalCents) public pure returns (uint256 fee, string memory feeType) {
        if (usdNotionalCents < FEE_THRESHOLD_USD) {
            return (FLAT_FEE_USD, "flat");
        } else {
            return ((usdNotionalCents * PERCENT_FEE_BPS) / BPS_DENOMINATOR, "percent");
        }
    }
    
    function getAmountInUSD(address token, uint256 amount) public view returns (uint256 usdCents) {
        if (token == WETH || token == address(0)) {
            return (amount * ethPriceUSD) / 1e18;
        } else if (token == USDC) {
            return amount / 1e4; // USDC has 6 decimals, convert to cents
        } else if (token == starMintToken && starMintLaunched) {
            return getStarMintPriceUSD(amount);
        }
        return 0;
    }
    
    function getStarMintPriceUSD(uint256 amount) public view returns (uint256) {
        if (!starMintLaunched || starMintReserveToken == 0) return 0;
        uint256 ethValue = (amount * starMintReserveETH) / starMintReserveToken;
        return (ethValue * ethPriceUSD) / 1e18;
    }
    
    function swapETHForUSDC(uint256 minAmountOut) external payable nonReentrant whenNotPaused returns (uint256 amountOut) {
        require(msg.value > 0, "No ETH sent");
        
        uint256 usdNotional = getAmountInUSD(address(0), msg.value);
        (uint256 feeAmountCents, string memory feeType) = calculateFee(usdNotional);
        
        uint256 feeInETH = (feeAmountCents * 1e18) / ethPriceUSD;
        require(msg.value > feeInETH, "Amount too small for fee");
        uint256 amountToSwap = msg.value - feeInETH;
        
        IWETH(WETH).deposit{value: amountToSwap}();
        IERC20(WETH).approve(uniswapRouter, amountToSwap);
        
        ISwapRouter.ExactInputSingleParams memory params = ISwapRouter.ExactInputSingleParams({
            tokenIn: WETH,
            tokenOut: USDC,
            fee: uniswapPoolFee,
            recipient: msg.sender,
            amountIn: amountToSwap,
            amountOutMinimum: minAmountOut,
            sqrtPriceLimitX96: 0
        });
        
        amountOut = ISwapRouter(uniswapRouter).exactInputSingle(params);
        
        if (feeInETH > 0) {
            (bool sent,) = treasury.call{value: feeInETH}("");
            require(sent, "Fee transfer failed");
        }
        
        emit SwapExecuted(msg.sender, address(0), USDC, msg.value, amountOut, usdNotional, feeAmountCents, feeType);
    }
    
    function swapUSDCForETH(uint256 amountIn, uint256 minAmountOut) external nonReentrant whenNotPaused returns (uint256 amountOut) {
        require(amountIn > 0, "No USDC sent");
        
        IERC20(USDC).safeTransferFrom(msg.sender, address(this), amountIn);
        
        uint256 usdNotional = getAmountInUSD(USDC, amountIn);
        (uint256 feeAmountCents, string memory feeType) = calculateFee(usdNotional);
        
        uint256 feeInUSDC = feeAmountCents * 1e4; // Convert cents to USDC (6 decimals)
        require(amountIn > feeInUSDC, "Amount too small for fee");
        uint256 amountToSwap = amountIn - feeInUSDC;
        
        IERC20(USDC).approve(uniswapRouter, amountToSwap);
        
        ISwapRouter.ExactInputSingleParams memory params = ISwapRouter.ExactInputSingleParams({
            tokenIn: USDC,
            tokenOut: WETH,
            fee: uniswapPoolFee,
            recipient: address(this),
            amountIn: amountToSwap,
            amountOutMinimum: minAmountOut,
            sqrtPriceLimitX96: 0
        });
        
        amountOut = ISwapRouter(uniswapRouter).exactInputSingle(params);
        
        IWETH(WETH).withdraw(amountOut);
        (bool sent,) = msg.sender.call{value: amountOut}("");
        require(sent, "ETH transfer failed");
        
        if (feeInUSDC > 0) {
            IERC20(USDC).safeTransfer(treasury, feeInUSDC);
        }
        
        emit SwapExecuted(msg.sender, USDC, address(0), amountIn, amountOut, usdNotional, feeAmountCents, feeType);
    }
    
    function swapETHForStarMint(uint256 minAmountOut) external payable nonReentrant whenNotPaused returns (uint256 amountOut) {
        require(starMintLaunched, "StarMint not launched");
        require(msg.value > 0, "No ETH sent");
        require(starMintReserveETH > 0 && starMintReserveToken > 0, "No liquidity");
        
        uint256 usdNotional = getAmountInUSD(address(0), msg.value);
        (uint256 feeAmountCents, string memory feeType) = calculateFee(usdNotional);
        
        uint256 feeInETH = (feeAmountCents * 1e18) / ethPriceUSD;
        require(msg.value > feeInETH, "Amount too small for fee");
        uint256 amountToSwap = msg.value - feeInETH;
        
        amountOut = getAmountOut(amountToSwap, starMintReserveETH, starMintReserveToken);
        require(amountOut >= minAmountOut, "Slippage too high");
        require(amountOut <= starMintReserveToken, "Insufficient liquidity");
        
        starMintReserveETH += amountToSwap;
        starMintReserveToken -= amountOut;
        
        IERC20(starMintToken).safeTransfer(msg.sender, amountOut);
        
        if (feeInETH > 0) {
            (bool sent,) = treasury.call{value: feeInETH}("");
            require(sent, "Fee transfer failed");
        }
        
        emit SwapExecuted(msg.sender, address(0), starMintToken, msg.value, amountOut, usdNotional, feeAmountCents, feeType);
    }
    
    function swapStarMintForETH(uint256 amountIn, uint256 minAmountOut) external nonReentrant whenNotPaused returns (uint256 amountOut) {
        require(starMintLaunched, "StarMint not launched");
        require(amountIn > 0, "No tokens sent");
        require(starMintReserveETH > 0 && starMintReserveToken > 0, "No liquidity");
        
        IERC20(starMintToken).safeTransferFrom(msg.sender, address(this), amountIn);
        
        uint256 usdNotional = getAmountInUSD(starMintToken, amountIn);
        (uint256 feeAmountCents, string memory feeType) = calculateFee(usdNotional);
        
        amountOut = getAmountOut(amountIn, starMintReserveToken, starMintReserveETH);
        
        uint256 feeInETH = (feeAmountCents * 1e18) / ethPriceUSD;
        require(amountOut > feeInETH, "Amount too small for fee");
        uint256 amountAfterFee = amountOut - feeInETH;
        require(amountAfterFee >= minAmountOut, "Slippage too high");
        
        starMintReserveToken += amountIn;
        starMintReserveETH -= amountOut;
        
        (bool sent,) = msg.sender.call{value: amountAfterFee}("");
        require(sent, "ETH transfer failed");
        
        if (feeInETH > 0) {
            (bool feeSent,) = treasury.call{value: feeInETH}("");
            require(feeSent, "Fee transfer failed");
        }
        
        emit SwapExecuted(msg.sender, starMintToken, address(0), amountIn, amountAfterFee, usdNotional, feeAmountCents, feeType);
    }
    
    function swapUSDCForStarMint(uint256 amountIn, uint256 minAmountOut) external nonReentrant whenNotPaused returns (uint256 amountOut) {
        require(starMintLaunched, "StarMint not launched");
        require(amountIn > 0, "No USDC sent");
        require(starMintReserveUSDC > 0 && starMintReserveToken > 0, "No liquidity");
        
        IERC20(USDC).safeTransferFrom(msg.sender, address(this), amountIn);
        
        uint256 usdNotional = getAmountInUSD(USDC, amountIn);
        (uint256 feeAmountCents, string memory feeType) = calculateFee(usdNotional);
        
        uint256 feeInUSDC = feeAmountCents * 1e4;
        require(amountIn > feeInUSDC, "Amount too small for fee");
        uint256 amountToSwap = amountIn - feeInUSDC;
        
        amountOut = getAmountOut(amountToSwap, starMintReserveUSDC, starMintReserveToken);
        require(amountOut >= minAmountOut, "Slippage too high");
        require(amountOut <= starMintReserveToken, "Insufficient liquidity");
        
        starMintReserveUSDC += amountToSwap;
        starMintReserveToken -= amountOut;
        
        IERC20(starMintToken).safeTransfer(msg.sender, amountOut);
        
        if (feeInUSDC > 0) {
            IERC20(USDC).safeTransfer(treasury, feeInUSDC);
        }
        
        emit SwapExecuted(msg.sender, USDC, starMintToken, amountIn, amountOut, usdNotional, feeAmountCents, feeType);
    }
    
    function swapStarMintForUSDC(uint256 amountIn, uint256 minAmountOut) external nonReentrant whenNotPaused returns (uint256 amountOut) {
        require(starMintLaunched, "StarMint not launched");
        require(amountIn > 0, "No tokens sent");
        require(starMintReserveUSDC > 0 && starMintReserveToken > 0, "No liquidity");
        
        IERC20(starMintToken).safeTransferFrom(msg.sender, address(this), amountIn);
        
        uint256 usdNotional = getAmountInUSD(starMintToken, amountIn);
        (uint256 feeAmountCents, string memory feeType) = calculateFee(usdNotional);
        
        amountOut = getAmountOut(amountIn, starMintReserveToken, starMintReserveUSDC);
        
        uint256 feeInUSDC = feeAmountCents * 1e4;
        require(amountOut > feeInUSDC, "Amount too small for fee");
        uint256 amountAfterFee = amountOut - feeInUSDC;
        require(amountAfterFee >= minAmountOut, "Slippage too high");
        
        starMintReserveToken += amountIn;
        starMintReserveUSDC -= amountOut;
        
        IERC20(USDC).safeTransfer(msg.sender, amountAfterFee);
        
        if (feeInUSDC > 0) {
            IERC20(USDC).safeTransfer(treasury, feeInUSDC);
        }
        
        emit SwapExecuted(msg.sender, starMintToken, USDC, amountIn, amountAfterFee, usdNotional, feeAmountCents, feeType);
    }
    
    function getAmountOut(uint256 amountIn, uint256 reserveIn, uint256 reserveOut) public pure returns (uint256) {
        require(amountIn > 0, "Insufficient input");
        require(reserveIn > 0 && reserveOut > 0, "Insufficient liquidity");
        
        uint256 amountInWithFee = amountIn * 997; // 0.3% AMM fee
        uint256 numerator = amountInWithFee * reserveOut;
        uint256 denominator = (reserveIn * 1000) + amountInWithFee;
        return numerator / denominator;
    }
    
    function getQuote(
        address tokenIn,
        address tokenOut,
        uint256 amountIn
    ) external view returns (uint256 amountOut, uint256 feeAmount, string memory feeType) {
        uint256 usdNotional = getAmountInUSD(tokenIn, amountIn);
        (feeAmount, feeType) = calculateFee(usdNotional);
        
        if ((tokenIn == address(0) || tokenIn == WETH) && tokenOut == starMintToken) {
            uint256 feeInETH = (feeAmount * 1e18) / ethPriceUSD;
            if (amountIn <= feeInETH) return (0, feeAmount, feeType);
            amountOut = getAmountOut(amountIn - feeInETH, starMintReserveETH, starMintReserveToken);
        } else if (tokenIn == starMintToken && (tokenOut == address(0) || tokenOut == WETH)) {
            uint256 grossOut = getAmountOut(amountIn, starMintReserveToken, starMintReserveETH);
            uint256 feeInETH = (feeAmount * 1e18) / ethPriceUSD;
            amountOut = grossOut > feeInETH ? grossOut - feeInETH : 0;
        } else if (tokenIn == USDC && tokenOut == starMintToken) {
            uint256 feeInUSDC = feeAmount * 1e4;
            if (amountIn <= feeInUSDC) return (0, feeAmount, feeType);
            amountOut = getAmountOut(amountIn - feeInUSDC, starMintReserveUSDC, starMintReserveToken);
        } else if (tokenIn == starMintToken && tokenOut == USDC) {
            uint256 grossOut = getAmountOut(amountIn, starMintReserveToken, starMintReserveUSDC);
            uint256 feeInUSDC = feeAmount * 1e4;
            amountOut = grossOut > feeInUSDC ? grossOut - feeInUSDC : 0;
        }
    }
    
    function addLiquidityETH(uint256 starMintAmount) external payable onlyOwner {
        require(starMintLaunched, "StarMint not launched");
        require(msg.value > 0 && starMintAmount > 0, "Invalid amounts");
        
        IERC20(starMintToken).safeTransferFrom(msg.sender, address(this), starMintAmount);
        
        starMintReserveETH += msg.value;
        starMintReserveToken += starMintAmount;
        
        emit LiquidityAdded(address(0), msg.value);
        emit LiquidityAdded(starMintToken, starMintAmount);
    }
    
    function addLiquidityUSDC(uint256 usdcAmount, uint256 starMintAmount) external onlyOwner {
        require(starMintLaunched, "StarMint not launched");
        require(usdcAmount > 0 && starMintAmount > 0, "Invalid amounts");
        
        IERC20(USDC).safeTransferFrom(msg.sender, address(this), usdcAmount);
        IERC20(starMintToken).safeTransferFrom(msg.sender, address(this), starMintAmount);
        
        starMintReserveUSDC += usdcAmount;
        starMintReserveToken += starMintAmount;
        
        emit LiquidityAdded(USDC, usdcAmount);
        emit LiquidityAdded(starMintToken, starMintAmount);
    }
    
    function removeLiquidityETH(uint256 ethAmount, uint256 starMintAmount) external onlyOwner {
        require(ethAmount <= starMintReserveETH, "Insufficient ETH");
        require(starMintAmount <= starMintReserveToken, "Insufficient tokens");
        
        starMintReserveETH -= ethAmount;
        starMintReserveToken -= starMintAmount;
        
        (bool sent,) = msg.sender.call{value: ethAmount}("");
        require(sent, "ETH transfer failed");
        IERC20(starMintToken).safeTransfer(msg.sender, starMintAmount);
        
        emit LiquidityRemoved(address(0), ethAmount);
        emit LiquidityRemoved(starMintToken, starMintAmount);
    }
    
    function removeLiquidityUSDC(uint256 usdcAmount, uint256 starMintAmount) external onlyOwner {
        require(usdcAmount <= starMintReserveUSDC, "Insufficient USDC");
        require(starMintAmount <= starMintReserveToken, "Insufficient tokens");
        
        starMintReserveUSDC -= usdcAmount;
        starMintReserveToken -= starMintAmount;
        
        IERC20(USDC).safeTransfer(msg.sender, usdcAmount);
        IERC20(starMintToken).safeTransfer(msg.sender, starMintAmount);
        
        emit LiquidityRemoved(USDC, usdcAmount);
        emit LiquidityRemoved(starMintToken, starMintAmount);
    }
    
    function pause() external onlyOwner {
        _pause();
    }
    
    function unpause() external onlyOwner {
        _unpause();
    }
    
    function emergencyWithdraw(address token) external onlyOwner {
        if (token == address(0)) {
            uint256 balance = address(this).balance;
            (bool sent,) = msg.sender.call{value: balance}("");
            require(sent, "ETH transfer failed");
        } else {
            uint256 balance = IERC20(token).balanceOf(address(this));
            IERC20(token).safeTransfer(msg.sender, balance);
        }
    }
    
    receive() external payable {}
}
