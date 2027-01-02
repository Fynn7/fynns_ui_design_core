import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Tooltip } from "./Tooltip";
import { resetTooltipWarmthForTests } from "./tooltipWarmth";

let root: Root;
let host: HTMLDivElement;
let created = 0;
let disconnected = 0;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  resetTooltipWarmthForTests();
  created = 0;
  disconnected = 0;
  const Native = MutationObserver;
  vi.stubGlobal(
    "MutationObserver",
    class extends Native {
      constructor(callback: MutationCallback) {
        super(callback);
        created += 1;
      }
      disconnect() {
        disconnected += 1;
        super.disconnect();
      }
    },
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  resetTooltipWarmthForTests();
});

function render(label: string, wrapper: Record<string, string> = {}) {
  const tip = createElement(Tooltip, { content: "Tip", children: label });
  act(() => root.render(createElement("button", wrapper, tip)));
}

const flush = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));

it("keeps one popup observer across re-renders and drops it on unmount", () => {
  render("One");
  render("Two");
  render("Three");
  expect(created).toBe(1);
  expect(disconnected).toBe(0);
  act(() => root.render(null));
  expect(disconnected).toBe(1);
});

it("moves the observer when an ancestor becomes the popup trigger", async () => {
  render("One");
  render("Two", { "aria-haspopup": "menu", "aria-expanded": "false" });
  expect(created).toBe(2);
  expect(disconnected).toBe(1);

  act(() => host.querySelector<HTMLElement>(".fynns-tooltip-trigger")!.dispatchEvent(
    new FocusEvent("focusin", { bubbles: true }),
  ));
  expect(document.querySelector('[role="tooltip"]')).not.toBeNull();
  host.querySelector("button")!.setAttribute("aria-expanded", "true");
  await flush();
  expect(document.querySelector('[role="tooltip"]')).toBeNull();
});
