"use client";

import { useState, useTransition } from "react";
import { deleteNoticeAction, postNoticeAction } from "@/app/actions/admin";
import { safeAction } from "@/lib/safeAction";
import type { Notice } from "@/lib/types";

export function AdminNotices({ notices }: { notices: Notice[] }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function post() {
    setError(null);
    startTransition(async () => {
      const res = await safeAction(() => postNoticeAction(title, body));
      if (!res.ok) return setError(res.error);
      setTitle("");
      setBody("");
    });
  }

  function remove(id: number) {
    if (!confirm("Delete this notice?")) return;
    startTransition(async () => {
      const res = await safeAction(() => deleteNoticeAction(id));
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <div className="stack">
      <section className="card">
        <h2>📣 Post a notice</h2>
        <div className="stack" style={{ gap: 10 }}>
          <input
            className="input"
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            aria-label="Notice title"
          />
          <textarea
            className="input"
            value={body}
            maxLength={1000}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Details (optional)"
            aria-label="Notice details"
          />
          <div className="row">
            <button className="btn primary" onClick={post} disabled={pending || !title.trim()}>
              Publish
            </button>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
      </section>

      <section className="card">
        <h2>Published ({notices.length})</h2>
        <div className="stack" style={{ gap: 10 }}>
          {notices.map((n) => (
            <article className="notice" key={n.id}>
              <div className="row spread">
                <h3>{n.title}</h3>
                <button className="btn sm danger" disabled={pending} onClick={() => remove(n.id)}>
                  Delete
                </button>
              </div>
              {n.body && <p className="body">{n.body}</p>}
            </article>
          ))}
          {notices.length === 0 && <p className="muted small">Nothing yet.</p>}
        </div>
      </section>
    </div>
  );
}
