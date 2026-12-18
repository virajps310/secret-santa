"use client";

import { useState, useTransition } from "react";
import { setPurchasedAction } from "@/app/actions/user";
import { safeAction } from "@/lib/safeAction";

export function PurchasedToggle({ initial }: { initial: boolean }) {
  const [purchased, setPurchased] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !purchased;
    setError(null);
    setPurchased(next); // optimistic
    startTransition(async () => {
      const res = await safeAction(() => setPurchasedAction(next));
      if (!res.ok) {
        setPurchased(!next); // roll back
        setError(res.error);
      }
    });
  }

  return (
    <div className="stack" style={{ gap: 8 }}>
      <button
        type="button"
        role="switch"
        aria-checked={purchased}
        className={`btn ${purchased ? "green" : ""}`}
        onClick={toggle}
        disabled={pending}
      >
        {purchased ? "✅ Gift purchased" : "⬜ Mark gift as purchased"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
