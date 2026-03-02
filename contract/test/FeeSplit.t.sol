// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {VonareTestBase} from "./Base.t.sol";
import {Vonare} from "../src/Vonare.sol";

contract FeeSplitTest is VonareTestBase {
    function setUp() public override {
        super.setUp();
        _registerParticipants();
        _registerMatcher(matcher1);
        _fundAndApprove(alice, 1000e6); // plenty of USDC
    }

    function _pushAndSwipeRight() internal {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(alice);
        vonare.swipeRight(matcher1);
    }

    // ─── Default Split (70/30) ──────────────────────────────────────

    function test_defaultSplit_70_30() public {
        _pushAndSwipeRight();

        assertEq(usdc.balanceOf(matcher1), 0.7e6); // 70% of 1 USDC
        assertEq(usdc.balanceOf(treasury), 0.3e6); // 30% of 1 USDC
    }

    function test_defaultSplit_sumEqualsSwipeFee() public {
        _pushAndSwipeRight();

        uint256 total = usdc.balanceOf(matcher1) + usdc.balanceOf(treasury);
        assertEq(total, SWIPE_FEE);
    }

    // ─── 0% Matcher Fee (All to Treasury) ───────────────────────────

    function test_split_zeroMatcherPercent() public {
        vonare.setMatcherFeePercent(0);

        _pushAndSwipeRight();

        assertEq(usdc.balanceOf(matcher1), 0);
        assertEq(usdc.balanceOf(treasury), SWIPE_FEE);
    }

    // ─── 100% Matcher Fee (All to Matcher) ──────────────────────────

    function test_split_hundredMatcherPercent() public {
        vonare.setMatcherFeePercent(100);

        _pushAndSwipeRight();

        assertEq(usdc.balanceOf(matcher1), SWIPE_FEE);
        assertEq(usdc.balanceOf(treasury), 0);
    }

    // ─── 50/50 Split ────────────────────────────────────────────────

    function test_split_fifty_fifty() public {
        vonare.setMatcherFeePercent(50);

        _pushAndSwipeRight();

        assertEq(usdc.balanceOf(matcher1), 0.5e6);
        assertEq(usdc.balanceOf(treasury), 0.5e6);
    }

    // ─── 1% Matcher Fee ─────────────────────────────────────────────

    function test_split_onePercent() public {
        vonare.setMatcherFeePercent(1);

        _pushAndSwipeRight();

        // 1% of 1e6 = 10000 (0.01 USDC)
        assertEq(usdc.balanceOf(matcher1), 10000);
        assertEq(usdc.balanceOf(treasury), 990000);
    }

    // ─── 99% Matcher Fee ────────────────────────────────────────────

    function test_split_ninetyNinePercent() public {
        vonare.setMatcherFeePercent(99);

        _pushAndSwipeRight();

        assertEq(usdc.balanceOf(matcher1), 990000);
        assertEq(usdc.balanceOf(treasury), 10000);
    }

    // ─── Rounding Behavior ──────────────────────────────────────────

    function test_split_roundingWithOddFee() public {
        // Fee = 3, percent = 70 → matcher = 2, treasury = 1
        vonare.setSwipeFee(3);
        vonare.setMatcherFeePercent(70);

        _pushAndSwipeRight();

        // (3 * 70) / 100 = 2 (integer division)
        assertEq(usdc.balanceOf(matcher1), 2);
        assertEq(usdc.balanceOf(treasury), 1);
    }

    function test_split_roundingFavoursTreasury() public {
        // Fee = 1, percent = 33 → matcher = 0, treasury = 1
        vonare.setSwipeFee(1);
        vonare.setMatcherFeePercent(33);

        _pushAndSwipeRight();

        // (1 * 33) / 100 = 0
        assertEq(usdc.balanceOf(matcher1), 0);
        assertEq(usdc.balanceOf(treasury), 1);
    }

    function test_split_noLossFromRounding() public {
        // For any split, matcher + treasury should always equal fee
        vonare.setSwipeFee(7);
        vonare.setMatcherFeePercent(33);

        _pushAndSwipeRight();

        uint256 total = usdc.balanceOf(matcher1) + usdc.balanceOf(treasury);
        assertEq(total, 7);
    }

    // ─── Different Fee Amounts ──────────────────────────────────────

    function test_split_largeFee() public {
        vonare.setSwipeFee(100e6); // 100 USDC

        _pushAndSwipeRight();

        assertEq(usdc.balanceOf(matcher1), 70e6);
        assertEq(usdc.balanceOf(treasury), 30e6);
    }

    function test_split_minimumFeeOneUnit() public {
        vonare.setSwipeFee(1); // 1 unit (0.000001 USDC)

        _pushAndSwipeRight();

        // (1 * 70) / 100 = 0 → all goes to treasury
        uint256 total = usdc.balanceOf(matcher1) + usdc.balanceOf(treasury);
        assertEq(total, 1);
    }

    function test_split_zeroFee() public {
        vonare.setSwipeFee(0);

        _pushAndSwipeRight();

        assertEq(usdc.balanceOf(matcher1), 0);
        assertEq(usdc.balanceOf(treasury), 0);
    }

    // ─── Fee Changes Mid-Session ────────────────────────────────────

    function test_feeChangeAffectsNextSwipe() public {
        // First swipe at default fee
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(alice);
        vonare.swipeRight(matcher1);

        uint256 matcherAfterFirst = usdc.balanceOf(matcher1);
        uint256 treasuryAfterFirst = usdc.balanceOf(treasury);

        // Change fee
        vonare.setSwipeFee(5e6); // 5 USDC

        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        vm.prank(alice);
        vonare.swipeRight(matcher1);

        // Second swipe used new fee
        uint256 matcherDelta = usdc.balanceOf(matcher1) - matcherAfterFirst;
        uint256 treasuryDelta = usdc.balanceOf(treasury) - treasuryAfterFirst;

        assertEq(matcherDelta, (5e6 * 70) / 100);
        assertEq(treasuryDelta, 5e6 - (5e6 * 70) / 100);
    }

    function test_percentChangeAffectsNextSwipe() public {
        // First swipe at 70%
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(alice);
        vonare.swipeRight(matcher1);

        uint256 matcherAfterFirst = usdc.balanceOf(matcher1);

        // Change to 30%
        vonare.setMatcherFeePercent(30);

        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        vm.prank(alice);
        vonare.swipeRight(matcher1);

        uint256 matcherDelta = usdc.balanceOf(matcher1) - matcherAfterFirst;
        assertEq(matcherDelta, (SWIPE_FEE * 30) / 100);
    }

    // ─── Treasury Change ────────────────────────────────────────────

    function test_treasuryChangeAffectsNextSwipe() public {
        address newTreasury = makeAddr("newTreasury");

        // First swipe → old treasury
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(alice);
        vonare.swipeRight(matcher1);
        assertTrue(usdc.balanceOf(treasury) > 0);

        // Change treasury
        vonare.setTreasury(newTreasury);

        // Second swipe → new treasury
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        vm.prank(alice);
        vonare.swipeRight(matcher1);

        assertTrue(usdc.balanceOf(newTreasury) > 0);
    }
}
