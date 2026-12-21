"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  endSession,
  hashPassword,
  requireUser,
  startSession,
  verifyLogin,
} from "@/lib/auth";
import { sql } from "@/lib/db";
import { MIN_PASSWORD_LENGTH } from "@/lib/passwords";
import { sealPassword } from "@/lib/vault";

export interface FormState {
  error?: string;
}

const loginSchema = z.object({
  username: z.string().min(1, "Enter your username").max(100),
  password: z.string().min(1, "Enter your password").max(200),
});

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const result = await verifyLogin(parsed.data.username, parsed.data.password);
  if (!result.ok) return { error: result.error };

  await startSession(result.user);
  redirect(result.user.must_change ? "/change-password" : "/");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

const changeSchema = z
  .object({
    current: z.string().min(1, "Enter your current password"),
    next: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `New password needs at least ${MIN_PASSWORD_LENGTH} characters`)
      .max(200),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { message: "Passwords do not match", path: ["confirm"] })
  .refine((v) => v.next !== v.current, { message: "Pick a different password", path: ["next"] });

export async function changePasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser({ allowMustChange: true });
  const parsed = changeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const check = await verifyLogin(user.username, parsed.data.current);
  if (!check.ok) return { error: "Current password is wrong." };

  const hash = await hashPassword(parsed.data.next);
  const rows = await sql()`UPDATE users
    SET password_hash = ${hash}, must_change = false, initial_password = NULL,
        password_vault = ${sealPassword(parsed.data.next)}, token_version = token_version + 1
    WHERE id = ${user.id} RETURNING id, token_version`;
  // Old sessions die with the version bump; keep this device signed in.
  await startSession({ id: user.id, token_version: rows[0].token_version as number });
  redirect("/");
}
