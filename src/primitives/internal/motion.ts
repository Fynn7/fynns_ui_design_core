export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Keep in sync with `--fynns-duration-flyout`. */
const FLYOUT_TRANSITION_MS = 160;

/** How long a closing flyout stays mounted for its exit animation. */
export function flyoutExitMs(): number {
  return prefersReducedMotion() ? 0 : FLYOUT_TRANSITION_MS;
}
