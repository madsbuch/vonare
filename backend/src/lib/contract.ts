import {
  createPublicClient,
  defineChain,
  http,
  parseAbiItem,
  type Address,
} from "viem";
import { baseSepolia } from "viem/chains";

const VONARE_ADDRESS = process.env.VONARE_CONTRACT_ADDRESS as Address;
const RPC_URL = process.env.RPC_URL || "http://localhost:8545";

const localAnvil = defineChain({
  id: 84532,
  name: "Local Anvil",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
});

const chain = RPC_URL.includes("localhost") || RPC_URL.includes("127.0.0.1")
  ? localAnvil
  : baseSepolia;

export const vonareAbi = [
  {
    type: "function",
    name: "isMatcher",
    inputs: [{ name: "", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "isParticipant",
    inputs: [{ name: "", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
  },
] as const;

export const swipedRightEvent = parseAbiItem(
  "event SwipedRight(address indexed matcher, address indexed to, address indexed lead)"
);
export const swipedLeftEvent = parseAbiItem(
  "event SwipedLeft(address indexed matcher, address indexed to, address indexed lead)"
);
export const leadPushedEvent = parseAbiItem(
  "event LeadPushed(address indexed matcher, address indexed to, address indexed lead)"
);

export const publicClient = createPublicClient({
  chain,
  transport: http(RPC_URL),
});

export async function isMatcher(address: Address): Promise<boolean> {
  return publicClient.readContract({
    address: VONARE_ADDRESS,
    abi: vonareAbi,
    functionName: "isMatcher",
    args: [address],
  });
}

export async function hasSwipedRight(
  from: Address,
  lead: Address
): Promise<boolean> {
  const logs = await publicClient.getLogs({
    address: VONARE_ADDRESS,
    event: swipedRightEvent,
    args: { to: from, lead },
    fromBlock: 0n,
    toBlock: "latest",
  });
  return logs.length > 0;
}

export async function getEventsForAddress(address: Address) {
  const [leadPushed, swipedRight, swipedLeft] = await Promise.all([
    publicClient.getLogs({
      address: VONARE_ADDRESS,
      event: leadPushedEvent,
      args: { to: address },
      fromBlock: 0n,
      toBlock: "latest",
    }),
    publicClient.getLogs({
      address: VONARE_ADDRESS,
      event: swipedRightEvent,
      args: { to: address },
      fromBlock: 0n,
      toBlock: "latest",
    }),
    publicClient.getLogs({
      address: VONARE_ADDRESS,
      event: swipedLeftEvent,
      args: { to: address },
      fromBlock: 0n,
      toBlock: "latest",
    }),
  ]);

  const events = [
    ...leadPushed.map((log) => ({
      type: "LeadPushed" as const,
      matcher: log.args.matcher!,
      from: log.args.to!,
      lead: log.args.lead!,
      blockNumber: Number(log.blockNumber),
    })),
    ...swipedRight.map((log) => ({
      type: "SwipeRight" as const,
      matcher: log.args.matcher!,
      from: log.args.to!,
      lead: log.args.lead!,
      blockNumber: Number(log.blockNumber),
    })),
    ...swipedLeft.map((log) => ({
      type: "SwipeLeft" as const,
      matcher: log.args.matcher!,
      from: log.args.to!,
      lead: log.args.lead!,
      blockNumber: Number(log.blockNumber),
    })),
  ];

  events.sort((a, b) => a.blockNumber - b.blockNumber);
  return events;
}
