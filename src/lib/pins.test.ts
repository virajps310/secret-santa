import { describe, expect, it } from "vitest";
import { parsePinSpec, resolvePins } from "@/lib/pins";

const people = [
  { id: "a", name: "Khushali Shah", username: "khushali.shah" },
  { id: "b", name: "Sagar", username: "sagar" },
  { id: "c", name: "Anil", username: "anil" },
];

describe("parsePinSpec", () => {
  it("parses comma separated giver>giftee pairs", () => {
    expect(parsePinSpec("khushali>sagar, anil > sagar")).toEqual([
      ["khushali", "sagar"],
      ["anil", "sagar"],
    ]);
  });
  it("skips malformed entries", () => {
    expect(parsePinSpec("oops,,a>")).toEqual([]);
  });
});

describe("resolvePins", () => {
  it("matches by first name, full name or username, case-insensitively", () => {
    expect(resolvePins(people, "KHUSHALI>sagar")).toEqual({ a: "b" });
    expect(resolvePins(people, "khushali.shah>Sagar")).toEqual({ a: "b" });
  });
  it("skips pins when a name is missing or ambiguous", () => {
    expect(resolvePins(people, "nobody>sagar")).toEqual({});
    const dup = [...people, { id: "d", name: "Sagar Patel", username: "sagar2" }];
    expect(resolvePins(dup, "khushali>sagar")).toEqual({ a: "b" }); // exact match wins
    expect(resolvePins(dup, "khushali>sag")).toEqual({});
  });
  it("drops a second pin for the same giftee", () => {
    expect(resolvePins(people, "khushali>sagar,anil>sagar")).toEqual({ a: "b" });
  });
});
