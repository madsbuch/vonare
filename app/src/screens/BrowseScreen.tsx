import { useEffect, useState, useCallback } from "react";
import { type Address, maxUint256 } from "viem";
import { useAppStore } from "../stores/app-store";
import { ProfileCard } from "../components/ProfileCard";
import { Button } from "../components/Button";
import { Spinner } from "../components/Spinner";
import {
  getEvents,
  getPublicProfile,
  getCommsKey,
  postKeyPackage,
} from "../lib/api";
import {
  swipeRightOnChain,
  swipeLeftOnChain,
  approveUsdc,
  getUsdcAllowance,
  getSwipeFee,
} from "../lib/contract";
import { encryptProfileKeyForExchange } from "../lib/crypto";
import { VONARE_CONTRACT_ADDRESS } from "../lib/constants";

export function BrowseScreen() {
  const [loading, setLoading] = useState(true);
  const [swiping, setSwiping] = useState(false);
  const [error, setError] = useState("");

  const leads = useAppStore((s) => s.leads);
  const setLeads = useAppStore((s) => s.setLeads);
  const popLead = useAppStore((s) => s.popLead);
  const walletClient = useAppStore((s) => s.walletClient);
  const account = useAppStore((s) => s.account);
  const getAuthContext = useAppStore((s) => s.getAuthContext);
  const profilePrivateKey = useAppStore((s) => s.profilePrivateKey);

  const fetchLeads = useCallback(async () => {
    const auth = getAuthContext();
    if (!auth || !account) return;

    try {
      setLoading(true);
      const events = await getEvents(auth, account.address);

      // Find leads pushed to us that we haven't swiped on yet
      const pushed = events
        .filter((e) => e.type === "LeadPushed")
        .map((e) => ({
          matcher: e.matcher as Address,
          lead: e.lead as Address,
        }));

      const swiped = new Set(
        events
          .filter(
            (e) => e.type === "SwipeRight" || e.type === "SwipeLeft"
          )
          .map((e) => e.lead.toLowerCase())
      );

      const unswiped = pushed.filter(
        (p) => !swiped.has(p.lead.toLowerCase())
      );

      // Fetch public profiles for each lead
      const leadsWithProfiles = await Promise.all(
        unswiped.map(async (u) => {
          try {
            const profile = await getPublicProfile(u.lead);
            return {
              matcher: u.matcher,
              leadAddress: u.lead,
              publicProfile: profile,
            };
          } catch {
            return {
              matcher: u.matcher,
              leadAddress: u.lead,
              publicProfile: null,
            };
          }
        })
      );

      setLeads(leadsWithProfiles);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to fetch leads");
    } finally {
      setLoading(false);
    }
  }, [account, getAuthContext, setLeads]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  async function handleSwipeLeft() {
    const lead = leads[0];
    if (!lead || !walletClient) return;

    setSwiping(true);
    setError("");
    try {
      await swipeLeftOnChain(walletClient, lead.matcher);
      popLead();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Swipe failed");
    } finally {
      setSwiping(false);
    }
  }

  async function handleSwipeRight() {
    const lead = leads[0];
    if (!lead || !walletClient || !account || !profilePrivateKey) return;

    const auth = getAuthContext();
    if (!auth) return;

    setSwiping(true);
    setError("");
    try {
      // Check USDC allowance and approve if needed
      const [allowance, fee] = await Promise.all([
        getUsdcAllowance(account.address, VONARE_CONTRACT_ADDRESS),
        getSwipeFee(),
      ]);

      if (allowance < fee) {
        await approveUsdc(walletClient, maxUint256);
      }

      // Swipe right on-chain
      await swipeRightOnChain(walletClient, lead.matcher);

      // Key exchange: encrypt our profile private key for the lead
      try {
        const { commsPublicKey } = await getCommsKey(lead.leadAddress);
        const encryptedKey = await encryptProfileKeyForExchange(
          profilePrivateKey,
          commsPublicKey
        );

        await postKeyPackage(auth, {
          from: account.address,
          to: lead.leadAddress,
          encryptedProfilePrivateKey: encryptedKey,
        });
      } catch {
        // Key exchange may fail if the lead hasn't registered keys yet
        // The swipe still succeeded on-chain
        console.warn("Key exchange failed, swipe still recorded on-chain");
      }

      popLead();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Swipe failed");
    } finally {
      setSwiping(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-3">
        <Spinner />
        <p className="text-zinc-500 text-sm">Loading leads...</p>
      </div>
    );
  }

  const currentLead = leads[0];

  return (
    <div className="flex flex-col min-h-screen p-4">
      <h1 className="text-xl font-bold mb-4">Browse</h1>

      {!currentLead ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <p className="text-zinc-500 text-center">
            No leads available right now.
            <br />
            Matchers will push leads to your buffer.
          </p>
          <Button variant="secondary" onClick={fetchLeads}>
            Refresh
          </Button>
        </div>
      ) : (
        <div className="flex-1 flex flex-col">
          {currentLead.publicProfile ? (
            <ProfileCard
              profile={currentLead.publicProfile}
              address={currentLead.leadAddress}
            />
          ) : (
            <div className="bg-zinc-900 rounded-2xl p-6 border border-zinc-800 text-center">
              <p className="text-zinc-400 font-mono text-sm truncate">
                {currentLead.leadAddress}
              </p>
              <p className="text-zinc-600 text-sm mt-1">
                Profile not available
              </p>
            </div>
          )}

          <p className="text-zinc-600 text-xs mt-2 text-center">
            {leads.length} lead{leads.length !== 1 ? "s" : ""} remaining
          </p>

          {error && (
            <p className="text-red-400 text-sm text-center mt-2">{error}</p>
          )}

          <div className="flex gap-3 mt-4">
            <Button
              variant="secondary"
              onClick={handleSwipeLeft}
              disabled={swiping}
              loading={swiping}
              className="flex-1"
            >
              Pass
            </Button>
            <Button
              onClick={handleSwipeRight}
              disabled={swiping}
              loading={swiping}
              className="flex-1"
            >
              Like
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
