"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pickGiftee } from "@/lib/draw";
import { JPEG_DATA_URL_PREFIX, parseProof } from "@/lib/gift-proof";
import { currentPins } from "@/lib/pins";
import { assignmentsOf, getGifteeFor, hasRevealed, listParticipants } from "@/lib/queries";
import {
  MAX_WISHLIST_ITEMS,
  MAX_WISHLIST_TEXT,
  type ActionResult,
} from "@/lib/types";

const wishlistSchema = z
  .array(z.string().trim().max(MAX_WISHLIST_TEXT))
  .max(MAX_WISHLIST_ITEMS, `Max ${MAX_WISHLIST_ITEMS} items`);

export async function saveWishlistAction(items: string[]): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = wishlistSchema.safeParse(items);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const clean = parsed.data.filter(Boolean);
  const db = sql();
  await db.transaction([
    db`DELETE FROM wishlist_items WHERE user_id = ${user.id}`,
    ...clean.map(
      (text, i) =>
        db`INSERT INTO wishlist_items (user_id, position, text) VALUES (${user.id}, ${i}, ${text})`,
    ),
  ]);
  revalidatePath("/wishlist");
  revalidatePath("/");
  return { ok: true };
}

/**
 * Marks the gift bought (optionally with a photo and where it was bought) or clears it.
 * Un-marking also deletes the photo and location.
 */
export async function setPurchasedAction(
  purchased: boolean,
  proofInput?: unknown,
): Promise<ActionResult> {
  const user = await requireUser();
  if (!hasRevealed(user)) return { ok: false, error: "Spin the wheel first." };
  const db = sql();

  if (!purchased) {
    await db.transaction([
      db`UPDATE users SET purchased = false WHERE id = ${user.id}`,
      db`DELETE FROM gift_proofs WHERE user_id = ${user.id}`,
    ]);
  } else {
    const parsed = parseProof(proofInput);
    if (!parsed.ok) return parsed;
    const { photo, location } = parsed.proof;
    const photoB64 = photo ? photo.slice(JPEG_DATA_URL_PREFIX.length) : null;
    await db.transaction([
      db`UPDATE users SET purchased = true WHERE id = ${user.id}`,
      photoB64 || location
        ? db`INSERT INTO gift_proofs (user_id, photo_b64, lat, lng, accuracy_m, captured_at)
             VALUES (${user.id}, ${photoB64}, ${location?.lat ?? null}, ${location?.lng ?? null},
                     ${location?.accuracy ?? null}, now())
             ON CONFLICT (user_id) DO UPDATE SET photo_b64 = EXCLUDED.photo_b64,
               lat = EXCLUDED.lat, lng = EXCLUDED.lng, accuracy_m = EXCLUDED.accuracy_m,
               captured_at = now()`
        : db`DELETE FROM gift_proofs WHERE user_id = ${user.id}`,
    ]);
  }
  revalidatePath("/");
  revalidatePath("/admin");
  return { ok: true };
}

const MAX_SPIN_RETRIES = 5;
const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

/** Server decides the pick; the wheel on the client only animates to it. */
export async function spinAction(): Promise<ActionResult<{ name: string }>> {
  const user = await requireUser();
  if (user.is_admin) return { ok: false, error: "Admins do not take part in the draw." };

  const existing = await getGifteeFor(user);
  if (existing) return { ok: true, data: { name: existing.name } };

  // Pairing already set by the superadmin: the spin just reveals it.
  if (user.giftee_id) return revealPick(user.id);

  const db = sql();
  for (let attempt = 0; attempt < MAX_SPIN_RETRIES; attempt++) {
    const participants = await listParticipants();
    const ids = participants.map((p) => p.id);
    const current = assignmentsOf(participants);
    if (user.id in current) break; // got a pick meanwhile; read it below
    const pick = pickGiftee(user.id, ids, current, Math.random, currentPins(participants));
    if (!pick) {
      return {
        ok: false,
        error: "No valid pick left right now. Please ask the admin to use \"Draw for them\".",
      };
    }
    try {
      // Serialise spins and only write if nobody else spun since we read the state.
      // Without this, two simultaneous spins could leave the last person with only themself.
      // (Two statements, so the second gets a fresh snapshot once the lock is held.)
      const [, rows] = await db.transaction([
        db`SELECT pg_advisory_xact_lock(7311)`,
        db`UPDATE users SET giftee_id = ${pick}, revealed_giftee_id = ${pick}
           WHERE id = ${user.id} AND giftee_id IS NULL
             AND (SELECT count(*) FROM users WHERE giftee_id IS NOT NULL) = ${Object.keys(current).length}
           RETURNING giftee_id`,
      ]);
      if (rows.length === 0) continue; // state moved under us: re-read and retry
      const chosen = participants.find((p) => p.id === pick)!;
      revalidatePath("/");
      return { ok: true, data: { name: chosen.name } };
    } catch (err) {
      // Someone took this person a split second ago (23505) or they were just deleted (23503): pick again.
      const code = (err as { code?: string }).code;
      if (code !== UNIQUE_VIOLATION && code !== FOREIGN_KEY_VIOLATION) throw err;
    }
  }

  const revealed = await revealPick(user.id);
  return revealed.ok ? revealed : { ok: false, error: "Draw is busy. Please try again." };
}

/** Marks the person's current giftee as seen and returns the name. */
async function revealPick(userId: string): Promise<ActionResult<{ name: string }>> {
  const rows = await sql()`UPDATE users me SET revealed_giftee_id = me.giftee_id
    FROM users u WHERE u.id = me.giftee_id AND me.id = ${userId}
    RETURNING u.name`;
  if (!rows[0]) return { ok: false, error: "No pick yet. Please try again." };
  revalidatePath("/");
  return { ok: true, data: { name: rows[0].name as string } };
}
