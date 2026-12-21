import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  buildAmazonSearchUrl,
  isAmazonProductHost,
  isAmazonShortHost,
  tagAmazonUrl,
} from "@/lib/amazon";

const MAX_REDIRECT_HOPS = 5;
const RESOLVE_TIMEOUT_MS = 5000;

function isAllowedAmazonUrl(url: URL): boolean {
  return (
    url.protocol === "https:" && (isAmazonShortHost(url.hostname) || isAmazonProductHost(url.hostname))
  );
}

/**
 * Follows an Amazon short link (amzn.in/d/...) to its storefront URL and tags it.
 * Every hop is checked against the Amazon host allowlist, so this cannot be pointed at other servers.
 * Returns null when the link cannot be resolved.
 */
async function resolveShortLink(start: URL): Promise<string | null> {
  let current = start;
  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    if (!isAllowedAmazonUrl(current)) return null;
    if (isAmazonProductHost(current.hostname)) return tagAmazonUrl(current);

    let res: Response;
    try {
      res = await fetch(current, {
        redirect: "manual",
        signal: AbortSignal.timeout(RESOLVE_TIMEOUT_MS),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; SecretSanta/1.0)" },
      });
    } catch {
      return null;
    }
    const location = res.headers.get("location");
    if (res.status < 300 || res.status >= 400 || !location) return null;
    try {
      current = new URL(location, current);
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Redirects a signed-in user to Amazon, carrying the affiliate tag:
 *  ?q=  keyword search
 *  ?u=  an Amazon short link, resolved to its full product URL
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.must_change) return new Response("Unauthorized", { status: 401 });

  const params = new URL(req.url).searchParams;
  const shortLink = params.get("u");

  let target: string;
  if (shortLink !== null) {
    let parsed: URL;
    try {
      parsed = new URL(shortLink);
      if (parsed.protocol === "http:") parsed.protocol = "https:";
    } catch {
      return new Response("Bad link", { status: 400 });
    }
    if (!isAllowedAmazonUrl(parsed)) return new Response("Bad link", { status: 400 });
    // If resolving fails, still send them to the link they were given, just without our tag.
    target = (await resolveShortLink(parsed)) ?? parsed.href;
  } else {
    target = buildAmazonSearchUrl(params.get("q") ?? "");
  }

  return NextResponse.redirect(target, {
    status: 307,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
