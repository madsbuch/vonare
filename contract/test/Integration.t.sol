// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {VonareTestBase} from "./Base.t.sol";
import {Vonare} from "../src/Vonare.sol";

/// @notice End-to-end flows simulating realistic usage scenarios.
contract IntegrationTest is VonareTestBase {
    function setUp() public override {
        super.setUp();
        _registerParticipants();
        _registerMatcher(matcher1);
        _registerMatcher(matcher2);
    }

    /// @dev Full happy path: register, push leads, browse with mixed swipes, verify balances.
    function test_fullFlow_singleMatcherSingleParticipant() public {
        _fundAndApprove(alice, 50e6);

        // Matcher pushes 5 leads to alice
        address[4] memory leads = [bob, carol, dave, eve];
        for (uint256 i = 0; i < 4; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, leads[i]);
        }
        assertEq(vonare.bufferSize(matcher1, alice), 4);

        // Alice browses: left, right, left, right
        vm.prank(alice);
        vonare.swipeLeft(matcher1); // bob
        vm.prank(alice);
        vonare.swipeRight(matcher1); // carol — pays
        vm.prank(alice);
        vonare.swipeLeft(matcher1); // dave
        vm.prank(alice);
        vonare.swipeRight(matcher1); // eve — pays

        assertEq(vonare.bufferSize(matcher1, alice), 0);

        // 2 swipe rights × 1 USDC
        uint256 totalPaid = SWIPE_FEE * 2;
        uint256 matcherCut = (SWIPE_FEE * MATCHER_FEE_PERCENT / 100) * 2;
        uint256 treasuryCut = totalPaid - matcherCut;

        assertEq(usdc.balanceOf(alice), 50e6 - totalPaid);
        assertEq(usdc.balanceOf(matcher1), matcherCut);
        assertEq(usdc.balanceOf(treasury), treasuryCut);
    }

    /// @dev Two matchers push leads to the same participant, each buffer is independent.
    function test_fullFlow_twoMatchersOneParticipant() public {
        _fundAndApprove(alice, 50e6);

        // Matcher1 pushes bob and carol
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);

        // Matcher2 pushes dave and eve
        vm.prank(matcher2);
        vonare.pushLead(alice, dave);
        vm.prank(matcher2);
        vonare.pushLead(alice, eve);

        // Alice swipes right on matcher1's first (bob), left on matcher1's second (carol)
        vm.prank(alice);
        vonare.swipeRight(matcher1);
        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        // Alice swipes right on both from matcher2
        vm.prank(alice);
        vonare.swipeRight(matcher2);
        vm.prank(alice);
        vonare.swipeRight(matcher2);

        // matcher1: 1 swipe right fee, matcher2: 2 swipe right fees
        uint256 singleMatcherCut = SWIPE_FEE * MATCHER_FEE_PERCENT / 100;
        assertEq(usdc.balanceOf(matcher1), singleMatcherCut * 1);
        assertEq(usdc.balanceOf(matcher2), singleMatcherCut * 2);

        // Treasury: 3 total swipe rights worth of treasury cut
        uint256 singleTreasuryCut = SWIPE_FEE - singleMatcherCut;
        assertEq(usdc.balanceOf(treasury), singleTreasuryCut * 3);
    }

    /// @dev One matcher pushes leads to multiple participants.
    function test_fullFlow_oneMatcherMultipleParticipants() public {
        _fundAndApprove(alice, 50e6);
        _fundAndApprove(bob, 50e6);

        // Matcher pushes carol to alice and dave to bob
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        vm.prank(matcher1);
        vonare.pushLead(bob, dave);

        vm.prank(alice);
        vonare.swipeRight(matcher1);
        vm.prank(bob);
        vonare.swipeRight(matcher1);

        uint256 matcherTotal = (SWIPE_FEE * MATCHER_FEE_PERCENT / 100) * 2;
        assertEq(usdc.balanceOf(matcher1), matcherTotal);
    }

    /// @dev Matcher refills buffer as participant swipes.
    function test_fullFlow_bufferRefillAfterSwipe() public {
        _fundAndApprove(alice, 50e6);

        // Push bob
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        assertEq(vonare.bufferSize(matcher1, alice), 1);

        // Alice swipes left → buffer empty
        vm.prank(alice);
        vonare.swipeLeft(matcher1);
        assertEq(vonare.bufferSize(matcher1, alice), 0);

        // Matcher immediately refills with carol
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        assertEq(vonare.bufferSize(matcher1, alice), 1);

        // Alice swipes right on carol
        vm.prank(alice);
        vonare.swipeRight(matcher1);
        assertEq(vonare.bufferSize(matcher1, alice), 0);

        assertEq(usdc.balanceOf(matcher1), SWIPE_FEE * MATCHER_FEE_PERCENT / 100);
    }

    /// @dev Dual-role: address is both participant and matcher.
    function test_fullFlow_dualRoleParticipantMatcher() public {
        // Alice registers as matcher too
        vm.prank(alice);
        vonare.registerMatcher();
        _fundAndApprove(bob, 50e6);

        // Alice (as matcher) pushes carol to bob
        vm.prank(alice);
        vonare.pushLead(bob, carol);

        // Bob swipes right → alice (matcher) gets fee
        vm.prank(bob);
        vonare.swipeRight(alice);

        uint256 matcherCut = SWIPE_FEE * MATCHER_FEE_PERCENT / 100;
        assertEq(usdc.balanceOf(alice), matcherCut);
    }

    /// @dev Admin changes fee mid-session. First swipe uses old, second uses new.
    function test_fullFlow_feeChangeMidSession() public {
        _fundAndApprove(alice, 100e6);

        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);

        // First swipe at 1 USDC
        vm.prank(alice);
        vonare.swipeRight(matcher1);
        uint256 matcherAfterFirst = usdc.balanceOf(matcher1);

        // Owner changes fee to 2 USDC
        vonare.setSwipeFee(2e6);

        // Second swipe at 2 USDC
        vm.prank(alice);
        vonare.swipeRight(matcher1);

        uint256 matcherAfterSecond = usdc.balanceOf(matcher1);
        uint256 secondSwipeMatcherCut = matcherAfterSecond - matcherAfterFirst;

        // Second swipe should reflect new fee
        assertEq(secondSwipeMatcherCut, (2e6 * MATCHER_FEE_PERCENT) / 100);
    }

    /// @dev Stress test: fill buffer, drain completely, refill, drain again.
    function test_fullFlow_fillDrainRefillDrain() public {
        _fundAndApprove(alice, 1000e6);

        address[] memory batch1 = _registerMany(BUFFER_CAP);
        address[] memory batch2 = _registerMany(BUFFER_CAP);

        // Fill
        for (uint256 i = 0; i < BUFFER_CAP; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, batch1[i]);
        }

        // Drain (all right)
        for (uint256 i = 0; i < BUFFER_CAP; i++) {
            vm.prank(alice);
            vonare.swipeRight(matcher1);
        }
        assertEq(vonare.bufferSize(matcher1, alice), 0);

        // Refill
        for (uint256 i = 0; i < BUFFER_CAP; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, batch2[i]);
        }

        // Drain (all left this time)
        for (uint256 i = 0; i < BUFFER_CAP; i++) {
            vm.prank(alice);
            vonare.swipeLeft(matcher1);
        }
        assertEq(vonare.bufferSize(matcher1, alice), 0);

        // Only first batch generated fees
        uint256 expectedMatcher = (SWIPE_FEE * MATCHER_FEE_PERCENT / 100) * BUFFER_CAP;
        assertEq(usdc.balanceOf(matcher1), expectedMatcher);
    }

    /// @dev Multiple participants with multiple matchers, fully interleaved.
    function test_fullFlow_multiParticipantMultiMatcher() public {
        _fundAndApprove(alice, 50e6);
        _fundAndApprove(bob, 50e6);
        _fundAndApprove(carol, 50e6);

        // matcher1 pushes to alice, bob
        vm.prank(matcher1);
        vonare.pushLead(alice, dave);
        vm.prank(matcher1);
        vonare.pushLead(bob, eve);

        // matcher2 pushes to bob, carol
        vm.prank(matcher2);
        vonare.pushLead(bob, alice);
        vm.prank(matcher2);
        vonare.pushLead(carol, dave);

        // Everyone swipes right
        vm.prank(alice);
        vonare.swipeRight(matcher1);
        vm.prank(bob);
        vonare.swipeRight(matcher1);
        vm.prank(bob);
        vonare.swipeRight(matcher2);
        vm.prank(carol);
        vonare.swipeRight(matcher2);

        uint256 singleMatcherCut = SWIPE_FEE * MATCHER_FEE_PERCENT / 100;

        // matcher1 got 2 swipe rights, matcher2 got 2 swipe rights
        assertEq(usdc.balanceOf(matcher1), singleMatcherCut * 2);
        assertEq(usdc.balanceOf(matcher2), singleMatcherCut * 2);

        // Treasury got 4 swipes worth
        uint256 singleTreasuryCut = SWIPE_FEE - singleMatcherCut;
        assertEq(usdc.balanceOf(treasury), singleTreasuryCut * 4);

        // Each participant paid their swipes
        assertEq(usdc.balanceOf(alice), 50e6 - SWIPE_FEE * 1);
        assertEq(usdc.balanceOf(bob), 50e6 - SWIPE_FEE * 2);
        assertEq(usdc.balanceOf(carol), 50e6 - SWIPE_FEE * 1);
    }
}
