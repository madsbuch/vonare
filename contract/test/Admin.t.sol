// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {VonareTestBase} from "./Base.t.sol";
import {Vonare} from "../src/Vonare.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract AdminTest is VonareTestBase {
    // ─── Constructor Values ─────────────────────────────────────────

    function test_constructor_setsUSDC() public view {
        assertEq(address(vonare.usdc()), address(usdc));
    }

    function test_constructor_setsTreasury() public view {
        assertEq(vonare.treasury(), treasury);
    }

    function test_constructor_setsSwipeFee() public view {
        assertEq(vonare.swipeFee(), SWIPE_FEE);
    }

    function test_constructor_setsMatcherFeePercent() public view {
        assertEq(vonare.matcherFeePercent(), MATCHER_FEE_PERCENT);
    }

    function test_constructor_setsBufferCap() public view {
        assertEq(vonare.bufferCap(), BUFFER_CAP);
    }

    function test_constructor_setsOwner() public view {
        assertEq(vonare.owner(), owner);
    }

    // ─── setTreasury ────────────────────────────────────────────────

    function test_setTreasury_updatesValue() public {
        address newTreasury = makeAddr("newTreasury");
        vonare.setTreasury(newTreasury);
        assertEq(vonare.treasury(), newTreasury);
        assertEq(vonare.treasuryAddress(), newTreasury);
    }

    function test_setTreasury_canSetToZeroAddress() public {
        vonare.setTreasury(address(0));
        assertEq(vonare.treasury(), address(0));
    }

    function test_setTreasury_revertsIfNotOwner() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vonare.setTreasury(alice);
    }

    // ─── setSwipeFee ────────────────────────────────────────────────

    function test_setSwipeFee_updatesValue() public {
        vonare.setSwipeFee(5e6);
        assertEq(vonare.swipeFee(), 5e6);
    }

    function test_setSwipeFee_canSetToZero() public {
        vonare.setSwipeFee(0);
        assertEq(vonare.swipeFee(), 0);
    }

    function test_setSwipeFee_canSetToLargeValue() public {
        vonare.setSwipeFee(type(uint256).max);
        assertEq(vonare.swipeFee(), type(uint256).max);
    }

    function test_setSwipeFee_revertsIfNotOwner() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vonare.setSwipeFee(0);
    }

    // ─── setMatcherFeePercent ───────────────────────────────────────

    function test_setMatcherFeePercent_updatesValue() public {
        vonare.setMatcherFeePercent(50);
        assertEq(vonare.matcherFeePercent(), 50);
    }

    function test_setMatcherFeePercent_canSetToZero() public {
        vonare.setMatcherFeePercent(0);
        assertEq(vonare.matcherFeePercent(), 0);
    }

    function test_setMatcherFeePercent_canSetToHundred() public {
        vonare.setMatcherFeePercent(100);
        assertEq(vonare.matcherFeePercent(), 100);
    }

    function test_setMatcherFeePercent_revertsIfNotOwner() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vonare.setMatcherFeePercent(50);
    }

    // ─── setBufferCap ───────────────────────────────────────────────

    function test_setBufferCap_updatesValue() public {
        vonare.setBufferCap(20);
        assertEq(vonare.bufferCap(), 20);
    }

    function test_setBufferCap_canSetToZero() public {
        vonare.setBufferCap(0);
        assertEq(vonare.bufferCap(), 0);
    }

    function test_setBufferCap_canSetToOne() public {
        vonare.setBufferCap(1);
        assertEq(vonare.bufferCap(), 1);
    }

    function test_setBufferCap_revertsIfNotOwner() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vonare.setBufferCap(0);
    }

    function test_setBufferCap_lowerCapDoesNotTruncateExistingBuffer() public {
        _registerParticipants();
        _registerMatcher(matcher1);

        // Fill buffer with 5 leads
        address[] memory leads = _registerMany(5);
        for (uint256 i = 0; i < 5; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, leads[i]);
        }
        assertEq(vonare.bufferSize(matcher1, alice), 5);

        // Lower cap to 3 — existing buffer of 5 remains
        vonare.setBufferCap(3);

        assertEq(vonare.bufferSize(matcher1, alice), 5);

        // But can't push more
        address extra = makeAddr("newlead");
        vm.prank(extra);
        vonare.register();
        vm.prank(matcher1);
        vm.expectRevert(Vonare.BufferFull.selector);
        vonare.pushLead(alice, extra);
    }

    function test_setBufferCap_higherCapAllowsMorePushes() public {
        _registerParticipants();
        _registerMatcher(matcher1);

        // Fill to default cap
        address[] memory leads = _registerMany(BUFFER_CAP);
        for (uint256 i = 0; i < BUFFER_CAP; i++) {
            vm.prank(matcher1);
            vonare.pushLead(alice, leads[i]);
        }

        // Raise cap
        vonare.setBufferCap(BUFFER_CAP + 5);

        // Now can push more
        address extra = makeAddr("extra_lead");
        vm.prank(extra);
        vonare.register();
        vm.prank(matcher1);
        vonare.pushLead(alice, extra);

        assertEq(vonare.bufferSize(matcher1, alice), BUFFER_CAP + 1);
    }

    // ─── Only Matcher Addresses ─────────────────────────────────────

    function test_allAdminFunctions_revertForMatcher() public {
        _registerMatcher(matcher1);

        vm.startPrank(matcher1);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, matcher1));
        vonare.setTreasury(matcher1);

        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, matcher1));
        vonare.setSwipeFee(0);

        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, matcher1));
        vonare.setMatcherFeePercent(0);

        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, matcher1));
        vonare.setBufferCap(0);
        vm.stopPrank();
    }

    function test_allAdminFunctions_revertForParticipant() public {
        vm.prank(alice);
        vonare.register();

        vm.startPrank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vonare.setTreasury(alice);

        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vonare.setSwipeFee(0);

        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vonare.setMatcherFeePercent(0);

        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        vonare.setBufferCap(0);
        vm.stopPrank();
    }
}
