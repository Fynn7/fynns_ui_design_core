/**
 * Geometry of the full-screen ImageViewer gestures. Pure: no DOM, no React.
 *
 * Coordinates are CSS px relative to the stage centre. An image is drawn
 * `fit × scale` large with its centre at (`x`, `y`).
 */
import { clamp } from "./internal/number";

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type ViewState = { scale: number; x: number; y: number };

/** The whole image, centred. */
export const FIT_VIEW: ViewState = { scale: 1, x: 0, y: 0 };

export const DOUBLE_TAP_SCALE = 2.5;
/** A picture left below this scale looks whole, so it goes back to whole. */
export const SNAP_SCALE = 1.1;
/** Longest gap between two taps, and farthest apart, for a double tap. */
export const DOUBLE_TAP_MS = 300;
export const DOUBLE_TAP_DISTANCE = 30;
/** A pinch may go this far under 1 before the release springs back. */
export const PINCH_FLOOR = 0.5;
/** A release past this share of the width turns the page... */
export const SWIPE_FRACTION = 0.25;
/** ...and so does a flick at least this fast (px per ms). */
export const SWIPE_VELOCITY = 0.4;
/** How much of a drag past the first or last image the track follows. */
export const EDGE_DAMPING = 0.35;

/** Only the latest samples count, so a swipe that pauses is not a flick. */
const VELOCITY_WINDOW_MS = 100;

export function isZoomed(scale: number): boolean {
  return scale > 1.001;
}

/** A view to rest in: nothing between the whole picture and a visible zoom. */
export function snapView(view: ViewState): ViewState {
  return view.scale < SNAP_SCALE ? FIT_VIEW : view;
}

/** Size of the image drawn with `object-fit: contain`. Unknown size: the stage. */
export function fitSize(natural: Size, stage: Size): Size {
  if (!(natural.width > 0 && natural.height > 0)) return { ...stage };
  const ratio = Math.min(stage.width / natural.width, stage.height / natural.height);
  return { width: natural.width * ratio, height: natural.height * ratio };
}

/** 5×, or as far as one image pixel per CSS px when that is further. */
export function maxScale(naturalWidth: number, fitWidth: number): number {
  return Math.max(5, naturalWidth > 0 && fitWidth > 0 ? naturalWidth / fitWidth : 0);
}

/**
 * Keep the image edges outside the stage, and centre it on an axis it does not
 * fill. `from` is a view that is already outside (after a pinch): it may move
 * back from there without jumping, but no further out.
 */
export function clampPan(view: ViewState, fit: Size, stage: Size, from: Point = FIT_VIEW): ViewState {
  const axis = (value: number, image: number, host: number, start: number) => {
    const limit = Math.max(0, (image - host) / 2);
    // `+ 0` turns -0 into 0.
    return clamp(value, Math.min(-limit, start), Math.max(limit, start)) + 0;
  };
  return {
    scale: view.scale,
    x: axis(view.x, fit.width * view.scale, stage.width, from.x),
    y: axis(view.y, fit.height * view.scale, stage.height, from.y),
  };
}

/** Change the scale while the image point under `point` stays there. */
export function zoomAt(view: ViewState, point: Point, nextScale: number): ViewState {
  const ratio = nextScale / view.scale;
  return {
    scale: nextScale,
    x: point.x - (point.x - view.x) * ratio,
    y: point.y - (point.y - view.y) * ratio,
  };
}

/** The view and both fingers when a pinch began. */
export type PinchStart = { view: ViewState; a: Point; b: Point; max: number };

/**
 * Scale by the finger distance and carry the image point that was between the
 * fingers along with their midpoint. Measured from the start of the pinch, so
 * nothing accumulates. Not clamped to the edges: the release does that.
 */
export function pinch(prev: PinchStart, a: Point, b: Point): ViewState {
  const distance = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
  const middle = (p: Point, q: Point) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const scale = clamp(
    (prev.view.scale * distance(a, b)) / (distance(prev.a, prev.b) || 1),
    PINCH_FLOOR,
    prev.max,
  );
  const from = middle(prev.a, prev.b);
  const to = middle(a, b);
  const scaled = zoomAt(prev.view, from, scale);
  return { scale, x: scaled.x + to.x - from.x, y: scaled.y + to.y - from.y };
}

/** Double tap: zoom in around the tapped point, or back to the whole image. */
export function doubleTapView(view: ViewState, point: Point, fit: Size, stage: Size): ViewState {
  if (isZoomed(view.scale)) return FIT_VIEW;
  return clampPan(zoomAt(view, point, DOUBLE_TAP_SCALE), fit, stage);
}

/** Keep the same image point in the middle after the stage changed size. */
export function refit(view: ViewState, before: Size, after: Size, stage: Size, max: number): ViewState {
  if (!isZoomed(view.scale) || !(before.width > 0)) return FIT_VIEW;
  const scale = Math.min(view.scale, max);
  const ratio = (after.width / before.width) * (scale / view.scale);
  return clampPan({ scale, x: view.x * ratio, y: view.y * ratio }, after, stage);
}

/** Track offset for a drag: it resists past the first and the last image. */
export function damp(offset: number, hasPrev: boolean, hasNext: boolean): number {
  const past = (offset > 0 && !hasPrev) || (offset < 0 && !hasNext);
  return past ? offset * EDGE_DAMPING : offset;
}

/**
 * What a released swipe does: `1` next image, `-1` previous, `0` stay. `dx` is
 * the finger travel and `vx` its final speed; flicking back cancels.
 */
export function resolveSwipe({
  dx,
  vx,
  width,
  hasPrev,
  hasNext,
}: {
  dx: number;
  vx: number;
  width: number;
  hasPrev: boolean;
  hasNext: boolean;
}): -1 | 0 | 1 {
  if (dx === 0) return 0;
  const forward = dx < 0;
  const flick = Math.abs(vx) >= SWIPE_VELOCITY;
  if (flick && vx < 0 !== forward) return 0;
  if (!flick && Math.abs(dx) <= width * SWIPE_FRACTION) return 0;
  if (forward) return hasNext ? 1 : 0;
  return hasPrev ? -1 : 0;
}

export type Sample = { t: number; x: number };

/** Horizontal speed at the last sample, px per ms. */
export function velocity(samples: readonly Sample[]): number {
  const last = samples[samples.length - 1];
  if (!last) return 0;
  const first = samples.find((sample) => sample.t >= last.t - VELOCITY_WINDOW_MS) ?? last;
  // The 16ms floor keeps two events in one frame from reading as a flick.
  return (last.x - first.x) / Math.max(last.t - first.t, 16);
}

export type Tap = { t: number; x: number; y: number };

/** `first.t` is the release of a tap, `second.t` the press that follows it. */
export function isDoubleTap(first: Tap, second: Tap): boolean {
  const gap = second.t - first.t;
  return (
    gap >= 0 &&
    gap <= DOUBLE_TAP_MS &&
    Math.hypot(second.x - first.x, second.y - first.y) <= DOUBLE_TAP_DISTANCE
  );
}
