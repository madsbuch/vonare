import { describe, test, expect, beforeEach } from "bun:test";
import { resetStores, resetContractState } from "./setup";
import { createApp } from "./app";
import { TEST_ACCOUNTS, signBody, authHeaders, jsonRequest } from "./helpers";

const BASE = "http://localhost";

describe("Profiles", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    resetStores();
    resetContractState();
    app = createApp();
  });

  describe("POST /v1/profiles", () => {
    test("creates a new profile", async () => {
      const body = {
        address: TEST_ACCOUNTS.alice.address,
        publicProfile: {
          displayName: "Alice",
          age: 28,
          bio: "Love hiking",
          photoUrl: "https://example.com/alice.jpg",
        },
        encryptedPrivateProfile: "base64-encrypted-blob",
      };

      const signature = await signBody(TEST_ACCOUNTS.alice, body);

      const res = await app.handle(
        jsonRequest(
          `${BASE}/v1/profiles`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.success).toBe(true);
    });

    test("updates an existing profile", async () => {
      // Create initial profile
      const body1 = {
        address: TEST_ACCOUNTS.alice.address,
        publicProfile: {
          displayName: "Alice",
          age: 28,
          bio: "Version 1",
          photoUrl: "https://example.com/alice.jpg",
        },
        encryptedPrivateProfile: "encrypted-v1",
      };

      const sig1 = await signBody(TEST_ACCOUNTS.alice, body1);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/profiles`,
          "POST",
          body1,
          authHeaders(TEST_ACCOUNTS.alice.address, sig1)
        )
      );

      // Update profile
      const body2 = {
        address: TEST_ACCOUNTS.alice.address,
        publicProfile: {
          displayName: "Alice Updated",
          age: 29,
          bio: "Version 2",
          photoUrl: "https://example.com/alice-new.jpg",
        },
        encryptedPrivateProfile: "encrypted-v2",
      };

      const sig2 = await signBody(TEST_ACCOUNTS.alice, body2);
      const res = await app.handle(
        jsonRequest(
          `${BASE}/v1/profiles`,
          "POST",
          body2,
          authHeaders(TEST_ACCOUNTS.alice.address, sig2)
        )
      );

      expect(res.status).toBe(201);

      // Verify updated data
      const getRes = await app.handle(
        new Request(
          `${BASE}/v1/profiles/${TEST_ACCOUNTS.alice.address}/public`
        )
      );
      const profile = await getRes.json();
      expect(profile.displayName).toBe("Alice Updated");
      expect(profile.age).toBe(29);
    });

    test("rejects when body address does not match signer", async () => {
      const body = {
        address: TEST_ACCOUNTS.bob.address, // Claiming to be Bob
        publicProfile: {
          displayName: "Impersonator",
          age: 30,
          bio: "Evil",
          photoUrl: "https://example.com/evil.jpg",
        },
        encryptedPrivateProfile: "encrypted",
      };

      // Signing as Alice, but body says Bob
      const signature = await signBody(TEST_ACCOUNTS.alice, body);

      const res = await app.handle(
        jsonRequest(
          `${BASE}/v1/profiles`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, signature)
        )
      );

      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.code).toBe("INVALID_SIGNATURE");
    });
  });

  describe("GET /v1/profiles/:address/public", () => {
    test("returns public profile", async () => {
      // Create profile first
      const body = {
        address: TEST_ACCOUNTS.alice.address,
        publicProfile: {
          displayName: "Alice",
          age: 28,
          bio: "Love hiking",
          photoUrl: "https://example.com/alice.jpg",
        },
        encryptedPrivateProfile: "encrypted-blob",
      };

      const sig = await signBody(TEST_ACCOUNTS.alice, body);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/profiles`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, sig)
        )
      );

      // Fetch public profile (no auth required)
      const res = await app.handle(
        new Request(
          `${BASE}/v1/profiles/${TEST_ACCOUNTS.alice.address}/public`
        )
      );

      expect(res.status).toBe(200);
      const profile = await res.json();
      expect(profile.displayName).toBe("Alice");
      expect(profile.age).toBe(28);
      expect(profile.bio).toBe("Love hiking");
      expect(profile.photoUrl).toBe("https://example.com/alice.jpg");
      expect(profile).not.toHaveProperty("encryptedPrivateProfile");
    });

    test("returns 404 for non-existent profile", async () => {
      const res = await app.handle(
        new Request(`${BASE}/v1/profiles/0xnonexistent/public`)
      );

      expect(res.status).toBe(404);
      const json = await res.json();
      expect(json.code).toBe("NOT_FOUND");
    });
  });

  describe("GET /v1/profiles/:address/private", () => {
    test("returns encrypted private profile", async () => {
      // Create profile first
      const body = {
        address: TEST_ACCOUNTS.alice.address,
        publicProfile: {
          displayName: "Alice",
          age: 28,
          bio: "Love hiking",
          photoUrl: "https://example.com/alice.jpg",
        },
        encryptedPrivateProfile: "base64-encrypted-private-data",
      };

      const sig = await signBody(TEST_ACCOUNTS.alice, body);
      await app.handle(
        jsonRequest(
          `${BASE}/v1/profiles`,
          "POST",
          body,
          authHeaders(TEST_ACCOUNTS.alice.address, sig)
        )
      );

      // Fetch private profile (no auth required — blob is encrypted)
      const res = await app.handle(
        new Request(
          `${BASE}/v1/profiles/${TEST_ACCOUNTS.alice.address}/private`
        )
      );

      expect(res.status).toBe(200);
      const profile = await res.json();
      expect(profile.encryptedPrivateProfile).toBe(
        "base64-encrypted-private-data"
      );
      expect(profile).not.toHaveProperty("displayName");
    });

    test("returns 404 for non-existent private profile", async () => {
      const res = await app.handle(
        new Request(`${BASE}/v1/profiles/0xnonexistent/private`)
      );

      expect(res.status).toBe(404);
      const json = await res.json();
      expect(json.code).toBe("NOT_FOUND");
    });
  });
});
