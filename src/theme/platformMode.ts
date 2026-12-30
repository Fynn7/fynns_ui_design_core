/**
 * Runtime platform and text-size switches for the fynns design system.
 *
 * Both are attributes on `<html>`, both are off by default, and off means the
 * library looks and behaves as it does without this module:
 *
 * - `data-fynns-platform="mobile"` — safe-area insets, 44px touch targets,
 *   larger bottom-bar labels, stronger light-theme contrast, no sticky hover.
 * - `data-fynns-text-size="large" | "xlarge"` — 112.5% / 125% root font size.
 *   Every token is in rem, so type and spacing scale together, on top of the
 *   size the user set in their system or browser.
 *
 * Nothing is persisted: the host app owns that choice.
 */

export type FynnsPlatform = "default" | "mobile";
export type FynnsTextSize = "default" | "large" | "xlarge";

const PLATFORM_ATTRIBUTE = "data-fynns-platform";
const TEXT_SIZE_ATTRIBUTE = "data-fynns-text-size";

function resolveRoot(root?: HTMLElement): HTMLElement | null {
  if (root) return root;
  if (typeof document === "undefined") return null;
  return document.documentElement;
}

/** `default` removes the attribute, so the root is as if it had never been set. */
function setSwitch(attribute: string, value: string, root?: HTMLElement): void {
  const el = resolveRoot(root);
  if (!el) return;
  if (value === "default") el.removeAttribute(attribute);
  else el.setAttribute(attribute, value);
}

/**
 * Apply a platform to the document root.
 *
 * `opts.root` is only for the `<html>` of another document (an iframe, a print
 * window): the rules are written against `:root`, so other elements ignore it.
 */
export function applyFynnsPlatform(
  platform: FynnsPlatform,
  opts?: { root?: HTMLElement },
): void {
  setSwitch(PLATFORM_ATTRIBUTE, platform, opts?.root);
}

/** Read the active platform from the document root (or `root`). */
export function getFynnsPlatform(root?: HTMLElement): FynnsPlatform {
  return resolveRoot(root)?.getAttribute(PLATFORM_ATTRIBUTE) === "mobile"
    ? "mobile"
    : "default";
}

/**
 * Apply a text size to the document root.
 *
 * `opts.root` is only for the `<html>` of another document: the switch sets the
 * root font size, so on any other element it does nothing.
 */
export function applyFynnsTextSize(
  size: FynnsTextSize,
  opts?: { root?: HTMLElement },
): void {
  setSwitch(TEXT_SIZE_ATTRIBUTE, size, opts?.root);
}

/** Read the active text size from the document root (or `root`). */
export function getFynnsTextSize(root?: HTMLElement): FynnsTextSize {
  const value = resolveRoot(root)?.getAttribute(TEXT_SIZE_ATTRIBUTE);
  return value === "large" || value === "xlarge" ? value : "default";
}
