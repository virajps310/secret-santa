import { randomInt } from "node:crypto";

// No 0/O/1/l/I so passwords survive being read out or typed from a printout.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const DEFAULT_LENGTH = 8;

export function generatePassword(length = DEFAULT_LENGTH): string {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

export function slugifyUsername(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
  return slug || "user";
}

/** Returns a username not in `taken`, appending 2, 3... on collision. */
export function uniqueUsername(name: string, taken: ReadonlySet<string>): string {
  const base = slugifyUsername(name);
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}${n}`)) n++;
  return `${base}${n}`;
}

export const MIN_PASSWORD_LENGTH = 8;
