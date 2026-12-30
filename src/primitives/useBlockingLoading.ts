import { useEffect, useRef, type KeyboardEvent } from "react";
import { lockBodyScroll } from "./internal/bodyScrollLock";
import { enterBlockingLayer } from "./internal/dialogStack";
import { trapTab } from "./internal/focusable";

/** Shared focus / scroll lifecycle for non-dismissible loading layers. */
export function useBlockingLoading(open: boolean) {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open || !rootRef.current) return;
    const unlock = lockBodyScroll();
    const leave = enterBlockingLayer(rootRef.current);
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
      leave();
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
