import { baseSepolia } from "viem/chains";

export const CHAIN = baseSepolia;

export const VONARE_CONTRACT_ADDRESS = (import.meta.env
  .VITE_VONARE_CONTRACT_ADDRESS ??
  "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512") as `0x${string}`;

export const USDC_ADDRESS = (import.meta.env.VITE_USDC_ADDRESS ??
  "0x5FbDB2315678afecb367f032d93F642f64180aa3") as `0x${string}`;

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ??
  "http://localhost:3000") as string;

export const RPC_URL = (import.meta.env.VITE_RPC_URL ??
  "http://localhost:8545") as string;

export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";

// Anvil default account #0 — pre-funded with 10,000 ETH
export const DEMO_PRIVATE_KEY =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" as `0x${string}`;
