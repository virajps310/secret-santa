import type { ActionResult } from "@/lib/types";

/** Server actions can throw (network drop, DB error). Turn that into a normal error result. */
export async function safeAction<T>(
  run: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    return await run();
  } catch {
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
