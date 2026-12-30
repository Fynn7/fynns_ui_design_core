import { act, createElement, Profiler, useEffect, useLayoutEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatActivity, ChatActivityStep } from "./ChatActivity";
import type { ChatActivityStepStatus } from "./chatActivityPolicy";

type Step = { id: string; status: ChatActivityStepStatus };

let root: Root;
let host: HTMLElement;

const tree = (steps: Step[]) =>
  createElement(
    ChatActivity,
    { label: "Working", streaming: true },
    steps.map((step) =>
      createElement(ChatActivityStep, {
        key: step.id,
        status: step.status,
        label: step.id,
      }),
    ),
  );

function render(steps: Step[]) {
  act(() => root.render(tree(steps)));
}

/** happy-dom runs no CSS animations; report the end of every running entrance. */
function finishEnterAnimations() {
  act(() => {
    for (const step of host.querySelectorAll(".fynns-chat-activity-step--enter")) {
      step.dispatchEvent(
        Object.assign(new Event("animationend", { bubbles: true }), {
          animationName: "fynns-chat-activity-step-enter",
        }),
      );
    }
  });
}

const shellStates = () =>
  Array.from(
    host.querySelectorAll<HTMLElement>(".fynns-chat-activity-step-shell"),
    (shell) => shell.dataset.state,
  );

/** Every `data-state` the shell of step `id` has had, in order, without repeats. */
function recordStates(id: string) {
  const states: string[] = [];
  const note = (state: string | null | undefined) => {
    if (state && states[states.length - 1] !== state) states.push(state);
  };
  const setAttribute = Element.prototype.setAttribute;
  const isTarget = (el: Element) =>
    el.classList.contains("fynns-chat-activity-step-shell") && el.textContent === id;
  // A MutationObserver reports late and can merge writes; watch them directly.
  vi.spyOn(Element.prototype, "setAttribute").mockImplementation(function (
    this: Element,
    name: string,
    value: string,
  ) {
    setAttribute.call(this, name, value);
    if (name === "data-state" && isTarget(this)) note(value);
  });
  const first = () =>
    note(
      Array.from(host.querySelectorAll<HTMLElement>(".fynns-chat-activity-step-shell"))
        .find(isTarget)?.dataset.state,
    );
  first();
  return { states, first };
}

function reduceMotion() {
  const matchMedia = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query) =>
    query.includes("prefers-reduced-motion")
      ? ({ matches: true } as MediaQueryList)
      : matchMedia(query),
  );
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("ChatActivity settle queue", () => {
  it("shows a new step at once when the prior step completed long ago", () => {
    render([{ id: "a", status: "active" }]);
    render([{ id: "a", status: "done" }]);
    act(() => void vi.advanceTimersByTime(10_000));

    render([
      { id: "a", status: "done" },
      { id: "b", status: "active" },
    ]);
    act(() => void vi.advanceTimersByTime(10_000));

    expect(shellStates()).toEqual(["open", "open"]);
  });

  it("queues a new step until a prior step that just completed has settled", () => {
    render([{ id: "a", status: "active" }]);
    act(() => void vi.advanceTimersByTime(10_000));
    render([
      { id: "a", status: "done" },
      { id: "b", status: "active" },
    ]);
    expect(shellStates()).toEqual(["open", "closed"]);

    act(() => void vi.advanceTimersByTime(10_000));
    expect(shellStates()).toEqual(["open", "open"]);
  });

  it("keeps a waiting step closed when the parent re-renders in the same flush", () => {
    // The parent sets state from an effect of the very commit that completed "a".
    function Parent({ steps }: { steps: Step[] }) {
      const [, setSeen] = useState(0);
      useEffect(() => setSeen(steps.length), [steps]);
      return tree(steps);
    }
    const show = (steps: Step[]) => act(() => root.render(createElement(Parent, { steps })));

    show([{ id: "a", status: "active" }]);
    act(() => void vi.advanceTimersByTime(10_000));
    finishEnterAnimations();
    const { states, first } = recordStates("b");
    show([
      { id: "a", status: "done" },
      { id: "b", status: "active" },
    ]);
    first();
    act(() => void vi.advanceTimersByTime(10_000));
    expect(states).toEqual(["closed", "open"]);
  });

  it("reveals a batch of finished steps one by one, each opening once", () => {
    const { states, first } = recordStates("c");
    render(["a", "b", "c"].map((id) => ({ id, status: "done" })));
    first();
    expect(shellStates()).toEqual(["open", "closed", "closed"]);
    for (let elapsed = 0; elapsed < 20_000; elapsed += 50) {
      act(() => void vi.advanceTimersByTime(50));
      finishEnterAnimations();
    }
    expect(states).toEqual(["closed", "open"]);
    expect(shellStates()).toEqual(["open", "open", "open"]);
  });

  it.each<[string, Step[], Step[]]>([
    [
      "a step appended as the prior one completes",
      [{ id: "a", status: "active" }],
      [
        { id: "a", status: "done" },
        { id: "b", status: "active" },
      ],
    ],
    [
      "a batch of finished steps",
      [],
      [
        { id: "a", status: "done" },
        { id: "b", status: "done" },
      ],
    ],
  ])("never queues under reduced motion: %s", (_name, before, after) => {
    reduceMotion();
    render(before);
    const { states, first } = recordStates("b");
    render(after);
    first();
    act(() => void vi.advanceTimersByTime(10_000));
    expect(states).toEqual(["open"]);
    expect(shellStates()).toEqual(["open", "open"]);
  });

  it("releases a waiting step when the prior one turns out not to settle", () => {
    // Reduced motion switches on after the render that predicted a settle.
    let reduced = false;
    const matchMedia = window.matchMedia.bind(window);
    vi.spyOn(window, "matchMedia").mockImplementation((query) =>
      query.includes("prefers-reduced-motion")
        ? ({ matches: reduced } as MediaQueryList)
        : matchMedia(query),
    );
    function Parent({ steps }: { steps: Step[] }) {
      useLayoutEffect(() => {
        reduced = steps.length > 1;
      }, [steps]);
      return tree(steps);
    }
    const show = (steps: Step[]) => act(() => root.render(createElement(Parent, { steps })));
    show([{ id: "a", status: "active" }]);
    finishEnterAnimations();
    show([
      { id: "a", status: "done" },
      { id: "b", status: "active" },
    ]);
    act(() => void vi.advanceTimersByTime(10_000));
    expect(shellStates()).toEqual(["open", "open"]);
  });

  it("settles when two steps share a key", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined); // React's key warning
    let commits = 0;
    const onRender = () => {
      if (++commits > 500) throw new Error("render loop"); // rather than hang
    };
    const show = (steps: Step[]) =>
      act(() =>
        root.render(
          createElement(Profiler, { id: "activity", onRender }, tree(steps)),
        ),
      );
    show([{ id: "k", status: "active" }]);
    finishEnterAnimations();
    show([
      { id: "k", status: "done" },
      { id: "k", status: "active" },
      { id: "last", status: "active" },
    ]);
    act(() => void vi.advanceTimersByTime(10_000));
    finishEnterAnimations();
    expect(shellStates()).toEqual(["open", "open", "open"]);
    commits = 0;
    act(() => void vi.advanceTimersByTime(10_000));
    expect(commits).toBe(0);
  });
});
