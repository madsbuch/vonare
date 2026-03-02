// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {VonareTestBase} from "./Base.t.sol";
import {Vonare} from "../src/Vonare.sol";

contract BufferTest is VonareTestBase {
    function setUp() public override {
        super.setUp();
        _registerParticipants();
        _registerMatcher(matcher1);
    }

    // ─── Basic Push ─────────────────────────────────────────────────

    function test_pushLead_increasesBufferSize() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        assertEq(vonare.bufferSize(matcher1, alice), 1);
    }

    function test_pushLead_emitsLeadPushedEvent() public {
        vm.expectEmit(true, true, true, true);
        emit Vonare.LeadPushed(matcher1, alice, bob);

        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
    }

    function test_pushLead_multiplePushesIncreaseSize() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        vm.prank(matcher1);
        vonare.pushLead(alice, dave);

        assertEq(vonare.bufferSize(matcher1, alice), 3);
    }

    function test_pushLead_getBufferReturnsCorrectOrder() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        vm.prank(matcher1);
        vonare.pushLead(alice, dave);

        address[] memory buf = vonare.getBuffer(matcher1, alice);
        assertEq(buf.length, 3);
        assertEq(buf[0], bob);
        assertEq(buf[1], carol);
        assertEq(buf[2], dave);
    }

    // ─── Access Control ─────────────────────────────────────────────

    function test_pushLead_revertsIfCallerNotMatcher() public {
        vm.prank(alice);
        vm.expectRevert(Vonare.NotMatcher.selector);
        vonare.pushLead(bob, carol);
    }

    function test_pushLead_revertsIfRecipientNotRegistered() public {
        address stranger = makeAddr("stranger");
        vm.prank(matcher1);
        vm.expectRevert(Vonare.NotRegistered.selector);
        vonare.pushLead(stranger, bob);
    }

    function test_pushLead_revertsIfLeadNotRegistered() public {
        address stranger = makeAddr("stranger");
        vm.prank(matcher1);
        vm.expectRevert(Vonare.LeadNotRegistered.selector);
        vonare.pushLead(alice, stranger);
    }

    function test_pushLead_revertsIfBothUnregistered() public {
        address s1 = makeAddr("s1");
        address s2 = makeAddr("s2");
        // recipient check comes first
        vm.prank(matcher1);
        vm.expectRevert(Vonare.NotRegistered.selector);
        vonare.pushLead(s1, s2);
    }

    // ─── Buffer Cap ─────────────────────────────────────────────────

    function test_pushLead_fillsBufferToCapExactly() public {
        address[] memory leads = _registerMany(BUFFER_CAP);

        for (uint256 i = 0; i < BUFFER_CAP; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, leads[i]);
        }
        assertEq(vonare.bufferSize(matcher1, alice), BUFFER_CAP);
    }

    function test_pushLead_revertsWhenBufferFull() public {
        address[] memory leads = _registerMany(BUFFER_CAP + 1);

        for (uint256 i = 0; i < BUFFER_CAP; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, leads[i]);
        }

        vm.prank(matcher1);
        vm.expectRevert(Vonare.BufferFull.selector);
        vonare.pushLead(alice, leads[BUFFER_CAP]);
    }

    function test_pushLead_canPushAgainAfterSwipeDrainsBuffer() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        // Drain by swiping left
        vm.prank(alice);
        vonare.swipeLeft(matcher1);
        assertEq(vonare.bufferSize(matcher1, alice), 0);

        // Can push again
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        assertEq(vonare.bufferSize(matcher1, alice), 1);
    }

    // ─── FIFO Ordering ──────────────────────────────────────────────

    function test_fifo_firstPushedIsPoppedFirst() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher1);
        vonare.pushLead(alice, carol);

        // Pop first — should be bob
        vm.expectEmit(true, true, true, true);
        emit Vonare.SwipedLeft(matcher1, alice, bob);
        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        // Remaining is carol
        address[] memory buf = vonare.getBuffer(matcher1, alice);
        assertEq(buf.length, 1);
        assertEq(buf[0], carol);
    }

    function test_fifo_fullBufferDrainOrder() public {
        // Push 5 leads: alice's buffer gets [bob, carol, dave, eve, <new>]
        address extra = makeAddr("extra");
        vm.prank(extra);
        vonare.register();

        address[5] memory leads = [bob, carol, dave, eve, extra];
        for (uint256 i = 0; i < 5; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, leads[i]);
        }

        // Drain all and check order via events
        for (uint256 i = 0; i < 5; i++) {
            vm.expectEmit(true, true, true, true);
            emit Vonare.SwipedLeft(matcher1, alice, leads[i]);
            vm.prank(alice);
            vonare.swipeLeft(matcher1);
        }

        assertEq(vonare.bufferSize(matcher1, alice), 0);
    }

    function test_fifo_interleavedPushAndPop() public {
        // Push bob, pop bob, push carol, push dave, pop carol
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        vm.prank(matcher1);
        vonare.pushLead(alice, carol);
        vm.prank(matcher1);
        vonare.pushLead(alice, dave);

        // Next pop should be carol
        vm.expectEmit(true, true, true, true);
        emit Vonare.SwipedLeft(matcher1, alice, carol);
        vm.prank(alice);
        vonare.swipeLeft(matcher1);

        // Remaining is dave
        address[] memory buf = vonare.getBuffer(matcher1, alice);
        assertEq(buf.length, 1);
        assertEq(buf[0], dave);
    }

    // ─── Multi-Matcher Isolation ────────────────────────────────────

    function test_buffersArePerMatcher() public {
        _registerMatcher(matcher2);

        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher2);
        vonare.pushLead(alice, carol);

        assertEq(vonare.bufferSize(matcher1, alice), 1);
        assertEq(vonare.bufferSize(matcher2, alice), 1);

        // Swiping from matcher1 doesn't touch matcher2's buffer
        vm.prank(alice);
        vonare.swipeLeft(matcher1);
        assertEq(vonare.bufferSize(matcher1, alice), 0);
        assertEq(vonare.bufferSize(matcher2, alice), 1);
    }

    function test_buffersArePerParticipant() public {
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher1);
        vonare.pushLead(carol, bob);

        assertEq(vonare.bufferSize(matcher1, alice), 1);
        assertEq(vonare.bufferSize(matcher1, carol), 1);

        // Swiping alice's buffer doesn't affect carol's
        vm.prank(alice);
        vonare.swipeLeft(matcher1);
        assertEq(vonare.bufferSize(matcher1, alice), 0);
        assertEq(vonare.bufferSize(matcher1, carol), 1);
    }

    function test_threeMatchersSameParticipantIndependent() public {
        _registerMatcher(matcher2);
        _registerMatcher(matcher3);

        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher2);
        vonare.pushLead(alice, carol);
        vm.prank(matcher3);
        vonare.pushLead(alice, dave);

        assertEq(vonare.bufferSize(matcher1, alice), 1);
        assertEq(vonare.bufferSize(matcher2, alice), 1);
        assertEq(vonare.bufferSize(matcher3, alice), 1);
    }

    // ─── Edge Cases ─────────────────────────────────────────────────

    function test_pushLead_sameLeadTwiceToSameParticipant() public {
        // Protocol doesn't prevent pushing the same lead twice
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);
        vm.prank(matcher1);
        vonare.pushLead(alice, bob);

        assertEq(vonare.bufferSize(matcher1, alice), 2);
        address[] memory buf = vonare.getBuffer(matcher1, alice);
        assertEq(buf[0], bob);
        assertEq(buf[1], bob);
    }

    function test_pushLead_participantAsLeadToThemselves() public {
        // Push alice as a lead to alice (self-lead)
        vm.prank(matcher1);
        vonare.pushLead(alice, alice);
        assertEq(vonare.bufferSize(matcher1, alice), 1);
    }

    function test_bufferSize_returnsZeroForEmpty() public view {
        assertEq(vonare.bufferSize(matcher1, alice), 0);
    }

    function test_getBuffer_returnsEmptyArrayWhenNoLeads() public view {
        address[] memory buf = vonare.getBuffer(matcher1, alice);
        assertEq(buf.length, 0);
    }

    function test_fillDrainRefillCycle() public {
        address[] memory leads = _registerMany(BUFFER_CAP);

        // Fill
        for (uint256 i = 0; i < BUFFER_CAP; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, leads[i]);
        }
        assertEq(vonare.bufferSize(matcher1, alice), BUFFER_CAP);

        // Drain
        for (uint256 i = 0; i < BUFFER_CAP; i++) {
            vm.prank(alice);
            vonare.swipeLeft(matcher1);
        }
        assertEq(vonare.bufferSize(matcher1, alice), 0);

        // Refill
        for (uint256 i = 0; i < BUFFER_CAP; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, leads[i]);
        }
        assertEq(vonare.bufferSize(matcher1, alice), BUFFER_CAP);
    }
}
