import { useState } from "react";
import { Button } from "../components/Button";
import { useAppStore } from "../stores/app-store";
import { generateProfileKeypair } from "../lib/wallet";
import { registerOnChain } from "../lib/contract";
import {
  postProfile,
  postCommsKey,
  postProfileKey,
} from "../lib/api";
import { encryptPrivateProfile } from "../lib/crypto";

type StepStatus = "pending" | "active" | "done" | "error";

interface Step {
  label: string;
  status: StepStatus;
}

export function RegisterScreen() {
  const [displayName, setDisplayName] = useState("");
  const [age, setAge] = useState("");
  const [bio, setBio] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [contactInfo, setContactInfo] = useState("");

  const [registering, setRegistering] = useState(false);
  const [error, setError] = useState("");
  const [steps, setSteps] = useState<Step[]>([
    { label: "Derive comms keypair", status: "pending" },
    { label: "Generate profile keypair", status: "pending" },
    { label: "Register on-chain", status: "pending" },
    { label: "Upload keys to server", status: "pending" },
    { label: "Upload profiles to server", status: "pending" },
  ]);

  const walletClient = useAppStore((s) => s.walletClient);
  const account = useAppStore((s) => s.account);
  const setProfileKeys = useAppStore((s) => s.setProfileKeys);
  const setIsRegistered = useAppStore((s) => s.setIsRegistered);
  const setScreen = useAppStore((s) => s.setScreen);
  const getAuthContext = useAppStore((s) => s.getAuthContext);
  const deriveCommsKeys = useAppStore((s) => s.deriveCommsKeys);

  function updateStep(index: number, status: StepStatus) {
    setSteps((prev) =>
      prev.map((s, i) => (i === index ? { ...s, status } : s))
    );
  }

  async function handleRegister() {
    if (!walletClient || !account) return;
    const auth = getAuthContext();
    if (!auth) return;

    setRegistering(true);
    setError("");

    try {
      // Step 1: Derive comms keypair
      updateStep(0, "active");
      await deriveCommsKeys();
      const { commsPrivateKey, commsPublicKey } = useAppStore.getState();
      if (!commsPrivateKey || !commsPublicKey) {
        throw new Error("Failed to derive comms keys");
      }
      updateStep(0, "done");

      // Step 2: Generate profile keypair
      updateStep(1, "active");
      const profileKp = generateProfileKeypair();
      setProfileKeys(profileKp.privateKey, profileKp.publicKey);
      updateStep(1, "done");

      // Step 3: Register on-chain
      updateStep(2, "active");
      await registerOnChain(walletClient);
      updateStep(2, "done");

      // Step 4: Upload keys
      updateStep(3, "active");
      await Promise.all([
        postCommsKey(auth, account.address, commsPublicKey),
        postProfileKey(auth, account.address, profileKp.publicKey),
      ]);
      updateStep(3, "done");

      // Step 5: Upload profiles
      updateStep(4, "active");
      const privateProfileData = JSON.stringify({
        contactInfo,
        createdAt: new Date().toISOString(),
      });
      const encrypted = await encryptPrivateProfile(
        profileKp.privateKey,
        privateProfileData
      );

      await postProfile(auth, {
        address: account.address,
        publicProfile: {
          displayName,
          age: parseInt(age) || 0,
          bio,
          photoUrl,
        },
        encryptedPrivateProfile: encrypted,
      });
      updateStep(4, "done");

      setIsRegistered(true);
      setScreen("browse");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Registration failed";
      setError(msg);
      // Mark current active step as error
      setSteps((prev) =>
        prev.map((s) => (s.status === "active" ? { ...s, status: "error" } : s))
      );
    } finally {
      setRegistering(false);
    }
  }

  const canSubmit =
    displayName.trim() && age.trim() && bio.trim() && !registering;

  return (
    <div className="flex flex-col min-h-screen p-6">
      <h1 className="text-2xl font-bold mb-1">Create Your Profile</h1>
      <p className="text-zinc-500 text-sm mb-6">
        Set up your public and private profiles
      </p>

      <div className="space-y-4 flex-1">
        <div>
          <label className="block text-sm text-zinc-400 mb-1">
            Display Name
          </label>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm text-zinc-200 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div>
          <label className="block text-sm text-zinc-400 mb-1">Age</label>
          <input
            type="number"
            value={age}
            onChange={(e) => setAge(e.target.value)}
            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm text-zinc-200 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div>
          <label className="block text-sm text-zinc-400 mb-1">Bio</label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={2}
            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm text-zinc-200 focus:outline-none focus:border-rose-500 resize-none"
          />
        </div>

        <div>
          <label className="block text-sm text-zinc-400 mb-1">
            Photo URL
          </label>
          <input
            value={photoUrl}
            onChange={(e) => setPhotoUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="pt-2 border-t border-zinc-800">
          <label className="block text-sm text-zinc-400 mb-1">
            Private Contact Info
          </label>
          <p className="text-xs text-zinc-600 mb-1">
            Only visible to mutual matches. Encrypted end-to-end.
          </p>
          <input
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            placeholder="Phone, Instagram, etc."
            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
          />
        </div>

        {registering && (
          <div className="bg-zinc-900 rounded-lg p-4 space-y-2 border border-zinc-800">
            {steps.map((step) => (
              <div key={step.label} className="flex items-center gap-2 text-sm">
                <span
                  className={
                    step.status === "done"
                      ? "text-green-400"
                      : step.status === "active"
                      ? "text-yellow-400 animate-pulse"
                      : step.status === "error"
                      ? "text-red-400"
                      : "text-zinc-600"
                  }
                >
                  {step.status === "done"
                    ? "[done]"
                    : step.status === "active"
                    ? "[...]"
                    : step.status === "error"
                    ? "[err]"
                    : "[  ]"}
                </span>
                <span
                  className={
                    step.status === "pending" ? "text-zinc-600" : "text-zinc-300"
                  }
                >
                  {step.label}
                </span>
              </div>
            ))}
          </div>
        )}

        {error && <p className="text-red-400 text-sm">{error}</p>}
      </div>

      <Button
        onClick={handleRegister}
        disabled={!canSubmit}
        loading={registering}
        className="w-full mt-4"
      >
        Register & Create Profile
      </Button>
    </div>
  );
}
