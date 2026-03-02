// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {VonareTestBase} from "./Base.t.sol";
import {Vonare} from "../src/Vonare.sol";

contract SwipeLeftTest is VonareTestBase {
    function setUp() public override {
        super.setUp();
        _registerParticipants();
        _registerMatcher(matcher1);
    }

    // ─── Basic Behavior ─────────────────────────────────────────────

    function test_swipeLeft_popsLeadFromBuffer() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        assertEq(vonare.bufferSize(matcher1, alice), 0);
    }

    function test_swipeLeft_emitsSwipedLeftWithCorrectLead() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        vm.expectEmit(true, true, true, true);
        emit Vonare.SwipedLeft(matcher1, alice, bob);

        vm.prank(alice);
        vonare.swipeLeft(matcher1);
    }

    function test_swipeLeft_noUSDCTransferred() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        assertEq(usdc.balanceOf(matcher1), 0);
        assertEq(usdc.balanceOf(treasury), 0);
    }

    function test_swipeLeft_worksWithoutAnyUSDCBalance() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        // Alice has zero USDC and no approval — swipe left still works
        assertEq(usdc.balanceOf(alice), 0);

        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        assertEq(vonare.bufferSize(matcher1, alice), 0);
    }

    function test_swipeLeft_worksWithoutApproval() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        // No approval needed for swipe left
        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        assertEq(vonare.bufferSize(matcher1, alice), 0);
    }

    // ─── Sequential ─────────────────────────────────────────────────

    function test_swipeLeft_multipleSequential() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        vm.prank(matcher1);
        vonare.pushLead(alice, dave);

        vm.prank(alice);
        vonare.swipeLeft(matcher1);
        vm.prank(alice);
        vonare.swipeLeft(matcher1);
        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        assertEq(vonare.bufferSize(matcher1, alice), 0);
        assertEq(usdc.balanceOf(matcher1), 0);
        assertEq(usdc.balanceOf(treasury), 0);
    }

    function test_swipeLeft_popsInFIFOOrder() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        vm.prank(matcher1);
        vonare.pushLead(alice, dave);

        vm.expectEmit(true, true, true, true);
        emit Vonare.SwipedLeft(matcher1, alice, bob);
        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        vm.expectEmit(true, true, true, true);
        emit Vonare.SwipedLeft(matcher1, alice, carol);
        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        vm.expectEmit(true, true, true, true);
        emit Vonare.SwipedLeft(matcher1, alice, dave);
        vm.prank(alice);
        vonare.swipeLeft(matcher1);
    }

    // ─── Revert Cases ───────────────────────────────────────────────

    function test_swipeLeft_revertsIfNotParticipant() public {
        address stranger = makeAddr("stranger");
        vm.prank(stranger);
        vm.expectRevert(Vonare.NotRegistered.selector);
        vonare.swipeLeft(matcher1);
    }

    function test_swipeLeft_revertsIfBufferEmpty() public {
        vm.prank(alice);
        vm.expectRevert(Vonare.BufferEmpty.selector);
        vonare.swipeLeft(matcher1);
    }

    function test_swipeLeft_revertsAfterBufferDrained() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        // Second swipe should revert
        vm.prank(alice);
        vm.expectRevert(Vonare.BufferEmpty.selector);
        vonare.swipeLeft(matcher1);
    }

    // ─── Multi-Matcher ──────────────────────────────────────────────

    function test_swipeLeft_fromDifferentMatchersIndependent() public {
        _registerMatcher(matcher2);

        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher2);
        vonare.pushLead(alice, carol);

        // Swipe left from matcher1
        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        // matcher2's buffer untouched
        assertEq(vonare.bufferSize(matcher1, alice), 0);
        assertEq(vonare.bufferSize(matcher2, alice), 1);
    }
}
