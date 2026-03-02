import { useAppStore, type Screen } from "../stores/app-store";

const tabs: { screen: Screen; label: string }[] = [
  { screen: "browse", label: "Browse" },
  { screen: "matches", label: "Matches" },
  { screen: "settings", label: "Settings" },
];

export function NavBar() {
  const screen = useAppStore((s) => s.screen);
  const setScreen = useAppStore((s) => s.setScreen);

  return (
    <nav className="flex border-t border-zinc-800 bg-zinc-950">
      {tabs.map((tab) => (
        <button
          key={tab.screen}
          onClick={() => setScreen(tab.screen)}
          className={`flex-1 py-3 text-sm font-medium transition-colors ${
            screen === tab.screen
              ? "text-rose-400 border-t-2 border-rose-400"
              : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
