"use client";

import { useState, useTransition } from "react";
import {
  autoDrawAction,
  redrawAction,
  resetDrawAction,
  type DrawScope,
} from "@/app/actions/admin";
import { safeAction } from "@/lib/safeAction";
import type { ActionResult } from "@/lib/types";

type DrawAction = (scope: DrawScope) => Promise<ActionResult>;

function useDrawRunner() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: DrawAction, scope: DrawScope, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setError(null);
    startTransition(async () => {
      const res = await safeAction(() => action(scope));
      if (!res.ok) setError(res.error);
    });
  }
  return { run, pending, error };
}

/** Bulk controls shown above the pairings table. */
export function AdminDrawControls() {
  const { run, pending, error } = useDrawRunner();
  const all: DrawScope = { scope: "all" };
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row">
        <button className="btn green" disabled={pending} onClick={() => run(autoDrawAction, all)}>
          🎲 Auto-draw remaining
        </button>
        <button
          className="btn"
          disabled={pending}
          onClick={() =>
            run(redrawAction, all, "Reset EVERY pick and draw again? Purchased flags are cleared too.")
          }
        >
          🔄 Redraw all
        </button>
        <button
          className="btn danger"
          disabled={pending}
          onClick={() =>
            run(resetDrawAction, all, "Reset EVERY pick? Everyone will have to spin again.")
          }
        >
          ♻️ Reset all
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Per-person controls. */
export function AdminPairActions({ userId, hasPick }: { userId: string; hasPick: boolean }) {
  const { run, pending, error } = useDrawRunner();
  const scope: DrawScope = { scope: "user", userId };
  return (
    <div className="row">
      {hasPick ? (
        <>
          <button className="btn sm" disabled={pending} onClick={() => run(redrawAction, scope)}>
            Redraw
          </button>
          <button
            className="btn sm danger"
            disabled={pending}
            onClick={() => run(resetDrawAction, scope, "Reset this pick? They will need to spin again.")}
          >
            Reset
          </button>
        </>
      ) : (
        <button className="btn sm green" disabled={pending} onClick={() => run(autoDrawAction, scope)}>
          Draw for them
        </button>
      )}
      {error && <span className="error small">{error}</span>}
    </div>
  );
}
