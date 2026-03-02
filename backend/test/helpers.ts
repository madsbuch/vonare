import { privateKeyToAccount } from "viem/accounts";

// Deterministic test accounts (Anvil default accounts)
export const TEST_ACCOUNTS = {
  alice: privateKeyToAccount(
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
  ),
  bob: privateKeyToAccount(
    "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"
  ),
  charlie: privateKeyToAccount(
    "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a"
  ),
};

export async function signBody(
  account: (typeof TEST_ACCOUNTS)[keyof typeof TEST_ACCOUNTS],
  body: object | string
): Promise<string> {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  return account.signMessage({ message: raw });
}

export function authHeaders(address: string, signature: string) {
  return {
    "x-vonare-address": address,
    "x-vonare-signature": signature,
    "content-type": "application/json",
  };
}

export function jsonRequest(
  url: string,
  method: string,
  body?: object,
  headers?: Record<string, string>
): Request {
  return new Request(url, {
    method,
    headers: {
      "content-type": "application/json",
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
