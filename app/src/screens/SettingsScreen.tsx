import { useEffect, useState } from "react";
import { formatEther, formatUnits } from "viem";
import { useAppStore } from "../stores/app-store";
import { Button } from "../components/Button";
import {
  getEthBalance,
  getUsdcBalance,
  getSwipeFee,
  getMatcherFeePercent,
  getBufferCap,
} from "../lib/contract";
import { VONARE_CONTRACT_ADDRESS, USDC_ADDRESS, API_BASE_URL, RPC_URL } from "../lib/constants";

export function SettingsScreen() {
  const account = useAppStore((s) => s.account);
  const clearWallet = useAppStore((s) => s.clearWallet);
  const commsPublicKey = useAppStore((s) => s.commsPublicKey);
  const profilePublicKey = useAppStore((s) => s.profilePublicKey);

  const [balances, setBalances] = useState<{
    eth: string;
    usdc: string;
  } | null>(null);

  const [contractInfo, setContractInfo] = useState<{
    swipeFee: string;
    matcherFeePercent: string;
    bufferCap: string;
  } | null>(null);

  useEffect(() => {
    async function load() {
      if (!account) return;

      const [eth, usdc] = await Promise.all([
        getEthBalance(account.address).catch(() => 0n),
        getUsdcBalance(account.address).catch(() => 0n),
      ]);
      setBalances({
        eth: formatEther(eth),
        usdc: formatUnits(usdc, 6),
      });

      const [fee, percent, cap] = await Promise.all([
        getSwipeFee().catch(() => 0n),
        getMatcherFeePercent().catch(() => 0n),
        getBufferCap().catch(() => 0n),
      ]);
      setContractInfo({
        swipeFee: formatUnits(fee, 6) + " USDC",
        matcherFeePercent: percent.toString() + "%",
        bufferCap: cap.toString(),
      });
    }

    load();
  }, [account]);

  if (!account) return null;

  return (
    <div className="flex flex-col min-h-screen p-4">
      <h1 className="text-xl font-bold mb-4">Settings</h1>

      <div className="space-y-4 flex-1">
        <Section title="Account">
          <Row label="Address" value={account.address} mono />
          {balances && (
            <>
              <Row
                label="ETH Balance"
                value={Number(balances.eth).toFixed(4)}
              />
              <Row
                label="USDC Balance"
                value={Number(balances.usdc).toFixed(2)}
              />
            </>
          )}
        </Section>

        <Section title="Encryption Keys">
          <Row
            label="Comms Public Key"
            value={commsPublicKey ? truncate(commsPublicKey) : "Not set"}
            mono
          />
          <Row
            label="Profile Public Key"
            value={profilePublicKey ? truncate(profilePublicKey) : "Not set"}
            mono
          />
        </Section>

        {contractInfo && (
          <Section title="Contract Parameters">
            <Row label="Swipe Fee" value={contractInfo.swipeFee} />
            <Row
              label="Matcher Fee"
              value={contractInfo.matcherFeePercent}
            />
            <Row label="Buffer Cap" value={contractInfo.bufferCap} />
          </Section>
        )}

        <Section title="Configuration">
          <Row label="Contract" value={truncate(VONARE_CONTRACT_ADDRESS)} mono />
          <Row label="USDC" value={truncate(USDC_ADDRESS)} mono />
          <Row label="API" value={API_BASE_URL} />
          <Row label="RPC" value={RPC_URL} />
        </Section>
      </div>

      <Button variant="danger" onClick={clearWallet} className="w-full mt-4">
        Disconnect & Clear Data
      </Button>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-zinc-900 rounded-lg border border-zinc-800 p-4">
      <h2 className="text-sm font-medium text-zinc-400 mb-3">{title}</h2>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Row({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex justify-between text-sm gap-2">
      <span className="text-zinc-500 shrink-0">{label}</span>
      <span
        className={`truncate ${mono ? "font-mono text-xs" : ""} text-zinc-300`}
      >
        {value}
      </span>
    </div>
  );
}

function truncate(s: string, len = 20): string {
  if (s.length <= len) return s;
  return s.slice(0, len / 2 + 2) + "..." + s.slice(-len / 2 + 2);
}
