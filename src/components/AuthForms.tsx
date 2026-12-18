"use client";

import { useActionState } from "react";
import {
  changePasswordAction,
  loginAction,
  type FormState,
} from "@/app/actions/auth";

const INITIAL: FormState = {};

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, INITIAL);
  return (
    <form action={action} className="stack">
      <div className="field">
        <label htmlFor="username">Username</label>
        <input
          id="username"
          name="username"
          className="input"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          required
        />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          className="input"
          autoComplete="current-password"
          required
        />
      </div>
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
      <button className="btn primary block" disabled={pending}>
        {pending ? "Signing in..." : "Sign in 🎄"}
      </button>
    </form>
  );
}

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const [state, action, pending] = useActionState(changePasswordAction, INITIAL);
  return (
    <form action={action} className="stack">
      {forced && (
        <p className="muted small">
          For your security, set a new password before you continue.
        </p>
      )}
      <div className="field">
        <label htmlFor="current">Current password</label>
        <input id="current" name="current" type="password" className="input" autoComplete="current-password" required />
      </div>
      <div className="field">
        <label htmlFor="next">New password (min 8 characters)</label>
        <input id="next" name="next" type="password" className="input" autoComplete="new-password" minLength={8} required />
      </div>
      <div className="field">
        <label htmlFor="confirm">Confirm new password</label>
        <input id="confirm" name="confirm" type="password" className="input" autoComplete="new-password" minLength={8} required />
      </div>
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
      <button className="btn primary block" disabled={pending}>
        {pending ? "Saving..." : "Update password"}
      </button>
    </form>
  );
}
