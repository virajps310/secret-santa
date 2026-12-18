"use client";

import { useSyncExternalStore } from "react";

const subscribeNever = () => () => {};

/**
 * Value that only exists in the browser (timezone-dependent formatting etc.).
 * Renders `serverValue` on the server and during hydration, then the real value.
 * `compute` must return a primitive so the snapshot stays stable between renders.
 */
export function useClientValue<T extends string | number | boolean>(
  compute: () => T,
  serverValue: T,
): T {
  return useSyncExternalStore(subscribeNever, compute, () => serverValue);
}
