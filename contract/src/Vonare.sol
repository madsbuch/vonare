// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract Vonare is Ownable {
    using SafeERC20 for IERC20;

    // --- State ---

    IERC20 public immutable usdc;
    address public treasury;
    uint256 public swipeFee;
    uint256 public matcherFeePercent;
    uint256 public bufferCap;

    mapping(address => bool) public isParticipant;
    mapping(address => bool) public isMatcher;

    // matcher => participant => lead[] (queue, oldest first)
    mapping(address => mapping(address => address[])) private _buffers;

    // --- Events ---

    event Registered(address indexed participant);
    event MatcherRegistered(address indexed matcher);
    event LeadPushed(address indexed matcher, address indexed to, address indexed lead);
    event SwipedRight(address indexed matcher, address indexed to, address indexed lead);
    event SwipedLeft(address indexed matcher, address indexed to, address indexed lead);

    // --- Errors ---

    error AlreadyRegistered();
    error NotRegistered();
    error NotMatcher();
    error BufferFull();
    error BufferEmpty();
    error LeadNotRegistered();

    // --- Modifiers ---

    modifier onlyMatcher() {
        if (!isMatcher[msg.sender]) revert NotMatcher();
        _;
    }

    modifier onlyParticipant() {
        if (!isParticipant[msg.sender]) revert NotRegistered();
        _;
    }

    // --- Constructor ---

    constructor(
        address _usdc,
        address _treasury,
        uint256 _swipeFee,
        uint256 _matcherFeePercent,
        uint256 _bufferCap
    ) Ownable(msg.sender) {
        usdc = IERC20(_usdc);
        treasury = _treasury;
        swipeFee = _swipeFee;
        matcherFeePercent = _matcherFeePercent;
        bufferCap = _bufferCap;
    }

    // --- Registration ---

    function register() external {
        if (isParticipant[msg.sender]) revert AlreadyRegistered();
        isParticipant[msg.sender] = true;
        emit Registered(msg.sender);
    }

    function registerMatcher() external {
        if (isMatcher[msg.sender]) revert AlreadyRegistered();
        isMatcher[msg.sender] = true;
        emit MatcherRegistered(msg.sender);
    }

    // --- Buffer Management ---

    function pushLead(address to, address lead) external onlyMatcher {
        if (!isParticipant[to]) revert NotRegistered();
        if (!isParticipant[lead]) revert LeadNotRegistered();

        address[] storage buf = _buffers[msg.sender][to];
        if (buf.length >= bufferCap) revert BufferFull();

        buf.push(lead);
        emit LeadPushed(msg.sender, to, lead);
    }

    // --- Swiping ---

    function swipeRight(address matcher) external onlyParticipant {
        address lead = _popLead(matcher, msg.sender);

        // Split fee: matcher portion + treasury remainder
        uint256 matcherAmount = (swipeFee * matcherFeePercent) / 100;
        uint256 treasuryAmount = swipeFee - matcherAmount;

        usdc.safeTransferFrom(msg.sender, matcher, matcherAmount);
        usdc.safeTransferFrom(msg.sender, treasury, treasuryAmount);

        emit SwipedRight(matcher, msg.sender, lead);
    }

    function swipeLeft(address matcher) external onlyParticipant {
        address lead = _popLead(matcher, msg.sender);
        emit SwipedLeft(matcher, msg.sender, lead);
    }

    // --- View Functions ---

    function bufferSize(address matcher, address to) external view returns (uint256) {
        return _buffers[matcher][to].length;
    }

    function getBuffer(address matcher, address to) external view returns (address[] memory) {
        return _buffers[matcher][to];
    }

    function treasuryAddress() external view returns (address) {
        return treasury;
    }

    // --- Admin ---

    function setTreasury(address _treasury) external onlyOwner {
        treasury = _treasury;
    }

    function setSwipeFee(uint256 _swipeFee) external onlyOwner {
        swipeFee = _swipeFee;
    }

    function setMatcherFeePercent(uint256 _matcherFeePercent) external onlyOwner {
        matcherFeePercent = _matcherFeePercent;
    }

    function setBufferCap(uint256 _bufferCap) external onlyOwner {
        bufferCap = _bufferCap;
    }

    // --- Internal ---

    function _popLead(address matcher, address to) internal returns (address lead) {
        address[] storage buf = _buffers[matcher][to];
        if (buf.length == 0) revert BufferEmpty();

        // Pop from front (FIFO): take first element, shift array
        lead = buf[0];
        uint256 len = buf.length;
        for (uint256 i = 0; i < len - 1; i++) {
            buf[i] = buf[i + 1];
        }
        buf.pop();
    }
}
