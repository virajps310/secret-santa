import { describe, expect, it } from "vitest";
import { feasibleCandidates, pickGiftee, planDraw } from "@/lib/draw";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `u${i}`);

describe("feasibleCandidates", () => {
  it("never offers the spinner themself", () => {
    const c = feasibleCandidates("u0", ids(5), {});
    expect(c).not.toContain("u0");
    expect(c).toHaveLength(4);
  });

  it("excludes people already picked by someone else", () => {
    const c = feasibleCandidates("u0", ids(4), { u1: "u2" });
    expect(c).not.toContain("u2");
  });

  it("returns nothing when spinner already has a pick", () => {
    expect(feasibleCandidates("u0", ids(3), { u0: "u1" })).toEqual([]);
  });

  it("avoids leaving the last spinner with only themself", () => {
    // u2 already drew u0. Spinners left: u0,u1. Receivers left: u1,u2.
    // If u0 took u2, u1 would be left with only u1 (self) -> forbidden.
    const c = feasibleCandidates("u0", ids(3), { u2: "u0" });
    expect(c).toEqual(["u1"]);
  });

  it("returns empty when state is already a dead end", () => {
    // only u0 left to spin and only u0 left as receiver
    expect(feasibleCandidates("u0", ids(2), { u1: "u1" })).toEqual([]);
  });
});

describe("pickGiftee", () => {
  it("uses the injected rng deterministically", () => {
    expect(pickGiftee("u0", ids(3), {}, () => 0)).toBe("u1");
    expect(pickGiftee("u0", ids(3), {}, () => 0.99)).toBe("u2");
  });

  it("returns null when no candidate exists", () => {
    expect(pickGiftee("u0", ids(2), { u1: "u1" })).toBeNull();
  });
});

describe("planDraw", () => {
  it("builds a full derangement for 20 people, each picked exactly once", () => {
    for (let run = 0; run < 200; run++) {
      const participants = ids(20);
      const plan = planDraw(participants, {});
      expect(plan).not.toBeNull();
      const full = plan!;
      expect(Object.keys(full)).toHaveLength(20);
      expect(new Set(Object.values(full)).size).toBe(20);
      for (const [a, b] of Object.entries(full)) expect(a).not.toBe(b);
    }
  });

  it("respects existing assignments", () => {
    const plan = planDraw(ids(6), { u0: "u3" })!;
    expect(plan.u0).toBe("u3");
    expect(new Set(Object.values(plan)).size).toBe(6);
  });

  it("works when only some people have spun", () => {
    for (let run = 0; run < 100; run++) {
      const plan = planDraw(ids(5), { u0: "u1", u1: "u0" })!;
      expect(plan).not.toBeNull();
      expect(new Set(Object.values(plan)).size).toBe(5);
      for (const [a, b] of Object.entries(plan)) expect(a).not.toBe(b);
    }
  });

  it("returns null for a single participant", () => {
    expect(planDraw(["u0"], {})).toBeNull();
  });

  it("random one-by-one spinning always completes", () => {
    for (let run = 0; run < 300; run++) {
      const participants = ids(20);
      const assignments: Record<string, string> = {};
      const order = [...participants].sort(() => Math.random() - 0.5);
      for (const spinner of order) {
        const pick = pickGiftee(spinner, participants, assignments);
        expect(pick).not.toBeNull();
        assignments[spinner] = pick!;
      }
      expect(new Set(Object.values(assignments)).size).toBe(20);
    }
  });
});
