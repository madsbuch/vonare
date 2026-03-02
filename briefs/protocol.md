# Vonare — Protocol Brief

## Overview

The Vonare protocol is a set of smart contracts deployed on Base (EVM-compatible). It handles participant registration, matcher buffers, swipe payments, and fee distribution. It does not handle profiles, encryption, or matching logic — those are off-chain concerns.

## Chain

- **Network:** Base (L2 on Ethereum)
- **Testnet:** Base Sepolia
- **Token:** USDC (prototype) → EURC (production)
- **Treasury:** Gnosis Safe multisig

## Participants

All users are **participants**. There is no fixed dater/lead distinction in the protocol. The same address can be proposed as a lead by a matcher and browse as a dater simultaneously.

**Matchers** are a separate registered role. They propose participants to one another and earn a fee on each swipe right.

## Fee Model

```
Dater pays X USDC
→ Matcher receives X * matcherFeePercent / 100
→ Vonare Safe treasury receives the remainder
```

The split is set by the contract owner and is publicly readable on-chain.

## Smart Contract API

### Registration

```solidity
// Register as a participant
function register() external;

// Register as a matcher
function registerMatcher() external;
```

### Buffer Management

```solidity
// Matcher pushes a lead into a participant's buffer
// Reverts if buffer is at cap (default: 10)
function pushLead(address to, address lead) external onlyMatcher;
```

### Swiping

```solidity
// Swipe right on the next lead in a matcher's buffer
// Pulls USDC from caller, splits to matcher + treasury, pops lead
function swipeRight(address matcher) external;

// Swipe left — pops lead silently, no payment
function swipeLeft(address matcher) external;
```

### View Functions

```solidity
function bufferSize(address matcher, address to) external view returns (uint256);
function bufferCap() external view returns (uint256);
function matcherFeePercent() external view returns (uint256);
function treasuryAddress() external view returns (address);
```

### Events

```solidity
event Registered(address indexed participant);
event MatcherRegistered(address indexed matcher);
event LeadPushed(address indexed matcher, address indexed to, address indexed lead);
event SwipeRight(address indexed matcher, address indexed to, address indexed lead);
event SwipeLeft(address indexed matcher, address indexed to, address indexed lead);
```

## Buffer Mechanics

Each matcher maintains a buffer of leads per participant, capped at `bufferCap` (default 10).

- Matcher calls `pushLead(to, lead)` to add a lead to the buffer
- When the participant swipes (either direction), the lead is popped from the buffer
- Matcher is notified off-chain (via event listening) and can immediately push a new lead
- This ensures the participant always has leads ready — no waiting for matcher responses

## Dependencies

- **OpenZeppelin SafeERC20** — for safe USDC transfers
- **Foundry** — for development and testing
- **Gnosis Safe** — for treasury multisig

## Tooling

```
forge init vonare-contracts
forge install OpenZeppelin/openzeppelin-contracts
forge test
forge script script/Deploy.s.sol --rpc-url base_sepolia --broadcast
```

## Future: ZK Privacy

The prototype exposes participant addresses and swipe activity on-chain. Before general availability, the protocol will integrate **Semaphore** for anonymous group signalling, so that:

- Participant identities are not linkable to on-chain activity
- Swipe targets are not revealed on-chain
- Nullifiers prevent double-swiping without revealing identity

This is a deliberate v2 concern. The contract architecture is designed to accommodate this upgrade.
