import { isAmazonProductHost, isAmazonShortHost, tagAmazonUrl } from "@/lib/amazon";

export type WishlistLink = { kind: "link" | "search"; href: string };

const URL_PATTERN = /https?:\/\/\S+/i;
const TRAILING_PUNCTUATION = /[.,;:!?)\]}'"]+$/;

function extractHttpUrl(text: string): URL | null {
  const match = URL_PATTERN.exec(text);
  if (!match) return null;
  try {
    const parsed = new URL(match[0].replace(TRAILING_PUNCTUATION, ""));
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * A wishlist item with a web link opens that link; any other item becomes an Amazon affiliate search.
 * Amazon links are rewritten to carry our affiliate tag; short links (amzn.in/d/...) are resolved
 * server-side by /go/amazon because the tag can only be added to the full storefront URL.
 */
export function resolveWishlistLink(item: string): WishlistLink {
  const url = extractHttpUrl(item);
  if (url) {
    if (isAmazonProductHost(url.hostname)) return { kind: "link", href: tagAmazonUrl(url) };
    if (isAmazonShortHost(url.hostname)) {
      return { kind: "link", href: `/go/amazon?u=${encodeURIComponent(url.href)}` };
    }
    return { kind: "link", href: url.href };
  }
  return { kind: "search", href: `/go/amazon?q=${encodeURIComponent(item.trim())}` };
}
