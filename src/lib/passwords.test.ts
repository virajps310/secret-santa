import { describe, expect, it } from "vitest";
import {
  generatePassword,
  slugifyUsername,
  uniqueUsername,
} from "@/lib/passwords";

describe("generatePassword", () => {
  it("has requested length and no ambiguous characters", () => {
    for (let i = 0; i < 100; i++) {
      const p = generatePassword(10);
      expect(p).toHaveLength(10);
      expect(p).not.toMatch(/[0O1lI]/);
    }
  });

  it("is not constant", () => {
    expect(new Set(Array.from({ length: 20 }, () => generatePassword())).size).toBeGreaterThan(15);
  });
});

describe("usernames", () => {
  it("slugifies names", () => {
    expect(slugifyUsername("  Rahul  Sharma ")).toBe("rahul.sharma");
    expect(slugifyUsername("José Núñez")).toBe("jose.nunez");
    expect(slugifyUsername("!!!")).toBe("user");
  });

  it("de-duplicates", () => {
    const taken = new Set(["amit", "amit2"]);
    expect(uniqueUsername("Amit", taken)).toBe("amit3");
    expect(uniqueUsername("Neha", taken)).toBe("neha");
  });
});
