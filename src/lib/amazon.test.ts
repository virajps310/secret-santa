import { describe, expect, it } from "vitest";
import { buildAmazonSearchUrl, AMAZON_SEARCH_MAX_LENGTH } from "@/lib/amazon";

describe("buildAmazonSearchUrl", () => {
  it("builds an amazon.in search url with the affiliate tag", () => {
    const url = new URL(buildAmazonSearchUrl("red sweater"));
    expect(url.origin).toBe("https://www.amazon.in");
    expect(url.pathname).toBe("/s");
    expect(url.searchParams.get("k")).toBe("red sweater");
    expect(url.searchParams.get("tag")).toBe("viraj310-21");
  });

  it("encodes special characters so they cannot inject extra params", () => {
    const url = new URL(buildAmazonSearchUrl("socks&tag=evil#x"));
    expect(url.searchParams.get("k")).toBe("socks&tag=evil#x");
    expect(url.searchParams.getAll("tag")).toEqual(["viraj310-21"]);
  });

  it("trims whitespace and caps the keyword length", () => {
    const url = new URL(buildAmazonSearchUrl(`  ${"a".repeat(500)}  `));
    expect(url.searchParams.get("k")).toBe("a".repeat(AMAZON_SEARCH_MAX_LENGTH));
  });

  it("returns the store home with the tag when the keyword is empty", () => {
    const url = new URL(buildAmazonSearchUrl("   "));
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("tag")).toBe("viraj310-21");
  });
});
