import { publicClient, type DemoWalletClient } from "./wallet";
import { vonareAbi, erc20Abi } from "./abi";
import { VONARE_CONTRACT_ADDRESS, USDC_ADDRESS } from "./constants";
import type { Address } from "viem";

// --- Read functions ---

export async function isParticipantOnChain(
  address: Address
): Promise<boolean> {
  return (await publicClient.readContract({
    address: VONARE_CONTRACT_ADDRESS,
    abi: vonareAbi,
    functionName: "isParticipant",
    args: [address],
  })) as boolean;
}

export async function isMatcherOnChain(address: Address): Promise<boolean> {
  return (await publicClient.readContract({
    address: VONARE_CONTRACT_ADDRESS,
    abi: vonareAbi,
    functionName: "isMatcher",
    args: [address],
  })) as boolean;
}

export async function getSwipeFee(): Promise<bigint> {
  return (await publicClient.readContract({
    address: VONARE_CONTRACT_ADDRESS,
    abi: vonareAbi,
    functionName: "swipeFee",
  })) as bigint;
}

export async function getMatcherFeePercent(): Promise<bigint> {
  return (await publicClient.readContract({
    address: VONARE_CONTRACT_ADDRESS,
    abi: vonareAbi,
    functionName: "matcherFeePercent",
  })) as bigint;
}

export async function getBufferCap(): Promise<bigint> {
  return (await publicClient.readContract({
    address: VONARE_CONTRACT_ADDRESS,
    abi: vonareAbi,
    functionName: "bufferCap",
  })) as bigint;
}

export async function getBuffer(
  matcher: Address,
  to: Address
): Promise<readonly Address[]> {
  return (await publicClient.readContract({
    address: VONARE_CONTRACT_ADDRESS,
    abi: vonareAbi,
    functionName: "getBuffer",
    args: [matcher, to],
  })) as readonly Address[];
}

export async function getUsdcBalance(address: Address): Promise<bigint> {
  return (await publicClient.readContract({
    address: USDC_ADDRESS,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [address],
  })) as bigint;
}

export async function getUsdcAllowance(
  owner: Address,
  spender: Address
): Promise<bigint> {
  return (await publicClient.readContract({
    address: USDC_ADDRESS,
    abi: erc20Abi,
    functionName: "allowance",
    args: [owner, spender],
  })) as bigint;
}

export async function getEthBalance(address: Address): Promise<bigint> {
  return publicClient.getBalance({ address });
}

// --- Write functions ---

export async function registerOnChain(walletClient: DemoWalletClient) {
  const hash = await walletClient.writeContract({
    address: VONARE_CONTRACT_ADDRESS,
    abi: vonareAbi,
    functionName: "register",
    chain: walletClient.chain,
    account: walletClient.account!,
  });
  await publicClient.waitForTransactionReceipt({ hash });
  return hash;
}

export async function approveUsdc(
  walletClient: DemoWalletClient,
  amount: bigint
) {
  const hash = await walletClient.writeContract({
    address: USDC_ADDRESS,
    abi: erc20Abi,
    functionName: "approve",
    args: [VONARE_CONTRACT_ADDRESS, amount],
    chain: walletClient.chain,
    account: walletClient.account!,
  });
  await publicClient.waitForTransactionReceipt({ hash });
  return hash;
}

export async function swipeRightOnChain(
  walletClient: DemoWalletClient,
  matcher: Address
) {
  const hash = await walletClient.writeContract({
    address: VONARE_CONTRACT_ADDRESS,
    abi: vonareAbi,
    functionName: "swipeRight",
    args: [matcher],
    chain: walletClient.chain,
    account: walletClient.account!,
  });
  await publicClient.waitForTransactionReceipt({ hash });
  return hash;
}

export async function mintDemoUsdc(
  walletClient: DemoWalletClient,
  to: Address,
  amount: bigint = 1_000_000_000n // 1,000 USDC (6 decimals)
) {
  const hash = await walletClient.writeContract({
    address: USDC_ADDRESS,
    abi: erc20Abi,
    functionName: "mint",
    args: [to, amount],
    chain: walletClient.chain,
    account: walletClient.account!,
  });
  await publicClient.waitForTransactionReceipt({ hash });
  return hash;
}

export async function swipeLeftOnChain(
  walletClient: DemoWalletClient,
  matcher: Address
) {
  const hash = await walletClient.writeContract({
    address: VONARE_CONTRACT_ADDRESS,
    abi: vonareAbi,
    functionName: "swipeLeft",
    args: [matcher],
    chain: walletClient.chain,
    account: walletClient.account!,
  });
  await publicClient.waitForTransactionReceipt({ hash });
  return hash;
}
