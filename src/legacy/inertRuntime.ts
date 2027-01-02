/**
 * `inert` for engines without it (Chromium < 102): no pointer hits, no focus.
 * Screen readers still read the content.
 *
 * The browser moves focus itself, with all its own rules for what Tab reaches.
 * Only when it lands inside `[inert]` is it moved on, so no key is held back.
 */

const CANDIDATES =
  'a[href], area[href], button, input, select, textarea, summary, iframe, object, embed, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]';

const isInert = (node: EventTarget | null) =>
  node instanceof Element && node.closest("[inert]") !== null;

/** Positive `tabindex` comes first, in its order; the rest keeps document order. */
const rank = (element: Element) => {
  const index = Number(element.getAttribute("tabindex"));
  return index > 0 ? index : Number.MAX_SAFE_INTEGER;
};

/** What Tab may visit under `host`, in its order, with `landed` at its place. */
const tabOrder = (host: Element, landed: Element): HTMLElement[] =>
  Array.from(host.querySelectorAll<HTMLElement>("*"))
    .filter(
      (element) =>
        element === landed ||
        (element.matches(CANDIDATES) && !(Number(element.getAttribute("tabindex")) < 0)),
    )
    .sort((a, b) => rank(a) - rank(b));

/** A radio group is one stop: its checked button, and none once Tab was there. */
function passedRadio(radio: Element, order: Element[], previous: Element | null): boolean {
  if (!(radio instanceof HTMLInputElement) || radio.type !== "radio" || !radio.name) return false;
  const inGroup = (other: Element | null): other is HTMLInputElement =>
    other instanceof HTMLInputElement &&
    other.type === "radio" &&
    other.name === radio.name &&
    other.form === radio.form;
  if (inGroup(previous)) return true;
  return !radio.checked && order.some((other) => inGroup(other) && other.checked && !isInert(other));
}

const RULE = "[inert],[inert] *{pointer-events:none!important;user-select:none!important}";

/**
 * Adds `RULE` to a sheet the page already has: a strict content security policy
 * refuses a new `<style>`. Only with no sheet to write to does it make one.
 */
function addRule(root: Document): () => void {
  for (const sheet of Array.from(root.styleSheets)) {
    if (sheet.disabled || !["", "all", "screen"].includes(sheet.media?.mediaText ?? "")) continue;
    try {
      const rule = sheet.cssRules[sheet.insertRule(RULE, sheet.cssRules.length)];
      return () => {
        const at = Array.from(sheet.cssRules).indexOf(rule);
        if (at >= 0) sheet.deleteRule(at);
      };
    } catch {
      // Another origin.
    }
  }
  const style = root.createElement("style");
  style.textContent = RULE;
  root.head.append(style);
  return () => style.remove();
}

export function startInertRuntime(root: Document = document): () => void {
  const removeRule = addRule(root);

  /** The direction of a Tab whose focus move has not happened yet. */
  let tabbing: -1 | 0 | 1 = 0;
  let last: HTMLElement | null = null;

  /** Focus the next control after `landed` that takes it; a dialog keeps Tab inside. */
  const moveOn = (landed: HTMLElement, step: -1 | 1) => {
    const dialog =
      landed.closest('[aria-modal="true"]') ??
      (last?.isConnected ? last.closest('[aria-modal="true"]') : null);
    const order = tabOrder(dialog ?? root.body, landed);
    const at = order.indexOf(landed);
    const start = at >= 0 ? at : step > 0 ? -1 : order.length;
    for (let i = 1; i <= order.length; i += 1) {
      const next = order[(start + step * i + 2 * order.length) % order.length];
      if (isInert(next) || passedRadio(next, order, last)) continue;
      next.focus();
      // Hidden or disabled controls refuse.
      if (root.activeElement === next) return;
    }
    landed.blur();
  };

  const onFocusIn = (event: FocusEvent) => {
    const target = event.target as HTMLElement;
    const from = event.relatedTarget as HTMLElement | null;
    if (!isInert(target)) last = target;
    else if (tabbing) moveOn(target, tabbing);
    // A script or a label: focus stays where it was, also when that was nowhere.
    else if (from && !isInert(from)) from.focus({ preventScroll: true });
    else target.blur();
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Tab") return;
    tabbing = event.shiftKey ? -1 : 1;
    // The browser moves focus right after this event, before any timer.
    clearTimeout(timer);
    timer = setTimeout(() => (tabbing = 0));
  };

  const blurHidden = () => {
    if (isInert(root.activeElement)) (root.activeElement as HTMLElement).blur();
  };
  const observer = new MutationObserver(blurHidden);
  observer.observe(root.documentElement, {
    subtree: true,
    attributes: true,
    attributeFilter: ["inert"],
  });

  root.addEventListener("focusin", onFocusIn, true);
  root.addEventListener("keydown", onKeyDown, true);
  blurHidden();

  return () => {
    observer.disconnect();
    clearTimeout(timer);
    root.removeEventListener("focusin", onFocusIn, true);
    root.removeEventListener("keydown", onKeyDown, true);
    removeRule();
  };
}
