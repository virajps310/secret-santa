/** Amazon Associates settings. The tag is public (it appears in every affiliate URL), so a default is fine. */
const DEFAULT_ASSOCIATE_TAG = "viraj310-21";
const DEFAULT_AMAZON_HOST = "www.amazon.in";

export const AMAZON_SEARCH_MAX_LENGTH = 100;

/** Storefront hosts: amazon.in, www.amazon.com, smile.amazon.co.uk, ... (not lookalikes such as amazon.in.evil.com). */
const AMAZON_PRODUCT_HOST = /^(?:[a-z0-9-]+\.)*amazon\.(?:com?\.)?[a-z]{2,3}$/i;
/** Amazon's own link shorteners. They redirect to a storefront URL and cannot take a tag themselves. */
const AMAZON_SHORT_HOST = /^(?:www\.)?(?:amzn\.(?:in|to|com|eu|asia)|a\.co)$/i;

export function isAmazonProductHost(hostname: string): boolean {
  return AMAZON_PRODUCT_HOST.test(hostname);
}

export function isAmazonShortHost(hostname: string): boolean {
  return AMAZON_SHORT_HOST.test(hostname);
}

function associateTag(): string {
  return process.env.AMAZON_ASSOCIATE_TAG || DEFAULT_ASSOCIATE_TAG;
}

/** Copy of an Amazon storefront URL carrying our affiliate tag, replacing any tag already on it. */
export function tagAmazonUrl(url: URL): string {
  const tagged = new URL(url.href);
  tagged.searchParams.set("tag", associateTag());
  return tagged.toString();
}

/** Affiliate search URL for a wishlist keyword. Override via AMAZON_ASSOCIATE_TAG / AMAZON_HOST. */
export function buildAmazonSearchUrl(keyword: string): string {
  const host = process.env.AMAZON_HOST || DEFAULT_AMAZON_HOST;
  const term = keyword.trim().slice(0, AMAZON_SEARCH_MAX_LENGTH);

  const url = new URL(term ? "/s" : "/", `https://${host}`);
  if (term) url.searchParams.set("k", term);
  url.searchParams.set("tag", associateTag());
  return url.toString();
}
