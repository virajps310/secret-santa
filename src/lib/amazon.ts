/** Amazon Associates settings. The tag is public (it appears in every affiliate URL), so a default is fine. */
const DEFAULT_ASSOCIATE_TAG = "viraj310-21";
const DEFAULT_AMAZON_HOST = "www.amazon.in";

export const AMAZON_SEARCH_MAX_LENGTH = 100;

/** Affiliate search URL for a wishlist keyword. Override via AMAZON_ASSOCIATE_TAG / AMAZON_HOST. */
export function buildAmazonSearchUrl(keyword: string): string {
  const tag = process.env.AMAZON_ASSOCIATE_TAG || DEFAULT_ASSOCIATE_TAG;
  const host = process.env.AMAZON_HOST || DEFAULT_AMAZON_HOST;
  const term = keyword.trim().slice(0, AMAZON_SEARCH_MAX_LENGTH);

  const url = new URL(term ? "/s" : "/", `https://${host}`);
  if (term) url.searchParams.set("k", term);
  url.searchParams.set("tag", tag);
  return url.toString();
}
