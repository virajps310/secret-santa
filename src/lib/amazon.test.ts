import { describe, expect, it } from "vitest";
import {
  buildAmazonSearchUrl,
  AMAZON_SEARCH_MAX_LENGTH,
  isAmazonProductHost,
  isAmazonShortHost,
  tagAmazonUrl,
} from "@/lib/amazon";

describe("amazon host checks", () => {
  it("recognises full amazon storefront hosts", () => {
    expect(isAmazonProductHost("www.amazon.in")).toBe(true);
    expect(isAmazonProductHost("amazon.com")).toBe(true);
    expect(isAmazonProductHost("smile.amazon.co.uk")).toBe(true);
  });

  it("rejects lookalike hosts", () => {
    expect(isAmazonProductHost("amazon.in.evil.com")).toBe(false);
    expect(isAmazonProductHost("notamazon.in")).toBe(false);
    expect(isAmazonProductHost("example.com")).toBe(false);
  });

  it("recognises amazon short-link hosts", () => {
    expect(isAmazonShortHost("amzn.in")).toBe(true);
    expect(isAmazonShortHost("amzn.to")).toBe(true);
    expect(isAmazonShortHost("a.co")).toBe(true);
    expect(isAmazonShortHost("www.amzn.in")).toBe(true);
    expect(isAmazonShortHost("evilamzn.in")).toBe(false);
    expect(isAmazonShortHost("amzn.in.evil.com")).toBe(false);
  });
});

describe("tagAmazonUrl", () => {
  it("adds the affiliate tag to a product url", () => {
    const url = new URL(tagAmazonUrl(new URL("https://www.amazon.in/dp/B0ABC")));
    expect(url.pathname).toBe("/dp/B0ABC");
    expect(url.searchParams.get("tag")).toBe("viraj310-21");
  });

  it("replaces someone else's tag instead of adding a second one", () => {
    const url = new URL(tagAmazonUrl(new URL("https://www.amazon.in/dp/B0ABC?tag=other-21&th=1")));
    expect(url.searchParams.getAll("tag")).toEqual(["viraj310-21"]);
    expect(url.searchParams.get("th")).toBe("1");
  });
});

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
