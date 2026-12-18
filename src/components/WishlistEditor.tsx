"use client";

import { useState, useTransition } from "react";
import { saveWishlistAction } from "@/app/actions/user";
import { safeAction } from "@/lib/safeAction";
import { MAX_WISHLIST_ITEMS, MAX_WISHLIST_TEXT } from "@/lib/types";

export function WishlistEditor({ initial }: { initial: string[] }) {
  const [items, setItems] = useState<string[]>(initial.length ? initial : [""]);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const update = (index: number, value: string) =>
    setItems((prev) => prev.map((v, i) => (i === index ? value : v)));
  const remove = (index: number) =>
    setItems((prev) => (prev.length === 1 ? [""] : prev.filter((_, i) => i !== index)));
  const add = () => setItems((prev) => [...prev, ""]);

  function save() {
    setMessage(null);
    startTransition(async () => {
      const res = await safeAction(() => saveWishlistAction(items));
      setMessage(
        res.ok
          ? { kind: "ok", text: "Wishlist saved! 🎄" }
          : { kind: "error", text: res.error },
      );
    });
  }

  return (
    <div className="stack">
      {items.map((value, i) => (
        <div className="row" key={i} style={{ flexWrap: "nowrap" }}>
          <input
            className="input"
            value={value}
            maxLength={MAX_WISHLIST_TEXT}
            placeholder={`Wish #${i + 1}`}
            aria-label={`Wish ${i + 1}`}
            onChange={(e) => update(i, e.target.value)}
          />
          <button
            type="button"
            className="btn sm danger"
            onClick={() => remove(i)}
            aria-label={`Remove wish ${i + 1}`}
          >
            ✕
          </button>
        </div>
      ))}

      <div className="row">
        {items.length < MAX_WISHLIST_ITEMS && (
          <button type="button" className="btn" onClick={add}>
            + Add item
          </button>
        )}
        <button type="button" className="btn primary" onClick={save} disabled={pending}>
          {pending ? "Saving..." : "Save wishlist"}
        </button>
        <span className="muted small">
          {items.filter((v) => v.trim()).length}/{MAX_WISHLIST_ITEMS}
        </span>
      </div>

      {message && (
        <p className={message.kind === "ok" ? "success" : "error"} role="status">
          {message.text}
        </p>
      )}
    </div>
  );
}
