import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  keccak256,
  type Address,
} from "viem";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import type { PrivateKeyAccount } from "viem/accounts";
import * as secp256k1 from "@noble/secp256k1";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import { CHAIN, RPC_URL } from "./constants";

const localAnvil = defineChain({
  id: 84532,
  name: "Local Anvil",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
});

const chain =
  RPC_URL.includes("localhost") || RPC_URL.includes("127.0.0.1")
    ? localAnvil
    : CHAIN;

export function generateDemoKey(): `0x${string}` {
  return generatePrivateKey();
}

export function createAccount(privateKey: `0x${string}`): PrivateKeyAccount {
  return privateKeyToAccount(privateKey);
}

export const publicClient = createPublicClient({
  chain,
  transport: http(RPC_URL),
});

export function createDemoWalletClient(account: PrivateKeyAccount) {
  return createWalletClient({
    account,
    chain,
    transport: http(RPC_URL),
  });
}

export type DemoWalletClient = ReturnType<typeof createDemoWalletClient>;

// Derive comms private key per key-exchange.md:
// sign("vonare-encryption-key-v1") -> keccak256(signature)
export async function deriveCommsPrivateKey(
  walletClient: DemoWalletClient
): Promise<`0x${string}`> {
  const signature = await walletClient.signMessage({
    message: "vonare-encryption-key-v1",
    account: walletClient.account!,
  });
  return keccak256(signature);
}

// Derive the uncompressed public key (hex) from a private key
export function derivePublicKey(privateKeyHex: `0x${string}`): string {
  const privBytes = hexToBytes(privateKeyHex.slice(2));
  const pubBytes = secp256k1.getPublicKey(privBytes, false); // uncompressed, 65 bytes
  return "0x" + bytesToHex(pubBytes);
}

// Generate a random profile keypair
export function generateProfileKeypair(): {
  privateKey: `0x${string}`;
  publicKey: string;
} {
  const privateKey = generatePrivateKey();
  const publicKey = derivePublicKey(privateKey);
  return { privateKey, publicKey };
}

// Helper to get address from account
export function getAddress(account: PrivateKeyAccount): Address {
  return account.address;
}
