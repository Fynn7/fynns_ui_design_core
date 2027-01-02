/** What a dialog may give its first focus to. */
const CONTROLS =
  'a[href], area[href], input, select, textarea, button, [tabindex]:not([tabindex="-1"])';

/** Tab also stops at these, but initial focus passes them by. */
const TAB_STOPS = `${CONTROLS}, details > summary:first-of-type, [contenteditable]:not([contenteditable="false" i]), audio[controls], video[controls]`;

/** A closed `details` renders its summary and nothing else. */
const isFoldedAway = (el: Element): boolean => {
  const parent = el.parentElement;
  return (
    parent?.tagName === "DETAILS" &&
    !parent.hasAttribute("open") &&
    el !== Array.from(parent.children).find((child) => child.tagName === "SUMMARY")
  );
};

/** Inside an editor, links and further editable parts take no focus of their own. */
const belongsToEditor = (el: Element): boolean => {
  if (el.hasAttribute("tabindex") || !el.matches("a[href], [contenteditable]")) return false;
  const outer = el.parentElement?.closest("[contenteditable]");
  return outer != null && outer.getAttribute("contenteditable")?.toLowerCase() !== "false";
};

/**
 * Matches of `selector` inside `container` that can take focus, in DOM order.
 * Skips what the browser would refuse to focus (disabled, inert, hidden, not
 * displayed, folded away) — a trap that aims at such an element does nothing
 * and lets focus escape.
 */
function focusableMatches(container: HTMLElement, selector: string): HTMLElement[] {
  const shown = new Map<Element, boolean>([[container, true]]);
  const isShown = (el: Element): boolean => {
    const known = shown.get(el);
    if (known !== undefined) return known;
    const result =
      !el.hasAttribute("inert") &&
      !el.hasAttribute("hidden") &&
      !isFoldedAway(el) &&
      getComputedStyle(el).display !== "none" &&
      (el.parentElement == null || isShown(el.parentElement));
    shown.set(el, result);
    return result;
  };
  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    // `:disabled` includes what a disabled fieldset disables. `visibility`
    // inherits, and a child may turn it back on: ask the control.
    (el) =>
      !el.matches(":disabled") &&
      !belongsToEditor(el) &&
      isShown(el) &&
      getComputedStyle(el).visibility !== "hidden",
  );
}

const isRadio = (el: Element): el is HTMLInputElement =>
  el instanceof HTMLInputElement && el.type === "radio";

const sameRadioGroup = (a: Element, b: Element): boolean =>
  isRadio(a) && isRadio(b) && a.name !== "" && a.name === b.name && a.form === b.form;

/** Where Tab stops, in DOM order. A radio group with a checked button is that button. */
function tabStops(container: HTMLElement): HTMLElement[] {
  const stops = focusableMatches(container, TAB_STOPS).filter(
    (el) => !(Number(el.getAttribute("tabindex")) < 0),
  );
  const checked = stops.filter((el) => isRadio(el) && el.checked);
  return stops.filter(
    (el) => checked.includes(el) || !checked.some((other) => sameRadioGroup(other, el)),
  );
}

/** Focus the first control, or the container itself when it has none. */
export function focusFirst(container: HTMLElement): void {
  (focusableMatches(container, CONTROLS)[0] ?? container).focus();
}

/**
 * Keep Tab inside `container`: wrap at both ends and pull focus back in when it
 * sits outside. In between, the browser's own Tab order applies.
 */
export function trapTab(
  event: { shiftKey: boolean; preventDefault: () => void },
  container: HTMLElement,
): void {
  const stops = tabStops(container);
  if (stops.length === 0) {
    event.preventDefault();
    container.focus();
    return;
  }
  const first = stops[0];
  const last = stops[stops.length - 1];
  const active = document.activeElement;
  if (!active || !container.contains(active)) {
    event.preventDefault();
    first.focus();
    return;
  }
  // By position, not identity: focus may sit on something that is no stop (a
  // roving item, a scroller) beyond the last one. From a radio the browser goes
  // on to the checked button of its group, never to another one.
  const side = event.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
  const more = stops.some(
    (stop) =>
      active.compareDocumentPosition(stop) & side &&
      (!sameRadioGroup(active, stop) || (stop as HTMLInputElement).checked),
  );
  if (more) return;
  event.preventDefault();
  (event.shiftKey ? last : first).focus();
}
