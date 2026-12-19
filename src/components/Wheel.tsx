"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { spinAction } from "@/app/actions/user";
import { useJingleBells } from "@/components/JingleBells";
import { safeAction } from "@/lib/safeAction";
import { extraTurnsFor, spinDurationMs } from "@/lib/spin";

const REDUCED_MOTION_MS = 100;
const MIN_DISPLAY_MS = 15_000;
const COLORS = ["#ee2737", "#1fa463", "#f6c453", "#1c2a4d"];
const TEXT_ON = ["#fff", "#fff", "#2b1d00", "#fff"];
const MAX_LABEL = 14;

interface WheelProps {
  names: string[];
  alreadyPicked: string | null;
}

function drawWheel(canvas: HTMLCanvasElement, names: string[]) {
  const css = canvas.clientWidth || 340;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = css * dpr;
  canvas.height = css * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(dpr, dpr);

  const r = css / 2;
  const seg = (Math.PI * 2) / names.length;
  ctx.clearRect(0, 0, css, css);

  names.forEach((name, i) => {
    const start = -Math.PI / 2 + i * seg;
    ctx.beginPath();
    ctx.moveTo(r, r);
    ctx.arc(r, r, r, start, start + seg);
    ctx.closePath();
    ctx.fillStyle = COLORS[i % COLORS.length];
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    ctx.translate(r, r);
    ctx.rotate(start + seg / 2);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = TEXT_ON[i % TEXT_ON.length];
    ctx.font = `700 ${Math.max(10, Math.min(15, 170 / names.length + 4))}px system-ui, sans-serif`;
    const label = name.length > MAX_LABEL ? `${name.slice(0, MAX_LABEL - 1)}…` : name;
    ctx.fillText(label, r - 16, 0);
    ctx.restore();
  });
}

export function Wheel({ names, alreadyPicked }: WheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [rotation, setRotation] = useState(0);
  const [durationMs, setDurationMs] = useState(MIN_DISPLAY_MS);
  const jingle = useJingleBells();
  const [winner, setWinner] = useState<string | null>(alreadyPicked);
  const [spinning, setSpinning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (canvasRef.current) drawWheel(canvasRef.current, names);
  }, [names]);

  const { stop: stopMusic } = jingle;
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      stopMusic();
    },
    [stopMusic],
  );

  const locked = winner !== null || spinning || names.length < 1;

  function spin() {
    if (locked) return;
    setError(null);
    setSpinning(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Start the music inside the click so the browser allows sound.
    if (!reduced) jingle.play();
    startTransition(async () => {
      const res = await safeAction(spinAction);
      if (!res.ok || !res.data) {
        jingle.stop();
        setSpinning(false);
        setError(res.ok ? "Something went wrong." : res.error);
        return;
      }
      const picked = res.data.name;
      const index = names.indexOf(picked);
      if (index === -1) {
        // Page was loaded before this person joined: skip the animation rather than land on the wrong name.
        jingle.stop();
        setSpinning(false);
        setWinner(picked);
        return;
      }
      const seg = 360 / names.length;
      const jitter = (Math.random() - 0.5) * seg * 0.7;
      const targetMod = (((360 - (index + 0.5) * seg + jitter) % 360) + 360) % 360;
      const currentMod = ((rotation % 360) + 360) % 360;
      const delta = (targetMod - currentMod + 360) % 360;
      const ms = reduced ? REDUCED_MOTION_MS : spinDurationMs();
      setDurationMs(ms);
      setRotation(rotation + 360 * extraTurnsFor(ms) + delta);

      timer.current = setTimeout(() => {
        jingle.stop();
        setSpinning(false);
        setWinner(picked);
      }, ms);
    });
  }

  return (
    <div className="stack">
      {jingle.frame}
      <div className="wheel-stage">
        <div className="wheel-glow" aria-hidden="true" />
        <div className="wheel-pointer" aria-hidden="true" />
        <canvas
          ref={canvasRef}
          className="wheel-canvas"
          style={{ transform: `rotate(${rotation}deg)`, transitionDuration: `${durationMs}ms` }}
          aria-label="Spinning wheel of colleagues"
        />
        <button
          type="button"
          className="wheel-hub"
          onClick={spin}
          disabled={locked}
          aria-label={winner ? "Already spun" : "Spin the wheel"}
        >
          {winner ? "DONE" : spinning ? "..." : "SPIN"}
        </button>
      </div>

      {spinning && jingle.unavailable && (
        <p className="muted small" style={{ textAlign: "center" }}>
          🔇 Music is unavailable right now.
        </p>
      )}

      {error && (
        <p className="error" role="alert" style={{ textAlign: "center" }}>
          {error}
        </p>
      )}

      {winner && !spinning && (
        <div className="card hero reveal" aria-live="polite">
          <p className="eyebrow">You are Secret Santa for</p>
          <p className="big-name" style={{ margin: "8px 0 4px" }}>
            🎅 {winner}
          </p>
          <p className="muted small" style={{ marginBottom: 16 }}>
            Shhh! Keep it secret until the reveal. Check their wishlist for ideas.
          </p>
          <Link href="/" className="btn primary">
            See their wishlist
          </Link>
        </div>
      )}
    </div>
  );
}
