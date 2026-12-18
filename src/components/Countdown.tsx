"use client";

import { useSyncExternalStore } from "react";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function split(ms: number) {
  return {
    days: Math.floor(ms / DAY),
    hours: Math.floor((ms % DAY) / HOUR),
    minutes: Math.floor((ms % HOUR) / MINUTE),
    seconds: Math.floor((ms % MINUTE) / SECOND),
  };
}

function subscribeToTicks(onTick: () => void) {
  const id = setInterval(onTick, SECOND);
  return () => clearInterval(id);
}

// Whole seconds keep the snapshot stable between ticks; 0 means "not in the browser yet".
const secondNow = () => Math.floor(Date.now() / SECOND) * SECOND;
const notMounted = () => 0;

export function Countdown({ eventAt }: { eventAt: string }) {
  const target = eventAt ? Date.parse(eventAt) : NaN;
  const now = useSyncExternalStore(subscribeToTicks, secondNow, notMounted);
  const mounted = now !== 0;

  if (Number.isNaN(target)) {
    return (
      <p className="muted" style={{ margin: "14px 0" }}>
        The big reveal date will be announced soon. Stay tuned! 🎄
      </p>
    );
  }

  const remaining = target - now;
  if (mounted && remaining <= 0) {
    return (
      <p className="display" style={{ fontSize: "1.8rem", margin: "14px 0" }}>
        It&apos;s gift day! 🎁🎅
      </p>
    );
  }

  const parts = split(mounted ? remaining : 0);
  const cells: [string, number][] = [
    ["Days", parts.days],
    ["Hours", parts.hours],
    ["Mins", parts.minutes],
    ["Secs", parts.seconds],
  ];

  return (
    <div className="countdown" role="timer" aria-label="Time until gift reveal">
      {cells.map(([label, value]) => (
        <div className="cd-cell" key={label}>
          <div className="cd-num">{mounted ? String(value).padStart(2, "0") : "--"}</div>
          <div className="cd-label">{label}</div>
        </div>
      ))}
    </div>
  );
}
