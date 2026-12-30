import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ConfirmDialog } from "./Dialog";
import { ImageViewer } from "./ImageViewer";

const IMAGES = [
  { src: "one.png", alt: "One", caption: "First" },
  { src: "two.png", alt: "Two", caption: "Second" },
];

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function render(props: Partial<Parameters<typeof ImageViewer>[0]> = {}) {
  const onIndexChange = vi.fn();
  const onOpenChange = vi.fn();
  act(() =>
    root.render(
      createElement(ImageViewer, {
        images: IMAGES,
        index: 0,
        onIndexChange,
        open: true,
        onOpenChange,
        ...props,
      }),
    ),
  );
  return { onIndexChange, onOpenChange };
}

describe("ImageViewer", () => {
  it("renders the active image and counter in a dialog", () => {
    render();
    expect(document.querySelector(".fynns-dialog-panel")).not.toBeNull();
    expect(document.querySelector("img")?.getAttribute("alt")).toBe("One");
    expect(document.querySelector(".fynns-image-viewer-counter")?.textContent).toBe("1 / 2");
  });

  it("moves forward and backward with the arrow keys", () => {
    const { onIndexChange } = render();
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    });
    expect(onIndexChange).toHaveBeenCalledWith(1);

    onIndexChange.mockClear();
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
    });
    expect(onIndexChange).not.toHaveBeenCalled();
  });

  it("clamps at the final image", () => {
    const { onIndexChange } = render({ index: 1 });
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    });
    expect(onIndexChange).not.toHaveBeenCalled();
  });

  it("leaves arrow keys to fields, shortcuts and handlers that own them", () => {
    const { onIndexChange } = render({
      title: createElement("span", null,
        createElement("input", { key: "i", id: "note" }),
        createElement("div", { key: "d", id: "rich", contentEditable: true, suppressContentEditableWarning: true }),
        createElement("button", {
          key: "b",
          id: "owner",
          onKeyDown: (event: { preventDefault: () => void }) => event.preventDefault(),
        })),
    });
    const press = (target: EventTarget, init: KeyboardEventInit = {}) =>
      act(() => {
        target.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true, ...init }),
        );
      });
    press(document.getElementById("note")!);
    press(document.getElementById("rich")!);
    press(document.getElementById("owner")!);
    for (const modifier of ["altKey", "ctrlKey", "metaKey", "shiftKey"]) {
      press(window, { [modifier]: true });
    }
    expect(onIndexChange).not.toHaveBeenCalled();
    press(window);
    expect(onIndexChange).toHaveBeenCalledExactlyOnceWith(1);
  });

  it("ignores arrow keys while another dialog is on top", () => {
    const onIndexChange = vi.fn();
    const show = (confirm: boolean) =>
      act(() =>
        root.render([
          createElement(ImageViewer, {
            key: "viewer",
            images: IMAGES,
            index: 0,
            onIndexChange,
            open: true,
            onOpenChange: () => undefined,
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
    const press = () =>
      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", cancelable: true }));
      });
    show(true);
    press();
    expect(onIndexChange).not.toHaveBeenCalled();
    show(false);
    press();
    expect(onIndexChange).toHaveBeenCalledExactlyOnceWith(1);
  });

  it("closes on Escape through the dialog frame", () => {
    const { onOpenChange } = render();
    const panel = document.querySelector(".fynns-dialog-panel")!;
    act(() => {
      panel.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }));
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("renders the empty state for zero images", () => {
    render({ images: [], index: 0 });
    expect(document.querySelector(".fynns-image-viewer-empty")).not.toBeNull();
  });
});
