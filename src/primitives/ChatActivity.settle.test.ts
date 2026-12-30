import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatActivity, ChatActivityStep } from "./ChatActivity";
import type { ChatActivityStepStatus } from "./chatActivityPolicy";

type Step = { id: string; status: ChatActivityStepStatus };

let root: Root;
let host: HTMLElement;

function render(steps: Step[]) {
  act(() => {
    root.render(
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
      ),
    );
  });
}

const shellStates = () =>
  Array.from(
    host.querySelectorAll<HTMLElement>(".fynns-chat-activity-step-shell"),
    (shell) => shell.dataset.state,
  );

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
});
