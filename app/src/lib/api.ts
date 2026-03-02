import type { Address } from "viem";
import { API_BASE_URL } from "./constants";

export type AuthContext = {
  address: Address;
  signMessage: (message: string) => Promise<`0x${string}`>;
};

async function authFetch<T = unknown>(
  path: string,
  options: { method: string; body?: unknown; auth?: AuthContext }
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  // For POST, stringify body. For GET, use empty string.
  const rawBody =
    options.method !== "GET" && options.body !== undefined
      ? JSON.stringify(options.body)
      : "";

  if (options.auth) {
    headers["x-vonare-address"] = options.auth.address;
    headers["x-vonare-signature"] = await options.auth.signMessage(rawBody);
  }

  const res = await fetch(`${API_BASE_URL}/v1${path}`, {
    method: options.method,
    headers,
    body: options.method !== "GET" ? rawBody || undefined : undefined,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }

  const text = await res.text();
  return text ? JSON.parse(text) : ({} as T);
}

// --- Profiles ---

export type PublicProfile = {
  displayName: string;
  age: number;
  bio: string;
  photoUrl: string;
};

export async function postProfile(
  auth: AuthContext,
  data: {
    address: string;
    publicProfile: PublicProfile;
    encryptedPrivateProfile: string;
  }
) {
  return authFetch("/profiles", { method: "POST", body: data, auth });
}

export async function getPublicProfile(
  address: string
): Promise<PublicProfile & { address: string }> {
  return authFetch(`/profiles/${address}/public`, { method: "GET" });
}

export async function getPrivateProfile(
  address: string
): Promise<{ address: string; encryptedPrivateProfile: string }> {
  return authFetch(`/profiles/${address}/private`, { method: "GET" });
}

// --- Keys ---

export async function postCommsKey(
  auth: AuthContext,
  address: string,
  commsPublicKey: string
) {
  return authFetch(`/keys/${address}/comms`, {
    method: "POST",
    body: { commsPublicKey },
    auth,
  });
}

export async function postProfileKey(
  auth: AuthContext,
  address: string,
  profilePublicKey: string
) {
  return authFetch(`/keys/${address}/profile`, {
    method: "POST",
    body: { profilePublicKey },
    auth,
  });
}

export async function getCommsKey(
  address: string
): Promise<{ address: string; commsPublicKey: string }> {
  return authFetch(`/keys/${address}/comms`, { method: "GET" });
}

export async function getProfileKey(
  address: string
): Promise<{ address: string; profilePublicKey: string }> {
  return authFetch(`/keys/${address}/profile`, { method: "GET" });
}

// --- Key Packages ---

export type KeyPackage = {
  from: string;
  to: string;
  encryptedProfilePrivateKey: string;
  createdAt: string;
};

export async function postKeyPackage(
  auth: AuthContext,
  data: { from: string; to: string; encryptedProfilePrivateKey: string }
) {
  return authFetch("/key-packages", { method: "POST", body: data, auth });
}

export async function getKeyPackages(
  auth: AuthContext
): Promise<KeyPackage[]> {
  return authFetch("/key-packages", { method: "GET", auth });
}

// --- Events ---

export type VonareEvent = {
  type: "LeadPushed" | "SwipeRight" | "SwipeLeft";
  matcher: string;
  from: string;
  lead: string;
  blockNumber: number;
};

export async function getEvents(
  auth: AuthContext,
  address: string
): Promise<VonareEvent[]> {
  return authFetch(`/events/${address}`, { method: "GET", auth });
}

// --- Matchers ---

export type MatcherInfo = {
  address: string;
  displayName: string;
  bio: string;
};

export async function getMatchers(): Promise<MatcherInfo[]> {
  return authFetch("/matchers", { method: "GET" });
}
