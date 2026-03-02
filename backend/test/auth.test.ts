import { describe, test, expect, beforeEach } from "bun:test";
import { resetStores, resetContractState } from "./setup";
import { createApp } from "./app";
import { TEST_ACCOUNTS, signBody, authHeaders, jsonRequest } from "./helpers";

const BASE = "http://localhost";

describe("Authentication", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    resetStores();
    resetContractState();
    app = createApp();
  });

  test("rejects requests without auth headers on protected endpoints", async () => {
    const body = {
      address: TEST_ACCOUNTS.alice.address,
      publicProfile: {
        displayName: "Alice",
        age: 28,
        bio: "Test",
        photoUrl: "https://example.com/photo.jpg",
      },
      encryptedPrivateProfile: "encrypted-data",
    };

    const res = await app.handle(
      jsonRequest(`${BASE}/v1/profiles`, "POST", body)
    );

    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.code).toBe("INVALID_SIGNATURE");
  });

  test("rejects requests with invalid signature", async () => {
    const body = {
      address: TEST_ACCOUNTS.alice.address,
      publicProfile: {
        displayName: "Alice",
        age: 28,
        bio: "Test",
        photoUrl: "https://example.com/photo.jpg",
      },
      encryptedPrivateProfile: "encrypted-data",
    };

    const res = await app.handle(
      jsonRequest(
        `${BASE}/v1/profiles`,
        "POST",
        body,
        authHeaders(TEST_ACCOUNTS.alice.address, "0xinvalidsignature")
      )
    );

    expect(res.status).toBe(401);
  });

  test("accepts requests with valid EIP-191 signature", async () => {
    const body = {
      address: TEST_ACCOUNTS.alice.address,
      publicProfile: {
        displayName: "Alice",
        age: 28,
        bio: "Test bio",
        photoUrl: "https://example.com/photo.jpg",
      },
      encryptedPrivateProfile: "encrypted-data",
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
  });

  test("rejects when signature is from different account", async () => {
    const body = {
      address: TEST_ACCOUNTS.alice.address,
      publicProfile: {
        displayName: "Alice",
        age: 28,
        bio: "Test bio",
        photoUrl: "https://example.com/photo.jpg",
      },
      encryptedPrivateProfile: "encrypted-data",
    };

    // Sign with Bob's key but claim to be Alice
    const signature = await signBody(TEST_ACCOUNTS.bob, body);

    const res = await app.handle(
      jsonRequest(
        `${BASE}/v1/profiles`,
        "POST",
        body,
        authHeaders(TEST_ACCOUNTS.alice.address, signature)
      )
    );

    expect(res.status).toBe(401);
  });

  test("allows unauthenticated access to public endpoints", async () => {
    const res = await app.handle(
      new Request(`${BASE}/v1/profiles/0xnonexistent/public`)
    );

    // Should get 404 (not 401) since no auth required
    expect(res.status).toBe(404);
  });
});
