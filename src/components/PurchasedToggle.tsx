"use client";

import { useState, useTransition } from "react";
import { setPurchasedAction } from "@/app/actions/user";
import { compressImage, getLocation } from "@/lib/client-media";
import type { GeoPoint } from "@/lib/gift-proof";
import { safeAction } from "@/lib/safeAction";

export interface ProofView {
  hasPhoto: boolean;
  capturedAt: string;
}

interface PurchasedToggleProps {
  userId: string;
  initial: boolean;
  proof: ProofView | null;
}

export function PurchasedToggle({ userId, initial, proof }: PurchasedToggleProps) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function pickFile(next: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    setFile(next);
    setPreview(next ? URL.createObjectURL(next) : null);
  }

  function cancel() {
    pickFile(null);
    setOpen(false);
    setError(null);
    setStatus(null);
  }

  function confirmPurchase() {
    setError(null);
    startTransition(async () => {
      try {
        let photo: string | null = null;
        if (file) {
          setStatus("Preparing photo…");
          photo = await compressImage(file);
        }
        setStatus("Getting your location…");
        const loc = await getLocation();
        const location: GeoPoint | null = loc.ok ? loc.point : null;
        setStatus("Saving…");
        const res = await safeAction(() => setPurchasedAction(true, { photo, location }));
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setOpen(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setStatus(null);
      }
    });
  }

  function undo() {
    if (proof?.hasPhoto && !confirm("Undo? Your gift photo will be deleted.")) return;
    setError(null);
    startTransition(async () => {
      const res = await safeAction(() => setPurchasedAction(false));
      if (!res.ok) setError(res.error);
    });
  }

  if (initial) {
    return (
      <div className="stack" style={{ gap: 8 }}>
        <p>✅ Gift purchased</p>
        {proof?.hasPhoto && (
          // eslint-disable-next-line @next/next/no-img-element -- private, auth-gated image
          <img
            src={`/api/gift-proof/${userId}?v=${encodeURIComponent(proof.capturedAt)}`}
            alt="Photo of your gift"
            style={{ maxWidth: 240, width: "100%", borderRadius: 12 }}
          />
        )}
        <div>
          <button type="button" className="btn sm" onClick={undo} disabled={pending}>
            Undo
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

  return (
    <div className="stack" style={{ gap: 8 }}>
      {!open ? (
        <button type="button" className="btn" onClick={() => setOpen(true)}>
          ⬜ Mark gift as purchased
        </button>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          <label className="stack" style={{ gap: 6 }}>
            <span className="small">Photo of the gift, wrapped or unwrapped (optional)</span>
            <input
              type="file"
              accept="image/*"
              disabled={pending}
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            />
          </label>
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element -- local blob preview
            <img src={preview} alt="Selected gift preview" style={{ maxWidth: 240, width: "100%", borderRadius: 12 }} />
          )}
          <p className="muted small">The gift photo is never shown to your giftee.</p>
          <div className="row">
            <button type="button" className="btn green" onClick={confirmPurchase} disabled={pending}>
              {status ?? "Confirm purchase"}
            </button>
            <button type="button" className="btn" onClick={cancel} disabled={pending}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
