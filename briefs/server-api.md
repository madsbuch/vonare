# Vonare — Server API Spec

## Overview

The Vonare server is minimal by design. It stores encrypted blobs it cannot read, and public keys it does not use. All sensitive operations happen client-side. The server is not trusted — it is storage.

## Authentication

All mutating endpoints require a signed message proving ownership of the Ethereum address.

```
X-Vonare-Address: 0x...
X-Vonare-Signature: 0x...  (EIP-191 signature of the request body)
```

The server verifies the signature before accepting any write.

## Base URL

```
https://api.vonare.org/v1
```

---

## Profiles

### POST /profiles

Register or update a participant's profiles.

**Auth required:** yes

**Body:**

```json
{
  "address": "0x...",
  "publicProfile": {
    "displayName": "string",
    "age": "number",
    "bio": "string",
    "photoUrl": "string"
  },
  "encryptedPrivateProfile": "string (base64 encrypted blob)"
}
```

**Response:** `201 Created`

---

### GET /profiles/:address/public

Fetch a participant's public profile. Available to anyone.

**Auth required:** no

**Response:**

```json
{
  "address": "0x...",
  "displayName": "string",
  "age": "number",
  "bio": "string",
  "photoUrl": "string"
}
```

---

### GET /profiles/:address/private

Fetch a participant's encrypted private profile.

**Auth required:** no (blob is encrypted, useless without the profile private key)

**Response:**

```json
{
  "address": "0x...",
  "encryptedPrivateProfile": "string (base64)"
}
```

---

## Encryption Keys

### POST /keys/:address/comms

Store a participant's comms public key. Set once on registration.

**Auth required:** yes

**Body:**

```json
{
  "commsPublicKey": "string (hex)"
}
```

**Response:** `201 Created`

---

### GET /keys/:address/comms

Fetch a participant's comms public key.

**Auth required:** no

**Response:**

```json
{
  "address": "0x...",
  "commsPublicKey": "string (hex)"
}
```

---

### POST /keys/:address/profile

Store a participant's profile public key. Set once on registration.

**Auth required:** yes

**Body:**

```json
{
  "profilePublicKey": "string (hex)"
}
```

**Response:** `201 Created`

---

### GET /keys/:address/profile

Fetch a participant's profile public key.

**Auth required:** no

**Response:**

```json
{
  "address": "0x...",
  "profilePublicKey": "string (hex)"
}
```

---

## Key Packages

Key packages are how participants transfer their profile private key to a match. The server stores encrypted blobs it cannot read.

### POST /key-packages

Post a key package to a match.

**Auth required:** yes

**Precondition:** server verifies a `SwipeRight` event exists on-chain linking `from` and `to` before accepting.

**Body:**

```json
{
  "from": "0x...",
  "to": "0x...",
  "encryptedProfilePrivateKey": "string (base64, encrypted with recipient's comms public key)"
}
```

**Response:** `201 Created`

---

### GET /key-packages

Fetch all key packages addressed to the authenticated participant.

**Auth required:** yes

**Response:**

```json
[
  {
    "from": "0x...",
    "to": "0x...",
    "encryptedProfilePrivateKey": "string (base64)",
    "createdAt": "ISO8601"
  }
]
```

---

## Matchers

### GET /matchers

List all registered matchers.

**Auth required:** no

**Response:**

```json
[
  {
    "address": "0x...",
    "displayName": "string",
    "bio": "string"
  }
]
```

---

### POST /matchers/:address

Register or update matcher metadata.

**Auth required:** yes (must be a registered matcher on-chain)

**Body:**

```json
{
  "displayName": "string",
  "bio": "string"
}
```

**Response:** `201 Created`

---

## Events (Webhook / Polling)

The server listens to on-chain events and surfaces them via a polling endpoint for the prototype. (WebSocket or push notifications in production.)

### GET /events/:address

Fetch recent on-chain events relevant to an address.

**Auth required:** yes

**Response:**

```json
[
  {
    "type": "LeadPushed | SwipeRight | SwipeLeft",
    "matcher": "0x...",
    "from": "0x...",
    "lead": "0x...",
    "blockNumber": "number",
    "timestamp": "ISO8601"
  }
]
```

---

## Error Responses

```json
{
  "error": "string",
  "code": "string"
}
```

| Code                | Meaning                                        |
| ------------------- | ---------------------------------------------- |
| `INVALID_SIGNATURE` | Request signature did not verify               |
| `NOT_REGISTERED`    | Address is not registered on-chain             |
| `NO_ONCHAIN_SWIPE`  | No SwipeRight event found for this key package |
| `BUFFER_FULL`       | Matcher buffer is at cap                       |
| `NOT_FOUND`         | Resource does not exist                        |
