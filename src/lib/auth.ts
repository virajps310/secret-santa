import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { ensureReady, sql } from "@/lib/db";
import type { User } from "@/lib/types";

const COOKIE = "ss_session";
const SESSION_DAYS = 16; // covers the 15-day event window
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 10;
// Compared against when the username is unknown, so timing doesn't leak which usernames exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

function secret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    throw new Error("SESSION_SECRET must be set (32+ characters)");
  }
  return new TextEncoder().encode(s);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function startSession(user: Pick<User, "id" | "token_version">) {
  const token = await new SignJWT({ v: user.token_version })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

// One message for unknown user, wrong password and locked account (no user enumeration).
const BAD_LOGIN = "Wrong username or password. After 5 failed tries an account locks for 10 minutes.";

export type LoginResult =
  | { ok: true; user: User }
  | { ok: false; error: string };

export async function verifyLogin(
  username: string,
  password: string,
): Promise<LoginResult> {
  await ensureReady();
  const q = sql();
  const rows = (await q`SELECT * FROM users WHERE username = ${username.trim().toLowerCase()}`) as User[];
  const user = rows[0];

  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH);
    return { ok: false, error: BAD_LOGIN };
  }

  // Reserve an attempt BEFORE the slow compare, atomically, so parallel guesses
  // cannot all slip past the lock. An expired lock restarts the count at 1.
  const reserved = await q`UPDATE users SET
      failed_attempts = CASE WHEN locked_until IS NOT NULL AND locked_until <= now()
        THEN 1 ELSE failed_attempts + 1 END,
      locked_until = CASE WHEN (CASE WHEN locked_until IS NOT NULL AND locked_until <= now()
        THEN 1 ELSE failed_attempts + 1 END) >= ${MAX_FAILED_ATTEMPTS}
        THEN now() + make_interval(mins => ${LOCK_MINUTES}) ELSE NULL END
    WHERE id = ${user.id} AND (locked_until IS NULL OR locked_until <= now())
    RETURNING id`;
  if (reserved.length === 0) {
    // Locked: same message and similar timing as a wrong password.
    await bcrypt.compare(password, DUMMY_HASH);
    return { ok: false, error: BAD_LOGIN };
  }

  const match = await bcrypt.compare(password, user.password_hash);
  if (!match) return { ok: false, error: BAD_LOGIN };

  await q`UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ${user.id}`;
  return { ok: true, user };
}

/** Current user from the session cookie, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    await ensureReady();
    const rows = (await sql()`SELECT * FROM users WHERE id = ${payload.sub}`) as User[];
    const user = rows[0];
    if (!user || user.token_version !== payload.v) return null;
    return user;
  } catch (err) {
    if (err instanceof Error && /SESSION_SECRET/.test(err.message)) throw err;
    return null; // bad/expired token
  }
});

export async function requireUser(opts: { allowMustChange?: boolean } = {}): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.must_change && !opts.allowMustChange) redirect("/change-password");
  return user;
}

/** Only the superadmin may see or change who is paired with whom. */
export async function requireSuperAdmin(): Promise<User> {
  const user = await requireUser();
  if (!user.is_superadmin) redirect("/");
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!user.is_admin) redirect("/");
  return user;
}
