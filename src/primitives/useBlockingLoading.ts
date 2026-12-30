import { useEffect, useRef, type KeyboardEvent } from "react";
import { lockBodyScroll } from "./internal/bodyScrollLock";
import { trapTab } from "./internal/focusable";

/** Shared focus / scroll lifecycle for non-dismissible loading layers. */
export function useBlockingLoading(open: boolean) {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const unlock = lockBodyScroll();
    rootRef.current?.focus();
    const onWindowKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("keydown", onWindowKeyDown, true);
    return () => {
      unlock();
      window.removeEventListener("keydown", onWindowKeyDown, true);
      previous?.focus?.();
    };
  }, [open]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.key !== "Tab") return;
    if (rootRef.current) trapTab(event, rootRef.current);
  };
  return { rootRef, onKeyDown };
}
