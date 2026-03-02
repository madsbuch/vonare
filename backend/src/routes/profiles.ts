import { Elysia, t } from "elysia";
import { auth } from "../lib/auth";
import { prisma } from "../lib/db";

export const profiles = new Elysia({ prefix: "/profiles" })
  .get(
    "/:address/public",
    async ({ params, set }) => {
      const profile = await prisma.profile.findUnique({
        where: { address: params.address.toLowerCase() },
        select: {
          address: true,
          displayName: true,
          age: true,
          bio: true,
          photoUrl: true,
        },
      });

      if (!profile) {
        set.status = 404;
        return { error: "Profile not found", code: "NOT_FOUND" };
      }

      return profile;
    }
  )
  .get(
    "/:address/private",
    async ({ params, set }) => {
      const profile = await prisma.profile.findUnique({
        where: { address: params.address.toLowerCase() },
        select: {
          address: true,
          encryptedPrivateProfile: true,
        },
      });

      if (!profile) {
        set.status = 404;
        return { error: "Profile not found", code: "NOT_FOUND" };
      }

      return profile;
    }
  )
  .use(auth)
  .post(
    "/",
    async ({ body, authedAddress, set }) => {
      if (body.address.toLowerCase() !== authedAddress) {
        set.status = 403;
        return { error: "Address mismatch", code: "INVALID_SIGNATURE" };
      }

      await prisma.profile.upsert({
        where: { address: body.address.toLowerCase() },
        update: {
          displayName: body.publicProfile.displayName,
          age: body.publicProfile.age,
          bio: body.publicProfile.bio,
          photoUrl: body.publicProfile.photoUrl,
          encryptedPrivateProfile: body.encryptedPrivateProfile,
        },
        create: {
          address: body.address.toLowerCase(),
          displayName: body.publicProfile.displayName,
          age: body.publicProfile.age,
          bio: body.publicProfile.bio,
          photoUrl: body.publicProfile.photoUrl,
          encryptedPrivateProfile: body.encryptedPrivateProfile,
        },
      });

      set.status = 201;
      return { success: true };
    },
    {
      body: t.Object({
        address: t.String(),
        publicProfile: t.Object({
          displayName: t.String(),
          age: t.Number(),
          bio: t.String(),
          photoUrl: t.String(),
        }),
        encryptedPrivateProfile: t.String(),
      }),
    }
  );
