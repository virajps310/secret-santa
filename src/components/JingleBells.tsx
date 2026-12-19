"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useClientValue } from "@/lib/useClientValue";

const VIDEO_ID = "UxfBBa9kdkA";
const YT_ORIGIN = "https://www.youtube-nocookie.com";

/**
 * Jingle Bells from a hidden YouTube embed, driven only by postMessage. No YouTube script runs in
 * our page. `play` must be called from a click handler so the browser allows sound. If the video
 * cannot be embedded, `unavailable` turns true and the wheel simply spins silently.
 */
export function useJingleBells(): {
  frame: ReactNode;
  play: () => void;
  stop: () => void;
  unavailable: boolean;
} {
  const origin = useClientValue(() => window.location.origin, "");
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const loadedRef = useRef(false);
  const wantedRef = useRef(false);
  const [unavailable, setUnavailable] = useState(false);

  const command = useCallback((func: string, args: unknown[] = []) => {
    if (!loadedRef.current) return;
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func, args }),
      YT_ORIGIN,
    );
  }, []);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== YT_ORIGIN || e.source !== iframeRef.current?.contentWindow) return;
      try {
        const data = typeof e.data === "string" ? JSON.parse(e.data) : null;
        if (data?.event === "onError") setUnavailable(true);
      } catch {
        // not a JSON message from the player
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const onLoad = useCallback(() => {
    loadedRef.current = true;
    // Ask the player to report events such as embed errors back to us.
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
      YT_ORIGIN,
    );
    if (wantedRef.current) command("playVideo");
  }, [command]);

  const play = useCallback(() => {
    wantedRef.current = true;
    command("seekTo", [0, true]);
    command("playVideo");
  }, [command]);

  const stop = useCallback(() => {
    wantedRef.current = false;
    command("pauseVideo");
  }, [command]);

  const frame = origin ? (
    <iframe
      ref={iframeRef}
      onLoad={onLoad}
      title="Jingle Bells"
      src={`${YT_ORIGIN}/embed/${VIDEO_ID}?enablejsapi=1&playsinline=1&loop=1&playlist=${VIDEO_ID}&origin=${encodeURIComponent(origin)}`}
      allow="autoplay; encrypted-media"
      referrerPolicy="strict-origin-when-cross-origin"
      tabIndex={-1}
      aria-hidden="true"
      style={{ position: "absolute", width: 1, height: 1, border: 0, opacity: 0, pointerEvents: "none" }}
    />
  ) : null;

  return { frame, play, stop, unavailable };
}
