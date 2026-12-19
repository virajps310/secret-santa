export const MIN_SPIN_MS = 15_000;
export const MAX_SPIN_MS = 25_000;
const TURNS_PER_SECOND = 0.6;

/** Random wheel spin length, 15 to 25 seconds inclusive. */
export function spinDurationMs(rng: () => number = Math.random): number {
  return MIN_SPIN_MS + Math.floor(rng() * (MAX_SPIN_MS - MIN_SPIN_MS + 1));
}

/** Full extra turns for a spin, scaled so the wheel speed looks the same at any length. */
export function extraTurnsFor(durationMs: number): number {
  return Math.max(1, Math.round((durationMs / 1000) * TURNS_PER_SECOND));
}
