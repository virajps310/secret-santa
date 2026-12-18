import "server-only";
import { ensureReady, sql } from "@/lib/db";
import type { EventSettings, Notice, User } from "@/lib/types";

export interface Participant {
  id: string;
  name: string;
  username: string;
  giftee_id: string | null;
  purchased: boolean;
}

async function q() {
  await ensureReady();
  return sql();
}

export async function listParticipants(): Promise<Participant[]> {
  const db = await q();
  return (await db`SELECT id, name, username, giftee_id, purchased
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

export async function getGifteeFor(user: User): Promise<{ id: string; name: string } | null> {
  if (!user.giftee_id) return null;
  const db = await q();
  const rows = await db`SELECT id, name FROM users WHERE id = ${user.giftee_id}`;
  return (rows[0] as { id: string; name: string } | undefined) ?? null;
}
