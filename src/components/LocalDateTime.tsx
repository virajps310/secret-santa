"use client";

import { useClientValue } from "@/lib/useClientValue";

function format(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" });
}

/** Formats an ISO date in the viewer's own timezone (the server's would be wrong). */
export function LocalDateTime({ iso }: { iso: string }) {
  const text = useClientValue(() => format(iso), "");
  return <span suppressHydrationWarning>{text}</span>;
}
