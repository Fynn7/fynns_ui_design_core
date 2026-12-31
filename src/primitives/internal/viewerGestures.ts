/**
 * Pointer, wheel and resize handling of the full-screen ImageViewer stage.
 *
 * The state lives here and is written straight to `transform`, at most once per
 * frame: React does not render while a finger moves. As in `useSheetDrag`, a
 * pressed pointer is followed on `window`, because what is under the finger may
 * be re-rendered away.
 *
 * Markup it drives (inside `stage`): `[data-viewer-track]` holding one slide
 * per page; the current one carries `[data-viewer-active]` and `data-status`,
 * each slide has `[data-offset]` and a `[data-viewer-media]` around its `<img>`.
 */
import {
  clampPan,
  damp,
  DOUBLE_TAP_MS,
  doubleTapView,
  FIT_VIEW,
  fitSize,
  isDoubleTap,
  isZoomed,
  maxScale,
  pinch,
  refit,
  resolveSwipe,
  SNAP_SCALE,
  snapView,
  velocity,
  zoomAt,
  type PinchStart,
  type Point,
  type Sample,
  type Tap,
  type ViewState,
} from "../imageViewerGesture";
import { clamp } from "./number";

/** Travel that turns a press into a drag. */
const TAP_SLOP = 10;
/** A longer press is not a tap. */
const TAP_MAX_MS = 500;
/** Arrow keys move a zoomed picture by this share of the stage. */
const KEY_PAN_STEP = 0.15;
/** A wheel quiet this long has finished zooming. */
const WHEEL_REST_MS = 200;
/** An ancestor of the viewer may stop propagation of pointer events. */
const CAPTURE = { capture: true };

/**
 * The browser's own pinch zoom is in. The viewer's gestures forbid the pinch
 * back out, so while it lasts they stand aside.
 */
export function isPageZoomed(): boolean {
  return (window.visualViewport?.scale ?? 1) > 1.01;
}

export type ViewerGestureHost = {
  /** The viewer is open and nothing lies above it. */
  isActive(): boolean;
  canGo(delta: -1 | 1): boolean;
  /** Ask for the neighbouring image. The owner may refuse or take its time. */
  go(delta: -1 | 1): void;
  /** A single tap on the picture or around it. */
  onTap(): void;
};

export type ViewerGestures = {
  /** Another picture is current, `delta` places further (`0`: same place). */
  show(delta: number): void;
  zoomBy(factor: number): void;
  reset(): void;
  /** Look further toward `(dx, dy)` (each -1, 0 or 1). `false`: not zoomed. */
  pan(dx: number, dy: number): boolean;
  destroy(): void;
};

/**
 * `idle` nothing pressed; `pending` one press that may still be a tap; `spent`
 * pressed, but no longer meaning anything until every finger is up.
 */
type Mode = "idle" | "pending" | "swipe" | "pan" | "pinch" | "spent";

export function createViewerGestures(stage: HTMLElement, host: ViewerGestureHost): ViewerGestures {
  let view: ViewState = FIT_VIEW;
  /** Horizontal shift of the track of pages. */
  let offset = 0;
  let mode: Mode = "idle";
  /** At most two pointers, in stage coordinates. */
  const pointers = new Map<number, Point>();
  let origin = { x: 0, y: 0, width: 0, height: 0 };
  let down: Tap = { t: 0, x: 0, y: 0 };
  let samples: Sample[] = [];
  let swipeFrom = { x: 0, offset: 0 };
  let panFrom: { view: ViewState; point: Point } | null = null;
  let pinchFrom: PinchStart | null = null;
  let lastTap: Tap | null = null;
  let secondTap = false;
  let tapTimer = 0;
  let wheelTimer = 0;
  let paintFrame = 0;
  let settleFrame = 0;
  let size = { width: stage.clientWidth, height: stage.clientHeight };

  const find = <T extends HTMLElement>(selector: string) => stage.querySelector<T>(selector);
  const track = () => find("[data-viewer-track]");
  const activeSlide = () => find("[data-viewer-active]");
  const activeMedia = () => find("[data-viewer-active] [data-viewer-media]");

  /** `null` until the current picture has loaded: there is nothing to zoom. */
  function measure() {
    const slide = activeSlide();
    const img = slide?.querySelector("img");
    const bounds = { width: stage.clientWidth, height: stage.clientHeight };
    if (!img || slide?.dataset.status !== "loaded" || !bounds.width || !bounds.height) return null;
    const natural = { width: img.naturalWidth, height: img.naturalHeight };
    const fit = fitSize(natural, bounds);
    return { natural, fit, stage: bounds, max: maxScale(natural.width, fit.width) };
  }

  function toStage(event: { clientX: number; clientY: number }): Point {
    return {
      x: event.clientX - origin.x - origin.width / 2,
      y: event.clientY - origin.y - origin.height / 2,
    };
  }

  function measureOrigin() {
    const rect = stage.getBoundingClientRect();
    origin = { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
  }

  /* ---------- writing ---------- */

  function paint() {
    cancelAnimationFrame(paintFrame);
    paintFrame = 0;
    const media = activeMedia();
    if (media) {
      media.style.transform =
        view.scale === 1 && !view.x && !view.y
          ? ""
          : `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`;
    }
    const pages = track();
    if (pages) pages.style.transform = offset ? `translate3d(${offset}px, 0, 0)` : "";
    stage.toggleAttribute("data-zoomed", isZoomed(view.scale));
  }

  function schedule() {
    if (!paintFrame) paintFrame = requestAnimationFrame(paint);
  }

  /** Transitions off: what is written now follows the finger. */
  function follow(on: boolean) {
    stage.toggleAttribute("data-dragging", on);
  }

  /** Write without animating, even right before something that animates. */
  function jump() {
    follow(true);
    paint();
    void stage.offsetWidth;
  }

  /** The on-screen transform, which may be half way through a transition. */
  function onScreen(element: HTMLElement | null) {
    const transform = element ? getComputedStyle(element).transform : "";
    if (!transform || transform === "none" || typeof DOMMatrixReadOnly === "undefined") return null;
    try {
      return new DOMMatrixReadOnly(transform);
    } catch {
      return null;
    }
  }

  /** A finger lands on a moving picture: stop it where it is. */
  function catchMotion() {
    clearTimeout(wheelTimer);
    cancelAnimationFrame(settleFrame);
    const pages = onScreen(track());
    const media = onScreen(activeMedia());
    offset = pages?.m41 ?? 0;
    view = media ? { scale: media.m11, x: media.m41, y: media.m42 } : FIT_VIEW;
    jump();
  }

  /** Animate to the nearest resting state. */
  function settle() {
    cancelAnimationFrame(settleFrame);
    follow(false);
    offset = 0;
    const m = measure();
    view =
      m && view.scale >= SNAP_SCALE
        ? clampPan({ ...view, scale: Math.min(view.scale, m.max) }, m.fit, m.stage)
        : FIT_VIEW;
    paint();
  }

  /* ---------- taps ---------- */

  function cancelTap() {
    clearTimeout(tapTimer);
    tapTimer = 0;
    lastTap = null;
  }

  function reportTap() {
    cancelTap();
    if (host.isActive()) host.onTap();
  }

  function tapped(time: number) {
    const double = secondTap;
    secondTap = false;
    if (time - down.t > TAP_MAX_MS) return cancelTap();
    if (double) {
      cancelTap();
      const m = measure();
      if (!m) return;
      view = doubleTapView(view, down, m.fit, m.stage);
      return;
    }
    // Wait out the double-tap window before calling it a single tap.
    lastTap = { t: time, x: down.x, y: down.y };
    tapTimer = window.setTimeout(reportTap, DOUBLE_TAP_MS);
  }

  /* ---------- pointers ---------- */

  function startSingle(event: PointerEvent, point: Point) {
    mode = "pending";
    down = { t: event.timeStamp, x: point.x, y: point.y };
    samples = [{ t: event.timeStamp, x: point.x }];
    secondTap = lastTap != null && isDoubleTap(lastTap, down);
    if (secondTap) {
      clearTimeout(tapTimer);
      tapTimer = 0;
    } else if (lastTap) {
      // A tap somewhere else: the one before it was a single tap after all.
      reportTap();
    }
  }

  function startPinch() {
    const [a, b] = [...pointers.values()];
    const m = measure();
    cancelTap();
    secondTap = false;
    // A second finger in mid swipe: the picture stays where it is on screen.
    if (offset && m) {
      view = { ...view, x: view.x + offset };
      offset = 0;
    }
    mode = "pinch";
    pinchFrom = m ? { view, a, b, max: m.max } : null;
    schedule();
  }

  function onDown(event: PointerEvent) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (!host.isActive() || isPageZoomed()) return;
    // A primary pointer starts only when no other is down: ours got lost.
    if (event.isPrimary && pointers.size > 0) abandon();
    if (pointers.size >= 2) return;
    const first = pointers.size === 0;
    if (first) {
      measureOrigin();
      catchMotion();
      window.addEventListener("pointermove", onMove, CAPTURE);
      window.addEventListener("pointerup", onUp, CAPTURE);
      window.addEventListener("pointercancel", onCancel, CAPTURE);
    } else if (!stage.hasAttribute("data-dragging")) {
      catchMotion();
    }
    const point = toStage(event);
    pointers.set(event.pointerId, point);
    try {
      // Keeps a mouse followed outside the window.
      stage.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already gone; its cancel / up event ends the gesture.
    }
    if (pointers.size === 1) startSingle(event, point);
    else startPinch();
  }

  function onMove(event: PointerEvent) {
    if (!pointers.has(event.pointerId) || !host.isActive()) return;
    const point = toStage(event);
    pointers.set(event.pointerId, point);

    if (mode === "pending") {
      const dx = point.x - down.x;
      const dy = point.y - down.y;
      if (Math.hypot(dx, dy) <= TAP_SLOP) return;
      cancelTap();
      secondTap = false;
      // Starting from here, not from the press, so nothing jumps by the slop.
      if (view.scale >= SNAP_SCALE) {
        mode = "pan";
        panFrom = { view, point };
      } else if (Math.abs(dx) > Math.abs(dy)) {
        mode = "swipe";
        view = FIT_VIEW;
        swipeFrom = { x: point.x, offset };
      } else {
        mode = "spent";
      }
    }

    if (mode === "pan" && panFrom) {
      const m = measure();
      if (!m) return;
      view = clampPan(
        {
          scale: panFrom.view.scale,
          x: panFrom.view.x + point.x - panFrom.point.x,
          y: panFrom.view.y + point.y - panFrom.point.y,
        },
        m.fit,
        m.stage,
        panFrom.view,
      );
    } else if (mode === "swipe") {
      samples.push({ t: event.timeStamp, x: point.x });
      if (samples.length > 20) samples.shift();
      offset = damp(swipeFrom.offset + point.x - swipeFrom.x, host.canGo(-1), host.canGo(1));
    } else if (mode === "pinch") {
      const [a, b] = [...pointers.values()];
      const m = measure();
      if (!m) {
        pinchFrom = null;
        return;
      }
      pinchFrom ??= { view, a, b, max: m.max };
      view = pinch(pinchFrom, a, b);
    } else {
      return;
    }
    schedule();
  }

  function detach() {
    window.removeEventListener("pointermove", onMove, CAPTURE);
    window.removeEventListener("pointerup", onUp, CAPTURE);
    window.removeEventListener("pointercancel", onCancel, CAPTURE);
  }

  /** Forget every pointer without acting on the gesture. */
  function abandon() {
    detach();
    pointers.clear();
    mode = "idle";
    secondTap = false;
    settle();
  }

  /** One pointer left the screen. `event` is absent when it was cancelled. */
  function release(pointerId: number, event?: PointerEvent) {
    if (!pointers.delete(pointerId)) return;
    if (pointers.size > 0) {
      if (mode !== "pinch") return;
      const rest = [...pointers.values()][0];
      if (view.scale >= SNAP_SCALE) {
        // The other finger carries on, from exactly where the picture is.
        mode = "pan";
        panFrom = { view, point: rest };
      } else {
        mode = "spent";
        settle();
      }
      return;
    }
    detach();
    const was = mode;
    mode = "idle";
    const acting = event != null && host.isActive();
    if (acting && was === "swipe") return swiped(event);
    if (acting && was === "pending") tapped(event.timeStamp);
    else if (was === "pending") {
      // Cancelled: it was neither a tap nor half of a double tap.
      cancelTap();
      secondTap = false;
    }
    settle();
  }

  function swiped(event: PointerEvent) {
    const x = toStage(event).x;
    samples.push({ t: event.timeStamp, x });
    const delta = resolveSwipe({
      dx: x - down.x,
      vx: velocity(samples),
      width: stage.clientWidth,
      hasPrev: host.canGo(-1),
      hasNext: host.canGo(1),
    });
    if (!delta) return settle();
    // Where the page is let go: `show` slides the next one in from here.
    paint();
    host.go(delta);
    // An owner that takes the page has re-rendered before the next frame. One
    // that refuses, or takes its time, gets a spring back.
    cancelAnimationFrame(settleFrame);
    settleFrame = requestAnimationFrame(settle);
  }

  function onUp(event: PointerEvent) {
    release(event.pointerId, event);
  }

  function onCancel(event: PointerEvent) {
    release(event.pointerId);
  }

  function onLostCapture(event: PointerEvent) {
    if (event.target === stage) release(event.pointerId);
  }

  /* ---------- wheel and keys ---------- */

  function zoomTo(scale: number, point: Point) {
    const m = measure();
    if (!m) return false;
    const next = clamp(scale, 1, m.max);
    view = isZoomed(next) ? clampPan(zoomAt(view, point, next), m.fit, m.stage) : FIT_VIEW;
    return true;
  }

  /** Too little to be seen as a zoom: back to the whole picture. */
  function wheelRested() {
    if (pointers.size > 0 || view.scale >= SNAP_SCALE) return;
    view = FIT_VIEW;
    paint();
  }

  function onWheel(event: WheelEvent) {
    if (isPageZoomed()) return;
    // Also a trackpad pinch, which would zoom the whole page.
    event.preventDefault();
    // Sideways scrolling is not zooming.
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (!host.isActive() || pointers.size > 0) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
    // A trackpad pinch arrives as ctrl + small deltas.
    const rate = event.ctrlKey ? 0.01 : 0.0015;
    const factor = clamp(Math.exp(-event.deltaY * unit * rate), 0.5, 2);
    measureOrigin();
    if (!zoomTo(view.scale * factor, toStage(event))) return;
    jump();
    follow(false);
    // Not at once: a slow zoom passes through the small scales.
    clearTimeout(wheelTimer);
    wheelTimer = window.setTimeout(wheelRested, WHEEL_REST_MS);
  }

  /* ---------- size ---------- */

  function onResize() {
    const next = { width: stage.clientWidth, height: stage.clientHeight };
    if (next.width === size.width && next.height === size.height) return;
    const before = size;
    size = next;
    // What the fingers were measured against is gone.
    if (pointers.size > 0) mode = "spent";
    const m = measure();
    view = m ? snapView(refit(view, fitSize(m.natural, before), m.fit, m.stage, m.max)) : FIT_VIEW;
    offset = 0;
    jump();
    follow(pointers.size > 0);
  }

  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(onResize);
  observer?.observe(stage);
  stage.addEventListener("pointerdown", onDown);
  stage.addEventListener("lostpointercapture", onLostCapture);
  stage.addEventListener("wheel", onWheel, { passive: false });

  return {
    show(delta) {
      clearTimeout(wheelTimer);
      cancelAnimationFrame(settleFrame);
      const from = onScreen(track())?.m41 ?? offset;
      view = FIT_VIEW;
      follow(true);
      for (const media of stage.querySelectorAll<HTMLElement>("[data-viewer-media]")) {
        media.style.transform = "";
      }
      // Where the page that was current sits now, next to the new one.
      const beside = find("[data-offset='-1'], [data-offset='1']");
      const span = beside ? Math.abs(beside.offsetLeft) : stage.clientWidth;
      // At most one page away: turning faster than the slide would leave the
      // three pages behind and show nothing.
      offset = Math.abs(delta) === 1 ? clamp(from + delta * span, -span, span) : 0;
      jump();
      if (mode === "swipe" || mode === "pending") {
        // The finger is still down: carry on dragging the new page.
        const point = [...pointers.values()][0];
        swipeFrom = { x: point.x, offset };
        down = { ...down, x: point.x, y: point.y };
        samples = [];
        cancelTap();
        secondTap = false;
        return;
      }
      if (pointers.size > 0) mode = "spent";
      follow(false);
      offset = 0;
      paint();
    },
    zoomBy(factor) {
      if (pointers.size > 0 || !zoomTo(view.scale * factor, { x: 0, y: 0 })) return;
      clearTimeout(wheelTimer);
      view = snapView(view);
      paint();
    },
    reset() {
      if (pointers.size === 0 && zoomTo(1, { x: 0, y: 0 })) paint();
    },
    pan(dx, dy) {
      const m = measure();
      if (!m || view.scale < SNAP_SCALE) return false;
      if (pointers.size === 0) {
        view = clampPan(
          {
            scale: view.scale,
            x: view.x - dx * m.stage.width * KEY_PAN_STEP,
            y: view.y - dy * m.stage.height * KEY_PAN_STEP,
          },
          m.fit,
          m.stage,
        );
        paint();
      }
      return true;
    },
    destroy() {
      cancelTap();
      clearTimeout(wheelTimer);
      cancelAnimationFrame(paintFrame);
      cancelAnimationFrame(settleFrame);
      detach();
      pointers.clear();
      observer?.disconnect();
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("lostpointercapture", onLostCapture);
      stage.removeEventListener("wheel", onWheel);
    },
  };
}
