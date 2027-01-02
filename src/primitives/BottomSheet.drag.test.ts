import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BottomSheet, type BottomSheetProps } from "./BottomSheet";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const settle = () =>
  act(async () => void (await new Promise((resolve) => setTimeout(resolve, 100))));

async function sheet(props: Partial<BottomSheetProps> = {}) {
  const onClose = props.onClose ?? vi.fn();
  act(() =>
    root.render(
      createElement(BottomSheet, {
        open: true,
        title: "Parcel",
        dragToDismiss: true,
        children: createElement("p", null, "body"),
        ...props,
        onClose,
      }),
    ),
  );
  await settle();
  const panel = document.querySelector<HTMLElement>(".fynns-dialog-panel--sheet")!;
  Object.defineProperty(panel, "offsetHeight", { configurable: true, value: 400 });
  return { onClose, panel };
}

const el = (selector: string) => document.querySelector<HTMLElement>(selector)!;

/** One pointer event at `y` px and `t` ms. */
function pointer(type: string, y: number, t: number, target: Element, init: PointerEventInit = {}) {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    isPrimary: true,
    button: 0,
    clientY: y,
    ...init,
  });
  // Offset from zero: React replaces a 0 timeStamp with Date.now().
  Object.defineProperty(event, "timeStamp", { value: 1000 + t });
  act(() => void target.dispatchEvent(event));
}

/** Slow drag from y=100: 10 steps, 100ms apart. */
function slowDrag(target: Element, distance: number) {
  pointer("pointerdown", 100, 0, target);
  for (let i = 1; i <= 10; i++) pointer("pointermove", 100 + (distance * i) / 10, i * 100, target);
  pointer("pointerup", 100 + distance, 1300, target);
}

describe("BottomSheet dragToDismiss", () => {
  it("is off by default: no drag region, no movement", async () => {
    const { panel, onClose } = await sheet({ dragToDismiss: false });
    expect(document.querySelector(".fynns-sheet-drag")).toBeNull();
    slowDrag(el(".fynns-sheet-header"), 300);
    expect(panel.style.transform).toBe("");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("follows the finger down, never up", async () => {
    const { panel } = await sheet();
    const header = el(".fynns-sheet-header");
    pointer("pointerdown", 100, 0, header);
    pointer("pointermove", 160, 50, header);
    expect(panel.style.transform).toBe("translateY(60px)");
    expect(panel.style.transition).toBe("none");
    pointer("pointermove", 40, 100, header);
    expect(panel.style.transform).toBe("");
  });

  it("springs back under 30% and closes past it", async () => {
    const { panel, onClose } = await sheet();
    slowDrag(el(".fynns-sheet-handle"), 80);
    expect(onClose).not.toHaveBeenCalled();
    expect(panel.style.transform).toBe("");
    expect(panel.style.transition).toBe("");
  });

  it("closes past 30% and on a short flick", async () => {
    const { onClose } = await sheet();
    slowDrag(el(".fynns-sheet-title"), 200);
    expect(onClose).toHaveBeenCalledTimes(1);

    const header = el(".fynns-sheet-header");
    pointer("pointerdown", 100, 2000, header);
    pointer("pointermove", 160, 2040, header);
    pointer("pointerup", 160, 2050, header);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("springs back when the close is refused", async () => {
    const { panel } = await sheet({ onClose: () => undefined });
    slowDrag(el(".fynns-sheet-header"), 300);
    expect(panel.style.transform).toBe("");
  });

  it("leaves from the dragged position when the close is accepted", async () => {
    function Controlled() {
      const [open, setOpen] = useState(true);
      return createElement(BottomSheet, {
        open,
        onClose: () => setOpen(false),
        title: "Parcel",
        dragToDismiss: true,
      });
    }
    act(() => root.render(createElement(Controlled)));
    await settle();
    const panel = el(".fynns-dialog-panel--sheet");
    Object.defineProperty(panel, "offsetHeight", { configurable: true, value: 400 });
    slowDrag(el(".fynns-sheet-header"), 200);
    expect(panel.style.transform).toBe("translateY(100%)");
    expect(panel.getAttribute("data-state")).toBe("closing");
  });

  it("ignores a second finger and buttons in the header", async () => {
    const { panel, onClose } = await sheet({ showCloseButton: true });
    const header = el(".fynns-sheet-header");
    slowDrag(el(".fynns-sheet-close"), 300);
    expect(panel.style.transform).toBe("");

    pointer("pointerdown", 100, 0, header);
    pointer("pointerdown", 100, 10, header, { pointerId: 2, isPrimary: false });
    pointer("pointermove", 400, 20, header, { pointerId: 2, isPrimary: false });
    expect(panel.style.transform).toBe("");
    pointer("pointerup", 400, 30, header, { pointerId: 2, isPrimary: false });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not start from the body", async () => {
    const { panel } = await sheet();
    slowDrag(el(".fynns-sheet-body p"), 300);
    expect(panel.style.transform).toBe("");
  });

  it.each(["pointercancel", "lostpointercapture"])("springs back on %s", async (type) => {
    const { panel, onClose } = await sheet();
    const header = el(".fynns-sheet-header");
    pointer("pointerdown", 100, 0, header);
    pointer("pointermove", 400, 50, header);
    pointer(type, 400, 60, header);
    expect(panel.style.transform).toBe("");
    pointer("pointerup", 400, 70, header);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("keeps the drag when a child loses its implicit touch capture", async () => {
    const { panel } = await sheet();
    const title = el(".fynns-sheet-title");
    pointer("pointerdown", 100, 0, title);
    pointer("lostpointercapture", 100, 5, title);
    pointer("pointermove", 180, 50, title);
    expect(panel.style.transform).toBe("translateY(80px)");
  });

  it("lets go when dragToDismiss turns off mid-drag, and drags again when back on", async () => {
    const onClose = vi.fn();
    const { panel } = await sheet({ onClose });
    const header = el(".fynns-sheet-header");
    pointer("pointerdown", 100, 0, header);
    pointer("pointermove", 180, 50, header);
    await sheet({ onClose, dragToDismiss: false });
    expect(panel.style.transform).toBe("");
    expect(panel.style.transition).toBe("");
    pointer("pointermove", 300, 60, header);
    pointer("pointerup", 400, 70, header);
    expect(panel.style.transform).toBe("");
    expect(onClose).not.toHaveBeenCalled();

    await sheet({ onClose });
    slowDrag(el(".fynns-sheet-handle"), 200);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["title", ".fynns-sheet-title", { title: undefined }],
    ["description", ".fynns-sheet-description", { description: undefined }],
    ["handle", ".fynns-sheet-handle", { showHandle: false }],
  ])("finishes a drag whose %s is removed under the finger", async (_name, selector, removal) => {
    const onClose = vi.fn();
    const { panel } = await sheet({ onClose, description: "To the front desk" });
    const region = el(selector);
    pointer("pointerdown", 100, 0, region);
    pointer("pointermove", 140, 100, region);
    await sheet({ onClose, description: "To the front desk", ...removal });
    expect(region.isConnected).toBe(false);
    // With its target gone, the browser sends the rest of the gesture elsewhere.
    pointer("pointermove", 180, 200, panel);
    expect(panel.style.transform).toBe("translateY(80px)");
    pointer("pointerup", 180, 900, document.body);
    expect(panel.style.transform).toBe("");
    expect(onClose).not.toHaveBeenCalled();

    await sheet({ onClose, description: "To the front desk" });
    slowDrag(el(".fynns-sheet-handle"), 200);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["onPointerMove", ["onPointerMove"]],
    ["onPointerUp", ["onPointerUp"]],
    ["both", ["onPointerMove", "onPointerUp"]],
    ["onPointerCancel", ["onPointerCancel"]],
  ])("is not cut off by an ancestor stopping %s", async (name, handlers) => {
    const onClose = vi.fn();
    const stop = (event: { stopPropagation(): void }) => event.stopPropagation();
    act(() =>
      root.render(
        createElement(
          "div",
          Object.fromEntries(handlers.map((handler) => [handler, stop])),
          createElement(BottomSheet, { open: true, onClose, title: "Parcel", dragToDismiss: true }),
        ),
      ),
    );
    await settle();
    const panel = el(".fynns-dialog-panel--sheet");
    Object.defineProperty(panel, "offsetHeight", { configurable: true, value: 400 });
    const header = el(".fynns-sheet-header");
    pointer("pointerdown", 100, 0, header);
    pointer("pointermove", 300, 100, header);
    expect(panel.style.transform).toBe("translateY(200px)");
    if (name === "onPointerCancel") {
      pointer("pointercancel", 300, 200, header);
      expect(panel.style.transform).toBe("");
      expect(onClose).not.toHaveBeenCalled();
    } else {
      pointer("pointerup", 300, 900, header);
      expect(onClose).toHaveBeenCalledTimes(1);
    }
  });

  it("removes its window listeners when the drag ends or the sheet unmounts", async () => {
    const live = new Set<unknown>();
    const add = window.addEventListener.bind(window);
    const remove = window.removeEventListener.bind(window);
    vi.spyOn(window, "addEventListener").mockImplementation((type, listener, options) => {
      if (type.startsWith("pointer")) live.add(listener);
      add(type, listener, options);
    });
    vi.spyOn(window, "removeEventListener").mockImplementation((type, listener, options) => {
      if (type.startsWith("pointer")) live.delete(listener);
      remove(type, listener, options);
    });
    await sheet();
    slowDrag(el(".fynns-sheet-handle"), 80);
    expect(live.size).toBe(0);
    pointer("pointerdown", 100, 2000, el(".fynns-sheet-handle"));
    expect(live.size).toBeGreaterThan(0);
    act(() => root.render(null));
    expect(live.size).toBe(0);
    vi.restoreAllMocks();
  });
});
