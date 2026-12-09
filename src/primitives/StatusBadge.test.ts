import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { StatusBadge } from "./StatusBadge";
import { StatTile } from "./StatTile";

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

describe("StatusBadge", () => {
  it("renders static text with a semantic tone", () => {
    act(() => root.render(createElement(StatusBadge, { tone: "success" }, "Pass")));
    const badge = host.querySelector(".fynns-status-badge");
    expect(badge?.tagName).toBe("SPAN");
    expect(badge?.textContent).toBe("Pass");
    expect(badge?.className).toContain("fynns-status-badge--success");
    expect(host.querySelector("button")).toBeNull();
  });

  it("defaults to neutral", () => {
    act(() => root.render(createElement(StatusBadge, null, "Unscored")));
    expect(host.querySelector(".fynns-status-badge")?.className).toContain(
      "fynns-status-badge--neutral",
    );
  });
});

describe("StatTile", () => {
  it("renders label, value and detail", () => {
    act(() =>
      root.render(
        createElement(StatTile, {
          label: "Main metric",
          value: "60%",
          detail: "18 / 30",
        }),
      ),
    );
    expect(host.querySelector(".fynns-stat-tile-label")?.textContent).toBe("Main metric");
    expect(host.querySelector(".fynns-stat-tile-value")?.textContent).toBe("60%");
    expect(host.querySelector(".fynns-stat-tile-detail")?.textContent).toBe("18 / 30");
  });

  it("applies the tone class to the value", () => {
    act(() =>
      root.render(
        createElement(StatTile, { label: "Failures", value: "12", tone: "danger" }),
      ),
    );
    expect(host.querySelector(".fynns-stat-tile")?.className).toContain(
      "fynns-stat-tile--danger",
    );
    expect(host.querySelector(".fynns-stat-tile-detail")).toBeNull();
  });
});
