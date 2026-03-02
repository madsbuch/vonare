# Vonare — Key Exchange Brief

## Overview

Vonare participants have two types of profiles: a public profile visible to everyone, and a private profile that is only accessible after a mutual expression of interest. The private profile is end-to-end encrypted. The server cannot read it. The key exchange happens entirely client-side.

## Keypairs

Each participant holds two keypairs:

### Profile Keypair

- **Purpose:** encrypts and decrypts the participant's private profile
- **Private key:** never leaves the device, never shared directly
- **Public key:** stored on the server, used by matches to verify encrypted packages

### Comms Keypair

- **Purpose:** used solely to transfer the profile private key to a match
- **Private key:** derived deterministically from the participant's Ethereum wallet — always recoverable
- **Public key:** stored on the server, used by matches to encrypt key packages

## Comms Key Derivation

The comms private key is derived from a signed message using the participant's Ethereum wallet. The same wallet always produces the same comms key — no key storage required.

```javascript
const signature = await signer.signMessage("vonare-encryption-key-v1");
const commsPrivateKey = keccak256(signature);
const commsPublicKey = derivePublicKey(commsPrivateKey);
```

## Registration Flow

```
1. Participant connects wallet
2. App derives comms keypair from wallet signature
3. App generates profile keypair (random)
4. App stores profile private key securely (local device)
5. App posts comms public key   → POST /keys/:address/comms
6. App posts profile public key → POST /keys/:address/profile
7. Participant creates public profile  → POST /profiles (publicProfile)
8. Participant creates private profile → encrypted with profile private key
                                       → POST /profiles (encryptedPrivateProfile)
```

## Match Flow (triggered by SwipeRight on-chain)

When participant A swipes right on participant B:

### A sends their profile key to B

```
1. A's app detects SwipeRight event on-chain
2. A fetches B's comms public key  → GET /keys/B/comms
3. A encrypts A's profile private key using B's comms public key
4. A posts the encrypted package   → POST /key-packages { from: A, to: B }
```

### B receives and decrypts A's private profile

```
5. B's app polls for new key packages → GET /key-packages
6. B derives comms private key from wallet signature
7. B decrypts the package → receives A's profile private key
8. B fetches A's encrypted private profile → GET /profiles/A/private
9. B decrypts locally using A's profile private key
10. B can now read A's private profile
```

### B sends their profile key back to A (if interested)

```
11. B fetches A's comms public key → GET /keys/A/comms
12. B encrypts B's profile private key using A's comms public key
13. B posts the package            → POST /key-packages { from: B, to: A }
14. A's app polls for new packages → GET /key-packages
15. A decrypts → receives B's profile private key
16. A fetches and decrypts B's private profile
```

## What the Server Holds

| Data                       | Readable by server?        |
| -------------------------- | -------------------------- |
| Public profiles            | Yes (intentionally public) |
| Encrypted private profiles | No                         |
| Comms public keys          | Yes (intentionally public) |
| Profile public keys        | Yes (intentionally public) |
| Encrypted key packages     | No                         |

## What the Contract Holds

The contract holds nothing related to encryption or profiles. The `SwipeRight` event is the on-chain trigger that authorises the server to accept a key package post. Without a corresponding on-chain event, the server rejects the key package.

## Libraries

- **eth-crypto** — ECIES encryption using Ethereum keypairs
- **ethers.js** — wallet interaction and message signing

## Future: ZK Privacy

In the current prototype, the `SwipeRight` event reveals on-chain that address A expressed interest in address B. This is a known privacy limitation. The v2 roadmap replaces this with Semaphore-based anonymous signalling, so that swipe activity cannot be linked to real-world identities.
