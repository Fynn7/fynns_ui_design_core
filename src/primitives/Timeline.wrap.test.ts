import { act, createElement as h, memo, StrictMode, useState, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IconButton } from "./IconButton";
import { TrashIcon } from "./icons";
import { Timeline, TimelineItem, type TimelineItemProps } from "./Timeline";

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

const render = (node: ReactElement) => act(() => root.render(node));
const all = (selector: string) => [...host.querySelectorAll<HTMLElement>(selector)];
const one = (selector: string) => host.querySelector<HTMLElement>(selector)!;
const item = (key: string, props: Partial<TimelineItemProps> = {}) =>
  h(TimelineItem, { key, headline: key, ...props });

describe("Timeline wrap", () => {
  it("puts the date and label above the headline, in reading order", () => {
    render(
      h(
        Timeline,
        { wrap: true, trailingMetaAlign: "start" },
        item("Depot", {
          status: "current",
          statusLabel: "Now",
          trailingSupportingText: "12 June",
          supportingText: "Being sorted",
          onClick: () => {},
        }),
      ),
    );
    expect(one("ol").getAttribute("data-wrap")).toBe("true");
    expect(one("button").textContent).toBe("12 JuneNowDepotBeing sorted");
    expect(one("li").classList.contains("fynns-timeline-item-host--meta-first")).toBe(true);
    // No trailing column, so `trailingMetaAlign` has nothing to align.
    expect(all(".fynns-timeline-item-trailing, .fynns-timeline-item-trailing-text")).toEqual([]);
  });

  it("mounts no overflow tooltips", () => {
    render(
      h(
        Timeline,
        { wrap: true },
        item("Depot", { supportingText: "Being sorted", trailingSupportingText: "12 June" }),
      ),
    );
    expect(all(".fynns-overflow-tip, .fynns-tooltip-trigger")).toEqual([]);
  });

  it("takes no date line without a date or label", () => {
    render(h(Timeline, { wrap: true }, item("Depot", { status: "done" })));
    expect(all(".fynns-timeline-item-meta")).toEqual([]);
    expect(one("li").classList.contains("fynns-timeline-item-host--meta-first")).toBe(false);
  });

  it("keeps a row action outside the row and leaves a nested timeline unwrapped", () => {
    render(
      h(
        Timeline,
        { wrap: true },
        item("Depot", {
          trailingSupportingText: "12 June",
          trailing: h(IconButton, { "aria-label": "Remove" }, h(TrashIcon)),
          defaultExpanded: true,
          detail: h(Timeline, null, item("Inner", { trailingSupportingText: "13 June" })),
        }),
      ),
    );
    expect(one(".fynns-timeline-item-trailing--end button")).toBeTruthy();
    const inner = one(".fynns-timeline-item-detail ol");
    expect(inner.hasAttribute("data-wrap")).toBe(false);
    expect(inner.querySelector(".fynns-overflow-tip")).toBeTruthy();
    expect(inner.querySelector(".fynns-timeline-item--wrap")).toBeNull();
  });
});

describe("TimelineItem status", () => {
  it("marks the row and sets aria-current only on the current step", () => {
    render(
      h(
        Timeline,
        null,
        item("a", { status: "done" }),
        item("b", { status: "current" }),
        item("c", { status: "upcoming" }),
      ),
    );
    expect(all("li").map((li) => li.getAttribute("data-status"))).toEqual([
      "done",
      "current",
      "upcoming",
    ]);
    expect(all(".fynns-timeline-item").map((row) => row.getAttribute("data-status"))).toEqual([
      "done",
      "current",
      "upcoming",
    ]);
    expect(all("li").map((li) => li.getAttribute("aria-current"))).toEqual([null, "step", null]);
    // Without `wrap` nothing else changes about the list.
    expect(one("ol").hasAttribute("data-wrap")).toBe(false);
  });

  it("reads the state to screen readers unless a label is shown", () => {
    render(
      h(
        Timeline,
        null,
        item("a", { status: "done" }),
        item("b", { status: "current" }),
        item("c", { status: "upcoming" }),
        item("d", { status: "upcoming", statusLabel: "Next" }),
      ),
    );
    expect(all(".fynns-sr-only").map((el) => el.textContent)).toEqual([
      "Done",
      "Current",
      "Upcoming",
    ]);
    expect(all(".fynns-timeline-item-status").map((el) => el.textContent)).toEqual(["Next"]);
  });

  it("draws a check for done and lets `leading` replace the figure", () => {
    render(
      h(
        Timeline,
        null,
        item("a", { status: "done" }),
        item("b", { status: "done", leading: h(TrashIcon) }),
        item("c", { status: "current" }),
      ),
    );
    const [check, glyph, ring] = all(".fynns-timeline-node-status");
    expect(check.querySelector("polyline")?.getAttribute("points")).toBe("20 6 9 17 4 12");
    expect(glyph.classList.contains("fynns-timeline-node-status--glyph")).toBe(true);
    expect(glyph.querySelectorAll("svg")).toHaveLength(1);
    expect(glyph.querySelector("line")).toBeTruthy();
    expect(ring.childElementCount).toBe(0);
    expect(all(".fynns-sr-only")).toHaveLength(3);
    expect(all(".fynns-timeline-node").every((n) => n.getAttribute("aria-hidden") === "true")).toBe(
      true,
    );
  });

  it("treats `leading={false}` as no figure", () => {
    const has = (condition: boolean) => condition && h(TrashIcon);
    render(
      h(
        Timeline,
        null,
        item("a", { status: "done", leading: has(false) }),
        item("b", { status: "current", leading: has(false) }),
        item("c", { status: "upcoming", leading: "" }),
      ),
    );
    const [check, ring, hollow] = all(".fynns-timeline-node-status");
    expect(check.querySelector("polyline")).toBeTruthy();
    expect(all(".fynns-timeline-node-status--glyph")).toEqual([]);
    expect(ring.childElementCount).toBe(0);
    expect(hollow.childNodes).toHaveLength(0);
    // Without `status` the slot is drawn as given, as before.
    render(h(Timeline, null, item("a", { leading: false })));
    expect(one(".fynns-timeline-node-glyph").childElementCount).toBe(0);
  });

  it("marks the row above an upcoming step, and follows changes", () => {
    const marks = () => all("li").map((li) => li.getAttribute("data-next-status"));
    const list = (middle: "current" | "upcoming") =>
      h(
        Timeline,
        null,
        item("a", { status: "done" }),
        item("b", { status: middle }),
        item("c", { status: "upcoming" }),
      );
    render(list("current"));
    expect(marks()).toEqual([null, "upcoming", null]);
    render(list("upcoming"));
    expect(marks()).toEqual(["upcoming", "upcoming", null]);
    render(h(Timeline, null, item("a", { status: "done" }), item("c", { status: "done" })));
    expect(marks()).toEqual([null, null]);
  });

  // Memoized rows do not re-render when a sibling leaves or moves, so the
  // timeline has to redo the marks itself.
  const Step = memo(({ id, status }: { id: string; status: "done" | "current" | "upcoming" }) =>
    h(TimelineItem, { headline: id, status }),
  );
  const steps = (ids: string) =>
    h(
      Timeline,
      null,
      [...ids].map((id) =>
        h(Step, {
          key: id,
          id,
          status: ({ A: "current", B: "upcoming", C: "done", D: "upcoming" } as const)[
            id as "A" | "B" | "C" | "D"
          ],
        }),
      ),
    );
  const marked = () =>
    all("li")
      .filter((li) => li.hasAttribute("data-next-status"))
      .map((li) => li.textContent!.replace(/Done|Current|Upcoming/, ""));

  it("drops the mark when a memoized upcoming row is removed", () => {
    render(steps("ABCD"));
    expect(marked()).toEqual(["A", "C"]);
    render(steps("ACD"));
    expect(marked()).toEqual(["C"]);
  });

  it("moves the marks when memoized rows are reordered", () => {
    render(steps("ACD"));
    render(steps("CDA"));
    expect(marked()).toEqual(["C"]);
    render(steps("CAD"));
    expect(marked()).toEqual(["A"]);
    render(steps("DCA"));
    expect(marked()).toEqual([]);
  });

  // A row's own wrapper can stop rendering it: neither the timeline nor the
  // neighbours render then.
  it.each([false, true])("redoes the marks when a row removes itself (strict: %s)", (strict) => {
    const hide: Record<string, () => void> = {};
    function Own({ id, status }: { id: string; status: "done" | "current" | "upcoming" }) {
      const [shown, setShown] = useState(true);
      hide[id] = () => setShown(false);
      return shown ? h(TimelineItem, { headline: id, status }) : null;
    }
    const Row = memo(Own);
    const timeline = h(
      Timeline,
      null,
      h(Row, { id: "A", status: "current" }),
      h(Row, { id: "B", status: "upcoming" }),
      h(Row, { id: "C", status: "done" }),
      h(Row, { id: "D", status: "done" }),
      h(Row, { id: "E", status: "upcoming" }),
    );
    render(strict ? h(StrictMode, null, timeline) : timeline);
    expect(marked()).toEqual(["A", "D"]);
    act(() => hide.B!());
    expect(marked()).toEqual(["D"]);
    act(() => hide.E!());
    expect(marked()).toEqual([]);
  });

  it.each([
    ["an empty array", []],
    ["an array of blanks", [false, null, "", [undefined, true]]],
    ["spaces", "   "],
    ["a line break", "\n\t"],
  ])("treats %s as no date and no label", (_, blank) => {
    render(
      h(
        Timeline,
        { wrap: true },
        item("a", { status: "done", trailingSupportingText: blank, statusLabel: blank }),
      ),
    );
    expect(all(".fynns-timeline-item-meta, .fynns-timeline-item-status")).toEqual([]);
    expect(one(".fynns-sr-only").textContent).toBe("Done");
  });

  it("keeps a zero and an array with something in it", () => {
    render(
      h(
        Timeline,
        { wrap: true },
        item("a", { trailingSupportingText: 0, statusLabel: [false, "Now"] }),
      ),
    );
    expect(one(".fynns-timeline-item-date").textContent).toBe("0");
    expect(one(".fynns-timeline-item-status").textContent).toBe("Now");
  });

  it.each(["", false, true, null] as const)("treats %j as no date and no label", (blank) => {
    render(
      h(
        Timeline,
        { wrap: true },
        item("a", { status: "done", trailingSupportingText: blank, statusLabel: blank }),
      ),
    );
    expect(all(".fynns-timeline-item-meta, .fynns-timeline-item-status")).toEqual([]);
    expect(one(".fynns-sr-only").textContent).toBe("Done");
    render(h(Timeline, null, item("a", { status: "done", statusLabel: blank })));
    expect(all(".fynns-timeline-item-status")).toEqual([]);
    expect(one(".fynns-sr-only").textContent).toBe("Done");
  });
});
