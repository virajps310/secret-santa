"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { hashPassword, requireAdmin, requireSuperAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pickGiftee, planDraw, planManualAssign, type Pins } from "@/lib/draw";
import { generatePassword, uniqueUsername } from "@/lib/passwords";
import { currentPins } from "@/lib/pins";
import { assignmentsOf, listParticipants, type Participant } from "@/lib/queries";
import type { ActionResult } from "@/lib/types";
import { openPassword, sealPassword } from "@/lib/vault";

const MAX_BULK_USERS = 100;
const MAX_NAME_LENGTH = 80;
const UNIQUE_VIOLATION = "23505";

export interface CreatedUser {
  name: string;
  username: string;
  password: string;
}

function refresh() {
  revalidatePath("/", "layout");
}

function pickRandom<T>(items: readonly T[]): T | undefined {
  return items.length ? items[Math.floor(Math.random() * items.length)] : undefined;
}

/** Turns a unique-violation (live spin raced us) into a friendly result; rethrows anything else. */
async function guardConflict(run: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    return await run();
  } catch (err) {
    if ((err as { code?: string }).code === UNIQUE_VIOLATION) {
      return { ok: false, error: "A live spin changed the draw at the same moment. Please try again." };
    }
    throw err;
  }
}

// ---------- users ----------

export async function createUsersAction(
  namesText: string,
): Promise<ActionResult<{ created: CreatedUser[] }>> {
  await requireAdmin();
  const names = namesText
    .split(/\r?\n/)
    .map((n) => n.trim())
    .filter(Boolean);
  if (names.length === 0) return { ok: false, error: "Paste at least one name." };
  if (names.length > MAX_BULK_USERS) {
    return { ok: false, error: `Max ${MAX_BULK_USERS} names at a time.` };
  }
  if (names.some((n) => n.length > MAX_NAME_LENGTH)) {
    return { ok: false, error: `Names must be under ${MAX_NAME_LENGTH} characters.` };
  }

  const db = sql();
  const existing = await db`SELECT username FROM users`;
  const taken = new Set(existing.map((r) => r.username as string));

  const created: CreatedUser[] = [];
  for (const name of names) {
    const username = uniqueUsername(name, taken);
    taken.add(username);
    created.push({ name, username, password: generatePassword() });
  }
  const hashes = await Promise.all(created.map((u) => hashPassword(u.password)));

  try {
    await db.transaction(
      created.map(
        (u, i) =>
          db`INSERT INTO users (username, name, password_hash, must_change, initial_password, password_vault)
             VALUES (${u.username}, ${u.name}, ${hashes[i]}, true, ${u.password}, ${sealPassword(u.password)})`,
      ),
    );
  } catch (err) {
    if ((err as { code?: string }).code === UNIQUE_VIOLATION) {
      return { ok: false, error: "Someone else just added users. Reload and try again." };
    }
    throw err;
  }
  refresh();
  return { ok: true, data: { created } };
}

const idSchema = z.string().uuid();

export async function resetPasswordAction(
  userId: string,
): Promise<ActionResult<{ password: string }>> {
  await requireAdmin();
  if (!idSchema.safeParse(userId).success) return { ok: false, error: "Bad user id." };
  const password = generatePassword();
  const hash = await hashPassword(password);
  const rows = await sql()`UPDATE users
    SET password_hash = ${hash}, must_change = true, initial_password = ${password},
        password_vault = ${sealPassword(password)},
        token_version = token_version + 1, failed_attempts = 0, locked_until = NULL
    WHERE id = ${userId} AND NOT is_admin RETURNING id`;
  if (rows.length === 0) return { ok: false, error: "User not found." };
  return { ok: true, data: { password } };
}

/**
 * New one-time passwords for every participant who has not signed in and changed theirs yet.
 * People who already set their own password are left alone.
 */
export async function resetPendingPasswordsAction(): Promise<
  ActionResult<{ created: CreatedUser[] }>
> {
  await requireAdmin();
  const db = sql();
  const rows = (await db`SELECT id, name, username FROM users
                         WHERE NOT is_admin AND must_change ORDER BY lower(name)`) as {
    id: string;
    name: string;
    username: string;
  }[];
  if (rows.length === 0) {
    return { ok: false, error: "Everyone has already signed in and set their own password." };
  }
  const created = rows.map((r) => ({ name: r.name, username: r.username, password: generatePassword() }));
  const hashes = await Promise.all(created.map((u) => hashPassword(u.password)));
  await db.transaction(
    rows.map(
      (r, i) =>
        db`UPDATE users
           SET password_hash = ${hashes[i]}, must_change = true, initial_password = ${created[i].password},
               password_vault = ${sealPassword(created[i].password)},
               token_version = token_version + 1,
               failed_attempts = 0, locked_until = NULL
           WHERE id = ${r.id} AND NOT is_admin AND must_change`,
    ),
  );
  return { ok: true, data: { created } };
}

/**
 * Logins for everyone who has not set their own password yet, for the admin's CSV.
 * `missing` lists people whose one-time password was made before passwords were kept.
 */
export async function pendingCredentialsAction(): Promise<
  ActionResult<{ credentials: CreatedUser[]; missing: string[] }>
> {
  await requireAdmin();
  const rows = (await sql()`SELECT name, username, initial_password FROM users
                            WHERE NOT is_admin AND must_change ORDER BY lower(name)`) as {
    name: string;
    username: string;
    initial_password: string | null;
  }[];
  if (rows.length === 0) {
    return { ok: false, error: "Everyone has already signed in and set their own password." };
  }
  return {
    ok: true,
    data: {
      credentials: rows
        .filter((r) => r.initial_password)
        .map((r) => ({ name: r.name, username: r.username, password: r.initial_password! })),
      missing: rows.filter((r) => !r.initial_password).map((r) => r.name),
    },
  };
}

/**
 * Superadmin only: the participant's current password, so it can be shared if they forgot it.
 * Read on demand for one person at a time; passwords are never sent to the page in bulk.
 */
export async function revealPasswordAction(
  userId: string,
): Promise<ActionResult<{ password: string }>> {
  await requireSuperAdmin();
  if (!idSchema.safeParse(userId).success) return { ok: false, error: "Bad user id." };
  const rows = (await sql()`SELECT password_vault, initial_password FROM users
                            WHERE id = ${userId} AND NOT is_admin`) as {
    password_vault: string | null;
    initial_password: string | null;
  }[];
  if (rows.length === 0) return { ok: false, error: "User not found." };
  const password =
    (rows[0].password_vault ? openPassword(rows[0].password_vault) : null) ?? rows[0].initial_password;
  if (!password) {
    return {
      ok: false,
      error: "No saved password for this person (they set it before this feature). Use Reset to issue a new one.",
    };
  }
  return { ok: true, data: { password } };
}

export async function deleteUserAction(userId: string): Promise<ActionResult> {
  await requireAdmin();
  if (!idSchema.safeParse(userId).success) return { ok: false, error: "Bad user id." };
  const db = sql();
  await db.transaction([
    // Anyone who drew this person must spin again.
    db`UPDATE users SET purchased = false WHERE giftee_id = ${userId}`,
    db`DELETE FROM users WHERE id = ${userId} AND NOT is_admin`,
  ]);
  refresh();
  return { ok: true };
}

// ---------- draw ----------

export type DrawScope = { scope: "all" } | { scope: "user"; userId: string };

function validScope(s: DrawScope): boolean {
  return s.scope === "all" || idSchema.safeParse(s.userId).success;
}

/** True when this person's current pick is part of a fixed pair. */
function isPinned(pins: Pins, p: Participant): boolean {
  return p.id in pins || (p.giftee_id !== null && Object.values(pins).includes(p.giftee_id));
}

/** Everyone without a pick gets one. */
async function fillAll(participants: Participant[]): Promise<ActionResult> {
  const ids = participants.map((p) => p.id);
  const current = assignmentsOf(participants);
  const plan = planDraw(ids, current, Math.random, currentPins(participants));
  if (!plan) {
    return { ok: false, error: "No valid draw possible with the current picks. Use Redraw all." };
  }
  const db = sql();
  const fresh = Object.entries(plan).filter(([spinner]) => !(spinner in current));
  if (fresh.length > 0) {
    await db.transaction(
      fresh.map(
        ([spinner, giftee]) =>
          db`UPDATE users SET giftee_id = ${giftee} WHERE id = ${spinner} AND giftee_id IS NULL`,
      ),
    );
  }
  return { ok: true };
}

/**
 * Give one person a pick. If a normal pick is impossible (e.g. they joined after a full
 * draw, so only they are left), slot them into an existing pair: Y -> G becomes Y -> user -> G.
 */
async function assignOne(userId: string, participants: Participant[]): Promise<ActionResult> {
  const me = participants.find((p) => p.id === userId);
  if (!me) return { ok: false, error: "User not found." };
  if (me.giftee_id) return { ok: true }; // spun in the meantime, nothing to do

  const db = sql();
  const pins = currentPins(participants);
  const pick = pickGiftee(
    userId,
    participants.map((p) => p.id),
    assignmentsOf(participants),
    Math.random,
    pins,
  );
  if (pick) {
    await db`UPDATE users SET giftee_id = ${pick} WHERE id = ${userId} AND giftee_id IS NULL`;
    return { ok: true };
  }

  const donor = pickRandom(
    participants.filter(
      (p) =>
        p.id !== userId &&
        p.giftee_id &&
        p.giftee_id !== userId &&
        !isPinned(pins, p), // never break a fixed pair
    ),
  );
  if (!donor) return { ok: false, error: "Need at least two participants to draw." };
  await db.transaction([
    db`UPDATE users SET giftee_id = NULL, purchased = false WHERE id = ${donor.id}`,
    db`UPDATE users SET giftee_id = ${donor.giftee_id} WHERE id = ${userId}`,
    db`UPDATE users SET giftee_id = ${userId} WHERE id = ${donor.id}`,
  ]);
  return { ok: true };
}

/** New pick for one person by swapping giftees with another pair (everyone else keeps theirs). */
async function swapOne(userId: string, participants: Participant[]): Promise<ActionResult> {
  const me = participants.find((p) => p.id === userId);
  if (!me) return { ok: false, error: "User not found." };
  if (!me.giftee_id) return assignOne(userId, participants);
  const pins = currentPins(participants);
  if (isPinned(pins, me)) return { ok: false, error: "This pair is fixed and cannot be redrawn." };

  const other = pickRandom(
    participants.filter(
      (p) =>
        p.id !== userId &&
        p.giftee_id &&
        p.giftee_id !== userId && // I must not end up with myself
        me.giftee_id !== p.id && // they must not end up with themself
        !isPinned(pins, p), // never break a fixed pair
    ),
  );
  if (!other) return { ok: false, error: "No one to swap with. Use Redraw all." };

  const db = sql();
  await db.transaction([
    db`UPDATE users SET giftee_id = NULL, purchased = false WHERE id IN (${userId}, ${other.id})`,
    db`UPDATE users SET giftee_id = ${other.giftee_id} WHERE id = ${userId}`,
    db`UPDATE users SET giftee_id = ${me.giftee_id} WHERE id = ${other.id}`,
  ]);
  return { ok: true };
}

/** Fresh random draw for everyone, computed first and applied in one transaction. */
async function redrawEveryone(participants: Participant[]): Promise<ActionResult> {
  const plan = planDraw(
    participants.map((p) => p.id),
    {},
    Math.random,
    currentPins(participants),
  );
  if (!plan) return { ok: false, error: "Need at least two participants to draw." };
  const db = sql();
  await db.transaction([
    db`UPDATE users SET giftee_id = NULL, purchased = false WHERE NOT is_admin`,
    ...Object.entries(plan).map(
      ([spinner, giftee]) => db`UPDATE users SET giftee_id = ${giftee} WHERE id = ${spinner}`,
    ),
  ]);
  return { ok: true };
}

/** Admin draws for everyone (or one user) who has not spun yet. */
export async function autoDrawAction(s: DrawScope): Promise<ActionResult> {
  await requireSuperAdmin();
  if (!validScope(s)) return { ok: false, error: "Bad request." };
  const result = await guardConflict(async () => {
    const participants = await listParticipants();
    return s.scope === "all" ? fillAll(participants) : assignOne(s.userId, participants);
  });
  refresh();
  return result;
}

/** Clear picks so people can spin again. */
export async function resetDrawAction(s: DrawScope): Promise<ActionResult> {
  await requireSuperAdmin();
  if (!validScope(s)) return { ok: false, error: "Bad request." };
  const db = sql();
  if (s.scope === "all") {
    await db`UPDATE users SET giftee_id = NULL, purchased = false WHERE NOT is_admin`;
  } else {
    await db`UPDATE users SET giftee_id = NULL, purchased = false
             WHERE id = ${s.userId} AND NOT is_admin`;
  }
  refresh();
  return { ok: true };
}

/** All: new random draw for everyone. One person: swap with another pair. */
export async function redrawAction(s: DrawScope): Promise<ActionResult> {
  await requireSuperAdmin();
  if (!validScope(s)) return { ok: false, error: "Bad request." };
  const result = await guardConflict(async () => {
    const participants = await listParticipants();
    return s.scope === "all" ? redrawEveryone(participants) : swapOne(s.userId, participants);
  });
  refresh();
  return result;
}

/** Superadmin decides: `giverId` gets `targetId` (swapping with whoever held the target). */
export async function assignPairAction(giverId: string, targetId: string): Promise<ActionResult> {
  await requireSuperAdmin();
  if (!idSchema.safeParse(giverId).success || !idSchema.safeParse(targetId).success) {
    return { ok: false, error: "Bad request." };
  }
  const participants = await listParticipants();
  const plan = planManualAssign(
    participants.map((p) => p.id),
    assignmentsOf(participants),
    giverId,
    targetId,
  );
  if (!plan.ok) return plan;

  const entries = Object.entries(plan.changes);
  if (entries.length === 0) return { ok: true };

  const db = sql();
  const result = await guardConflict(async () => {
    await db.transaction([
      // Clear first so swaps never trip the unique index; changed pairs start un-purchased.
      ...entries.map(
        ([id]) => db`UPDATE users SET giftee_id = NULL, purchased = false WHERE id = ${id}`,
      ),
      ...entries.flatMap(([id, giftee]) =>
        giftee === null ? [] : [db`UPDATE users SET giftee_id = ${giftee} WHERE id = ${id}`],
      ),
    ]);
    return { ok: true } as const;
  });
  refresh();
  return result;
}

// ---------- notifications ----------

const noticeSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  body: z.string().trim().max(1000),
});

export async function postNoticeAction(title: string, body: string): Promise<ActionResult> {
  await requireAdmin();
  const parsed = noticeSchema.safeParse({ title, body });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  await sql()`INSERT INTO notifications (title, body) VALUES (${parsed.data.title}, ${parsed.data.body})`;
  refresh();
  return { ok: true };
}

export async function deleteNoticeAction(id: number): Promise<ActionResult> {
  await requireAdmin();
  if (!Number.isInteger(id)) return { ok: false, error: "Bad id." };
  await sql()`DELETE FROM notifications WHERE id = ${id}`;
  refresh();
  return { ok: true };
}

// ---------- event + banned items ----------

const settingsSchema = z.object({
  venue: z.string().trim().max(200),
  eventAt: z
    .string()
    .refine((v) => v === "" || !Number.isNaN(Date.parse(v)), "Invalid date"),
  bannedItems: z.string().max(5000),
});

export async function saveSettingsAction(input: {
  venue: string;
  eventAt: string;
  bannedItems: string;
}): Promise<ActionResult> {
  await requireAdmin();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const eventAt = parsed.data.eventAt ? new Date(parsed.data.eventAt).toISOString() : "";
  const banned = parsed.data.bannedItems
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => s.slice(0, 100))
    .slice(0, 50)
    .join("\n");

  const db = sql();
  const entries: [string, string][] = [
    ["venue", parsed.data.venue],
    ["event_at", eventAt],
    ["banned_items", banned],
  ];
  await db.transaction(
    entries.map(
      ([key, value]) =>
        db`INSERT INTO settings (key, value) VALUES (${key}, ${value})
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    ),
  );
  refresh();
  return { ok: true };
}
