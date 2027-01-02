import { useEffect, type RefObject } from "react";

/**
 * On mobile a strip of options scrolls sideways: keep the current one in view,
 * without undoing a scroll the user made. Only the strip moves —
 * `scrollIntoView` would scroll the page too.
 *
 * `current` selects the item to show. `key` changes when it should be shown
 * again even after the user has scrolled away.
 */
export function useKeepInView(
  ref: RefObject<HTMLElement | null>,
  current: string,
  key: unknown,
) {
  useEffect(() => {
    const strip = ref.current;
    if (!strip) return;
    const mobile = () => !!strip.closest('[data-fynns-platform="mobile"]');
    /** Pixels to scroll so the current item is inside the strip (0 when it is). */
    const shortfall = () => {
      const item = strip.querySelector(current);
      if (!item) return 0;
      const outer = strip.getBoundingClientRect();
      const inner = item.getBoundingClientRect();
      if (inner.left < outer.left - 1) return inner.left - outer.left;
      return inner.right > outer.right + 1 ? inner.right - outer.right : 0;
    };
    // A resize only follows an item the user has not scrolled away from. A strip
    // that has not been laid out yet (hidden pane) counts as not scrolled.
    let following = true;
    let laidOut = "";
    const layout = () => `${strip.clientWidth}/${strip.scrollWidth}`;
    const reveal = () => {
      if (!mobile() || !strip.clientWidth) return;
      if (following) strip.scrollLeft += shortfall();
      following = shortfall() === 0;
      laidOut = layout();
    };
    // A scroll that comes with a new layout (clamping) is not the user's.
    const onScroll = () => {
      if (!mobile()) return;
      if (layout() === laidOut) following = shortfall() === 0;
      laidOut = layout();
    };
    reveal();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(reveal);
    observer.observe(strip);
    for (const child of strip.children) observer.observe(child);
    strip.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      strip.removeEventListener("scroll", onScroll);
    };
  }, [ref, current, key]);
}
