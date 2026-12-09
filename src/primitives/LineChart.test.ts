import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { LineChart } from "./LineChart";

const SERIES = [
  {
    id: "a",
    label: "run-a",
    points: [
      { x: 0, y: 120 },
      { x: 1, y: 80 },
      { x: 2, y: 30 },
    ],
  },
  {
    id: "b",
    label: "run-b",
    points: [
      { x: 0, y: 150 },
      { x: 1, y: null },
      { x: 2, y: 20 },
    ],
  },
];

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0,
    y: 0,
    width: 720,
    height: 240,
    top: 0,
    left: 0,
    right: 720,
    bottom: 240,
    toJSON: () => ({}),
  } as DOMRect);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

function render(props: Record<string, unknown> = {}) {
  act(() =>
    root.render(
      createElement(LineChart, {
        ariaLabel: "Angle chart",
        series: SERIES,
        referenceLines: [{ y: 30, label: "Threshold", tone: "danger" }],
        xTicks: [0, 1, 2],
        yTicks: [0, 30, 180],
        yDomain: [0, 180],
        ...props,
      }),
    ),
  );
}

describe("LineChart", () => {
  it("draws only finite points and shows the reference line", () => {
    render();
    expect(host.querySelectorAll(".fynns-line-chart-point")).toHaveLength(5);
    expect(host.querySelector(".fynns-line-chart-ref-label")?.textContent).toBe("Threshold");
    expect(host.querySelector("svg")?.getAttribute("aria-label")).toBe("Angle chart");
  });

  it("opens the caller-owned tooltip from the keyboard", () => {
    render({
      tooltip: ({ x, entries }: { x: number; entries: { series: { id: string }; point: { y: number | null } }[] }) =>
        createElement(
          "div",
          { className: "test-tooltip" },
          `x=${x};`,
          entries
            .map(({ series, point }) => `${series.id}:${point.y === null ? "n/a" : point.y}`)
            .join(","),
        ),
    });
    const svg = host.querySelector("svg")!;
    act(() => {
      svg.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" }));
    });
    expect(host.querySelector(".test-tooltip")?.textContent).toBe("x=0;a:120,b:150");
  });

  it("renders an empty state when no series has values", () => {
    render({ series: [{ id: "empty", label: "empty", points: [] }], emptyLabel: "No angle" });
    expect(host.querySelector(".fynns-line-chart-empty")?.textContent).toBe("No angle");
  });

  it("exposes a clickable legend when a handler is provided", () => {
    const onSeriesClick = vi.fn();
    render({ onSeriesClick });
    const buttons = host.querySelectorAll(".fynns-chart-legend button");
    expect(buttons).toHaveLength(2);
    act(() => {
      (buttons[1] as HTMLButtonElement).click();
    });
    expect(onSeriesClick).toHaveBeenCalledWith("b");
  });
});
