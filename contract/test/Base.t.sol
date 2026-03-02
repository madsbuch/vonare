// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {Vonare} from "../src/Vonare.sol";
import {MockUSDC} from "../src/MockUSDC.sol";

/// @notice Shared setup for all Vonare test suites.
abstract contract VonareTestBase is Test {
    Vonare public vonare;
    MockUSDC public usdc;

    address owner = address(this);
    address treasury = makeAddr("treasury");

    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address carol = makeAddr("carol");
    address dave = makeAddr("dave");
    address eve = makeAddr("eve");

    address matcher1 = makeAddr("matcher1");
    address matcher2 = makeAddr("matcher2");
    address matcher3 = makeAddr("matcher3");

    uint256 constant SWIPE_FEE = 1e6; // 1 USDC
    uint256 constant MATCHER_FEE_PERCENT = 70;
    uint256 constant BUFFER_CAP = 10;

    function setUp() public virtual {
        usdc = new MockUSDC();
        vonare = new Vonare(
            address(usdc),
            treasury,
            SWIPE_FEE,
            MATCHER_FEE_PERCENT,
            BUFFER_CAP
        );
    }

    /// @dev Register a set of participants and a matcher for common test scenarios.
    function _registerParticipants() internal {
        address[5] memory participants = [alice, bob, carol, dave, eve];
        for (uint256 i = 0; i < participants.length; i++) {
            vm.prank(participants[i]);
            vonare.register();
        }
    }

    function _registerMatcher(address m) internal {
        vm.prank(m);
        vonare.registerMatcher();
    }

    /// @dev Mint USDC to `who` and approve vonare to spend it.
    function _fundAndApprove(address who, uint256 amount) internal {
        usdc.mint(who, amount);
        vm.prank(who);
        usdc.approve(address(vonare), type(uint256).max);
    }

    uint256 private _registerManyCounter;

    /// @dev Register N unique participants and return their addresses.
    function _registerMany(uint256 n) internal returns (address[] memory) {
        address[] memory addrs = new address[](n);
        for (uint256 i = 0; i < n; i++) {
            addrs[i] = makeAddr(string(abi.encodePacked("participant_", vm.toString(_registerManyCounter))));
            _registerManyCounter++;
            vm.prank(addrs[i]);
            vonare.register();
        }
        return addrs;
    }
}
