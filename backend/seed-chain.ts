import "dotenv/config";
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  parseEther,
  type Address,
} from "viem";
import { mnemonicToAccount } from "viem/accounts";

const RPC_URL = process.env.RPC_URL || "http://localhost:8545";
const VONARE_ADDRESS = process.env.VONARE_CONTRACT_ADDRESS as Address;

const ANVIL_MNEMONIC =
  "test test test test test test test test test test test junk";

const localAnvil = defineChain({
  id: 84532,
  name: "Local Anvil",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
});

const transport = http(RPC_URL);

const publicClient = createPublicClient({
  chain: localAnvil,
  transport,
});

function accountAt(index: number) {
  return mnemonicToAccount(ANVIL_MNEMONIC, { addressIndex: index });
}

function walletFor(index: number) {
  const account = accountAt(index);
  return createWalletClient({ account, chain: localAnvil, transport });
}

const vonareAbi = [
  { type: "function", name: "register", inputs: [], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "registerMatcher", inputs: [], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "pushLead", inputs: [{ name: "to", type: "address" }, { name: "lead", type: "address" }], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "setBufferCap", inputs: [{ name: "_bufferCap", type: "uint256" }], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "isParticipant", inputs: [{ name: "", type: "address" }], outputs: [{ name: "", type: "bool" }], stateMutability: "view" },
  { type: "function", name: "isMatcher", inputs: [{ name: "", type: "address" }], outputs: [{ name: "", type: "bool" }], stateMutability: "view" },
  { type: "function", name: "bufferCap", inputs: [], outputs: [{ name: "", type: "uint256" }], stateMutability: "view" },
] as const;

const PARTICIPANT_COUNT = 25; // indices 1–25
const MATCHER_INDEX = 26;
const DEMO_USER_INDEX = 0;

async function waitTx(hash: `0x${string}`) {
  await publicClient.waitForTransactionReceipt({ hash });
}

async function main() {
  console.log("Setting up on-chain demo state...");
  console.log(`  RPC: ${RPC_URL}`);
  console.log(`  Vonare: ${VONARE_ADDRESS}`);

  const demoUser = walletFor(DEMO_USER_INDEX);
  const demoAddress = accountAt(DEMO_USER_INDEX).address;
  console.log(`  Demo user: ${demoAddress}`);

  // 1. Register demo user as participant (so matcher can push leads to them)
  const demoRegistered = await publicClient.readContract({
    address: VONARE_ADDRESS,
    abi: vonareAbi,
    functionName: "isParticipant",
    args: [demoAddress],
  });
  if (!demoRegistered) {
    console.log("  Registering demo user on-chain...");
    await waitTx(
      await demoUser.writeContract({
        address: VONARE_ADDRESS,
        abi: vonareAbi,
        functionName: "register",
        chain: localAnvil,
        account: demoUser.account,
      })
    );
  } else {
    console.log("  Demo user already registered.");
  }

  // 2. Set buffer cap to 30 (owner = demo user = account #0)
  const currentCap = await publicClient.readContract({
    address: VONARE_ADDRESS,
    abi: vonareAbi,
    functionName: "bufferCap",
  });
  if (Number(currentCap) < PARTICIPANT_COUNT) {
    console.log(`  Increasing buffer cap from ${currentCap} to 30...`);
    await waitTx(
      await demoUser.writeContract({
        address: VONARE_ADDRESS,
        abi: vonareAbi,
        functionName: "setBufferCap",
        args: [BigInt(30)],
        chain: localAnvil,
        account: demoUser.account,
      })
    );
  }

  // 3. Fund + register each participant (indices 1–25)
  console.log(`  Registering ${PARTICIPANT_COUNT} participants...`);
  for (let i = 1; i <= PARTICIPANT_COUNT; i++) {
    const addr = accountAt(i).address;
    const already = await publicClient.readContract({
      address: VONARE_ADDRESS,
      abi: vonareAbi,
      functionName: "isParticipant",
      args: [addr],
    });
    if (already) continue;

    // Fund with 0.1 ETH for gas
    await waitTx(
      await demoUser.sendTransaction({
        to: addr,
        value: parseEther("0.1"),
        chain: localAnvil,
        account: demoUser.account,
      })
    );

    // Register
    const w = walletFor(i);
    await waitTx(
      await w.writeContract({
        address: VONARE_ADDRESS,
        abi: vonareAbi,
        functionName: "register",
        chain: localAnvil,
        account: w.account,
      })
    );

    process.stdout.write(`    Registered ${i}/${PARTICIPANT_COUNT}\r`);
  }
  console.log(`    Registered ${PARTICIPANT_COUNT}/${PARTICIPANT_COUNT}`);

  // 4. Register matcher (index 26)
  const matcherWallet = walletFor(MATCHER_INDEX);
  const matcherAddr = accountAt(MATCHER_INDEX).address;
  const matcherRegistered = await publicClient.readContract({
    address: VONARE_ADDRESS,
    abi: vonareAbi,
    functionName: "isMatcher",
    args: [matcherAddr],
  });
  if (!matcherRegistered) {
    console.log(`  Registering matcher at ${matcherAddr}...`);
    // Fund matcher
    await waitTx(
      await demoUser.sendTransaction({
        to: matcherAddr,
        value: parseEther("0.1"),
        chain: localAnvil,
        account: demoUser.account,
      })
    );
    await waitTx(
      await matcherWallet.writeContract({
        address: VONARE_ADDRESS,
        abi: vonareAbi,
        functionName: "registerMatcher",
        chain: localAnvil,
        account: matcherWallet.account,
      })
    );
  } else {
    console.log("  Matcher already registered.");
  }

  // 5. Push all participants as leads to demo user
  console.log("  Pushing leads to demo user's buffer...");
  for (let i = 1; i <= PARTICIPANT_COUNT; i++) {
    const leadAddr = accountAt(i).address;
    try {
      await waitTx(
        await matcherWallet.writeContract({
          address: VONARE_ADDRESS,
          abi: vonareAbi,
          functionName: "pushLead",
          args: [demoAddress, leadAddr],
          chain: localAnvil,
          account: matcherWallet.account,
        })
      );
      process.stdout.write(`    Pushed ${i}/${PARTICIPANT_COUNT}\r`);
    } catch (e: any) {
      // Skip if already pushed or buffer full
      console.log(`    Skipped lead ${i}: ${e.message?.slice(0, 60)}`);
    }
  }
  console.log(`    Pushed ${PARTICIPANT_COUNT}/${PARTICIPANT_COUNT} leads`);

  console.log("On-chain demo setup complete.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
