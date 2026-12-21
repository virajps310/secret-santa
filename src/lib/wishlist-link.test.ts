import { describe, expect, it } from "vitest";
import { resolveWishlistLink } from "@/lib/wishlist-link";

describe("resolveWishlistLink", () => {
  it("links straight to a url when the whole item is a url", () => {
    expect(resolveWishlistLink("https://example.com/item/42")).toEqual({
      kind: "link",
      href: "https://example.com/item/42",
    });
  });

  it("adds the affiliate tag to a full amazon product link", () => {
    const link = resolveWishlistLink("https://www.amazon.in/dp/B0ABC?tag=other-21");
    expect(link.kind).toBe("link");
    const url = new URL(link.href);
    expect(url.origin).toBe("https://www.amazon.in");
    expect(url.pathname).toBe("/dp/B0ABC");
    expect(url.searchParams.getAll("tag")).toEqual(["viraj310-21"]);
  });

  it("adds the affiliate tag to an amazon link inside share text", () => {
    const link = resolveWishlistLink(
      "Shop on Amazon https://www.amazon.in/dp/B0ABC Product questions? Ask Alexa",
    );
    expect(new URL(link.href).searchParams.get("tag")).toBe("viraj310-21");
  });

  it("routes amazon short links through the resolver so they get tagged", () => {
    expect(resolveWishlistLink("Car Mount https://amzn.in/d/0dxNOakm")).toEqual({
      kind: "link",
      href: `/go/amazon?u=${encodeURIComponent("https://amzn.in/d/0dxNOakm")}`,
    });
  });

  it("leaves non-amazon links untouched", () => {
    expect(resolveWishlistLink("https://www.wearcomet.com/products/x?variant=1").href).toBe(
      "https://www.wearcomet.com/products/x?variant=1",
    );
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
