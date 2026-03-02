import { Elysia, t } from "elysia";
import { auth } from "../lib/auth";
import { prisma } from "../lib/db";

export const keys = new Elysia({ prefix: "/keys" })
  .get(
    "/:address/comms",
    async ({ params, set }) => {
      const keys = await prisma.encryptionKeys.findUnique({
        where: { address: params.address.toLowerCase() },
        select: { address: true, commsPublicKey: true },
      });

      if (!keys?.commsPublicKey) {
        set.status = 404;
        return { error: "Comms key not found", code: "NOT_FOUND" };
      }

      return { address: keys.address, commsPublicKey: keys.commsPublicKey };
    }
  )
  .get(
    "/:address/profile",
    async ({ params, set }) => {
      const keys = await prisma.encryptionKeys.findUnique({
        where: { address: params.address.toLowerCase() },
        select: { address: true, profilePublicKey: true },
      });

      if (!keys?.profilePublicKey) {
        set.status = 404;
        return { error: "Profile key not found", code: "NOT_FOUND" };
      }

      return {
        address: keys.address,
        profilePublicKey: keys.profilePublicKey,
      };
    }
  )
  .use(auth)
  .post(
    "/:address/comms",
    async ({ params, body, authedAddress, set }) => {
      if (params.address.toLowerCase() !== authedAddress) {
        set.status = 403;
        return { error: "Address mismatch", code: "INVALID_SIGNATURE" };
      }

      await prisma.encryptionKeys.upsert({
        where: { address: authedAddress },
        update: { commsPublicKey: body.commsPublicKey },
        create: {
          address: authedAddress,
          commsPublicKey: body.commsPublicKey,
        },
      });

      set.status = 201;
      return { success: true };
    },
    {
      body: t.Object({
        commsPublicKey: t.String(),
      }),
    }
  )
  .post(
    "/:address/profile",
    async ({ params, body, authedAddress, set }) => {
      if (params.address.toLowerCase() !== authedAddress) {
        set.status = 403;
        return { error: "Address mismatch", code: "INVALID_SIGNATURE" };
      }

      await prisma.encryptionKeys.upsert({
        where: { address: authedAddress },
        update: { profilePublicKey: body.profilePublicKey },
        create: {
          address: authedAddress,
          profilePublicKey: body.profilePublicKey,
        },
      });

      set.status = 201;
      return { success: true };
    },
    {
      body: t.Object({
        profilePublicKey: t.String(),
      }),
    }
  );
