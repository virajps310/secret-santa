import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getGiftPhotoBase64 } from "@/lib/queries";

const idSchema = z.string().uuid();

/** Gift photo: visible only to the person who bought the gift and the superadmin. Never to the giftee. */
export async function GET(_req: Request, ctx: { params: Promise<{ userId: string }> }) {
  const { userId } = await ctx.params;
  const user = await getCurrentUser();
  if (!user || user.must_change) return new Response("Unauthorized", { status: 401 });
  if (!idSchema.safeParse(userId).success) return new Response("Not found", { status: 404 });
  if (user.id !== userId && !user.is_superadmin) return new Response("Forbidden", { status: 403 });

  const b64 = await getGiftPhotoBase64(userId);
  if (!b64) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(b64, "base64"), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
      "Content-Security-Policy": "sandbox; default-src 'none'",
    },
  });
}
