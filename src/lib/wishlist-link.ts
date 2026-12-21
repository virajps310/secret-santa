export type WishlistLink = { kind: "link" | "search"; href: string };

const URL_PATTERN = /https?:\/\/\S+/i;
const TRAILING_PUNCTUATION = /[.,;:!?)\]}'"]+$/;

function extractHttpUrl(text: string): string | null {
  const match = URL_PATTERN.exec(text);
  if (!match) return null;
  try {
    const parsed = new URL(match[0].replace(TRAILING_PUNCTUATION, ""));
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

/** A wishlist item with a web link opens that link; any other item becomes an Amazon affiliate search. */
export function resolveWishlistLink(item: string): WishlistLink {
  const url = extractHttpUrl(item);
  if (url) return { kind: "link", href: url };
  return { kind: "search", href: `/go/amazon?q=${encodeURIComponent(item.trim())}` };
}
