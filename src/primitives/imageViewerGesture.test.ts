import { describe, expect, it } from "vitest";
import {
  clampPan,
  damp,
  doubleTapView,
  FIT_VIEW,
  fitSize,
  isDoubleTap,
  maxScale,
  pinch,
  refit,
  resolveSwipe,
  velocity,
  zoomAt,
  type PinchStart,
  type Point,
  type ViewState,
} from "./imageViewerGesture";

const STAGE = { width: 400, height: 800 };
/** An A4 page fitted into the stage: full width, letterboxed above and below. */
const PAGE = { width: 400, height: 566 };

/** Where the image point under `point` in `from` ends up in `to`. */
function moved(point: Point, from: ViewState, to: ViewState): Point {
  return {
    x: to.x + ((point.x - from.x) / from.scale) * to.scale,
    y: to.y + ((point.y - from.y) / from.scale) * to.scale,
  };
}

describe("fitSize", () => {
  it("fills the width of a tall page and the height of a tall strip", () => {
    expect(fitSize({ width: 840, height: 1188 }, STAGE).width).toBe(400);
    expect(fitSize({ width: 100, height: 3000 }, STAGE)).toEqual({ width: 800 / 30, height: 800 });
    expect(fitSize({ width: 3000, height: 100 }, STAGE)).toEqual({ width: 400, height: 400 / 30 });
  });

  it("scales a small image up, like object-fit: contain", () => {
    expect(fitSize({ width: 40, height: 40 }, STAGE)).toEqual({ width: 400, height: 400 });
  });

  it("falls back to the stage when the size is unknown", () => {
    expect(fitSize({ width: 0, height: 0 }, STAGE)).toEqual(STAGE);
  });
});

describe("maxScale", () => {
  it("is 5, or the 1:1 scale when that is larger", () => {
    expect(maxScale(840, 400)).toBe(5);
    expect(maxScale(6000, 400)).toBe(15);
    expect(maxScale(0, 400)).toBe(5);
    expect(maxScale(800, 0)).toBe(5);
  });
});

describe("clampPan", () => {
  it("centres an axis the image does not fill", () => {
    expect(clampPan({ scale: 1, x: 50, y: -80 }, PAGE, STAGE)).toEqual(FIT_VIEW);
    // 1.2× is wider than the stage but still shorter.
    expect(clampPan({ scale: 1.2, x: 100, y: 100 }, PAGE, STAGE)).toEqual({ scale: 1.2, x: 40, y: 0 });
  });

  it("stops at the image edges", () => {
    expect(clampPan({ scale: 2, x: 999, y: -999 }, PAGE, STAGE)).toEqual({ scale: 2, x: 200, y: -166 });
    expect(clampPan({ scale: 2, x: -999, y: 100 }, PAGE, STAGE)).toEqual({ scale: 2, x: -200, y: 100 });
  });

  it("lets an out-of-bounds view come back without jumping, but go no further", () => {
    const from = { x: 260, y: -40 };
    expect(clampPan({ scale: 1.2, x: 260, y: -40 }, PAGE, STAGE, from)).toEqual({ scale: 1.2, x: 260, y: -40 });
    expect(clampPan({ scale: 1.2, x: 300, y: -90 }, PAGE, STAGE, from)).toEqual({ scale: 1.2, x: 260, y: -40 });
    expect(clampPan({ scale: 1.2, x: 150, y: -10 }, PAGE, STAGE, from)).toEqual({ scale: 1.2, x: 150, y: -10 });
    // Once inside, the far side is the normal limit again.
    expect(clampPan({ scale: 1.2, x: -999, y: 50 }, PAGE, STAGE, from)).toEqual({ scale: 1.2, x: -40, y: 0 });
  });
});

describe("zoomAt", () => {
  it("keeps the image point under the given point", () => {
    const start = { scale: 1.5, x: 20, y: -10 };
    const point = { x: 80, y: 120 };
    const next = zoomAt(start, point, 3);
    expect(next.scale).toBe(3);
    expect(moved(point, start, next).x).toBeCloseTo(point.x, 9);
    expect(moved(point, start, next).y).toBeCloseTo(point.y, 9);
  });
});

describe("pinch", () => {
  const start: PinchStart = { view: FIT_VIEW, a: { x: -20, y: 100 }, b: { x: 60, y: 100 }, max: 5 };

  it("scales by the finger distance around the midpoint", () => {
    const next = pinch(start, { x: -60, y: 100 }, { x: 100, y: 100 });
    expect(next.scale).toBe(2);
    expect(moved({ x: 20, y: 100 }, start.view, next)).toEqual({ x: 20, y: 100 });
  });

  it("follows the midpoint", () => {
    const next = pinch(start, { x: -30, y: 150 }, { x: 130, y: 150 });
    expect(moved({ x: 20, y: 100 }, start.view, next)).toEqual({ x: 50, y: 150 });
  });

  it("stops at the maximum without sliding off the midpoint", () => {
    const next = pinch(start, { x: -380, y: 100 }, { x: 420, y: 100 });
    expect(next.scale).toBe(5);
    expect(moved({ x: 20, y: 100 }, start.view, next).x).toBeCloseTo(20, 9);
  });

  it("may dip below 1, down to a floor", () => {
    expect(pinch(start, { x: 0, y: 100 }, { x: 60, y: 100 }).scale).toBe(0.75);
    expect(pinch(start, { x: 20, y: 100 }, { x: 21, y: 100 }).scale).toBe(0.5);
  });

  it("survives two fingers on one spot", () => {
    const same = { ...start, b: start.a };
    expect(pinch(same, start.a, start.a).scale).toBe(0.5);
    expect(Number.isFinite(pinch(same, { x: 0, y: 0 }, { x: 30, y: 0 }).x)).toBe(true);
  });
});

describe("doubleTapView", () => {
  it("zooms to 2.5× around the tapped point", () => {
    const next = doubleTapView(FIT_VIEW, { x: 40, y: 30 }, PAGE, STAGE);
    expect(next.scale).toBe(2.5);
    expect(moved({ x: 40, y: 30 }, FIT_VIEW, next)).toEqual({ x: 40, y: 30 });
  });

  it("does not open a gap when the tap is near an edge", () => {
    const next = doubleTapView(FIT_VIEW, { x: 199, y: 282 }, PAGE, STAGE);
    // Image right and bottom edges are exactly on the stage edges or beyond.
    expect(next.x + (PAGE.width * next.scale) / 2).toBeGreaterThanOrEqual(STAGE.width / 2);
    expect(next.y + (PAGE.height * next.scale) / 2).toBeGreaterThanOrEqual(STAGE.height / 2);
  });

  it("goes back from any zoom", () => {
    expect(doubleTapView({ scale: 1.3, x: 10, y: 0 }, { x: 0, y: 0 }, PAGE, STAGE)).toEqual(FIT_VIEW);
  });
});

describe("refit", () => {
  it("keeps the middle of the picture in the middle after a rotation", () => {
    const stage = { width: 800, height: 400 };
    const fit = { width: (400 * 400) / 566, height: 400 };
    const next = refit({ scale: 4, x: -200, y: 100 }, PAGE, fit, stage, 5);
    const ratio = fit.width / PAGE.width;
    expect(next.scale).toBe(4);
    expect(next.x).toBeCloseTo(Math.max(-200 * ratio, -(fit.width * 4 - stage.width) / 2), 9);
    expect(next.y).toBeCloseTo(100 * ratio, 9);
  });

  it("drops a zoom above the new maximum and resets an unzoomed view", () => {
    expect(refit({ scale: 8, x: 0, y: 0 }, PAGE, PAGE, STAGE, 5).scale).toBe(5);
    expect(refit({ scale: 1, x: 30, y: 30 }, PAGE, PAGE, STAGE, 5)).toEqual(FIT_VIEW);
    expect(refit({ scale: 2, x: 30, y: 30 }, { width: 0, height: 0 }, PAGE, STAGE, 5)).toEqual(FIT_VIEW);
  });
});

describe("damp", () => {
  it("resists only past an end", () => {
    expect(damp(100, false, true)).toBeCloseTo(35, 9);
    expect(damp(-100, true, false)).toBeCloseTo(-35, 9);
    expect(damp(100, true, false)).toBe(100);
    expect(damp(-100, false, true)).toBe(-100);
  });
});

describe("resolveSwipe", () => {
  const swipe = (dx: number, vx = 0, ends: { hasPrev?: boolean; hasNext?: boolean } = {}) =>
    resolveSwipe({ dx, vx, width: 400, hasPrev: true, hasNext: true, ...ends });

  it("turns past a quarter of the width", () => {
    expect(swipe(-101)).toBe(1);
    expect(swipe(101)).toBe(-1);
    expect(swipe(-100)).toBe(0);
    expect(swipe(40)).toBe(0);
  });

  it("turns on a flick", () => {
    expect(swipe(-30, -0.4)).toBe(1);
    expect(swipe(30, 0.9)).toBe(-1);
    expect(swipe(30, 0.39)).toBe(0);
  });

  it("stays when the finger flicks back", () => {
    expect(swipe(-200, 0.6)).toBe(0);
    expect(swipe(200, -0.6)).toBe(0);
    expect(swipe(0, -2)).toBe(0);
  });

  it("has nowhere to go past the first and last image", () => {
    expect(swipe(200, 1, { hasPrev: false })).toBe(0);
    expect(swipe(-200, -1, { hasNext: false })).toBe(0);
  });
});

describe("velocity", () => {
  it("measures the last 100ms", () => {
    expect(velocity([{ t: 0, x: 0 }, { t: 200, x: 0 }, { t: 250, x: 30 }])).toBeCloseTo(0.6, 9);
  });

  it("is zero after a pause or with nothing to compare", () => {
    expect(velocity([{ t: 0, x: 0 }, { t: 50, x: 80 }, { t: 400, x: 80 }])).toBe(0);
    expect(velocity([{ t: 0, x: 0 }])).toBe(0);
    expect(velocity([])).toBe(0);
  });

  it("does not read two events in one frame as a flick", () => {
    expect(velocity([{ t: 10, x: 0 }, { t: 10, x: 4 }])).toBe(0.25);
  });
});

describe("isDoubleTap", () => {
  const first = { t: 1000, x: 10, y: 10 };

  it("needs the second tap soon and near", () => {
    expect(isDoubleTap(first, { t: 1300, x: 10, y: 40 })).toBe(true);
    expect(isDoubleTap(first, { t: 1301, x: 10, y: 10 })).toBe(false);
    expect(isDoubleTap(first, { t: 1100, x: 32, y: 32 })).toBe(false);
    expect(isDoubleTap(first, { t: 900, x: 10, y: 10 })).toBe(false);
  });
});
