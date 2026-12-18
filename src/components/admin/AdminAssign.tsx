"use client";

import { useState, useTransition } from "react";
import { assignPairAction } from "@/app/actions/admin";
import { safeAction } from "@/lib/safeAction";

export interface AssignOption {
  id: string;
  name: string;
  /** Name of whoever currently has this person, or null if free. */
  takenBy: string | null;
}

interface AdminAssignProps {
  giverId: string;
  giverName: string;
  currentGifteeId: string | null;
  options: AssignOption[];
}

/** Superadmin picks exactly who this person will gift to. */
export function AdminAssign({ giverId, giverName, currentGifteeId, options }: AdminAssignProps) {
  const [target, setTarget] = useState(currentGifteeId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const changed = target !== "" && target !== (currentGifteeId ?? "");

  function save() {
    const chosen = options.find((o) => o.id === target);
    if (!chosen) return;
    if (chosen.takenBy && !confirm(`${chosen.name} is currently drawn by ${chosen.takenBy}. Swap them?`)) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await safeAction(() => assignPairAction(giverId, target));
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <div className="row" style={{ flexWrap: "nowrap" }}>
      <select
        className="input"
        style={{ minWidth: 190, padding: "7px 10px" }}
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        aria-label={`Who ${giverName} gifts to`}
        disabled={pending}
      >
        <option value="">Not decided</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
            {o.takenBy ? ` (drawn by ${o.takenBy})` : ""}
          </option>
        ))}
      </select>
      <button className="btn sm primary" disabled={pending || !changed} onClick={save}>
        Set
      </button>
      {error && <span className="error small">{error}</span>}
    </div>
  );
}
