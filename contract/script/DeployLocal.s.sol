// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script, console} from "forge-std/Script.sol";
import {Vonare} from "../src/Vonare.sol";
import {MockUSDC} from "../src/MockUSDC.sol";

contract DeployLocal is Script {
    uint256 constant SWIPE_FEE = 1e6; // 1 USDC
    uint256 constant MATCHER_FEE_PERCENT = 70;
    uint256 constant BUFFER_CAP = 10;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        vm.startBroadcast(deployerPrivateKey);

        // Deploy MockUSDC
        MockUSDC usdc = new MockUSDC();
        console.log("MockUSDC deployed at:", address(usdc));

        // Deploy Vonare with deployer as treasury
        Vonare vonare = new Vonare(
            address(usdc),
            deployer, // treasury = deployer for local dev
            SWIPE_FEE,
            MATCHER_FEE_PERCENT,
            BUFFER_CAP
        );
        console.log("Vonare deployed at:", address(vonare));

        vm.stopBroadcast();
    }
}
