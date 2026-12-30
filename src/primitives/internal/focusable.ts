const FOCUSABLE_SELECTOR =
  'a[href], area[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Controls inside `container` that can take focus, in DOM order. Skips what the
 * browser would refuse to focus (inert, hidden, not displayed) — a trap that
 * aims at such an element does nothing and lets focus escape.
 */
export function getFocusable(container: HTMLElement): HTMLElement[] {
  const shown = new Map<Element, boolean>([[container, true]]);
  const isShown = (el: Element): boolean => {
    const known = shown.get(el);
    if (known !== undefined) return known;
    const result =
      !el.hasAttribute("inert") &&
      !el.hasAttribute("hidden") &&
      getComputedStyle(el).display !== "none" &&
      (el.parentElement == null || isShown(el.parentElement));
    shown.set(el, result);
    return result;
  };
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    // `visibility` inherits, and a child may turn it back on: ask the control.
    (el) => isShown(el) && getComputedStyle(el).visibility !== "hidden",
  );
}

/** Focus the first control, or the container itself when it has none. */
export function focusFirst(container: HTMLElement): void {
  (getFocusable(container)[0] ?? container).focus();
}

/**
 * Keep Tab inside `container`: wrap at both ends and pull focus back in when it
 * sits outside. In between, the browser's own Tab order applies.
 */
export function trapTab(
  event: { shiftKey: boolean; preventDefault: () => void },
  container: HTMLElement,
): void {
  const focusable = getFocusable(container);
  if (focusable.length === 0) {
    event.preventDefault();
    container.focus();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;
  if (!active || !container.contains(active)) {
    event.preventDefault();
    first.focus();
    return;
  }
  if (event.shiftKey && (active === first || active === container)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}
