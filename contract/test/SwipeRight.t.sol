// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {VonareTestBase} from "./Base.t.sol";
import {Vonare} from "../src/Vonare.sol";

contract SwipeRightTest is VonareTestBase {
    function setUp() public override {
        super.setUp();
        _registerParticipants();
        _registerMatcher(matcher1);
        _fundAndApprove(alice, 100e6); // 100 USDC
    }

    // ─── Basic Behavior ─────────────────────────────────────────────

    function test_swipeRight_popsLeadFromBuffer() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        vm.prank(alice);
        vonare.swipeRight(matcher1);

        assertEq(vonare.bufferSize(matcher1, alice), 0);
    }

    function test_swipeRight_emitsSwipedRightWithCorrectLead() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        vm.expectEmit(true, true, true, true);
        emit Vonare.SwipedRight(matcher1, alice, bob);

        vm.prank(alice);
        vonare.swipeRight(matcher1);
    }

    function test_swipeRight_transfersCorrectAmounts() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        uint256 aliceBefore = usdc.balanceOf(alice);

        vm.prank(alice);
        vonare.swipeRight(matcher1);

        uint256 matcherAmount = (SWIPE_FEE * MATCHER_FEE_PERCENT) / 100;
        uint256 treasuryAmount = SWIPE_FEE - matcherAmount;

        assertEq(usdc.balanceOf(matcher1), matcherAmount);
        assertEq(usdc.balanceOf(treasury), treasuryAmount);
        assertEq(usdc.balanceOf(alice), aliceBefore - SWIPE_FEE);
    }

    function test_swipeRight_totalDeductedEqualsFee() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        uint256 aliceBefore = usdc.balanceOf(alice);

        vm.prank(alice);
        vonare.swipeRight(matcher1);

        uint256 aliceAfter = usdc.balanceOf(alice);
        assertEq(aliceBefore - aliceAfter, SWIPE_FEE);
    }

    // ─── Sequential Swipes ──────────────────────────────────────────

    function test_swipeRight_multipleSequentialSwipes() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        vm.prank(matcher1);
        vonare.pushLead(alice, dave);

        // Swipe all three right
        for (uint256 i = 0; i < 3; i++) {
            vm.prank(alice);
            vonare.swipeRight(matcher1);
        }

        assertEq(vonare.bufferSize(matcher1, alice), 0);

        uint256 matcherTotal = (SWIPE_FEE * MATCHER_FEE_PERCENT / 100) * 3;
        uint256 treasuryTotal = (SWIPE_FEE - SWIPE_FEE * MATCHER_FEE_PERCENT / 100) * 3;

        assertEq(usdc.balanceOf(matcher1), matcherTotal);
        assertEq(usdc.balanceOf(treasury), treasuryTotal);
    }

    function test_swipeRight_popsInFIFOOrder() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);

        // First swipe should pop bob
        vm.expectEmit(true, true, true, true);
        emit Vonare.SwipedRight(matcher1, alice, bob);
        vm.prank(alice);
        vonare.swipeRight(matcher1);

        // Second swipe should pop carol
        vm.expectEmit(true, true, true, true);
        emit Vonare.SwipedRight(matcher1, alice, carol);
        vm.prank(alice);
        vonare.swipeRight(matcher1);
    }

    function test_swipeRight_matcherAccumulatesFees() public {
        // Push 5 leads, swipe right on all
        address[4] memory leads = [bob, carol, dave, eve];
        for (uint256 i = 0; i < 4; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, leads[i]);
        }

        for (uint256 i = 0; i < 4; i++) {
            vm.prank(alice);
            vonare.swipeRight(matcher1);
        }

        uint256 expectedMatcher = (SWIPE_FEE * MATCHER_FEE_PERCENT / 100) * 4;
        assertEq(usdc.balanceOf(matcher1), expectedMatcher);
    }

    // ─── Mixed Swipes ───────────────────────────────────────────────

    function test_swipeRight_mixedWithSwipeLeft() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        vm.prank(matcher1);
        vonare.pushLead(alice, dave);

        // Left on bob (no payment), right on carol (payment), left on dave (no payment)
        vm.prank(alice);
        vonare.swipeLeft(matcher1);
        vm.prank(alice);
        vonare.swipeRight(matcher1);
        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        // Only 1 swipe fee paid
        uint256 matcherAmount = SWIPE_FEE * MATCHER_FEE_PERCENT / 100;
        uint256 treasuryAmount = SWIPE_FEE - matcherAmount;

        assertEq(usdc.balanceOf(matcher1), matcherAmount);
        assertEq(usdc.balanceOf(treasury), treasuryAmount);
        assertEq(usdc.balanceOf(alice), 100e6 - SWIPE_FEE);
    }

    // ─── Revert Cases ───────────────────────────────────────────────

    function test_swipeRight_revertsIfNotParticipant() public {
        address stranger = makeAddr("stranger");
        vm.prank(stranger);
        vm.expectRevert(Vonare.NotRegistered.selector);
        vonare.swipeRight(matcher1);
    }

    function test_swipeRight_revertsIfBufferEmpty() public {
        vm.prank(alice);
        vm.expectRevert(Vonare.BufferEmpty.selector);
        vonare.swipeRight(matcher1);
    }

    function test_swipeRight_revertsIfInsufficientBalance() public {
        vm.prank(matcher1);
        vonare.pushLead(bob, alice);

        // Bob has no USDC but has approval
        vm.prank(bob);
        usdc.approve(address(vonare), type(uint256).max);

        vm.prank(bob);
        vm.expectRevert(); // SafeERC20 will revert
        vonare.swipeRight(matcher1);
    }

    function test_swipeRight_revertsIfNoApproval() public {
        vm.prank(matcher1);
        vonare.pushLead(bob, alice);

        // Bob has USDC but no approval
        usdc.mint(bob, 10e6);

        vm.prank(bob);
        vm.expectRevert(); // SafeERC20 will revert
        vonare.swipeRight(matcher1);
    }

    // ─── Multiple Matchers ──────────────────────────────────────────

    function test_swipeRight_differentMatchersReceiveSeparateFees() public {
        _registerMatcher(matcher2);

        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher2);
        vonare.pushLead(alice, carol);

        vm.prank(alice);
        vonare.swipeRight(matcher1);
        vm.prank(alice);
        vonare.swipeRight(matcher2);

        uint256 matcherAmount = SWIPE_FEE * MATCHER_FEE_PERCENT / 100;
        assertEq(usdc.balanceOf(matcher1), matcherAmount);
        assertEq(usdc.balanceOf(matcher2), matcherAmount);
    }

    // ─── Multiple Participants ──────────────────────────────────────

    function test_swipeRight_differentParticipantsPayIndependently() public {
        _fundAndApprove(bob, 100e6);

        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        vm.prank(matcher1);
        vonare.pushLead(bob, carol);

        vm.prank(alice);
        vonare.swipeRight(matcher1);
        vm.prank(bob);
        vonare.swipeRight(matcher1);

        uint256 matcherTotal = (SWIPE_FEE * MATCHER_FEE_PERCENT / 100) * 2;
        assertEq(usdc.balanceOf(matcher1), matcherTotal);
    }
}
