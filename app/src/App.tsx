import { useEffect, useState } from "react";
import { Layout } from "./components/Layout";
import { useAppStore } from "./stores/app-store";
import { WalletScreen } from "./screens/WalletScreen";
import { RegisterScreen } from "./screens/RegisterScreen";
import { BrowseScreen } from "./screens/BrowseScreen";
import { MatchesScreen } from "./screens/MatchesScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { DEMO_MODE, DEMO_PRIVATE_KEY } from "./lib/constants";
import {
  isParticipantOnChain,
  getUsdcBalance,
  mintDemoUsdc,
} from "./lib/contract";

function App() {
  const screen = useAppStore((s) => s.screen);
  const [demoReady, setDemoReady] = useState(!DEMO_MODE);

  useEffect(() => {
    if (!DEMO_MODE) return;

    async function initDemo() {
      const store = useAppStore.getState();

      // Connect demo wallet if not already connected
      if (!store.privateKey) {
        store.setWallet(DEMO_PRIVATE_KEY);
      } else {
        store._rehydrateWallet();
      }

      const { account, walletClient } = useAppStore.getState();
      if (!account || !walletClient) return;

      // Mint USDC if balance is low
      const usdcBalance = await getUsdcBalance(account.address).catch(
        () => 0n
      );
      if (usdcBalance < 100_000_000n) {
        // < 100 USDC
        await mintDemoUsdc(walletClient, account.address).catch(() => {});
      }

      // Check registration and route accordingly
      const registered = await isParticipantOnChain(account.address).catch(
        () => false
      );
      store.setIsRegistered(registered);

      if (registered) {
        await store.deriveCommsKeys();
        store.setScreen("browse");
      } else {
        store.setScreen("register");
      }

      setDemoReady(true);
    }

    initDemo();
  }, []);

  if (!demoReady) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-zinc-500">Starting demo...</p>
      </div>
    );
  }

  function renderScreen() {
    switch (screen) {
      case "wallet":
        return <WalletScreen />;
      case "register":
        return <RegisterScreen />;
      case "browse":
        return <BrowseScreen />;
      case "matches":
        return <MatchesScreen />;
      case "settings":
        return <SettingsScreen />;
    }
  }

  return <Layout>{renderScreen()}</Layout>;
}

export default App;
