import { useEffect, useState, useCallback } from "react";
import { useAppStore } from "../stores/app-store";
import { Button } from "../components/Button";
import { Spinner } from "../components/Spinner";
import {
  getKeyPackages,
  getPublicProfile,
  getPrivateProfile,
} from "../lib/api";
import {
  decryptProfileKeyFromExchange,
  decryptPrivateProfile,
} from "../lib/crypto";

export function MatchesScreen() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedMatch, setExpandedMatch] = useState<string | null>(null);
  const [decryptedProfiles, setDecryptedProfiles] = useState<
    Record<string, string>
  >({});

  const matches = useAppStore((s) => s.matches);
  const setMatches = useAppStore((s) => s.setMatches);
  const getAuthContext = useAppStore((s) => s.getAuthContext);
  const commsPrivateKey = useAppStore((s) => s.commsPrivateKey);

  const fetchMatches = useCallback(async () => {
    const auth = getAuthContext();
    if (!auth) return;

    try {
      setLoading(true);
      const packages = await getKeyPackages(auth);

      const matchList = await Promise.all(
        packages.map(async (pkg) => {
          let publicProfile = null;
          try {
            publicProfile = await getPublicProfile(pkg.from);
          } catch {
            // Profile may not exist
          }

          return {
            address: pkg.from,
            publicProfile,
            privateProfile: null,
            encryptedProfilePrivateKey: pkg.encryptedProfilePrivateKey,
          };
        })
      );

      setMatches(matchList);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to fetch matches");
    } finally {
      setLoading(false);
    }
  }, [getAuthContext, setMatches]);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  async function handleDecrypt(matchAddress: string) {
    if (!commsPrivateKey) return;

    const match = matches.find((m) => m.address === matchAddress);
    if (!match) return;

    try {
      // Decrypt the profile private key from the key package
      const profilePrivateKey = await decryptProfileKeyFromExchange(
        commsPrivateKey,
        match.encryptedProfilePrivateKey
      );

      // Fetch the encrypted private profile
      const { encryptedPrivateProfile } = await getPrivateProfile(
        matchAddress
      );

      // Decrypt the private profile
      const decrypted = await decryptPrivateProfile(
        profilePrivateKey,
        encryptedPrivateProfile
      );

      setDecryptedProfiles((prev) => ({
        ...prev,
        [matchAddress]: decrypted,
      }));
      setExpandedMatch(matchAddress);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Failed to decrypt profile"
      );
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-3">
        <Spinner />
        <p className="text-zinc-500 text-sm">Loading matches...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen p-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold">Matches</h1>
        <Button variant="secondary" onClick={fetchMatches}>
          Refresh
        </Button>
      </div>

      {error && <p className="text-red-400 text-sm mb-3">{error}</p>}

      {matches.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-zinc-500 text-center">
            No matches yet. Start swiping!
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {matches.map((match) => (
            <div
              key={match.address}
              className="bg-zinc-900 rounded-lg border border-zinc-800 p-4"
            >
              <div className="flex items-center gap-3">
                {match.publicProfile?.photoUrl ? (
                  <img
                    src={match.publicProfile.photoUrl}
                    alt=""
                    className="w-12 h-12 rounded-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-600 font-bold">
                    {match.publicProfile?.displayName?.charAt(0)?.toUpperCase() ??
                      "?"}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium">
                    {match.publicProfile?.displayName ?? "Unknown"}
                    {match.publicProfile?.age && (
                      <span className="text-zinc-500 font-normal ml-1">
                        {match.publicProfile.age}
                      </span>
                    )}
                  </h3>
                  <p className="text-zinc-500 text-xs truncate">
                    {match.publicProfile?.bio}
                  </p>
                </div>
                {!decryptedProfiles[match.address] ? (
                  <Button
                    variant="secondary"
                    onClick={() => handleDecrypt(match.address)}
                  >
                    Decrypt
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      setExpandedMatch(
                        expandedMatch === match.address
                          ? null
                          : match.address
                      )
                    }
                  >
                    {expandedMatch === match.address ? "Hide" : "Show"}
                  </Button>
                )}
              </div>

              {expandedMatch === match.address &&
                decryptedProfiles[match.address] && (
                  <div className="mt-3 pt-3 border-t border-zinc-800">
                    <p className="text-xs text-zinc-500 mb-1">
                      Private Profile (decrypted)
                    </p>
                    <pre className="text-sm text-zinc-300 whitespace-pre-wrap bg-zinc-800 rounded p-2 text-xs">
                      {(() => {
                        try {
                          return JSON.stringify(
                            JSON.parse(decryptedProfiles[match.address]),
                            null,
                            2
                          );
                        } catch {
                          return decryptedProfiles[match.address];
                        }
                      })()}
                    </pre>
                  </div>
                )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
