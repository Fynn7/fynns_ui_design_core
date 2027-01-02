/** Limit `n` to the given bounds; a missing or non-finite bound does not apply. */
export function clamp(n: number, min?: number, max?: number): number {
  let next = n;
  if (min != null && Number.isFinite(min)) next = Math.max(min, next);
  if (max != null && Number.isFinite(max)) next = Math.min(max, next);
  return next;
}

/** Two-digit clock / calendar part, e.g. `7` → `"07"`. */
export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}
