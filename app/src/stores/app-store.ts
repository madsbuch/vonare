import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Address } from "viem";
import type { PrivateKeyAccount } from "viem/accounts";
import {
  createAccount,
  createDemoWalletClient,
  deriveCommsPrivateKey,
  derivePublicKey,
  type DemoWalletClient,
} from "../lib/wallet";
import type { PublicProfile } from "../lib/api";

export type Screen =
  | "wallet"
  | "register"
  | "browse"
  | "matches"
  | "settings";

export interface Lead {
  matcher: Address;
  leadAddress: Address;
  publicProfile: PublicProfile | null;
}

export interface Match {
  address: string;
  publicProfile: PublicProfile | null;
  privateProfile: string | null;
  encryptedProfilePrivateKey: string;
}

interface AppState {
  // Navigation
  screen: Screen;
  setScreen: (s: Screen) => void;

  // Wallet
  privateKey: `0x${string}` | null;
  account: PrivateKeyAccount | null;
  walletClient: DemoWalletClient | null;
  setWallet: (pk: `0x${string}`) => void;
  clearWallet: () => void;

  // Registration
  isRegistered: boolean;
  setIsRegistered: (v: boolean) => void;

  // Crypto keys
  commsPrivateKey: `0x${string}` | null;
  commsPublicKey: string | null;
  profilePrivateKey: `0x${string}` | null;
  profilePublicKey: string | null;
  setCommsKeys: (priv: `0x${string}`, pub: string) => void;
  setProfileKeys: (priv: `0x${string}`, pub: string) => void;

  // Leads
  leads: Lead[];
  setLeads: (leads: Lead[]) => void;
  popLead: () => void;

  // Matches
  matches: Match[];
  setMatches: (matches: Match[]) => void;

  // Auth helper
  getAuthContext: () => {
    address: Address;
    signMessage: (msg: string) => Promise<`0x${string}`>;
  } | null;

  // Derive comms keys from wallet
  deriveCommsKeys: () => Promise<void>;

  // Rehydrate non-serializable state from persisted data
  _rehydrateWallet: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Navigation
      screen: "wallet",
      setScreen: (screen) => set({ screen }),

      // Wallet
      privateKey: null,
      account: null,
      walletClient: null,
      setWallet: (pk) => {
        const account = createAccount(pk);
        const walletClient = createDemoWalletClient(account);
        set({ privateKey: pk, account, walletClient });
      },
      clearWallet: () =>
        set({
          privateKey: null,
          account: null,
          walletClient: null,
          screen: "wallet",
          isRegistered: false,
          commsPrivateKey: null,
          commsPublicKey: null,
          profilePrivateKey: null,
          profilePublicKey: null,
          leads: [],
          matches: [],
        }),

      // Registration
      isRegistered: false,
      setIsRegistered: (v) => set({ isRegistered: v }),

      // Crypto keys
      commsPrivateKey: null,
      commsPublicKey: null,
      profilePrivateKey: null,
      profilePublicKey: null,
      setCommsKeys: (priv, pub) =>
        set({ commsPrivateKey: priv, commsPublicKey: pub }),
      setProfileKeys: (priv, pub) =>
        set({ profilePrivateKey: priv, profilePublicKey: pub }),

      // Leads
      leads: [],
      setLeads: (leads) => set({ leads }),
      popLead: () => set((s) => ({ leads: s.leads.slice(1) })),

      // Matches
      matches: [],
      setMatches: (matches) => set({ matches }),

      // Auth context
      getAuthContext: () => {
        const { account } = get();
        if (!account) return null;
        return {
          address: account.address,
          signMessage: async (msg: string) => {
            return account.signMessage({ message: msg });
          },
        };
      },

      // Derive comms keys
      deriveCommsKeys: async () => {
        const { walletClient } = get();
        if (!walletClient) return;
        const commsPrivateKey = await deriveCommsPrivateKey(walletClient);
        const commsPublicKey = derivePublicKey(commsPrivateKey);
        set({ commsPrivateKey, commsPublicKey });
      },

      // Rehydrate wallet from persisted private key
      _rehydrateWallet: () => {
        const { privateKey, account } = get();
        if (privateKey && !account) {
          const acc = createAccount(privateKey);
          const wc = createDemoWalletClient(acc);
          set({ account: acc, walletClient: wc });
        }
      },
    }),
    {
      name: "vonare-demo",
      partialize: (state) => ({
        privateKey: state.privateKey,
        profilePrivateKey: state.profilePrivateKey,
        profilePublicKey: state.profilePublicKey,
        commsPrivateKey: state.commsPrivateKey,
        commsPublicKey: state.commsPublicKey,
        isRegistered: state.isRegistered,
        screen: state.screen,
      }),
    }
  )
);

// Rehydrate non-serializable state on load
useAppStore.getState()._rehydrateWallet();
