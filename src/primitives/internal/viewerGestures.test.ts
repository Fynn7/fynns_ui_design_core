import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createViewerGestures, type ViewerGestures } from "./viewerGestures";

const WIDTH = 400;
const HEIGHT = 800;

let stage: HTMLElement;
let track: HTMLElement;
let media: HTMLElement;
let gestures: ViewerGestures;
let top: boolean;
const go = vi.fn();
const onTap = vi.fn();

const define = (element: Element, key: string, value: number) =>
  Object.defineProperty(element, key, { configurable: true, value });

const div = (parent: Element, attribute?: string) => {
  const element = document.createElement("div");
  if (attribute) element.setAttribute(attribute, "");
  parent.append(element);
  return element;
};

/** A loaded picture of the stage's own size on the middle page. */
beforeEach(() => {
  vi.useFakeTimers();
  top = true;
  stage = div(document.body);
  track = div(stage, "data-viewer-track");
  const slide = div(track, "data-viewer-active");
  slide.dataset.offset = "0";
  slide.dataset.status = "loaded";
  media = div(slide, "data-viewer-media");
  const img = document.createElement("img");
  media.append(img);
  define(stage, "clientWidth", WIDTH);
  define(stage, "clientHeight", HEIGHT);
  define(img, "naturalWidth", WIDTH);
  define(img, "naturalHeight", HEIGHT);
  stage.getBoundingClientRect = () => new DOMRect(0, 0, WIDTH, HEIGHT);
  gestures = createViewerGestures(stage, {
    isActive: () => top,
    canGo: () => true,
    go,
    onTap,
  });
});

afterEach(() => {
  gestures.destroy();
  stage.remove();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const frame = () => vi.advanceTimersByTime(20);

function pointer(type: string, id: number, x = 0, y = 0, target: EventTarget = window) {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      pointerType: "touch",
      isPrimary: id === 1,
      button: 0,
      clientX: x,
      clientY: y,
    }),
  );
}
const down = (id: number, x: number, y: number) => pointer("pointerdown", id, x, y, stage);
const move = (id: number, x: number, y: number) => {
  pointer("pointermove", id, x, y);
  frame();
};
const up = (id: number, x: number, y: number) => {
  pointer("pointerup", id, x, y);
  frame();
};

/** One finger dragging left; the first move past the slop only starts it. */
function drag() {
  down(1, 300, 400);
  move(1, 280, 400);
  move(1, 150, 400);
  expect(track.style.transform).toContain("translate3d(-130px");
}

function wheel(deltaY: number, deltaX = 0) {
  const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY, deltaX });
  // happy-dom leaves the modifier and position fields out.
  for (const [key, value] of Object.entries({ ctrlKey: false, clientX: 200, clientY: 400 })) {
    Object.defineProperty(event, key, { value });
  }
  stage.dispatchEvent(event);
  return event;
}

const scaleOf = () => Number(/scale\(([\d.]+)\)/.exec(media.style.transform)?.[1] ?? 1);

/** Two fingers around the middle, `gap` px apart, moved to `to` px apart. */
function pinch(gap: number, to: number) {
  down(1, 200 - gap / 2, 400);
  down(2, 200 + gap / 2, 400);
  move(1, 200 - to / 2, 400);
  move(2, 200 + to / 2, 400);
}

describe("viewer gestures", () => {
  it("drops a swipe the browser cancels, and stops following that finger", () => {
    drag();
    pointer("pointercancel", 1);
    frame();
    expect(track.style.transform).toBe("");
    move(1, 20, 400);
    expect(track.style.transform).toBe("");
    expect(go).not.toHaveBeenCalled();
  });

  it("lets go of a pointer whose capture is lost", () => {
    drag();
    pointer("lostpointercapture", 1, 150, 400, stage);
    frame();
    expect(track.style.transform).toBe("");
    move(1, 20, 400);
    expect(track.style.transform).toBe("");
    expect(go).not.toHaveBeenCalled();
  });

  it("ignores movement once something lies over the viewer", () => {
    drag();
    top = false;
    move(1, 50, 400);
    expect(track.style.transform).toContain("translate3d(-130px");
    up(1, 50, 400);
    expect(go).not.toHaveBeenCalled();
  });

  it("ignores a third finger, also after the first two have left", () => {
    pinch(100, 200);
    down(3, 50, 100);
    up(1, 100, 400);
    up(2, 300, 400);
    const still = media.style.transform;
    move(3, 150, 250);
    expect(media.style.transform).toBe(still);
  });

  it("does not jump when a pinch that left the edges goes on with one finger", () => {
    down(1, 100, 400);
    down(2, 300, 400);
    // Spread to 1.5×, then both carried far to the right: past the edge.
    move(1, 350, 400);
    move(2, 650, 400);
    expect(media.style.transform).toContain("translate3d(300px");
    up(1, 350, 400);
    move(2, 640, 400);
    expect(media.style.transform).toContain("translate3d(290px");
  });

  it.each([
    ["a little", 206],
    ["just under a tenth", 218],
  ])("goes back to the whole picture after zooming %s", (_, to) => {
    pinch(200, to);
    up(1, 200 - to / 2, 400);
    up(2, 200 + to / 2, 400);
    expect(media.style.transform).toBe("");
    expect(stage.hasAttribute("data-zoomed")).toBe(false);
    expect(gestures.pan(1, 0)).toBe(false);
    // So a swipe turns the page.
    down(1, 300, 400);
    move(1, 100, 400);
    up(1, 100, 400);
    expect(go).toHaveBeenCalledExactlyOnceWith(1);
  });

  it("ends a barely zoomed pinch, not pans it, when one finger leaves", () => {
    pinch(200, 210);
    up(1, 95, 400);
    move(2, 60, 400);
    up(2, 60, 400);
    expect(media.style.transform).toBe("");
  });

  /** `stopPropagation()` above the stage, as a gesture-owning host would. */
  function stopAbove(types: string[]) {
    const host = div(document.body);
    host.append(stage);
    for (const type of types) host.addEventListener(type, (event) => event.stopPropagation());
    return () => host.remove();
  }

  it.each([
    ["pointermove", ["pointermove"]],
    ["pointerup", ["pointerup"]],
    ["pointermove and pointerup", ["pointermove", "pointerup"]],
  ])("turns the page when an ancestor stops %s", (_, types) => {
    const remove = stopAbove(types);
    down(1, 300, 400);
    for (const x of [280, 100]) pointer("pointermove", 1, x, 400, stage);
    frame();
    expect(track.style.transform).toContain("translate3d(-180px");
    pointer("pointerup", 1, 100, 400, stage);
    frame();
    expect(go).toHaveBeenCalledExactlyOnceWith(1);
    remove();
  });

  it("springs back when an ancestor stops pointercancel", () => {
    const remove = stopAbove(["pointercancel"]);
    drag();
    pointer("pointercancel", 1, 150, 400, stage);
    frame();
    expect(track.style.transform).toBe("");
    remove();
  });

  it("keeps the wheel from the page", () => {
    expect(wheel(-100).defaultPrevented).toBe(true);
    expect(wheel(0, 100).defaultPrevented).toBe(true);
  });

  it("goes back once the wheel stops short of a visible zoom", () => {
    wheel(-30);
    expect(scaleOf()).toBeGreaterThan(1);
    vi.advanceTimersByTime(250);
    expect(media.style.transform).toBe("");
  });

  it("lets slow wheel zooming add up", () => {
    for (let i = 0; i < 8; i++) {
      wheel(-30);
      vi.advanceTimersByTime(60);
    }
    vi.advanceTimersByTime(400);
    expect(scaleOf()).toBeGreaterThan(1.3);
  });

  it("does not zoom on a sideways wheel", () => {
    for (let i = 0; i < 5; i++) wheel(-2, 60);
    expect(media.style.transform).toBe("");
  });

  it("leaves every pointer and the wheel to the browser while the page is zoomed", () => {
    vi.stubGlobal("visualViewport", { scale: 2 });
    down(1, 300, 400);
    move(1, 100, 400);
    up(1, 100, 400);
    vi.advanceTimersByTime(500);
    expect(track.style.transform).toBe("");
    expect(go).not.toHaveBeenCalled();
    expect(onTap).not.toHaveBeenCalled();
    expect(wheel(-100).defaultPrevented).toBe(false);
  });
});
