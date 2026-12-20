export interface User {
  id: string;
  username: string;
  name: string;
  password_hash: string;
  must_change: boolean;
  is_admin: boolean;
  /** Can see pairings and decide who gets whom. Always also is_admin. */
  is_superadmin: boolean;
  giftee_id: string | null;
  /** Equals giftee_id once the person has spun and seen their pick. */
  revealed_giftee_id: string | null;
  purchased: boolean;
  token_version: number;
  failed_attempts: number;
  locked_until: string | null;
}

export interface Notice {
  id: number;
  title: string;
  body: string;
  created_at: string;
}

export interface EventSettings {
  venue: string;
  eventAt: string; // ISO string or ""
  bannedItems: string[];
}

export const MAX_WISHLIST_ITEMS = 5;
export const MAX_WISHLIST_TEXT = 120;

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };
