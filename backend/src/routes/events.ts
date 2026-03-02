import { Elysia } from "elysia";
import type { Address } from "viem";
import { auth } from "../lib/auth";
import { getEventsForAddress } from "../lib/contract";

export const events = new Elysia({ prefix: "/events" })
  .use(auth)
  .get("/:address", async ({ params, authedAddress, set }) => {
    if (params.address.toLowerCase() !== authedAddress) {
      set.status = 403;
      return { error: "Address mismatch", code: "INVALID_SIGNATURE" };
    }

    return getEventsForAddress(authedAddress as Address);
  });
