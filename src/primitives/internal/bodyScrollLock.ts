let locks = 0;
let originalOverflow = "";

/**
 * Stop the page behind an overlay from scrolling. Overlays can close in any
 * order, so the lock is counted: the first one stores the page's own value and
 * the last release restores it.
 *
 * @returns Release function; calling it again does nothing.
 */
export function lockBodyScroll(): () => void {
  if (locks === 0) {
    originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  locks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks -= 1;
    if (locks === 0) document.body.style.overflow = originalOverflow;
  };
}
