import { useState } from "react";
import { Button } from "../components/Button";
import { useAppStore } from "../stores/app-store";
import { generateDemoKey } from "../lib/wallet";
import { isParticipantOnChain, getEthBalance, getUsdcBalance } from "../lib/contract";
import { formatEther, formatUnits } from "viem";

export function WalletScreen() {
  const [keyInput, setKeyInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [balances, setBalances] = useState<{
    eth: string;
    usdc: string;
  } | null>(null);

  const setWallet = useAppStore((s) => s.setWallet);
  const setScreen = useAppStore((s) => s.setScreen);
  const setIsRegistered = useAppStore((s) => s.setIsRegistered);
  const account = useAppStore((s) => s.account);

  function handleGenerate() {
    const key = generateDemoKey();
    setKeyInput(key);
  }

  async function handleConnect() {
    setError("");
    setLoading(true);
    try {
      const pk = keyInput.trim() as `0x${string}`;
      if (!pk.startsWith("0x") || pk.length !== 66) {
        throw new Error("Invalid private key format (expected 0x + 64 hex chars)");
      }
      setWallet(pk);

      // Need to get account after setting wallet
      const { account: acc } = useAppStore.getState();
      if (!acc) throw new Error("Failed to create account");

      // Fetch balances and registration status
      const [eth, usdc, registered] = await Promise.all([
        getEthBalance(acc.address).catch(() => 0n),
        getUsdcBalance(acc.address).catch(() => 0n),
        isParticipantOnChain(acc.address).catch(() => false),
      ]);

      setBalances({
        eth: formatEther(eth),
        usdc: formatUnits(usdc, 6),
      });

      setIsRegistered(registered);

      if (registered) {
        // Re-derive comms keys
        await useAppStore.getState().deriveCommsKeys();
        setScreen("browse");
      } else {
        setScreen("register");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold text-rose-400">Vonare</h1>
          <p className="text-zinc-500 text-sm">
            The dating protocol that wants you to leave
          </p>
        </div>

        <div className="space-y-3">
          <label className="block text-sm text-zinc-400">Private Key</label>
          <input
            type="password"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="0x..."
            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm font-mono text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
          />

          <Button
            variant="secondary"
            onClick={handleGenerate}
            className="w-full"
          >
            Generate Random Key
          </Button>

          <Button
            onClick={handleConnect}
            loading={loading}
            disabled={!keyInput.trim()}
            className="w-full"
          >
            Connect
          </Button>
        </div>

        {error && (
          <p className="text-red-400 text-sm text-center">{error}</p>
        )}

        {account && balances && (
          <div className="bg-zinc-900 rounded-lg p-4 space-y-2 border border-zinc-800">
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">Address</span>
              <span className="font-mono text-xs truncate ml-2 max-w-[200px]">
                {account.address}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">ETH</span>
              <span>{Number(balances.eth).toFixed(4)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">USDC</span>
              <span>{Number(balances.usdc).toFixed(2)}</span>
            </div>
          </div>
        )}

        <p className="text-zinc-700 text-xs text-center">
          Demo only. Private keys are stored in localStorage.
        </p>
      </div>
    </div>
  );
}
