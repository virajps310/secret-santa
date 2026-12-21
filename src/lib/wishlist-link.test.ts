import { describe, expect, it } from "vitest";
import { resolveWishlistLink } from "@/lib/wishlist-link";

describe("resolveWishlistLink", () => {
  it("links straight to a url when the whole item is a url", () => {
    expect(resolveWishlistLink("https://www.amazon.in/dp/B0ABC")).toEqual({
      kind: "link",
      href: "https://www.amazon.in/dp/B0ABC",
    });
  });

  it("finds a url inside surrounding text", () => {
    expect(resolveWishlistLink("blue watch https://example.com/watch?id=1 please")).toEqual({
      kind: "link",
      href: "https://example.com/watch?id=1",
    });
  });

  it("drops trailing punctuation after the url", () => {
    expect(resolveWishlistLink("see https://example.com/a, or this")).toEqual({
      kind: "link",
      href: "https://example.com/a",
    });
  });

  it("falls back to an amazon search for plain keywords", () => {
    expect(resolveWishlistLink("red sweater")).toEqual({
      kind: "search",
      href: "/go/amazon?q=red%20sweater",
    });
  });

  it("encodes special characters in the search keyword", () => {
    expect(resolveWishlistLink("socks & shoes")).toEqual({
      kind: "search",
      href: "/go/amazon?q=socks%20%26%20shoes",
    });
  });

  it("never returns a non-http link", () => {
    expect(resolveWishlistLink("javascript:alert(1)").kind).toBe("search");
    expect(resolveWishlistLink("data:text/html,hi").kind).toBe("search");
    expect(resolveWishlistLink("ftp://example.com/file").kind).toBe("search");
  });

  it("treats a malformed url as a keyword", () => {
    expect(resolveWishlistLink("http://").kind).toBe("search");
  });
});
