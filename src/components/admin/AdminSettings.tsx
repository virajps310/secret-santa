"use client";

import { useState, useTransition } from "react";
import { saveSettingsAction } from "@/app/actions/admin";
import { safeAction } from "@/lib/safeAction";
import type { EventSettings } from "@/lib/types";
import { useClientValue } from "@/lib/useClientValue";

const pad = (n: number) => String(n).padStart(2, "0");

/** ISO instant -> value for <input type="datetime-local"> in the admin's timezone. */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminSettings({ settings }: { settings: EventSettings }) {
  const [venue, setVenue] = useState(settings.venue);
  // null = untouched; the default comes from the browser so the server's timezone never leaks in.
  const [whenEdit, setWhenEdit] = useState<string | null>(null);
  const savedWhen = useClientValue(() => toLocalInput(settings.eventAt), "");
  const when = whenEdit ?? savedWhen;
  const setWhen = setWhenEdit;
  const [banned, setBanned] = useState(settings.bannedItems.join("\n"));
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    setMessage(null);
    startTransition(async () => {
      const res = await safeAction(() =>
        saveSettingsAction({
          venue,
          eventAt: when ? new Date(when).toISOString() : "",
          bannedItems: banned,
        }),
      );
      setMessage(
        res.ok ? { kind: "ok", text: "Saved ✅" } : { kind: "error", text: res.error },
      );
    });
  }

  return (
    <div className="stack">
      <section className="card">
        <h2>📍 Reveal event</h2>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="venue">Venue</label>
            <input id="venue" className="input" value={venue} maxLength={200} onChange={(e) => setVenue(e.target.value)} placeholder="e.g. 5th floor cafeteria" />
          </div>
          <div className="field">
            <label htmlFor="when">Date &amp; time (your timezone)</label>
            <input id="when" type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} />
          </div>
        </div>
      </section>

      <section className="card">
        <h2>🚫 Banned items</h2>
        <p className="muted small" style={{ marginBottom: 10 }}>One item per line. Shown to everyone on Home and Wishlist.</p>
        <textarea className="input" value={banned} onChange={(e) => setBanned(e.target.value)} aria-label="Banned items, one per line" placeholder={"Alcohol\nCash\n..."} />
      </section>

      <div className="row">
        <button className="btn primary" onClick={save} disabled={pending}>
          {pending ? "Saving..." : "Save changes"}
        </button>
        {message && (
          <span className={message.kind === "ok" ? "success" : "error"} role="status">
            {message.text}
          </span>
        )}
      </div>
    </div>
  );
}
