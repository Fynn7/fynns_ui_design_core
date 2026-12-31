import { act, createElement, StrictMode, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "./Dialog";
import { ImageViewer, type ImageViewerProps } from "./ImageViewer";

const IMAGES = [
  { src: "one.png", alt: "One", caption: "First" },
  { src: "two.png", alt: "Two" },
  { src: "three.png", alt: "Three" },
  { src: "four.png", alt: "Four" },
];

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

function render(props: Partial<ImageViewerProps> = {}, strict = false) {
  const onIndexChange = vi.fn();
  const onOpenChange = vi.fn();
  const viewer = createElement(ImageViewer, {
    layout: "fullscreen",
    images: IMAGES,
    index: 0,
    onIndexChange,
    open: true,
    onOpenChange,
    ...props,
  });
  act(() => root.render(strict ? createElement(StrictMode, null, viewer) : viewer));
  return { onIndexChange, onOpenChange };
}

const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const el = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const button = (name: string) => el(`button[aria-label="${name}"]`) as HTMLButtonElement;
const active = () => el("[data-viewer-active]");

function press(key: string, init: KeyboardEventInit = {}, target: EventTarget = window) {
  act(() => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
  });
}

describe('ImageViewer layout="fullscreen"', () => {
  it("is a fullscreen frame named by its position", () => {
    render();
    const panel = el(".fynns-dialog-panel");
    expect(panel.className).toContain("fynns-dialog--fullscreen");
    expect(panel.className).toContain("fynns-image-viewer--fullscreen");
    const title = document.getElementById(panel.getAttribute("aria-labelledby")!)!;
    expect(title.textContent).toBe("1 / 4");
    expect(el(".fynns-image-viewer-counter").textContent).toBe("1 / 4");
    expect(el("[aria-live]").textContent).toBe("1 / 4");
  });

  it("reads the position to a screen reader without saying it a third time", () => {
    render();
    expect(el(".fynns-image-viewer-counter").getAttribute("aria-hidden")).toBe("true");
    // The dialog's name and the live region that announces page turns.
    const spoken = el(".fynns-image-viewer-full").cloneNode(true) as HTMLElement;
    spoken.querySelectorAll("[aria-hidden]").forEach((hidden) => hidden.remove());
    expect(spoken.textContent!.split("1 / 4")).toHaveLength(3);
  });

  it("shows an own title and keeps a host class", () => {
    render({ title: "Frames", className: "host-class", index: 9 });
    expect(el(".fynns-image-viewer-full-title").textContent).toBe("Frames");
    expect(el(".fynns-image-viewer-counter").textContent).toBe("4 / 4");
    expect(el(".fynns-dialog-panel").className).toContain("host-class");
  });

  it("mounts the current page and its neighbours, hidden from screen readers", () => {
    render({ index: 1 });
    expect(all("img").map((img) => img.getAttribute("alt"))).toEqual(["One", "Two", "Three"]);
    expect(all("[data-offset]").map((slide) => slide.getAttribute("aria-hidden"))).toEqual([
      "true",
      null,
      "true",
    ]);
    expect(active().querySelector("img")!.alt).toBe("Two");
  });

  it("asks for neighbouring pages from the buttons and the arrow keys", () => {
    const { onIndexChange } = render({ index: 1 }, true);
    act(() => button("Next image").click());
    act(() => button("Previous image").click());
    press("ArrowRight");
    press("ArrowLeft");
    expect(onIndexChange.mock.calls).toEqual([[2], [0], [2], [0]]);
  });

  it("marks the pager at an end as disabled and leaves it focusable", () => {
    const { onIndexChange } = render({ index: 3 });
    const next = button("Next image");
    expect(next.getAttribute("aria-disabled")).toBe("true");
    // Not `disabled`: the browser would take its focus away.
    expect(next.disabled).toBe(false);
    expect(button("Previous image").hasAttribute("aria-disabled")).toBe(false);
    act(() => next.click());
    expect(onIndexChange).not.toHaveBeenCalled();
  });

  it("keeps focus on the pager when it reaches the end", () => {
    const requested: number[] = [];
    function Owner() {
      const [index, setIndex] = useState(2);
      return createElement(ImageViewer, {
        layout: "fullscreen",
        images: IMAGES,
        index,
        onIndexChange: (next) => {
          requested.push(next);
          setIndex(next);
        },
        open: true,
        onOpenChange: () => undefined,
      });
    }
    act(() => root.render(createElement(Owner)));
    const next = button("Next image");
    act(() => next.focus());
    act(() => next.click());
    act(() => next.click());
    expect(requested).toEqual([3]);
    expect(document.activeElement).toBe(next);
  });

  it("has no pager for a single image", () => {
    const { onIndexChange } = render({ images: [IMAGES[1]] });
    expect(all("button[aria-label$='image']")).toEqual([]);
    expect(el(".fynns-image-viewer-full-bottom")).toBeNull();
    press("ArrowRight");
    expect(onIndexChange).not.toHaveBeenCalled();
  });

  it.each([[""], ["  "], [false], [[]]])("draws no card for the caption %j", (caption) => {
    render({ images: [{ src: "one.png", alt: "One", caption }] });
    expect(el(".fynns-image-viewer-full-bottom")).toBeNull();
    render({ images: [{ src: "one.png", alt: "One", caption }, IMAGES[1]] });
    expect(el(".fynns-image-viewer-full-bottom")).not.toBeNull();
    expect(el(".fynns-image-viewer-full-card")).toBeNull();
  });

  it("keeps a caption of zero", () => {
    render({ images: [{ src: "one.png", alt: "One", caption: 0 }] });
    expect(el(".fynns-image-viewer-full-caption").textContent).toBe("0");
  });

  it("shows the empty label with no images", () => {
    render({ images: [], emptyLabel: "Nothing here" });
    expect(el(".fynns-image-viewer-empty").textContent).toBe("Nothing here");
    expect(el(".fynns-image-viewer-full-stage")).toBeNull();
    expect(button("Close")).not.toBeNull();
  });

  it("starts a stage when images arrive later", () => {
    const { onIndexChange } = render({ images: [] });
    act(() =>
      root.render(
        createElement(ImageViewer, {
          layout: "fullscreen",
          images: IMAGES,
          index: 0,
          onIndexChange,
          open: true,
          onOpenChange: () => undefined,
        }),
      ),
    );
    expect(el(".fynns-image-viewer-full-stage")).not.toBeNull();
  });

  it("holds a placeholder until the picture loads", () => {
    render({ loadingLabel: "Fetching" });
    expect(active().dataset.status).toBe("loading");
    expect(active().querySelector('[role="status"]')!.getAttribute("aria-label")).toBe("Fetching");
    // Neighbours stay quiet.
    expect(all('[role="status"]')).toHaveLength(1);
    act(() => void active().querySelector("img")!.dispatchEvent(new Event("load")));
    expect(active().dataset.status).toBe("loaded");
    expect(active().querySelector(".fynns-loading-skeleton")).toBeNull();
  });

  it("says when a picture fails and tries again on return", () => {
    const show = (index: number) => render({ index });
    show(0);
    act(() => void active().querySelector("img")!.dispatchEvent(new Event("error")));
    expect(active().dataset.status).toBe("error");
    expect(active().textContent).toBe("No image");
    expect(active().querySelector("img")).toBeNull();
    show(1);
    show(0);
    expect(active().dataset.status).toBe("loading");
    expect(active().querySelector("img")!.getAttribute("src")).toBe("one.png");
  });

  it("starts loading afresh when the picture in place changes", () => {
    render();
    act(() => void active().querySelector("img")!.dispatchEvent(new Event("load")));
    render({ images: [{ src: "other.png", alt: "Other" }, ...IMAGES.slice(1)] });
    expect(active().dataset.status).toBe("loading");
  });

  it("closes from its button and with Escape", () => {
    const { onOpenChange } = render();
    act(() => button("Close").click());
    press("Escape", {}, el(".fynns-dialog-panel"));
    expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
  });

  it("leaves keys to shortcuts, fields and a dialog on top", () => {
    const onIndexChange = vi.fn();
    const show = (confirm: boolean) =>
      act(() =>
        root.render([
          createElement(ImageViewer, {
            key: "viewer",
            layout: "fullscreen",
            images: IMAGES,
            index: 1,
            onIndexChange,
            open: true,
            onOpenChange: () => undefined,
            title: createElement("input", { id: "note" }),
          }),
          createElement(ConfirmDialog, {
            key: "confirm",
            open: confirm,
            onOpenChange: () => undefined,
            title: "Remove?",
            onConfirm: () => undefined,
          }),
        ]),
      );
    show(true);
    press("ArrowRight");
    show(false);
    press("ArrowRight", {}, document.getElementById("note")!);
    for (const modifier of ["altKey", "ctrlKey", "metaKey", "shiftKey"]) {
      press("ArrowRight", { [modifier]: true });
    }
    expect(onIndexChange).not.toHaveBeenCalled();
    press("ArrowRight");
    expect(onIndexChange).toHaveBeenCalledExactlyOnceWith(2);
  });

  it("locks the page behind it and releases it", async () => {
    vi.useFakeTimers();
    try {
      render();
      await act(() => vi.advanceTimersByTimeAsync(50));
      expect(document.body.style.overflow).toBe("hidden");
      render({ open: false });
      await act(() => vi.advanceTimersByTimeAsync(400));
      expect(el(".fynns-dialog-panel")).toBeNull();
      expect(document.body.style.overflow).toBe("");
    } finally {
      vi.useRealTimers();
    }
  });
});
