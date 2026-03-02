// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {VonareTestBase} from "./Base.t.sol";
import {Vonare} from "../src/Vonare.sol";

contract RegistrationTest is VonareTestBase {
    // ─── Participant Registration ────────────────────────────────────

    function test_register_setsIsParticipant() public {
        vm.prank(alice);
        vonare.register();
        assertTrue(vonare.isParticipant(alice));
    }

    function test_register_emitsRegisteredEvent() public {
        vm.expectEmit(true, false, false, true);
        emit Vonare.Registered(alice);
        vm.prank(alice);
        vonare.register();
    }

    function test_register_revertsIfAlreadyRegistered() public {
        vm.prank(alice);
        vonare.register();

        vm.prank(alice);
        vm.expectRevert(Vonare.AlreadyRegistered.selector);
        vonare.register();
    }

    function test_register_doesNotMakeAddressAMatcher() public {
        vm.prank(alice);
        vonare.register();
        assertFalse(vonare.isMatcher(alice));
    }

    function test_register_multipleParticipantsIndependently() public {
        vm.prank(alice);
        vonare.register();
        vm.prank(bob);
        vonare.register();
        vm.prank(carol);
        vonare.register();

        assertTrue(vonare.isParticipant(alice));
        assertTrue(vonare.isParticipant(bob));
        assertTrue(vonare.isParticipant(carol));
    }

    function test_register_unregisteredAddressReturnsFalse() public view {
        assertFalse(vonare.isParticipant(alice));
    }

    // ─── Matcher Registration ────────────────────────────────────────

    function test_registerMatcher_setsIsMatcher() public {
        vm.prank(matcher1);
        vonare.registerMatcher();
        assertTrue(vonare.isMatcher(matcher1));
    }

    function test_registerMatcher_emitsMatcherRegisteredEvent() public {
        vm.expectEmit(true, false, false, true);
        emit Vonare.MatcherRegistered(matcher1);
        vm.prank(matcher1);
        vonare.registerMatcher();
    }

    function test_registerMatcher_revertsIfAlreadyRegistered() public {
        vm.prank(matcher1);
        vonare.registerMatcher();

        vm.prank(matcher1);
        vm.expectRevert(Vonare.AlreadyRegistered.selector);
        vonare.registerMatcher();
    }

    function test_registerMatcher_doesNotMakeAddressParticipant() public {
        vm.prank(matcher1);
        vonare.registerMatcher();
        assertFalse(vonare.isParticipant(matcher1));
    }

    function test_registerMatcher_multipleMatchersIndependently() public {
        vm.prank(matcher1);
        vonare.registerMatcher();
        vm.prank(matcher2);
        vonare.registerMatcher();
        vm.prank(matcher3);
        vonare.registerMatcher();

        assertTrue(vonare.isMatcher(matcher1));
        assertTrue(vonare.isMatcher(matcher2));
        assertTrue(vonare.isMatcher(matcher3));
    }

    function test_registerMatcher_unregisteredReturnsFalse() public view {
        assertFalse(vonare.isMatcher(matcher1));
    }

    // ─── Dual Roles ─────────────────────────────────────────────────

    function test_canBeBothParticipantAndMatcher() public {
        vm.prank(alice);
        vonare.register();
        vm.prank(alice);
        vonare.registerMatcher();

        assertTrue(vonare.isParticipant(alice));
        assertTrue(vonare.isMatcher(alice));
    }

    function test_dualRole_registerOrderDoesNotMatter() public {
        // matcher first, then participant
        vm.prank(bob);
        vonare.registerMatcher();
        vm.prank(bob);
        vonare.register();

        assertTrue(vonare.isParticipant(bob));
        assertTrue(vonare.isMatcher(bob));
    }

    function test_dualRole_doubleParticipantStillReverts() public {
        vm.prank(alice);
        vonare.register();
        vm.prank(alice);
        vonare.registerMatcher();

        // Re-registering as participant should still revert
        vm.prank(alice);
        vm.expectRevert(Vonare.AlreadyRegistered.selector);
        vonare.register();
    }

    function test_dualRole_doubleMatcherStillReverts() public {
        vm.prank(alice);
        vonare.registerMatcher();
        vm.prank(alice);
        vonare.register();

        // Re-registering as matcher should still revert
        vm.prank(alice);
        vm.expectRevert(Vonare.AlreadyRegistered.selector);
        vonare.registerMatcher();
    }

    // ─── Scale ──────────────────────────────────────────────────────

    function test_register_manyParticipants() public {
        uint256 count = 50;
        address[] memory addrs = _registerMany(count);

        for (uint256 i = 0; i < count; i++) {
            assertTrue(vonare.isParticipant(addrs[i]));
        }
    }
}
