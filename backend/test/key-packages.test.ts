import { describe, test, expect, beforeEach } from "bun:test";
import {
  resetStores,
  resetContractState,
  contractState,
} from "./setup";
import { createApp } from "./app";
import { TEST_ACCOUNTS, signBody, authHeaders, jsonRequest } from "./helpers";

const BASE = "http://localhost";

describe("Key Packages", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    resetStores();
    resetContractState();
    app = createApp();
  });

  describe("POST /v1/key-packages", () => {
    test("creates key package when on-chain swipe exists", async () => {
      // Register on-chain swipe
      contractState.swipeRightPairs.add(
        `${TEST_ACCOUNTS.alice.address.toLowerCase()}:${TEST_ACCOUNTS.bob.address.toLowerCase()}`
      );

      const body = {
        from: TEST_ACCOUNTS.alice.address,
        to: TEST_ACCOUNTS.bob.address,
        encryptedProfilePrivateKey: "base64-encrypted-key",
      };

      const signature = await signBody(TEST_ACCOUNTS.alice, body);

      const res = await app.handle(
        jsonRequest(
          `${BASE}/v1/key-packages`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      expect(res.status).toBe(201);
    });

    test("rejects when no on-chain swipe exists", async () => {
      // No swipe registered in contractState

      const body = {
        from: TEST_ACCOUNTS.alice.address,
        to: TEST_ACCOUNTS.bob.address,
        encryptedProfilePrivateKey: "base64-encrypted-key",
      };

      const signature = await signBody(TEST_ACCOUNTS.alice, body);

      const res = await app.handle(
        jsonRequest(
          `${BASE}/v1/key-packages`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.code).toBe("NO_ONCHAIN_SWIPE");
    });

    test("rejects when from address does not match signer", async () => {
      contractState.swipeRightPairs.add(
        `${TEST_ACCOUNTS.bob.address.toLowerCase()}:${TEST_ACCOUNTS.charlie.address.toLowerCase()}`
      );

      const body = {
        from: TEST_ACCOUNTS.bob.address, // Claiming to be Bob
        to: TEST_ACCOUNTS.charlie.address,
        encryptedProfilePrivateKey: "base64-encrypted-key",
      };

      // But signing as Alice
      const signature = await signBody(TEST_ACCOUNTS.alice, body);

      const res = await app.handle(
        jsonRequest(
          `${BASE}/v1/key-packages`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      expect(res.status).toBe(403);
    });
  });

  describe("GET /v1/key-packages", () => {
    test("returns key packages addressed to authenticated user", async () => {
      // Create two packages for Bob
      contractState.swipeRightPairs.add(
        `${TEST_ACCOUNTS.alice.address.toLowerCase()}:${TEST_ACCOUNTS.bob.address.toLowerCase()}`
      );
      contractState.swipeRightPairs.add(
        `${TEST_ACCOUNTS.charlie.address.toLowerCase()}:${TEST_ACCOUNTS.bob.address.toLowerCase()}`
      );

      // Alice sends to Bob
      const body1 = {
        from: TEST_ACCOUNTS.alice.address,
        to: TEST_ACCOUNTS.bob.address,
        encryptedProfilePrivateKey: "alice-key-for-bob",
      };
      const sig1 = await signBody(TEST_ACCOUNTS.alice, body1);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/key-packages`,
          "POST",
          body1,
          authHeaders(TEST_ACCOUNTS.alice.address, sig1)
        )
      );

      // Charlie sends to Bob
      const body2 = {
        from: TEST_ACCOUNTS.charlie.address,
        to: TEST_ACCOUNTS.bob.address,
        encryptedProfilePrivateKey: "charlie-key-for-bob",
      };
      const sig2 = await signBody(TEST_ACCOUNTS.charlie, body2);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/key-packages`,
          "POST",
          body2,
          authHeaders(TEST_ACCOUNTS.charlie.address, sig2)
        )
      );

      // Bob fetches his packages
      // GET with empty body — sign the empty string
      const getSig = await signBody(TEST_ACCOUNTS.bob, "");

      const res = await app.handle(
        new Request(`${BASE}/v1/key-packages`, {
          headers: authHeaders(TEST_ACCOUNTS.bob.address, getSig),
        })
      );

      expect(res.status).toBe(200);
      const packages = await res.json();
      expect(packages).toHaveLength(2);
      expect(packages[0].to).toBe(TEST_ACCOUNTS.bob.address.toLowerCase());
    });

    test("returns empty array when no packages exist", async () => {
      const getSig = await signBody(TEST_ACCOUNTS.alice, "");

      const res = await app.handle(
        new Request(`${BASE}/v1/key-packages`, {
          headers: authHeaders(TEST_ACCOUNTS.alice.address, getSig),
        })
      );

      expect(res.status).toBe(200);
      const packages = await res.json();
      expect(packages).toHaveLength(0);
    });

    test("only returns packages for the authenticated user", async () => {
      // Create package for Alice
      contractState.swipeRightPairs.add(
        `${TEST_ACCOUNTS.bob.address.toLowerCase()}:${TEST_ACCOUNTS.alice.address.toLowerCase()}`
      );

      const body = {
        from: TEST_ACCOUNTS.bob.address,
        to: TEST_ACCOUNTS.alice.address,
        encryptedProfilePrivateKey: "bob-key-for-alice",
      };
      const sig = await signBody(TEST_ACCOUNTS.bob, body);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/key-packages`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.bob.address, sig)
        )
      );

      // Charlie should see nothing
      const getSig = await signBody(TEST_ACCOUNTS.charlie, "");
      const res = await app.handle(
        new Request(`${BASE}/v1/key-packages`, {
          headers: authHeaders(TEST_ACCOUNTS.charlie.address, getSig),
        })
      );

      const packages = await res.json();
      expect(packages).toHaveLength(0);
    });
  });
});
