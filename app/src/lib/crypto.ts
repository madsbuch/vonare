import * as secp256k1 from "@noble/secp256k1";
import { sha256 } from "@noble/hashes/sha2.js";
import { hexToBytes, bytesToHex } from "@noble/hashes/utils.js";

// --- Profile Encryption (AES-256-GCM keyed by profile private key) ---

async function deriveAesKey(
  profilePrivateKeyBytes: Uint8Array
): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    profilePrivateKeyBytes,
    "HKDF",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      salt: new Uint8Array(32),
      info: new TextEncoder().encode("vonare-profile"),
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptPrivateProfile(
  profilePrivateKeyHex: string,
  plaintext: string
): Promise<string> {
  const privBytes = hexToBytes(profilePrivateKeyHex.replace("0x", ""));
  const aesKey = await deriveAesKey(privBytes);

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    aesKey,
    new TextEncoder().encode(plaintext)
  );

  const combined = new Uint8Array(iv.length + new Uint8Array(ciphertext).length);
  combined.set(iv);
  combined.set(new Uint8Array(ciphertext), iv.length);
  return btoa(String.fromCharCode(...combined));
}

export async function decryptPrivateProfile(
  profilePrivateKeyHex: string,
  encryptedBase64: string
): Promise<string> {
  const privBytes = hexToBytes(profilePrivateKeyHex.replace("0x", ""));
  const aesKey = await deriveAesKey(privBytes);

  const combined = Uint8Array.from(atob(encryptedBase64), (c) =>
    c.charCodeAt(0)
  );
  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    aesKey,
    ciphertext
  );

  return new TextDecoder().decode(decrypted);
}

// --- ECIES: encrypt/decrypt profile private key for key exchange ---

// Shared secret derivation: ECDH + SHA-256
function deriveSharedSecret(
  privateKey: Uint8Array,
  publicKey: Uint8Array
): Uint8Array {
  const sharedPoint = secp256k1.getSharedSecret(privateKey, publicKey);
  // Hash the x-coordinate (skip 0x04 prefix byte for uncompressed)
  return sha256(sharedPoint.slice(1));
}

export async function eciesEncrypt(
  recipientPublicKeyHex: string,
  plaintext: Uint8Array
): Promise<string> {
  const recipientPub = hexToBytes(recipientPublicKeyHex.replace("0x", ""));

  // 1. Generate ephemeral keypair
  const ephemeralPriv = secp256k1.utils.randomSecretKey();
  const ephemeralPub = secp256k1.getPublicKey(ephemeralPriv, false); // 65 bytes uncompressed

  // 2. ECDH shared secret
  const sharedSecret = deriveSharedSecret(ephemeralPriv, recipientPub);

  // 3. AES-GCM encrypt
  const aesKey = await crypto.subtle.importKey(
    "raw",
    sharedSecret,
    { name: "AES-GCM" },
    false,
    ["encrypt"]
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    aesKey,
    plaintext
  );

  // 4. Pack: ephemeralPub (65) + iv (12) + ciphertext
  const ctBytes = new Uint8Array(ciphertext);
  const result = new Uint8Array(65 + 12 + ctBytes.length);
  result.set(ephemeralPub);
  result.set(iv, 65);
  result.set(ctBytes, 65 + 12);

  return btoa(String.fromCharCode(...result));
}

export async function eciesDecrypt(
  recipientPrivateKeyHex: string,
  encryptedBase64: string
): Promise<Uint8Array> {
  const privBytes = hexToBytes(recipientPrivateKeyHex.replace("0x", ""));
  const data = Uint8Array.from(atob(encryptedBase64), (c) => c.charCodeAt(0));

  // Unpack
  const ephemeralPub = data.slice(0, 65);
  const iv = data.slice(65, 65 + 12);
  const ciphertext = data.slice(65 + 12);

  // ECDH shared secret
  const sharedSecret = deriveSharedSecret(privBytes, ephemeralPub);

  // AES-GCM decrypt
  const aesKey = await crypto.subtle.importKey(
    "raw",
    sharedSecret,
    { name: "AES-GCM" },
    false,
    ["decrypt"]
  );
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    aesKey,
    ciphertext
  );

  return new Uint8Array(decrypted);
}

// Convenience: encrypt a hex private key string for key exchange
export async function encryptProfileKeyForExchange(
  profilePrivateKeyHex: string,
  recipientCommsPublicKeyHex: string
): Promise<string> {
  const keyBytes = hexToBytes(profilePrivateKeyHex.replace("0x", ""));
  return eciesEncrypt(recipientCommsPublicKeyHex, keyBytes);
}

// Convenience: decrypt a received key package to get the profile private key
export async function decryptProfileKeyFromExchange(
  commsPrivateKeyHex: string,
  encryptedBase64: string
): Promise<string> {
  const decrypted = await eciesDecrypt(commsPrivateKeyHex, encryptedBase64);
  return "0x" + bytesToHex(decrypted);
}
