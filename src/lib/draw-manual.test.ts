import { describe, expect, it } from "vitest";
import { planManualAssign } from "@/lib/draw";

const ids = ["a", "b", "c", "d"];

describe("planManualAssign", () => {
  it("assigns a free target to a giver with no pick", () => {
    const r = planManualAssign(ids, {}, "a", "b");
    expect(r).toEqual({ ok: true, changes: { a: "b" } });
  });

  it("moves a giver to a free target", () => {
    const r = planManualAssign(ids, { a: "b" }, "a", "c");
    expect(r).toEqual({ ok: true, changes: { a: "c" } });
  });

  it("is a no-op when the pair already exists", () => {
    expect(planManualAssign(ids, { a: "b" }, "a", "b")).toEqual({ ok: true, changes: {} });
  });

  it("swaps with the current holder of the target", () => {
    // a->b, c->d. Make a->d: c must take a's old giftee b.
    const r = planManualAssign(ids, { a: "b", c: "d" }, "a", "d");
    expect(r).toEqual({ ok: true, changes: { c: "b", a: "d" } });
  });

  it("clears the holder when the giver had no pick", () => {
    const r = planManualAssign(ids, { c: "d" }, "a", "d");
    expect(r).toEqual({ ok: true, changes: { c: null, a: "d" } });
  });

  it("rejects a swap that would make the holder pick themself", () => {
    // a->c, c->d. Make a->d: c would get a's old giftee c = themself.
    const r = planManualAssign(ids, { a: "c", c: "d" }, "a", "d");
    expect(r.ok).toBe(false);
  });

  it("rejects picking yourself", () => {
    expect(planManualAssign(ids, {}, "a", "a").ok).toBe(false);
  });

  it("rejects unknown people", () => {
    expect(planManualAssign(ids, {}, "a", "zzz").ok).toBe(false);
    expect(planManualAssign(ids, {}, "zzz", "a").ok).toBe(false);
  });

  it("keeps everyone picked at most once after applying changes", () => {
    const start = { a: "b", b: "c", c: "d", d: "a" };
    // a->d: holder c takes a's old giftee b. (a->c would be rejected: b would pick b.)
    const r = planManualAssign(ids, start, "a", "d");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const after: Record<string, string | null> = { ...start, ...r.changes };
    const picked = Object.values(after).filter((v) => v !== null);
    expect(new Set(picked).size).toBe(picked.length);
    for (const [giver, giftee] of Object.entries(after)) expect(giver).not.toBe(giftee);
  });
});
