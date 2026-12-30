/**
 * `inert` for engines without it (Chromium < 102): no pointer hits, no focus.
 * Screen readers still read the content.
 */
import { getFocusable } from "../primitives/internal/focusable";

export function startInertRuntime(root: Document = document): () => void {
  const style = root.createElement("style");
  style.textContent = "[inert],[inert] *{pointer-events:none!important;user-select:none!important}";
  root.head.append(style);

  const isInert = (node: EventTarget | null) =>
    node instanceof Element && node.closest("[inert]") !== null;

  let last: HTMLElement | null = null;
  const onFocusIn = (event: FocusEvent) => {
    const target = event.target as HTMLElement;
    if (!isInert(target)) {
      last = target;
      return;
    }
    if (last?.isConnected && !isInert(last)) last.focus({ preventScroll: true });
    else target.blur();
  };

  // Tab would land inside and bounce back: go to the next reachable control.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Tab" || event.defaultPrevented || !root.querySelector("[inert]")) return;
    const active = root.activeElement;
    const host = active?.closest<HTMLElement>('[aria-modal="true"]') ?? root.body;
    const reachable = getFocusable(host);
    const following = (element: Element) =>
      !!active && !!(active.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
    const next = event.shiftKey
      ? reachable.filter((element) => element !== active && !following(element)).pop()
      : reachable.find((element) => element !== active && following(element));
    if (!next) return;
    event.preventDefault();
    next.focus();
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

  const view = root.defaultView ?? window;
  root.addEventListener("focusin", onFocusIn, true);
  // Bubbling, on the window: focus traps of the page have had their turn.
  view.addEventListener("keydown", onKeyDown);
  blurHidden();

  return () => {
    observer.disconnect();
    root.removeEventListener("focusin", onFocusIn, true);
    view.removeEventListener("keydown", onKeyDown);
    style.remove();
  };
}
