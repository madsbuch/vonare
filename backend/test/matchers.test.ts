import { describe, test, expect, beforeEach } from "bun:test";
import {
  resetStores,
  resetContractState,
  contractState,
  stores,
} from "./setup";
import { createApp } from "./app";
import { TEST_ACCOUNTS, signBody, authHeaders, jsonRequest } from "./helpers";

const BASE = "http://localhost";

describe("Matchers", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    resetStores();
    resetContractState();
    app = createApp();
  });

  describe("GET /v1/matchers", () => {
    test("returns empty list when no matchers exist", async () => {
      const res = await app.handle(new Request(`${BASE}/v1/matchers`));

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json).toHaveLength(0);
    });

    test("returns all matchers", async () => {
      // Seed matchers directly in store
      stores.matchers.set("0xmatcher1", {
        address: "0xmatcher1",
        displayName: "Matcher One",
        bio: "Bio one",
      });
      stores.matchers.set("0xmatcher2", {
        address: "0xmatcher2",
        displayName: "Matcher Two",
        bio: "Bio two",
      });

      const res = await app.handle(new Request(`${BASE}/v1/matchers`));

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json).toHaveLength(2);
      expect(json[0].displayName).toBeDefined();
      expect(json[0].bio).toBeDefined();
    });

    test("does not require authentication", async () => {
      const res = await app.handle(new Request(`${BASE}/v1/matchers`));
      // Should not be 401
      expect(res.status).toBe(200);
    });
  });

  describe("POST /v1/matchers/:address", () => {
    test("registers matcher when on-chain registered", async () => {
      // Mark as registered matcher on-chain
      contractState.matchers.add(TEST_ACCOUNTS.alice.address.toLowerCase());

      const body = {
        displayName: "Alice Matcher",
        bio: "I match people",
      };
      const signature = await signBody(TEST_ACCOUNTS.alice, body);

      const res = await app.handle(
        jsonRequest(
          `${BASE}/v1/matchers/${TEST_ACCOUNTS.alice.address}`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      expect(res.status).toBe(201);

      // Verify it shows in the list
      const listRes = await app.handle(new Request(`${BASE}/v1/matchers`));
      const matchers = await listRes.json();
      expect(matchers).toHaveLength(1);
      expect(matchers[0].displayName).toBe("Alice Matcher");
    });

    test("rejects when not registered on-chain", async () => {
      // NOT marked as matcher on-chain

      const body = {
        displayName: "Fake Matcher",
        bio: "Not really a matcher",
      };
      const signature = await signBody(TEST_ACCOUNTS.alice, body);

      const res = await app.handle(
        jsonRequest(
          `${BASE}/v1/matchers/${TEST_ACCOUNTS.alice.address}`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.code).toBe("NOT_REGISTERED");
    });

    test("rejects when address param does not match signer", async () => {
      contractState.matchers.add(TEST_ACCOUNTS.bob.address.toLowerCase());

      const body = {
        displayName: "Impersonator",
        bio: "Evil",
      };
      const signature = await signBody(TEST_ACCOUNTS.alice, body);

      const res = await app.handle(
        jsonRequest(
          `${BASE}/v1/matchers/${TEST_ACCOUNTS.bob.address}`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      expect(res.status).toBe(403);
    });

    test("updates matcher metadata", async () => {
      contractState.matchers.add(TEST_ACCOUNTS.alice.address.toLowerCase());

      // Create
      const body1 = { displayName: "V1 Name", bio: "V1 Bio" };
      const sig1 = await signBody(TEST_ACCOUNTS.alice, body1);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/matchers/${TEST_ACCOUNTS.alice.address}`,
          "POST",
          body1,
          authHeaders(TEST_ACCOUNTS.alice.address, sig1)
        )
      );

      // Update
      const body2 = { displayName: "V2 Name", bio: "V2 Bio" };
      const sig2 = await signBody(TEST_ACCOUNTS.alice, body2);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/matchers/${TEST_ACCOUNTS.alice.address}`,
          "POST",
          body2,
          authHeaders(TEST_ACCOUNTS.alice.address, sig2)
        )
      );

      // Verify
      const listRes = await app.handle(new Request(`${BASE}/v1/matchers`));
      const matchers = await listRes.json();
      expect(matchers).toHaveLength(1);
      expect(matchers[0].displayName).toBe("V2 Name");
      expect(matchers[0].bio).toBe("V2 Bio");
    });
  });
});
