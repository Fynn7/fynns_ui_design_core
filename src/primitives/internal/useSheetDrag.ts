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
  /** Remove the listeners this drag added. */
  stop: () => void;
};

/** Hand the panel position back to the stylesheet (which animates to it). */
function release(panel: HTMLElement, transform = "") {
  panel.style.transition = "";
  panel.style.transform = transform;
}

/**
 * Drag-down-to-dismiss for a bottom sheet: the panel follows the finger through
 * inline styles (no render per frame) and either leaves or springs back.
 * Returns the `onPointerDown` for the drag regions, or `null` when disabled.
 *
 * The rest of the gesture is followed on `window`: the pressed title or handle
 * may be re-rendered away under the finger, and its handlers with it.
 */
export function useSheetDrag(enabled: boolean, open: boolean, onClose: () => void) {
  const drag = useRef<Drag | null>(null);
  /** Panel still carrying inline styles from a drag. */
  const styled = useRef<HTMLElement | null>(null);
  const [dismissals, setDismissals] = useState(0);
  /** The release happens later than the press: call the current `onClose`. */
  const latestClose = useRef(onClose);
  useLayoutEffect(() => {
    latestClose.current = onClose;
  });

  /** End the drag, if any. The panel keeps whatever position it has. */
  const end = () => {
    const active = drag.current;
    drag.current = null;
    active?.stop();
    return active;
  };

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
    } else if (end()) {
      release(panel, "translateY(100%)");
    }
  }, [open, dismissals]);

  // Turned off mid-drag: give the panel back.
  useLayoutEffect(() => {
    if (enabled) return;
    const active = end();
    if (active) release(active.panel);
  }, [enabled]);

  useEffect(() => () => void end(), []);

  if (!enabled) return null;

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

      const pointerId = event.pointerId;
      const startY = event.clientY;
      const current = (next: globalThis.PointerEvent) =>
        next.pointerId === pointerId ? drag.current : null;
      const move = (next: globalThis.PointerEvent) => {
        const active = current(next);
        if (!active) return;
        active.offset = Math.max(0, next.clientY - startY);
        active.samples.push({ t: next.timeStamp, y: next.clientY });
        while (active.samples[0].t < next.timeStamp - VELOCITY_WINDOW_MS) active.samples.shift();
        panel.style.transition = "none";
        panel.style.transform = active.offset > 0 ? `translateY(${active.offset}px)` : "";
      };
      const up = (next: globalThis.PointerEvent) => {
        const active = current(next);
        if (!active) return;
        end();
        const recent = [...active.samples, { t: next.timeStamp, y: next.clientY }].filter(
          (sample) => sample.t >= next.timeStamp - VELOCITY_WINDOW_MS,
        );
        const first = recent[0];
        const last = recent[recent.length - 1];
        // The 16ms floor keeps two events in one frame from reading as a flick.
        const velocity = (last.y - first.y) / Math.max(last.t - first.t, 16);
        const offset = Math.max(0, next.clientY - startY);
        const dismiss =
          offset > panel.offsetHeight * DISMISS_FRACTION ||
          (offset > 0 && velocity > FLICK_VELOCITY);
        release(panel, dismiss ? "translateY(100%)" : "");
        if (!dismiss) return;
        latestClose.current();
        setDismissals((count) => count + 1);
      };
      const cancel = (next: globalThis.PointerEvent) => {
        if (!current(next)) return;
        end();
        release(panel);
      };
      // A touch first captures its own target; moving the capture to the region
      // makes that child report a loss, which is not ours. A region that is
      // removed reports on the document instead, and the drag goes on.
      const lost = (next: globalThis.PointerEvent) => {
        if (next.target === region) cancel(next);
      };

      // Capture: an ancestor of the sheet may stop propagation of pointer events.
      const capture = { capture: true };
      window.addEventListener("pointermove", move, capture);
      window.addEventListener("pointerup", up, capture);
      window.addEventListener("pointercancel", cancel, capture);
      region.addEventListener("lostpointercapture", lost);
      drag.current = {
        pointerId,
        panel,
        startY,
        offset: 0,
        samples: [{ t: event.timeStamp, y: startY }],
        stop() {
          window.removeEventListener("pointermove", move, capture);
          window.removeEventListener("pointerup", up, capture);
          window.removeEventListener("pointercancel", cancel, capture);
          region.removeEventListener("lostpointercapture", lost);
        },
      };
      styled.current = panel;
      try {
        // Keeps a mouse followed outside the window.
        region.setPointerCapture(pointerId);
      } catch {
        // The pointer is already gone; its cancel / up event ends the drag.
      }
    },
  };
}
