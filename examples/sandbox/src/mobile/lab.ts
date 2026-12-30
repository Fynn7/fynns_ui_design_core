/**
 * Test fixture, not part of the demo. e2e specs inject it into `?demo=mobile`
 * to mount an arrangement of primitives the demo has no reason to show:
 * `await page.addScriptTag({ type: "module", url: "/src/mobile/lab.ts" })`.
 * The demo is hidden; its `<html>` switches and styles stay in effect.
 */
import { createElement, StrictMode, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import * as ui from "@fynns/ui";

export type Lab = {
  h: typeof createElement;
  useState: typeof useState;
  StrictMode: typeof StrictMode;
  ui: typeof ui;
  mount(node: ReactNode): void;
};

const host = document.createElement("div");
host.id = "lab";
host.style.cssText =
  "position:fixed;inset:0;overflow:auto;display:flex;flex-direction:column;gap:12px;background:var(--fynns-color-app-bg)";
document.getElementById("root")!.style.display = "none";
document.body.append(host);
const root = createRoot(host);

(window as unknown as { fynnsLab: Lab }).fynnsLab = {
  h: createElement,
  useState,
  StrictMode,
  ui,
  mount(node) {
    flushSync(() => root.render(node));
  },
};
