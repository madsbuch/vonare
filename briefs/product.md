# Vonare — Product Brief

## What We're Building (Prototype)

A demo application that runs on the Vonare protocol. The purpose of the demo is to prove the protocol works end-to-end — not to build a consumer product. It should be functional, not polished.

## Users

Three types of users interact with the demo:

**Participants** — people open to connection. They have a public profile and a private profile. They browse leads proposed by matchers, swipe right (pay) or swipe left (free), and exchange private profiles with mutual matches.

**Matchers** — people or algorithms that propose participants to one another. They maintain a buffer of leads per participant, earn a fee on every swipe right, and refill the buffer as leads are consumed.

**Vonare (the org)** — receives the spread between what daters pay and what matchers earn. Managed via a Gnosis Safe multisig.

## Core User Flows

### Participant Registration

1. Connect MetaMask wallet
2. App derives comms keypair from wallet signature
3. Generate profile keypair
4. Create public profile (name, age, bio, photo)
5. Create private profile (additional info, contact details)
6. Private profile is encrypted client-side before upload
7. Keys and profiles posted to server

### Browsing as a Dater

1. Participant sees a stack of leads proposed by matchers
2. Each lead shows the lead's public profile only
3. Swipe right → USDC payment approved → fee splits on-chain → key exchange initiated
4. Swipe left → lead popped silently → no payment

### Receiving a Match

1. Participant is notified (polling) that someone swiped right on them
2. They can view the dater's public profile
3. If interested, they send their own profile key back
4. Both parties can now view each other's private profiles

### Matcher Flow

1. Connect wallet, register as matcher on-chain
2. Browse registered participants
3. Push leads into a participant's buffer (up to cap of 10)
4. Receive on-chain fee on every swipe right
5. Monitor buffer sizes, refill as leads are consumed

## Screens (Prototype)

### Participant

- `/register` — onboarding, wallet connect, profile creation
- `/browse` — lead stack, swipe interface
- `/matches` — list of mutual matches, private profile access

### Matcher

- `/matcher/register` — matcher onboarding
- `/matcher/dashboard` — participant list, buffer management, earnings

### Shared

- `/profile/:address` — public profile view

## Technical Stack (Recommended)

**Frontend:** Next.js + wagmi + viem (wallet interaction)

**Smart contracts:** Solidity + Foundry, deployed on Base Sepolia

**Server:** Node.js + Express (simple REST API, see server API spec)

**Database:** PostgreSQL (profiles, keys, key packages)

**Encryption:** eth-crypto (ECIES key exchange)

**Treasury:** Gnosis Safe on Base Sepolia

## Out of Scope (Prototype)

- Push notifications (use polling)
- Mobile app
- Photo upload (use URLs)
- ZK privacy (v2)
- EURC (use USDC testnet tokens)
- Matching algorithm (matchers push leads manually in the demo)
- Reporting or moderation

## Success Criteria

The prototype is successful if:

1. A participant can register and create public + private profiles
2. A matcher can push leads into a participant's buffer
3. A participant can swipe right, triggering an on-chain USDC payment split
4. The key exchange completes and both parties can read each other's private profiles
5. The Vonare Safe treasury receives the correct spread

That's it. Everything else is future work.
