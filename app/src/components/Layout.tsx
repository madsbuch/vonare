import type { ReactNode } from "react";
import { NavBar } from "./NavBar";
import { useAppStore } from "../stores/app-store";

export function Layout({ children }: { children: ReactNode }) {
  const screen = useAppStore((s) => s.screen);
  const showNav = screen !== "wallet" && screen !== "register";

  return (
    <div className="flex flex-col h-screen bg-zinc-950 text-zinc-100">
      <div className="flex-1 overflow-y-auto">{children}</div>
      {showNav && <NavBar />}
    </div>
  );
}
