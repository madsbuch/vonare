import { Elysia } from "elysia";
import { verifyMessage, type Address } from "viem";

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export async function verifySignature(
  address: string,
  signature: string,
  body: string
): Promise<boolean> {
  try {
    return await verifyMessage({
      address: address as Address,
      message: body,
      signature: signature as `0x${string}`,
    });
  } catch {
    return false;
  }
}

export const auth = new Elysia({ name: "auth" }).derive(
  { as: "scoped" },
  async ({ headers, body }) => {
    const address = headers["x-vonare-address"];
    const signature = headers["x-vonare-signature"];

    if (!address || !signature) {
      throw new AuthError("Missing authentication headers");
    }

    const rawBody =
      body !== null && body !== undefined ? JSON.stringify(body) : "";

    const valid = await verifySignature(address, signature, rawBody);
    if (!valid) {
      throw new AuthError("Invalid signature");
    }

    return { authedAddress: address.toLowerCase() as Address };
  }
);
