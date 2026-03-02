import { describe, test, expect, beforeEach } from "bun:test";
import { resetStores, resetContractState, contractState } from "./setup";
import { createApp } from "./app";
import { TEST_ACCOUNTS, signBody, authHeaders } from "./helpers";

const BASE = "http://localhost";

describe("Events", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    resetStores();
    resetContractState();
    app = createApp();
  });

  describe("GET /v1/events/:address", () => {
    test("returns events for authenticated address", async () => {
      contractState.events = [
        {
          type: "LeadPushed",
          matcher: "0xmatcher1",
          from: TEST_ACCOUNTS.alice.address.toLowerCase(),
          lead: TEST_ACCOUNTS.bob.address.toLowerCase(),
          blockNumber: 100,
        },
        {
          type: "SwipeRight",
          matcher: "0xmatcher1",
          from: TEST_ACCOUNTS.alice.address.toLowerCase(),
          lead: TEST_ACCOUNTS.charlie.address.toLowerCase(),
          blockNumber: 200,
        },
      ];

      const getSig = await signBody(TEST_ACCOUNTS.alice, "");

      const res = await app.handle(
        new Request(`${BASE}/v1/events/${TEST_ACCOUNTS.alice.address}`, {
          headers: authHeaders(TEST_ACCOUNTS.alice.address, getSig),
        })
      );

      expect(res.status).toBe(200);
      const events = await res.json();
      expect(events).toHaveLength(2);
      expect(events[0].type).toBe("LeadPushed");
      expect(events[1].type).toBe("SwipeRight");
    });

    test("rejects when address param does not match signer", async () => {
      const getSig = await signBody(TEST_ACCOUNTS.alice, "");

      const res = await app.handle(
        new Request(`${BASE}/v1/events/${TEST_ACCOUNTS.bob.address}`, {
          headers: authHeaders(TEST_ACCOUNTS.alice.address, getSig),
        })
      );

      expect(res.status).toBe(403);
    });

    test("requires authentication", async () => {
      const res = await app.handle(
        new Request(`${BASE}/v1/events/${TEST_ACCOUNTS.alice.address}`)
      );

      expect(res.status).toBe(401);
    });

    test("returns empty array when no events exist", async () => {
      contractState.events = [];

      const getSig = await signBody(TEST_ACCOUNTS.alice, "");

      const res = await app.handle(
        new Request(`${BASE}/v1/events/${TEST_ACCOUNTS.alice.address}`, {
          headers: authHeaders(TEST_ACCOUNTS.alice.address, getSig),
        })
      );

      expect(res.status).toBe(200);
      const events = await res.json();
      expect(events).toHaveLength(0);
    });
  });
});
