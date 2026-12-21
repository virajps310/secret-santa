import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;
const KEY_CONTEXT = "secret-santa/password-vault/v1";

function deriveKey(secret: string): Buffer {
  return Buffer.from(hkdfSync("sha256", secret, "", KEY_CONTEXT, KEY_BYTES));
}

/** Encrypts `plain` with AES-256-GCM. Output is base64 of iv | auth tag | ciphertext. */
export function sealSecret(plain: string, secret: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, deriveKey(secret), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

/** Reverses sealSecret. Returns null for a wrong secret, tampered data, or malformed input. */
export function openSecret(sealed: string, secret: string): string | null {
  try {
    const bytes = Buffer.from(sealed, "base64");
    if (bytes.length < IV_BYTES + TAG_BYTES) return null;
    const iv = bytes.subarray(0, IV_BYTES);
    const tag = bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
    const body = bytes.subarray(IV_BYTES + TAG_BYTES);
    const decipher = createDecipheriv(ALGORITHM, deriveKey(secret), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/**
 * Key material lives only in the server environment, never in the database.
 * PASSWORD_VAULT_KEY is preferred; SESSION_SECRET is the fallback. Changing whichever is used
 * makes previously saved passwords unreadable (people can still sign in; use Reset to issue a new one).
 */
function vaultSecret(): string | null {
  return process.env.PASSWORD_VAULT_KEY || process.env.SESSION_SECRET || null;
}

/** Encrypted copy of a password for the superadmin to read later, or null if no server secret is set. */
export function sealPassword(plain: string): string | null {
  const secret = vaultSecret();
  return secret ? sealSecret(plain, secret) : null;
}

export function openPassword(sealed: string): string | null {
  const secret = vaultSecret();
  return secret ? openSecret(sealed, secret) : null;
}
