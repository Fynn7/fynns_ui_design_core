import { createElement as h, forwardRef, memo, type ComponentType, type ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as ui from "../index";
import {
  actionsAreIcons,
  leadingIsGlyph,
  trailingIsPinnedInspectorEnd,
  trailingIsRowAction,
} from "./catalogRowGeometry";
import { isChatStackBlock, isChatStreamOpaqueHost } from "./chatBlockHost";
import { chatVisibleTextLength } from "./chatMessageCollapse";

const exported = ui as unknown as Record<string, unknown>;
/** Props are irrelevant: nothing here renders, the rules only read the element. */
const el = (type: unknown, props: Record<string, unknown> = {}, ...children: unknown[]) =>
  h(type as ComponentType<Record<string, unknown>>, props, ...(children as ReactElement[]));

const isForwardRef = (value: unknown): value is { render: { name: string } } =>
  typeof value === "object" && value !== null && "render" in value;

/**
 * What a production build does: function declarations are renamed to a letter,
 * and the name of `forwardRef(function Button …)` is dropped altogether.
 */
function minifyLibrary(): () => void {
  const undo: (() => void)[] = [];
  const rename = (fn: object, name: string) => {
    const old = Object.getOwnPropertyDescriptor(fn, "name");
    Object.defineProperty(fn, "name", { value: name, configurable: true });
    undo.push(() => {
      if (old) Object.defineProperty(fn, "name", old);
      else delete (fn as { name?: string }).name;
    });
  };
  for (const value of Object.values(exported)) {
    if (typeof value === "function") rename(value, "t");
    else if (isForwardRef(value)) rename(value.render, "");
  }
  return () => undo.forEach((restore) => restore());
}

describe.each([
  ["development names", false],
  ["minified names", true],
])("element rules with %s", (_, minified) => {
  let restore = () => {};
  beforeEach(() => {
    if (minified) restore = minifyLibrary();
  });
  afterEach(() => {
    restore();
    restore = () => {};
  });

  it("keeps every library icon inside the row", () => {
    const icons = Object.keys(exported).filter(
      (key) => key.endsWith("Icon") && typeof exported[key] === "function",
    );
    expect(icons.length).toBeGreaterThan(40);
    const wrong = icons.filter(
      (key) =>
        trailingIsRowAction(el(exported[key])) || !leadingIsGlyph(el(exported[key])),
    );
    expect(wrong).toEqual([]);
  });

  it("moves library controls outside the row and pins the labelled ones", () => {
    const icon = el(ui.ChevronRightIcon);
    const button = el(ui.Button, {}, "Open");
    const cases: [string, ReactElement, boolean, boolean][] = [
      // name, element, row action, pinned end
      // Never pinned by name, even before: a bundler calls it `Button2`.
      ["Button", button, true, false],
      ["IconButton", el(ui.IconButton, {}, icon), true, false],
      ["SplitButton", el(ui.SplitButton, {}), true, true],
      ["Select", el(ui.Select, {}), true, true],
      ["Fab", el(ui.Fab, {}, icon), true, false],
      ["Switch", el(ui.Switch, {}), true, false],
      ["Input", el(ui.Input, {}), true, false],
      ["Tooltip around Button", el(ui.Tooltip, {}, button), true, false],
      ["cluster with Select", el("div", { className: "fynns-control-cluster" }, el(ui.Select, {})), true, true],
    ];
    for (const [name, element, action, pinned] of cases) {
      expect([name, trailingIsRowAction(element), trailingIsPinnedInspectorEnd(element)]).toEqual([
        name,
        action,
        pinned,
      ]);
    }
    expect(actionsAreIcons(el(ui.IconButton, {}, icon))).toBe(true);
    expect(actionsAreIcons(button)).toBe(false);
  });

  it("recognizes the chat block hosts", () => {
    const hosts = [
      "CodeBlock",
      "ChatReveal",
      "BusyRegion",
      "Surface",
      "Table",
      "Carousel",
      "EmptyState",
      "ChatCitations",
      "LinearProgress",
      "CircularProgress",
    ];
    for (const name of hosts) {
      const element = el(exported[name]);
      expect([name, isChatStackBlock(element), isChatStreamOpaqueHost(element)]).toEqual([
        name,
        true,
        true,
      ]);
    }
    const markdown = el(ui.ChatMarkdown, { source: "" });
    expect(isChatStackBlock(markdown)).toBe(true);
    expect(isChatStreamOpaqueHost(markdown)).toBe(false);
  });

  it("counts the visible text of code and markdown", () => {
    expect(chatVisibleTextLength(el(ui.CodeBlock, { code: "abcd" }))).toBe(4);
    expect(chatVisibleTextLength(el(ui.ChatMarkdown, { source: "**ab**" }))).toBe(2);
  });

  it("marks every forwardRef component, whose name a build drops", () => {
    const unmarked = Object.entries(exported)
      .filter(([, value]) => isForwardRef(value))
      .filter(([key, value]) => (value as { fynnsName?: string }).fynnsName !== key)
      .map(([key]) => key);
    expect(unmarked).toEqual([]);
  });
});

describe("consumer components", () => {
  const nameless = () => {
    const fn = () => null;
    Object.defineProperty(fn, "name", { value: "" });
    return fn;
  };

  it("reads displayName on functions, forwardRef and memo", () => {
    const glyph = () => Object.assign(nameless(), { displayName: "StarIcon" });
    const forwarded = Object.assign(forwardRef(nameless()), { displayName: "StarIcon" });
    const memoized = Object.assign(memo(nameless()), { displayName: "StarIcon" });
    for (const type of [glyph(), forwarded, memoized]) {
      expect(trailingIsRowAction(el(type))).toBe(false);
      expect(leadingIsGlyph(el(type))).toBe(true);
    }
  });

  it("still pins a consumer's own component called Button", () => {
    function Button() {
      return null;
    }
    expect(trailingIsPinnedInspectorEnd(el(Button))).toBe(true);
  });

  it("keeps an unknown component without a name outside the row", () => {
    expect(trailingIsRowAction(el(nameless()))).toBe(true);
    function t() {
      return null;
    }
    expect(trailingIsRowAction(el(t))).toBe(true);
  });
});
