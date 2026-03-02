// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script, console} from "forge-std/Script.sol";
import {Vonare} from "../src/Vonare.sol";

contract Deploy is Script {
    // Placeholder treasury address (Gnosis Safe)
    address constant TREASURY = 0x1234567890AbcdEF1234567890aBcdef12345678;

    // Base Sepolia USDC
    address constant USDC_BASE_SEPOLIA = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;

    uint256 constant SWIPE_FEE = 1e6; // 1 USDC (6 decimals)
    uint256 constant MATCHER_FEE_PERCENT = 70; // 70% to matcher, 30% to treasury
    uint256 constant BUFFER_CAP = 10;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(deployerPrivateKey);

        Vonare vonare = new Vonare(
            USDC_BASE_SEPOLIA,
            TREASURY,
            SWIPE_FEE,
            MATCHER_FEE_PERCENT,
            BUFFER_CAP
        );

        console.log("Vonare deployed at:", address(vonare));
        console.log("Treasury:", TREASURY);
        console.log("USDC:", USDC_BASE_SEPOLIA);

        vm.stopBroadcast();
    }
}
