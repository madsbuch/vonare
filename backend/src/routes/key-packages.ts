import { Elysia, t } from "elysia";
import type { Address } from "viem";
import { auth } from "../lib/auth";
import { hasSwipedRight } from "../lib/contract";
import { prisma } from "../lib/db";

export const keyPackages = new Elysia({ prefix: "/key-packages" })
  .use(auth)
  .post(
    "/",
    async ({ body, authedAddress, set }) => {
      if (body.from.toLowerCase() !== authedAddress) {
        set.status = 403;
        return { error: "Address mismatch", code: "INVALID_SIGNATURE" };
      }

      const swiped = await hasSwipedRight(
        body.from as Address,
        body.to as Address
      );
      if (!swiped) {
        set.status = 403;
        return {
          error: "No SwipeRight event found on-chain",
          code: "NO_ONCHAIN_SWIPE",
        };
      }

      await prisma.keyPackage.create({
        data: {
          from: body.from.toLowerCase(),
          to: body.to.toLowerCase(),
          encryptedProfilePrivateKey: body.encryptedProfilePrivateKey,
        },
      });

      set.status = 201;
      return { success: true };
    },
    {
      body: t.Object({
        from: t.String(),
        to: t.String(),
        encryptedProfilePrivateKey: t.String(),
      }),
    }
  )
  .get("/", async ({ authedAddress }) => {
    const packages = await prisma.keyPackage.findMany({
      where: { to: authedAddress },
      select: {
        from: true,
        to: true,
        encryptedProfilePrivateKey: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return packages;
  });
