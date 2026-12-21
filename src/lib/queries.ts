import "server-only";
import { ensureReady, sql } from "@/lib/db";
import type { EventSettings, Notice, User } from "@/lib/types";

export interface Participant {
  id: string;
  name: string;
  username: string;
  giftee_id: string | null;
  revealed_giftee_id: string | null;
  purchased: boolean;
}

/** True once the person has spun and seen the giftee they currently hold. */
export function hasRevealed(p: { giftee_id: string | null; revealed_giftee_id: string | null }): boolean {
  return p.giftee_id !== null && p.revealed_giftee_id === p.giftee_id;
}

async function q() {
  await ensureReady();
  return sql();
}

export async function listParticipants(): Promise<Participant[]> {
  const db = await q();
  return (await db`SELECT id, name, username, giftee_id, revealed_giftee_id, purchased
                   FROM users WHERE NOT is_admin ORDER BY lower(name)`) as Participant[];
}

export function assignmentsOf(participants: readonly Participant[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of participants) if (p.giftee_id) out[p.id] = p.giftee_id;
  return out;
}

export async function getWishlist(userId: string): Promise<string[]> {
  const db = await q();
  const rows = await db`SELECT text FROM wishlist_items WHERE user_id = ${userId} ORDER BY position`;
  return rows.map((r) => r.text as string);
}

export async function getAllWishlists(): Promise<Record<string, string[]>> {
  const db = await q();
  const rows = await db`SELECT user_id, text FROM wishlist_items ORDER BY user_id, position`;
  const out: Record<string, string[]> = {};
  for (const r of rows) (out[r.user_id as string] ??= []).push(r.text as string);
  return out;
}

export async function listNotices(limit = 50): Promise<Notice[]> {
  const db = await q();
  return (await db`SELECT id, title, body, created_at FROM notifications
                   ORDER BY created_at DESC, id DESC LIMIT ${limit}`) as Notice[];
}

export async function getEventSettings(): Promise<EventSettings> {
  const db = await q();
  const rows = await db`SELECT key, value FROM settings`;
  const map = new Map(rows.map((r) => [r.key as string, r.value as string]));
  return {
    venue: map.get("venue") ?? "",
    eventAt: map.get("event_at") ?? "",
    bannedItems: (map.get("banned_items") ?? "")
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

export interface GiftProofSummary {
  hasPhoto: boolean;
  lat: number | null;
  lng: number | null;
  accuracyM: number | null;
  capturedAt: string;
}

function toSummary(r: Record<string, unknown>): GiftProofSummary {
  return {
    hasPhoto: Boolean(r.has_photo),
    lat: r.lat === null ? null : Number(r.lat),
    lng: r.lng === null ? null : Number(r.lng),
    accuracyM: r.accuracy_m === null ? null : Number(r.accuracy_m),
    capturedAt: new Date(r.captured_at as string | Date).toISOString(),
  };
}

export async function getGiftProof(userId: string): Promise<GiftProofSummary | null> {
  const db = await q();
  const rows = await db`SELECT user_id, photo_b64 IS NOT NULL AS has_photo, lat, lng, accuracy_m, captured_at
                        FROM gift_proofs WHERE user_id = ${userId}`;
  return rows[0] ? toSummary(rows[0]) : null;
}

export async function listGiftProofs(): Promise<Record<string, GiftProofSummary>> {
  const db = await q();
  const rows = await db`SELECT user_id, photo_b64 IS NOT NULL AS has_photo, lat, lng, accuracy_m, captured_at
                        FROM gift_proofs`;
  return Object.fromEntries(rows.map((r) => [r.user_id as string, toSummary(r)]));
}

/** Base64 JPEG body (no data: prefix), or null. */
export async function getGiftPhotoBase64(userId: string): Promise<string | null> {
  const db = await q();
  const rows = await db`SELECT photo_b64 FROM gift_proofs WHERE user_id = ${userId}`;
  return (rows[0]?.photo_b64 as string | null | undefined) ?? null;
}

/**
 * True once whoever holds this person as their giftee has marked the gift purchased.
 * Returns only the flag, so the giver's identity and proof never reach the giftee.
 */
export async function isGiftPurchasedFor(gifteeId: string): Promise<boolean> {
  const db = await q();
  const rows = await db`SELECT purchased FROM users WHERE giftee_id = ${gifteeId} AND NOT is_admin`;
  return rows[0]?.purchased === true;
}

export async function getGifteeFor(user: User): Promise<{ id: string; name: string } | null> {
  // A preset pairing stays secret, even from its Santa, until they spin.
  if (!hasRevealed(user)) return null;
  const db = await q();
  const rows = await db`SELECT id, name FROM users WHERE id = ${user.giftee_id}`;
  return (rows[0] as { id: string; name: string } | undefined) ?? null;
}
