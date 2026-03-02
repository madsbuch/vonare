import { describe, test, expect, beforeEach } from "bun:test";
import { resetStores, resetContractState } from "./setup";
import { createApp } from "./app";
import { TEST_ACCOUNTS, signBody, authHeaders, jsonRequest } from "./helpers";

const BASE = "http://localhost";

describe("Encryption Keys", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    resetStores();
    resetContractState();
    app = createApp();
  });

  describe("POST /v1/keys/:address/comms", () => {
    test("stores comms public key", async () => {
      const body = { commsPublicKey: "0xcomms-public-key-hex" };
      const signature = await signBody(TEST_ACCOUNTS.alice, body);

      const res = await app.handle(
        jsonRequest(
          `${BASE}/v1/keys/${TEST_ACCOUNTS.alice.address}/comms`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      expect(res.status).toBe(201);
    });

    test("rejects when address param does not match signer", async () => {
      const body = { commsPublicKey: "0xcomms-key" };
      const signature = await signBody(TEST_ACCOUNTS.alice, body);

      const res = await app.handle(
        jsonRequest(
          `${BASE}/v1/keys/${TEST_ACCOUNTS.bob.address}/comms`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      expect(res.status).toBe(403);
    });
  });

  describe("GET /v1/keys/:address/comms", () => {
    test("returns comms public key", async () => {
      // Store key first
      const body = { commsPublicKey: "0xcomms-public-key-hex" };
      const signature = await signBody(TEST_ACCOUNTS.alice, body);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/keys/${TEST_ACCOUNTS.alice.address}/comms`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      // Fetch key (no auth)
      const res = await app.handle(
        new Request(`${BASE}/v1/keys/${TEST_ACCOUNTS.alice.address}/comms`)
      );

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.commsPublicKey).toBe("0xcomms-public-key-hex");
      expect(json.address).toBe(TEST_ACCOUNTS.alice.address.toLowerCase());
    });

    test("returns 404 when key does not exist", async () => {
      const res = await app.handle(
        new Request(`${BASE}/v1/keys/0xnonexistent/comms`)
      );

      expect(res.status).toBe(404);
      const json = await res.json();
      expect(json.code).toBe("NOT_FOUND");
    });
  });

  describe("POST /v1/keys/:address/profile", () => {
    test("stores profile public key", async () => {
      const body = { profilePublicKey: "0xprofile-public-key-hex" };
      const signature = await signBody(TEST_ACCOUNTS.alice, body);

      const res = await app.handle(
        jsonRequest(
          `${BASE}/v1/keys/${TEST_ACCOUNTS.alice.address}/profile`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      expect(res.status).toBe(201);
    });

    test("rejects when address param does not match signer", async () => {
      const body = { profilePublicKey: "0xprofile-key" };
      const signature = await signBody(TEST_ACCOUNTS.alice, body);

      const res = await app.handle(
        jsonRequest(
          `${BASE}/v1/keys/${TEST_ACCOUNTS.bob.address}/profile`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      expect(res.status).toBe(403);
    });
  });

  describe("GET /v1/keys/:address/profile", () => {
    test("returns profile public key", async () => {
      // Store key first
      const body = { profilePublicKey: "0xprofile-public-key-hex" };
      const signature = await signBody(TEST_ACCOUNTS.alice, body);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/keys/${TEST_ACCOUNTS.alice.address}/profile`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      // Fetch key (no auth)
      const res = await app.handle(
        new Request(`${BASE}/v1/keys/${TEST_ACCOUNTS.alice.address}/profile`)
      );

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.profilePublicKey).toBe("0xprofile-public-key-hex");
    });

    test("returns 404 when key does not exist", async () => {
      const res = await app.handle(
        new Request(`${BASE}/v1/keys/0xnonexistent/profile`)
      );

      expect(res.status).toBe(404);
      const json = await res.json();
      expect(json.code).toBe("NOT_FOUND");
    });
  });

  describe("key update flow", () => {
    test("can update comms key", async () => {
      // Store initial key
      const body1 = { commsPublicKey: "0xkey-v1" };
      const sig1 = await signBody(TEST_ACCOUNTS.alice, body1);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/keys/${TEST_ACCOUNTS.alice.address}/comms`,
          "POST",
          body1,
          authHeaders(TEST_ACCOUNTS.alice.address, sig1)
        )
      );

      // Update key
      const body2 = { commsPublicKey: "0xkey-v2" };
      const sig2 = await signBody(TEST_ACCOUNTS.alice, body2);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/keys/${TEST_ACCOUNTS.alice.address}/comms`,
          "POST",
          body2,
          authHeaders(TEST_ACCOUNTS.alice.address, sig2)
        )
      );

      // Verify updated
      const res = await app.handle(
        new Request(`${BASE}/v1/keys/${TEST_ACCOUNTS.alice.address}/comms`)
      );
      const json = await res.json();
      expect(json.commsPublicKey).toBe("0xkey-v2");
    });
  });
});
