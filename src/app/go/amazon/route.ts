import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { buildAmazonSearchUrl } from "@/lib/amazon";

/** Redirects a signed-in user to an Amazon search for ?q=, carrying the affiliate tag. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.must_change) return new Response("Unauthorized", { status: 401 });

  const q = new URL(req.url).searchParams.get("q") ?? "";
  return NextResponse.redirect(buildAmazonSearchUrl(q), {
    status: 307,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
