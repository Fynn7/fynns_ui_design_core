import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImageViewer, type ImageViewerProps } from "./ImageViewer";

/*
 * The default (`layout` unset or "dialog") viewer is a published surface: its
 * DOM was recorded before the full-screen layout existed and must not move.
 */

const IMAGES = [
  { src: "one.png", alt: "One", caption: "First" },
  { src: "two.png", alt: "Two" },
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

/** The portal's markup, one tag per line, with generated ids masked. */
function markup(): string {
  return [...document.body.children]
    .filter((child) => child !== host)
    .map((child) => child.outerHTML)
    .join("")
    .replace(/«[^»]*»|_r_[0-9a-z]+_|:r[0-9a-z]+:/g, "ID")
    .replace(/></g, ">\n<");
}

function render(props: Partial<ImageViewerProps>) {
  act(() =>
    root.render(
      createElement(ImageViewer, {
        images: IMAGES,
        index: 0,
        onIndexChange: () => undefined,
        open: true,
        onOpenChange: () => undefined,
        ...props,
      }),
    ),
  );
}

describe.each([
  ["layout unset", {}],
  ['layout="dialog"', { layout: "dialog" } as Partial<ImageViewerProps>],
])("ImageViewer default DOM (%s)", (_, extra) => {
  it("first image with a caption", () => {
    render(extra);
    expect(markup()).toMatchSnapshot("first");
  });

  it("last image, no caption, own title and labels", () => {
    render({
      ...extra,
      index: 1,
      title: "Frames",
      closeAriaLabel: "Shut",
      previousAriaLabel: "Back",
      nextAriaLabel: "Forward",
      className: "host-class",
    });
    expect(markup()).toMatchSnapshot("last");
  });

  it("no images", () => {
    render({ ...extra, images: [] });
    expect(markup()).toMatchSnapshot("empty");
  });

  it("a broken image", () => {
    render(extra);
    act(() => void document.querySelector("img")!.dispatchEvent(new Event("error")));
    expect(markup()).toMatchSnapshot("broken");
  });
});
