/**
 * Fixed pairs ("giver>giftee", comma separated) the draw must respect.
 * Override with FIXED_PAIRS; set it to an empty string to disable.
 */
import type { Pins } from "@/lib/draw";

const DEFAULT_FIXED_PAIRS = "khushali>sagar";

interface Person {
  id: string;
  name: string;
  username: string;
}

export function parsePinSpec(spec: string): [string, string][] {
  const pairs: [string, string][] = [];
  for (const part of spec.split(",")) {
    const [giver, giftee, ...extra] = part.split(">").map((s) => s.trim());
    if (giver && giftee && extra.length === 0) pairs.push([giver, giftee]);
  }
  return pairs;
}

/** Exact name/username first, then a unique first-name match. Null if none or ambiguous. */
function findPerson(people: readonly Person[], query: string): Person | null {
  const q = query.toLowerCase();
  const exact = people.filter(
    (p) => p.name.toLowerCase() === q || p.username.toLowerCase() === q,
  );
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;
  const byFirstName = people.filter((p) => p.name.toLowerCase().split(/\s+/)[0] === q);
  return byFirstName.length === 1 ? byFirstName[0] : null;
}

export function resolvePins(people: readonly Person[], spec: string): Pins {
  const pins: Record<string, string> = {};
  const claimed = new Set<string>();
  for (const [giverName, gifteeName] of parsePinSpec(spec)) {
    const giver = findPerson(people, giverName);
    const giftee = findPerson(people, gifteeName);
    if (!giver || !giftee || giver.id === giftee.id) continue;
    if (giver.id in pins || claimed.has(giftee.id)) continue;
    pins[giver.id] = giftee.id;
    claimed.add(giftee.id);
  }
  return pins;
}

export function currentPins(people: readonly Person[]): Pins {
  return resolvePins(people, process.env.FIXED_PAIRS ?? DEFAULT_FIXED_PAIRS);
}
