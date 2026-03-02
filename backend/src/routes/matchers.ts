import { Elysia, t } from "elysia";
import type { Address } from "viem";
import { auth } from "../lib/auth";
import { isMatcher } from "../lib/contract";
import { prisma } from "../lib/db";

export const matchers = new Elysia({ prefix: "/matchers" })
  .get("/", async () => {
    return prisma.matcher.findMany({
      select: {
        address: true,
        displayName: true,
        bio: true,
      },
    });
  })
  .use(auth)
  .post(
    "/:address",
    async ({ params, body, authedAddress, set }) => {
      if (params.address.toLowerCase() !== authedAddress) {
        set.status = 403;
        return { error: "Address mismatch", code: "INVALID_SIGNATURE" };
      }

      const registered = await isMatcher(authedAddress as Address);
      if (!registered) {
        set.status = 403;
        return {
          error: "Not a registered matcher on-chain",
          code: "NOT_REGISTERED",
        };
      }

      await prisma.matcher.upsert({
        where: { address: authedAddress },
        update: {
          displayName: body.displayName,
          bio: body.bio,
        },
        create: {
          address: authedAddress,
          displayName: body.displayName,
          bio: body.bio,
        },
      });

      set.status = 201;
      return { success: true };
    },
    {
      body: t.Object({
        displayName: t.String(),
        bio: t.String(),
      }),
    }
  );
