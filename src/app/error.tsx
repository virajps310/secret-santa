"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="auth">
      <div className="card auth-card stack" style={{ textAlign: "center" }}>
        <div style={{ fontSize: 48 }} aria-hidden="true">
          🎅
        </div>
        <h1 className="display" style={{ fontSize: "1.6rem" }}>
          Santa tripped over a cable
        </h1>
        <p className="muted small">Something went wrong. Try again in a moment.</p>
        <button className="btn primary" onClick={reset}>
          Try again
        </button>
      </div>
    </div>
  );
}
