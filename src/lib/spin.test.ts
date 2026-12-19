import { describe, expect, it } from "vitest";
import { extraTurnsFor, MAX_SPIN_MS, MIN_SPIN_MS, spinDurationMs } from "@/lib/spin";

describe("spinDurationMs", () => {
  it("is 15 seconds at the low end of the rng", () => {
    expect(spinDurationMs(() => 0)).toBe(MIN_SPIN_MS);
    expect(MIN_SPIN_MS).toBe(15_000);
  });
  it("is 25 seconds at the high end of the rng", () => {
    expect(spinDurationMs(() => 0.9999999999)).toBe(MAX_SPIN_MS);
    expect(MAX_SPIN_MS).toBe(25_000);
  });
  it("always stays within 15 to 25 seconds", () => {
    for (let i = 0; i < 2000; i++) {
      const ms = spinDurationMs();
      expect(ms).toBeGreaterThanOrEqual(15_000);
      expect(ms).toBeLessThanOrEqual(25_000);
    }
  });
});

describe("extraTurnsFor", () => {
  it("adds more turns for longer spins", () => {
    expect(extraTurnsFor(25_000)).toBeGreaterThan(extraTurnsFor(15_000));
  });
});
