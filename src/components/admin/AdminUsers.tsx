"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  createUsersAction,
  deleteUserAction,
  pendingCredentialsAction,
  resetPasswordAction,
  resetPendingPasswordsAction,
  revealPasswordAction,
  type CreatedUser,
} from "@/app/actions/admin";
import { safeAction } from "@/lib/safeAction";

export interface UserRow {
  id: string;
  name: string;
  username: string;
  /** Progress only. Never says who the gift is for. */
  gift: "not-spun" | "pending" | "bought";
}

const GIFT_BADGE: Record<UserRow["gift"], { cls: string; text: string }> = {
  "not-spun": { cls: "", text: "Not spun yet" },
  pending: { cls: "warn", text: "⏳ Gift pending" },
  bought: { cls: "ok", text: "✅ Gift bought" },
};

function toCsv(rows: CreatedUser[]): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  return ["Name,Username,Password", ...rows.map((r) => [r.name, r.username, r.password].map(esc).join(","))].join("\n");
}

function downloadCsv(rows: CreatedUser[]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "secret-santa-credentials.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminUsers({
  users,
  canRevealPasswords,
}: {
  users: UserRow[];
  /** Superadmin only: shows a button to read a person's current password. */
  canRevealPasswords: boolean;
}) {
  const [names, setNames] = useState("");
  const [created, setCreated] = useState<CreatedUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const credentialsRef = useRef<HTMLElement>(null);

  // The credentials card sits above the participant list; bring it into view when new ones appear.
  useEffect(() => {
    if (created.length > 0) credentialsRef.current?.scrollIntoView({ block: "start" });
  }, [created]);

  function create() {
    setError(null);
    startTransition(async () => {
      const res = await safeAction(() => createUsersAction(names));
      if (!res.ok) return setError(res.error);
      setCreated(res.data?.created ?? []);
      setNames("");
    });
  }

  function resetPassword(user: UserRow) {
    if (
      !confirm(
        `Generate a new password for ${user.name}? They will be signed out and their old password stops working.`,
      )
    )
      return;
    startTransition(async () => {
      const res = await safeAction(() => resetPasswordAction(user.id));
      if (!res.ok) return setError(res.error);
      setCreated([{ name: user.name, username: user.username, password: res.data!.password }]);
    });
  }

  function revealPassword(user: UserRow) {
    setError(null);
    startTransition(async () => {
      const res = await safeAction(() => revealPasswordAction(user.id));
      if (!res.ok) return setError(res.error);
      setCreated([{ name: user.name, username: user.username, password: res.data!.password }]);
    });
  }

  function resetPending() {
    if (
      !confirm(
        "Generate new one-time passwords for everyone who hasn't signed in yet? Any passwords you already shared with them will stop working.",
      )
    )
      return;
    setError(null);
    startTransition(async () => {
      const res = await safeAction(resetPendingPasswordsAction);
      if (!res.ok) return setError(res.error);
      setCreated(res.data?.created ?? []);
    });
  }

  function downloadPending() {
    setError(null);
    startTransition(async () => {
      const res = await safeAction(pendingCredentialsAction);
      if (!res.ok) return setError(res.error);
      const { credentials, missing } = res.data!;
      if (credentials.length > 0) downloadCsv(credentials);
      if (missing.length > 0) {
        setError(
          `No saved password for: ${missing.join(", ")}. Press "New passwords for everyone not signed in" once, then download again.`,
        );
      }
    });
  }

  function remove(user: UserRow) {
    if (!confirm(`Delete ${user.name}? Anyone who drew them will need to spin again.`)) return;
    startTransition(async () => {
      const res = await safeAction(() => deleteUserAction(user.id));
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <div className="stack">
      <section className="card">
        <h2>➕ Add participants</h2>
        <p className="muted small" style={{ marginBottom: 10 }}>
          Paste one name per line. Usernames and one-time passwords are generated for you.
        </p>
        <textarea
          className="input"
          value={names}
          onChange={(e) => setNames(e.target.value)}
          placeholder={"Asha Verma\nRohit Nair\n..."}
          aria-label="Participant names, one per line"
        />
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn primary" onClick={create} disabled={pending || !names.trim()}>
            {pending ? "Working..." : "Create users"}
          </button>
        </div>
        {error && (
          <p className="error" role="alert" style={{ marginTop: 10 }}>
            {error}
          </p>
        )}
      </section>

      {created.length > 0 && (
        <section ref={credentialsRef} className="card" style={{ borderColor: "rgba(246,196,83,0.5)" }}>
          <h2>🔑 Credentials</h2>
          <p className="muted small" style={{ marginBottom: 10 }}>
            Share each login privately. Until a person signs in and sets their own password, you can
            get these again with &ldquo;Download logins CSV&rdquo;.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Password</th>
                </tr>
              </thead>
              <tbody>
                {created.map((c) => (
                  <tr key={c.username}>
                    <td>{c.name}</td>
                    <td className="mono">{c.username}</td>
                    <td className="mono">{c.password}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" onClick={() => downloadCsv(created)}>
              ⬇ Download CSV
            </button>
            <button
              className="btn"
              onClick={() =>
                navigator.clipboard
                  .writeText(created.map((c) => `${c.name}: ${c.username} / ${c.password}`).join("\n"))
                  .catch(() => setError("Copy blocked by the browser. Use Download CSV instead."))
              }
            >
              📋 Copy
            </button>
            <button className="btn sm" onClick={() => setCreated([])}>
              Dismiss
            </button>
          </div>
        </section>
      )}

      <section className="card">
        <div className="row spread" style={{ marginBottom: 10 }}>
          <h2>👥 Participants ({users.length})</h2>
          {users.length > 0 && (
            <div className="row">
              <button className="btn sm" disabled={pending} onClick={downloadPending}>
                ⬇ Download logins CSV
              </button>
              <button className="btn sm" disabled={pending} onClick={resetPending}>
                🔑 New passwords for everyone not signed in
              </button>
            </div>
          )}
        </div>
        {error && (
          <p className="error" role="alert" style={{ marginBottom: 10 }}>
            {error}
          </p>
        )}
        {users.length === 0 ? (
          <p className="muted small">No participants yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Progress</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.name}</td>
                    <td className="mono">{u.username}</td>
                    <td>
                      <span className={`badge ${GIFT_BADGE[u.gift].cls}`}>{GIFT_BADGE[u.gift].text}</span>
                    </td>
                    <td>
                      <div className="row">
                        {canRevealPasswords && (
                          <button className="btn sm" disabled={pending} onClick={() => revealPassword(u)}>
                            👁 Show password
                          </button>
                        )}
                        <button className="btn sm" disabled={pending} onClick={() => resetPassword(u)}>
                          🔑 Forgot password? Reset
                        </button>
                        <button className="btn sm danger" disabled={pending} onClick={() => remove(u)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
