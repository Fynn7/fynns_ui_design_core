import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ClippedNavShell, type ClippedNavShellNavMode } from "./ClippedNavShell";

let root: Root;
let host: HTMLDivElement;
let width = 0;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  width = 1200;
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => width);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const frame = () => act(async () => void (await new Promise((r) => requestAnimationFrame(r))));

it.each(["the frames after opening", "a content change"])(
  "reports a crowded drawer once, seen in %s",
  async (source) => {
    const onNavCrowded = vi.fn();
    function Shell({ content }: { content: string }) {
      const [navMode, setNavMode] = useState<ClippedNavShellNavMode>("drawer");
      return createElement(ClippedNavShell, {
        navMode,
        topBar: null,
        nav: null,
        onNavCrowded: () => {
          onNavCrowded(navMode);
          setNavMode("rail");
        },
        children: createElement("div", { key: content }),
      });
    }
    const show = (content: string) =>
      act(async () => root.render(createElement(Shell, { content })));
    act(() => root.render(createElement(Shell, { content: "a" })));
    if (source === "a content change") {
      for (let i = 0; i < 4; i++) await frame();
      width = 200;
      await show("b");
      await show("c");
    }
    width = 200;
    for (let i = 0; i < 4; i++) await frame();
    expect(onNavCrowded.mock.calls).toEqual([["drawer"]]);
  },
);
