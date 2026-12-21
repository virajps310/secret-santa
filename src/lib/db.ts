import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";

let client: NeonQueryFunction<false, false> | null = null;

/** Lazy so `next build` works before DATABASE_URL exists. */
export function sql(): NeonQueryFunction<false, false> {
  if (!client) {
    const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    client = neon(url);
  }
  return client;
}

let ready: Promise<void> | null = null;

/** Creates tables and the first admin on first use. Safe to call repeatedly. */
export function ensureReady(): Promise<void> {
  if (!ready) {
    ready = init().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

async function init(): Promise<void> {
  const q = sql();
  await q.transaction([
    q`CREATE TABLE IF NOT EXISTS users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      username text UNIQUE NOT NULL,
      name text NOT NULL,
      password_hash text NOT NULL,
      must_change boolean NOT NULL DEFAULT true,
      is_admin boolean NOT NULL DEFAULT false,
      giftee_id uuid UNIQUE REFERENCES users(id) ON DELETE SET NULL,
      purchased boolean NOT NULL DEFAULT false,
      token_version integer NOT NULL DEFAULT 0,
      failed_attempts integer NOT NULL DEFAULT 0,
      locked_until timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      CHECK (giftee_id IS NULL OR giftee_id <> id)
    )`,
    q`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_superadmin boolean NOT NULL DEFAULT false`,
    // The giftee the person has seen on the wheel. A preset or changed pairing stays hidden
    // until it equals giftee_id, which only happens when the person spins.
    q`ALTER TABLE users ADD COLUMN IF NOT EXISTS revealed_giftee_id uuid`,
    // One-time password kept only until the person sets their own, so the admin can re-download logins.
    q`ALTER TABLE users ADD COLUMN IF NOT EXISTS initial_password text`,
    // AES-GCM encrypted copy of the current password so the superadmin can share it if forgotten.
    // The key comes from the server environment, never the database (see lib/vault.ts).
    q`ALTER TABLE users ADD COLUMN IF NOT EXISTS password_vault text`,
    q`CREATE TABLE IF NOT EXISTS wishlist_items (
      id serial PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      position integer NOT NULL,
      text text NOT NULL
    )`,
    q`CREATE TABLE IF NOT EXISTS notifications (
      id serial PRIMARY KEY,
      title text NOT NULL,
      body text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    )`,
    q`CREATE TABLE IF NOT EXISTS gift_proofs (
      user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      photo_b64 text,
      lat double precision,
      lng double precision,
      accuracy_m double precision,
      captured_at timestamptz NOT NULL DEFAULT now()
    )`,
    q`CREATE TABLE IF NOT EXISTS settings (
      key text PRIMARY KEY,
      value text NOT NULL
    )`,
  ]);

  const adminUsername = (process.env.ADMIN_USERNAME ?? "admin").toLowerCase();
  const existing = await q`SELECT 1 FROM users WHERE is_admin AND NOT is_superadmin LIMIT 1`;
  if (existing.length === 0) {
    // Only needed for the very first request; an existing admin never requires it.
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) throw new Error("ADMIN_PASSWORD is not set");
    const hash = await bcrypt.hash(adminPassword, 10);
    await q`INSERT INTO users (username, name, password_hash, must_change, is_admin)
            VALUES (${adminUsername}, 'Admin', ${hash}, false, true)
            ON CONFLICT (username) DO NOTHING`;
  }

  // The superadmin (sees pairings, decides who gets whom) is created once from env.
  // Not required: without SUPERADMIN_PASSWORD the site still runs, just with no superadmin.
  const superPassword = process.env.SUPERADMIN_PASSWORD;
  if (superPassword) {
    const hasSuper = await q`SELECT 1 FROM users WHERE is_superadmin LIMIT 1`;
    if (hasSuper.length === 0) {
      const superUsername = (process.env.SUPERADMIN_USERNAME ?? "superadmin").toLowerCase();
      const hash = await bcrypt.hash(superPassword, 10);
      await q`INSERT INTO users (username, name, password_hash, must_change, is_admin, is_superadmin)
              VALUES (${superUsername}, 'Super Admin', ${hash}, false, true, true)
              ON CONFLICT (username) DO NOTHING`;
    }
  }
}
