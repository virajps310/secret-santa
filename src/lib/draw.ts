/**
 * Pure draw logic. Assignments map spinner id -> giftee id.
 * Invariant kept: after every pick the remaining spinners can still all be
 * matched to the remaining receivers without anyone drawing themself.
 */
export type Assignments = Readonly<Record<string, string>>;
export type Rng = () => number;

/** Fixed pairs: spinner id -> the giftee they must draw. */
export type Pins = Readonly<Record<string, string>>;

/** Keeps only pins that can still hold: known people, not self, not yet spun, giftee still free. */
function activePins(
  participantIds: readonly string[],
  assignments: Assignments,
  pins: Pins,
): Pins {
  const taken = new Set(Object.values(assignments));
  const claimed = new Set<string>();
  const active: Record<string, string> = {};
  for (const [spinner, target] of Object.entries(pins)) {
    const valid =
      spinner !== target &&
      participantIds.includes(spinner) &&
      participantIds.includes(target) &&
      !(spinner in assignments) &&
      !taken.has(target) &&
      !claimed.has(target);
    if (!valid) continue;
    claimed.add(target);
    active[spinner] = target;
  }
  return active;
}

export function feasibleCandidates(
  spinnerId: string,
  participantIds: readonly string[],
  assignments: Assignments,
  pins: Pins = {},
): string[] {
  if (spinnerId in assignments) return [];
  if (!participantIds.includes(spinnerId)) return [];

  const active = activePins(participantIds, assignments, pins);
  if (spinnerId in active) return [active[spinnerId]];

  // Pinned pairs count as already drawn, so nobody else can take a reserved giftee.
  const effective: Assignments = { ...active, ...assignments };
  const taken = new Set(Object.values(effective));
  const receivers = participantIds.filter((id) => !taken.has(id));
  const restSpinners = participantIds.filter(
    (id) => !(id in effective) && id !== spinnerId,
  );

  return receivers.filter((candidate) => {
    if (candidate === spinnerId) return false;
    // Dead end: last remaining spinner would be left with only themself.
    if (restSpinners.length === 1) {
      const restReceivers = receivers.filter((r) => r !== candidate);
      if (restReceivers.length === 1 && restReceivers[0] === restSpinners[0]) {
        return false;
      }
    }
    return true;
  });
}

export function pickGiftee(
  spinnerId: string,
  participantIds: readonly string[],
  assignments: Assignments,
  rng: Rng = Math.random,
  pins: Pins = {},
): string | null {
  const candidates = feasibleCandidates(spinnerId, participantIds, assignments, pins);
  if (candidates.length === 0) return null;
  return candidates[Math.floor(rng() * candidates.length)];
}

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Completes the draw for everyone without a pick. Returns null if impossible. */
export function planDraw(
  participantIds: readonly string[],
  existing: Assignments,
  rng: Rng = Math.random,
  pins: Pins = {},
): Record<string, string> | null {
  const result: Record<string, string> = { ...existing };
  const pending = shuffle(
    participantIds.filter((id) => !(id in existing)),
    rng,
  );
  for (const spinner of pending) {
    const pick = pickGiftee(spinner, participantIds, result, rng, pins);
    if (pick === null) return null;
    result[spinner] = pick;
  }
  return participantIds.length < 2 ? null : result;
}

export type ManualAssignResult =
  | { ok: true; changes: Record<string, string | null> }
  | { ok: false; error: string };

/**
 * Superadmin decides "giver gets target". If someone else already holds the target they
 * take the giver's old giftee (a swap). `changes` maps person -> new giftee (null = clears).
 */
export function planManualAssign(
  participantIds: readonly string[],
  assignments: Assignments,
  giverId: string,
  targetId: string,
): ManualAssignResult {
  if (!participantIds.includes(giverId) || !participantIds.includes(targetId)) {
    return { ok: false, error: "Both people must be participants." };
  }
  if (giverId === targetId) return { ok: false, error: "Nobody can be their own Secret Santa." };
  if (assignments[giverId] === targetId) return { ok: true, changes: {} };

  const holder = Object.keys(assignments).find((id) => assignments[id] === targetId);
  if (!holder) return { ok: true, changes: { [giverId]: targetId } };

  const oldGiftee = assignments[giverId];
  if (oldGiftee === undefined) return { ok: true, changes: { [holder]: null, [giverId]: targetId } };
  if (oldGiftee === holder) {
    return { ok: false, error: "That swap would make someone their own Secret Santa." };
  }
  return { ok: true, changes: { [holder]: oldGiftee, [giverId]: targetId } };
}
