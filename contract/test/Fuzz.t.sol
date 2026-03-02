// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {VonareTestBase} from "./Base.t.sol";
import {Vonare} from "../src/Vonare.sol";

/// @notice Fuzz tests for the Vonare protocol.
contract FuzzTest is VonareTestBase {
    function setUp() public override {
        super.setUp();
        _registerParticipants();
        _registerMatcher(matcher1);
    }

    // ─── Fee Split Math ─────────────────────────────────────────────

    /// @dev For any matcherFeePercent 0..100 and any fee, matcher + treasury == fee.
    function testFuzz_feeSplit_noValueLost(uint256 fee, uint256 percent) public {
        fee = bound(fee, 0, 1_000_000e6); // up to 1M USDC
        percent = bound(percent, 0, 100);

        vonare.setSwipeFee(fee);
        vonare.setMatcherFeePercent(percent);

        _fundAndApprove(alice, fee);

        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(alice);
        vonare.swipeRight(matcher1);

        uint256 matcherBal = usdc.balanceOf(matcher1);
        uint256 treasuryBal = usdc.balanceOf(treasury);
        assertEq(matcherBal + treasuryBal, fee, "value leaked or created");
    }

    /// @dev Matcher amount is always <= fee.
    function testFuzz_feeSplit_matcherNeverGetsMoreThanFee(uint256 fee, uint256 percent) public {
        fee = bound(fee, 0, 1_000_000e6);
        percent = bound(percent, 0, 100);

        vonare.setSwipeFee(fee);
        vonare.setMatcherFeePercent(percent);

        _fundAndApprove(alice, fee);

        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(alice);
        vonare.swipeRight(matcher1);

        assertLe(usdc.balanceOf(matcher1), fee);
    }

    /// @dev Matcher amount matches integer division formula.
    function testFuzz_feeSplit_matcherAmountMatchesFormula(uint256 fee, uint256 percent) public {
        fee = bound(fee, 0, 1_000_000e6);
        percent = bound(percent, 0, 100);

        vonare.setSwipeFee(fee);
        vonare.setMatcherFeePercent(percent);

        _fundAndApprove(alice, fee);

        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(alice);
        vonare.swipeRight(matcher1);

        uint256 expected = (fee * percent) / 100;
        assertEq(usdc.balanceOf(matcher1), expected);
    }

    // ─── Buffer Cap ─────────────────────────────────────────────────

    /// @dev Can always fill buffer exactly to cap, never beyond.
    function testFuzz_bufferCap_fillsExactly(uint256 cap) public {
        cap = bound(cap, 1, 25); // reasonable range for gas

        vonare.setBufferCap(cap);

        address[] memory leads = _registerMany(cap + 1);

        for (uint256 i = 0; i < cap; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, leads[i]);
        }
        assertEq(vonare.bufferSize(matcher1, alice), cap);

        // One more reverts
        vm.prank(matcher1);
        vm.expectRevert(Vonare.BufferFull.selector);
        vonare.pushLead(alice, leads[cap]);
    }

    /// @dev After draining N leads, buffer size is original - N.
    function testFuzz_bufferDrain_sizeIsCorrect(uint256 pushCount, uint256 drainCount) public {
        pushCount = bound(pushCount, 1, BUFFER_CAP);
        drainCount = bound(drainCount, 0, pushCount);

        address[] memory leads = _registerMany(pushCount);

        for (uint256 i = 0; i < pushCount; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, leads[i]);
        }

        for (uint256 i = 0; i < drainCount; i++) {
            vm.prank(alice);
            vonare.swipeLeft(matcher1);
        }

        assertEq(vonare.bufferSize(matcher1, alice), pushCount - drainCount);
    }

    // ─── Registration ───────────────────────────────────────────────

    /// @dev Any address can register as participant.
    function testFuzz_register_anyAddress(address who) public {
        vm.assume(who != address(0));
        // Skip addresses that are already registered in setUp
        vm.assume(!vonare.isParticipant(who));

        vm.prank(who);
        vonare.register();
        assertTrue(vonare.isParticipant(who));
    }

    /// @dev Any address can register as matcher.
    function testFuzz_registerMatcher_anyAddress(address who) public {
        vm.assume(who != address(0));
        vm.assume(!vonare.isMatcher(who));

        vm.prank(who);
        vonare.registerMatcher();
        assertTrue(vonare.isMatcher(who));
    }

    // ─── Multiple Swipe Rights ──────────────────────────────────────

    /// @dev After N swipe rights, total paid == N * swipeFee.
    function testFuzz_multipleSwipes_totalPaid(uint256 count) public {
        count = bound(count, 1, BUFFER_CAP);

        address[] memory leads = _registerMany(count);
        uint256 totalCost = SWIPE_FEE * count;
        _fundAndApprove(alice, totalCost);

        for (uint256 i = 0; i < count; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, leads[i]);
        }

        for (uint256 i = 0; i < count; i++) {
            vm.prank(alice);
            vonare.swipeRight(matcher1);
        }

        assertEq(usdc.balanceOf(alice), 0);
        assertEq(
            usdc.balanceOf(matcher1) + usdc.balanceOf(treasury),
            totalCost
        );
    }

    // ─── Swipe Fee ──────────────────────────────────────────────────

    /// @dev Swipe right always deducts exactly swipeFee from caller.
    function testFuzz_swipeRight_deductsExactFee(uint256 fee) public {
        fee = bound(fee, 0, 1_000_000e6);
        vonare.setSwipeFee(fee);

        _fundAndApprove(alice, fee);

        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        uint256 before = usdc.balanceOf(alice);
        vm.prank(alice);
        vonare.swipeRight(matcher1);

        assertEq(before - usdc.balanceOf(alice), fee);
    }
}
