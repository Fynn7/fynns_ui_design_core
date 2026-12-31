import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startContainerRuntime, type ContainerQuery } from "./containerRuntime";

const QUERIES: ContainerQuery[] = [
  ["narrow", "card", "max", 20, "rem"],
  ["any", "", "max", 30, "rem"],
  ["other", "list", "max", 20, "rem"],
];

/** The test DOM has no layout: the width comes from `data-width`. */
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
    return Number(this.dataset.width ?? 0);
  });
  vi.spyOn(Element.prototype, "getClientRects").mockImplementation(function (this: Element) {
    return ((this as HTMLElement).dataset.width ? [{}] : []) as unknown as DOMRectList;
  });
});

let report: (targets: Element[]) => void = () => {};
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: ResizeObserverCallback) {
        report = (targets) => callback(targets.map((target) => ({ target }) as ResizeObserverEntry), this as never);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

let stop = () => {};
afterEach(() => {
  stop();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.textContent = "";
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));
const card = () => document.querySelector<HTMLElement>(".card")!;

describe("container queries without the engine", () => {
  it("answers a container that appears, for its name and for unnamed queries", async () => {
    stop = startContainerRuntime([[".card", "card"]], QUERIES);
    document.body.innerHTML = '<div class="card" data-width="300"></div>';
    await settle();
    expect(card().getAttribute("data-fynns-cq")).toBe("narrow any");
  });

  it("answers again on a resize, a frame later", async () => {
    document.body.innerHTML = '<div class="card" data-width="300"></div>';
    stop = startContainerRuntime([[".card", "card"]], QUERIES);
    card().dataset.width = "400";
    report([card()]);
    await settle();
    expect(card().getAttribute("data-fynns-cq")).toBe("!narrow any");
  });

  it("forgets an element that is no longer a container, and cleans up when stopped", async () => {
    document.body.innerHTML = '<div class="card" data-width="300"></div><div class="card" data-width="600"></div>';
    stop = startContainerRuntime([[".card", "card"]], QUERIES);
    const [first, second] = document.querySelectorAll(".card");
    expect(second.getAttribute("data-fynns-cq")).toBe("!narrow !any");
    first.className = "";
    await settle();
    expect(first.hasAttribute("data-fynns-cq")).toBe(false);
    stop();
    expect(second.hasAttribute("data-fynns-cq")).toBe(false);
  });

  it("leaves a container without a box unanswered until it has one", async () => {
    document.body.innerHTML = '<div class="card"></div>';
    stop = startContainerRuntime([[".card", "card"]], QUERIES);
    expect(card().hasAttribute("data-fynns-cq")).toBe(false);
    card().dataset.width = "200";
    report([card()]);
    await settle();
    expect(card().getAttribute("data-fynns-cq")).toBe("narrow any");
  });
});
