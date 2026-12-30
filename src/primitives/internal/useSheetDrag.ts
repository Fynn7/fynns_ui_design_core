import type { PointerEvent } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** A release past this share of the panel height closes the sheet. */
const DISMISS_FRACTION = 0.3;
/** ... and so does a downward flick faster than this (px per ms). */
const FLICK_VELOCITY = 0.5;
/** Only the latest samples count, so a drag that pauses is not a flick. */
const VELOCITY_WINDOW_MS = 100;

/** Controls inside the drag region keep their own gestures. */
const CONTROL_SELECTOR =
  'button, a[href], input, select, textarea, label, [role="button"], [contenteditable]';

type Drag = {
  pointerId: number;
  panel: HTMLElement;
  startY: number;
  offset: number;
  samples: { t: number; y: number }[];
};

/** Hand the panel position back to the stylesheet (which animates to it). */
function release(panel: HTMLElement, transform = "") {
  panel.style.transition = "";
  panel.style.transform = transform;
}

/**
 * Drag-down-to-dismiss for a bottom sheet: the panel follows the finger through
 * inline styles (no render per frame) and either leaves or springs back.
 * Returns the pointer handlers for the drag region, or `null` when disabled.
 */
export function useSheetDrag(enabled: boolean, open: boolean, onClose: () => void) {
  const drag = useRef<Drag | null>(null);
  /** Panel still carrying inline styles from a drag. */
  const styled = useRef<HTMLElement | null>(null);
  const [dismissals, setDismissals] = useState(0);

  // Runs after `open` flips and after every dismissing release. Still open means
  // the sheet stays (a refused close, or a reopen mid-exit): spring back.
  // Closed mid-drag: leave from where the panel is.
  useLayoutEffect(() => {
    const panel = styled.current;
    if (!panel) return;
    if (open) {
      if (drag.current) return;
      release(panel);
      styled.current = null;
    } else if (drag.current) {
      drag.current = null;
      release(panel, "translateY(100%)");
    }
  }, [open, dismissals]);

  useEffect(
    () => () => {
      drag.current = null;
    },
    [],
  );

  if (!enabled) return null;

  const current = (event: PointerEvent<HTMLElement>) =>
    drag.current?.pointerId === event.pointerId ? drag.current : null;

  const cancel = (event: PointerEvent<HTMLElement>) => {
    const active = current(event);
    if (!active) return;
    drag.current = null;
    release(active.panel);
  };

  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      // A second finger (or button) never takes over.
      if (!open || drag.current || !event.isPrimary || event.button !== 0) return;
      const target = event.target as Element;
      const region = event.currentTarget;
      // React also bubbles events from portals opened inside the header.
      if (!region.contains(target) || target.closest(CONTROL_SELECTOR)) return;
      const panel = region.closest<HTMLElement>(".fynns-dialog-panel--sheet");
      if (!panel) return;
      drag.current = {
        pointerId: event.pointerId,
        panel,
        startY: event.clientY,
        offset: 0,
        samples: [{ t: event.timeStamp, y: event.clientY }],
      };
      styled.current = panel;
      try {
        region.setPointerCapture(event.pointerId);
      } catch {
        // The pointer is already gone; its cancel / up event ends the drag.
      }
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const active = current(event);
      if (!active) return;
      active.offset = Math.max(0, event.clientY - active.startY);
      active.samples.push({ t: event.timeStamp, y: event.clientY });
      while (active.samples[0].t < event.timeStamp - VELOCITY_WINDOW_MS) active.samples.shift();
      active.panel.style.transition = "none";
      active.panel.style.transform = active.offset > 0 ? `translateY(${active.offset}px)` : "";
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const active = current(event);
      if (!active) return;
      drag.current = null;
      const recent = [...active.samples, { t: event.timeStamp, y: event.clientY }].filter(
        (sample) => sample.t >= event.timeStamp - VELOCITY_WINDOW_MS,
      );
      const first = recent[0];
      const last = recent[recent.length - 1];
      // The 16ms floor keeps two events in one frame from reading as a flick.
      const velocity = (last.y - first.y) / Math.max(last.t - first.t, 16);
      const offset = Math.max(0, event.clientY - active.startY);
      const dismiss =
        offset > active.panel.offsetHeight * DISMISS_FRACTION ||
        (offset > 0 && velocity > FLICK_VELOCITY);
      release(active.panel, dismiss ? "translateY(100%)" : "");
      if (!dismiss) return;
      onClose();
      setDismissals((count) => count + 1);
    },
    onPointerCancel: cancel,
    onLostPointerCapture(event: PointerEvent<HTMLElement>) {
      // A touch first captures its own target; moving the capture here makes
      // that child report a loss, which is not ours.
      if (event.target === event.currentTarget) cancel(event);
    },
  };
}
