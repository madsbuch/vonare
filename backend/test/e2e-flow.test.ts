import { describe, test, expect, beforeEach } from "bun:test";
import {
  resetStores,
  resetContractState,
  contractState,
} from "./setup";
import { createApp } from "./app";
import { TEST_ACCOUNTS, signBody, authHeaders, jsonRequest } from "./helpers";

const BASE = "http://localhost";

describe("End-to-end flows", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    resetStores();
    resetContractState();
    app = createApp();
  });

  test("health check", async () => {
    const res = await app.handle(new Request(`${BASE}/`));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("ok");
  });

  test("full registration flow: profile + keys", async () => {
    const alice = TEST_ACCOUNTS.alice;

    // 1. Post comms public key
    const commsBody = { commsPublicKey: "0xcomms-key-alice" };
    const commsSig = await signBody(alice, commsBody);
    const commsRes = await app.handle(
      jsonRequest(
        `${BASE}/v1/keys/${alice.address}/comms`,
        "POST",
        commsBody,
        authHeaders(alice.address, commsSig)
      )
    );
    expect(commsRes.status).toBe(201);

    // 2. Post profile public key
    const profileKeyBody = { profilePublicKey: "0xprofile-key-alice" };
    const profileKeySig = await signBody(alice, profileKeyBody);
    const profileKeyRes = await app.handle(
      jsonRequest(
        `${BASE}/v1/keys/${alice.address}/profile`,
        "POST",
        profileKeyBody,
        authHeaders(alice.address, profileKeySig)
      )
    );
    expect(profileKeyRes.status).toBe(201);

    // 3. Create profile
    const profileBody = {
      address: alice.address,
      publicProfile: {
        displayName: "Alice",
        age: 28,
        bio: "Hiking enthusiast",
        photoUrl: "https://example.com/alice.jpg",
      },
      encryptedPrivateProfile: "base64-encrypted-private-profile",
    };
    const profileSig = await signBody(alice, profileBody);
    const profileRes = await app.handle(
      jsonRequest(
        `${BASE}/v1/profiles`,
        "POST",
        profileBody,
        authHeaders(alice.address, profileSig)
      )
    );
    expect(profileRes.status).toBe(201);

    // 4. Verify all data is accessible
    const pubRes = await app.handle(
      new Request(`${BASE}/v1/profiles/${alice.address}/public`)
    );
    expect(pubRes.status).toBe(200);
    const pubProfile = await pubRes.json();
    expect(pubProfile.displayName).toBe("Alice");

    const commsGetRes = await app.handle(
      new Request(`${BASE}/v1/keys/${alice.address}/comms`)
    );
    const commsKey = await commsGetRes.json();
    expect(commsKey.commsPublicKey).toBe("0xcomms-key-alice");

    const profileKeyGetRes = await app.handle(
      new Request(`${BASE}/v1/keys/${alice.address}/profile`)
    );
    const profileKey = await profileKeyGetRes.json();
    expect(profileKey.profilePublicKey).toBe("0xprofile-key-alice");
  });

  test("full match flow: swipe right + key exchange", async () => {
    const alice = TEST_ACCOUNTS.alice;
    const bob = TEST_ACCOUNTS.bob;

    // Setup: both register profiles and keys
    for (const account of [alice, bob]) {
      const commsBody = {
        commsPublicKey: `0xcomms-${account.address.slice(0, 6)}`,
      };
      const commsSig = await signBody(account, commsBody);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/keys/${account.address}/comms`,
          "POST",
          commsBody,
          authHeaders(account.address, commsSig)
        )
      );

      const profileBody = {
        address: account.address,
        publicProfile: {
          displayName: account === alice ? "Alice" : "Bob",
          age: 28,
          bio: "Test",
          photoUrl: "https://example.com/photo.jpg",
        },
        encryptedPrivateProfile: `encrypted-${account.address.slice(0, 6)}`,
      };
      const profileSig = await signBody(account, profileBody);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/profiles`,
          "POST",
          profileBody,
          authHeaders(account.address, profileSig)
        )
      );
    }

    // 1. Alice swipes right on Bob (on-chain event)
    contractState.swipeRightPairs.add(
      `${alice.address.toLowerCase()}:${bob.address.toLowerCase()}`
    );

    // 2. Alice fetches Bob's comms public key
    const bobCommsRes = await app.handle(
      new Request(`${BASE}/v1/keys/${bob.address}/comms`)
    );
    expect(bobCommsRes.status).toBe(200);

    // 3. Alice sends key package to Bob
    const keyPkgBody = {
      from: alice.address,
      to: bob.address,
      encryptedProfilePrivateKey: "alice-encrypted-key-for-bob",
    };
    const keyPkgSig = await signBody(alice, keyPkgBody);
    const keyPkgRes = await app.handle(
      jsonRequest(
        `${BASE}/v1/key-packages`,
        "POST",
        keyPkgBody,
        authHeaders(alice.address, keyPkgSig)
      )
    );
    expect(keyPkgRes.status).toBe(201);

    // 4. Bob polls for key packages
    const bobPollSig = await signBody(bob, "");
    const bobPkgRes = await app.handle(
      new Request(`${BASE}/v1/key-packages`, {
        headers: authHeaders(bob.address, bobPollSig),
      })
    );
    expect(bobPkgRes.status).toBe(200);
    const packages = await bobPkgRes.json();
    expect(packages).toHaveLength(1);
    expect(packages[0].from).toBe(alice.address.toLowerCase());
    expect(packages[0].encryptedProfilePrivateKey).toBe(
      "alice-encrypted-key-for-bob"
    );

    // 5. Bob fetches Alice's encrypted private profile
    const alicePrivRes = await app.handle(
      new Request(`${BASE}/v1/profiles/${alice.address}/private`)
    );
    expect(alicePrivRes.status).toBe(200);
    const alicePriv = await alicePrivRes.json();
    expect(alicePriv.encryptedPrivateProfile).toBeDefined();

    // 6. Bob sends key back to Alice (mutual match)
    contractState.swipeRightPairs.add(
      `${bob.address.toLowerCase()}:${alice.address.toLowerCase()}`
    );

    const bobKeyPkgBody = {
      from: bob.address,
      to: alice.address,
      encryptedProfilePrivateKey: "bob-encrypted-key-for-alice",
    };
    const bobKeyPkgSig = await signBody(bob, bobKeyPkgBody);
    const bobKeyPkgRes = await app.handle(
      jsonRequest(
        `${BASE}/v1/key-packages`,
        "POST",
        bobKeyPkgBody,
        authHeaders(bob.address, bobKeyPkgSig)
      )
    );
    expect(bobKeyPkgRes.status).toBe(201);

    // 7. Alice polls for key packages
    const alicePollSig = await signBody(alice, "");
    const alicePkgRes = await app.handle(
      new Request(`${BASE}/v1/key-packages`, {
        headers: authHeaders(alice.address, alicePollSig),
      })
    );
    const alicePackages = await alicePkgRes.json();
    expect(alicePackages).toHaveLength(1);
    expect(alicePackages[0].from).toBe(bob.address.toLowerCase());
  });

  test("matcher registration and listing flow", async () => {
    const alice = TEST_ACCOUNTS.alice;

    // Register as matcher on-chain
    contractState.matchers.add(alice.address.toLowerCase());

    // Register metadata on server
    const body = {
      displayName: "Alice's Matches",
      bio: "Premium matching service",
    };
    const sig = await signBody(alice, body);
    const res = await app.handle(
      jsonRequest(
        `${BASE}/v1/matchers/${alice.address}`,
        "POST",
        body,
        authHeaders(alice.address, sig)
      )
    );
    expect(res.status).toBe(201);

    // List matchers (no auth)
    const listRes = await app.handle(new Request(`${BASE}/v1/matchers`));
    const matchers = await listRes.json();
    expect(matchers).toHaveLength(1);
    expect(matchers[0].displayName).toBe("Alice's Matches");
  });
});
