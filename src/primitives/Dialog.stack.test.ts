import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Autocomplete } from "./Autocomplete";
import { ChatComposer } from "./Chat";
import { Dialog } from "./Dialog";
import { NavigationDrawer } from "./NavigationDrawer";
import { LineChart } from "./LineChart";
import { Select } from "./Select";
import { BusyScrim } from "./Busy";
import { DialogFrame } from "./DialogFrame";
import { DropdownMenu, DropdownMenuItem } from "./DropdownMenu";
import { FabMenu, FabMenuItem } from "./FabMenu";
import { SearchBar } from "./SearchBar";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  document.body.style.overflow = "";
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.style.overflow = "";
  vi.unstubAllGlobals();
});

/** Two frames of enter animation, or the 240ms exit. */
const settle = (ms = 100) =>
  act(async () => void (await new Promise((resolve) => setTimeout(resolve, ms))));

const render = async (node: ReactNode) => {
  act(() => root.render(node));
  await settle();
};

const key = (name: string, init: KeyboardEventInit = {}, target?: Element | null) => {
  const event = new KeyboardEvent("keydown", {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  act(() => void (target ?? document.activeElement ?? document.body).dispatchEvent(event));
  return event;
};

const button = (id: string) => createElement("button", { id, key: id }, id);
const el = (id: string) => document.getElementById(id)!;

type LayerProps = { open?: boolean; onOpenChange?: (open: boolean) => void };
const dialog = (name: string, props: LayerProps, ...children: ReactNode[]) =>
  createElement(
    Dialog,
    {
      key: name,
      title: name,
      open: props.open ?? true,
      onOpenChange: props.onOpenChange ?? (() => undefined),
      children: null,
    },
    button(`${name}-first`),
    button(`${name}-last`),
    ...children,
  );

describe("nested dialogs", () => {
  it("keeps Tab inside the inner dialog", async () => {
    await render(dialog("outer", {}, dialog("inner", {})));
    el("inner-first").focus();
    const middle = key("Tab");
    expect(document.activeElement).toBe(el("inner-first"));
    expect(middle.defaultPrevented).toBe(false);

    el("inner-last").focus();
    key("Tab");
    expect(document.activeElement).toBe(el("inner-first"));
    key("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(el("inner-last"));
  });

  it("closes one dialog per Escape, innermost first, and unlocks at the end", async () => {
    const outerChange = vi.fn();
    const innerChange = vi.fn();
    const view = (outer: boolean, inner: boolean) =>
      dialog(
        "outer",
        { open: outer, onOpenChange: outerChange },
        dialog("inner", { open: inner, onOpenChange: innerChange }),
      );
    await render(view(true, false));
    el("outer-last").focus();
    await render(view(true, true));
    expect(document.activeElement).toBe(el("inner-first"));

    key("Escape");
    expect(innerChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(outerChange).not.toHaveBeenCalled();

    await render(view(true, false));
    await settle(300);
    expect(document.body.style.overflow).toBe("hidden");
    expect(document.activeElement).toBe(el("outer-last"));

    key("Escape");
    expect(outerChange).toHaveBeenCalledExactlyOnceWith(false);
    await render(view(false, false));
    await settle(300);
    expect(document.body.style.overflow).toBe("");
  });

  it("treats the inner dialog as topmost when both open in the same commit", async () => {
    const outerChange = vi.fn();
    const innerChange = vi.fn();
    await render(
      dialog("outer", { onOpenChange: outerChange }, dialog("inner", { onOpenChange: innerChange })),
    );
    expect(document.activeElement).toBe(el("inner-first"));
    key("Escape");
    expect(innerChange).toHaveBeenCalledOnce();
    expect(outerChange).not.toHaveBeenCalled();
  });

  it("closes a modal above a non-modal drawer without closing the drawer", async () => {
    const drawerClose = vi.fn();
    const dialogChange = vi.fn();
    const view = (open: boolean) => [
      createElement(
        NavigationDrawer,
        {
          key: "drawer",
          variant: "modal",
          modal: false,
          open: true,
          onClose: drawerClose,
          ariaLabel: "Places",
          children: button("drawer-item"),
        },
      ),
      dialog("top", {
        open,
        onOpenChange: (next) => {
          dialogChange(next);
          root.render(view(next));
        },
      }),
    ];
    await render(view(true));
    el("top-first").focus();
    key("Escape");
    expect(dialogChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(drawerClose).not.toHaveBeenCalled();

    await settle(300);
    key("Escape", {}, document.body);
    expect(drawerClose).toHaveBeenCalledOnce();
  });
});

describe("sibling dialogs", () => {
  it("stays locked until the last one closes, then restores the page", async () => {
    document.body.style.overflow = "clip";
    const view = (a: boolean, b: boolean) => [
      dialog("a", { open: a }),
      dialog("b", { open: b }),
    ];
    await render(view(true, false));
    await render(view(true, true));
    expect(document.body.style.overflow).toBe("hidden");

    await render(view(false, true));
    await settle(300);
    expect(document.body.style.overflow).toBe("hidden");

    await render(view(false, false));
    await settle(300);
    expect(document.body.style.overflow).toBe("clip");
  });

  it("shares the lock with a blocking loading layer", async () => {
    const view = (busy: boolean, open: boolean) => [
      createElement(BusyScrim, { key: "busy", open: busy, label: "Loading" }),
      dialog("a", { open }),
    ];
    await render(view(true, false));
    await render(view(true, true));
    await render(view(false, true));
    expect(document.body.style.overflow).toBe("hidden");
    await render(view(false, false));
    await settle(300);
    expect(document.body.style.overflow).toBe("");
  });

  it("does not pull focus out of the dialog that stays open", async () => {
    const view = (a: boolean, b: boolean) => [
      button("page"),
      dialog("a", { open: a }),
      dialog("b", { open: b }),
    ];
    await render(view(false, false));
    el("page").focus();
    await render(view(true, false));
    await render(view(true, true));
    expect(document.activeElement).toBe(el("b-first"));

    await render(view(false, true));
    await settle(300);
    expect(document.activeElement).toBe(el("b-first"));

    // B was opened from A, which is gone: go back to where A came from.
    await render(view(false, false));
    await settle(300);
    expect(document.activeElement).toBe(el("page"));
  });
});

describe("keys already handled inside a dialog", () => {
  it("does not close when a child handled Escape", async () => {
    const onOpenChange = vi.fn();
    await render(
      dialog(
        "a",
        { onOpenChange },
        createElement("input", {
          id: "field",
          key: "field",
          onKeyDown: (event: { preventDefault: () => void }) => event.preventDefault(),
        }),
      ),
    );
    el("field").focus();
    key("Escape");
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("lets Escape close an open Select list before the dialog", async () => {
    const onOpenChange = vi.fn();
    await render(
      dialog(
        "a",
        { onOpenChange },
        createElement(Select, {
          key: "select",
          value: "one",
          onChange: () => undefined,
          options: ["one", "two"],
          ariaLabel: "Pick",
        }),
      ),
    );
    const trigger = document.querySelector<HTMLElement>('[aria-haspopup="listbox"]')!;
    trigger.focus();
    key("ArrowDown");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    key("Escape");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(onOpenChange).not.toHaveBeenCalled();
    key("Escape");
    expect(onOpenChange).toHaveBeenCalledOnce();
  });

  it("lets Escape close an open Autocomplete list before the dialog", async () => {
    const onOpenChange = vi.fn();
    await render(
      dialog(
        "a",
        { onOpenChange },
        createElement(Autocomplete, {
          key: "auto",
          value: "",
          onChange: () => undefined,
          options: ["one", "two"],
          ariaLabel: "Pick",
        }),
      ),
    );
    const input = document.querySelector<HTMLElement>('input[role="combobox"]')!;
    input.focus();
    key("ArrowDown");
    expect(input.getAttribute("aria-expanded")).toBe("true");
    key("Escape");
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(onOpenChange).not.toHaveBeenCalled();
    key("Escape");
    expect(onOpenChange).toHaveBeenCalledOnce();
  });

  it.each<[string, (onChange: (open: boolean) => void) => ReactNode]>([
    [
      "DropdownMenu",
      (onOpenChange) =>
        createElement(
          DropdownMenu,
          { key: "menu", trigger: "Menu", onOpenChange, children: null },
          createElement(DropdownMenuItem, { onSelect: () => undefined, children: "Item" }),
        ),
    ],
    [
      "FabMenu",
      (onExpandedChange) =>
        createElement(
          FabMenu,
          { key: "menu", ariaLabel: "Menu", onExpandedChange, children: null },
          createElement(FabMenuItem, { label: "Item" }),
        ),
    ],
  ])("lets Escape on the trigger close an open %s before the dialog", async (_name, menu) => {
    const onOpenChange = vi.fn();
    const onMenuChange = vi.fn();
    await render(dialog("a", { onOpenChange }, menu(onMenuChange)));
    const trigger = document.querySelector<HTMLElement>('[aria-haspopup="menu"]')!;
    act(() => trigger.click());
    await settle();
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    trigger.focus();
    onMenuChange.mockClear();
    key("Escape");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(onMenuChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(onOpenChange).not.toHaveBeenCalled();
    key("Escape");
    expect(onOpenChange).toHaveBeenCalledOnce();
  });

  const search = (onExpandedChange?: (expanded: boolean) => void) =>
    createElement(SearchBar, {
      key: "search",
      value: "",
      onChange: () => undefined,
      ariaLabel: "Search",
      expanded: true,
      onExpandedChange,
    });
  const composer = (stopping: boolean) =>
    createElement(ChatComposer, {
      key: "composer",
      value: "",
      onChange: () => undefined,
      ariaLabel: "Message",
      stopLabel: "Stop",
      busy: true,
      stopping,
      onStop: () => undefined,
    });
  it.each<[string, ReactNode, boolean]>([
    ["a search bar that can collapse", search(() => undefined), true],
    ["a search bar that cannot collapse", search(), false],
    ["a composer that can stop", composer(false), true],
    ["a composer that is already stopping", composer(true), false],
  ])("Escape in %s", async (_name, field, handled) => {
    const onOpenChange = vi.fn();
    await render(dialog("a", { onOpenChange }, field));
    key("Escape", {}, document.querySelector(".fynns-dialog-panel :is(input, textarea)"));
    expect(onOpenChange).toHaveBeenCalledTimes(handled ? 0 : 1);
  });

  it("lets Escape clear a chart reading before the dialog, but never swallows it", async () => {
    const onOpenChange = vi.fn();
    await render(
      dialog(
        "a",
        { onOpenChange },
        createElement(LineChart, {
          key: "chart",
          ariaLabel: "Trend",
          series: [{ id: "s", label: "S", points: [{ x: 0, y: 1 }, { x: 1, y: 2 }] }],
        }),
      ),
    );
    const svg = document.querySelector("svg.fynns-line-chart-svg")!;
    const plot = document.querySelector<HTMLElement>(".fynns-line-chart-plot")!;
    plot.getBoundingClientRect = () => new DOMRect(0, 0, 400, 200);
    key("ArrowRight", {}, svg);
    key("Escape", {}, svg);
    expect(onOpenChange).not.toHaveBeenCalled();
    key("Escape", {}, svg);
    expect(onOpenChange).toHaveBeenCalledOnce();
  });
});

describe("focus lost to the page", () => {
  it("still answers Tab and Escape after the focused control was removed", async () => {
    const outerChange = vi.fn();
    const innerChange = vi.fn();
    const view = (extra: boolean) =>
      dialog(
        "outer",
        { onOpenChange: outerChange },
        dialog("inner", { onOpenChange: innerChange }, extra ? button("extra") : null),
      );
    await render(view(true));
    el("extra").focus();
    await render(view(false));
    expect(document.activeElement).toBe(document.body);

    key("Tab", {}, document.body);
    expect(document.activeElement).toBe(el("inner-first"));
    el("inner-first").blur();
    key("Escape", {}, document.body);
    expect(innerChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(outerChange).not.toHaveBeenCalled();
  });
});

describe("focus below the top modal", () => {
  const scrim = (open: boolean) =>
    createElement(BusyScrim, { key: "scrim", open, label: "Loading" });

  it("sends Escape and Tab from a lower frame to the top one", async () => {
    const lowerChange = vi.fn();
    const upperChange = vi.fn();
    await render([
      dialog("lower", { onOpenChange: lowerChange }),
      dialog("upper", { onOpenChange: upperChange }),
    ]);
    el("lower-first").focus();
    key("Tab");
    expect(document.activeElement).toBe(el("upper-first"));

    el("lower-first").focus();
    key("Escape");
    expect(upperChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(lowerChange).not.toHaveBeenCalled();
  });

  it("does not restore focus beneath a dialog that opened during loading", async () => {
    const view = (busy: boolean, upper: boolean) => [
      dialog("lower", {}),
      scrim(busy),
      dialog("upper", { open: upper }),
    ];
    await render(view(false, false));
    el("lower-last").focus();
    await render(view(true, false));
    await render(view(true, true));
    await render(view(false, true));
    expect(document.activeElement).toBe(el("upper-first"));
  });

  it("restores focus into a floating layer of the dialog that was already on top", async () => {
    const view = (busy: boolean) => [dialog("only", {}), scrim(busy)];
    await render(view(false));
    // Stands in for a menu portal: outside the panel, yet part of the dialog.
    host.after(Object.assign(document.createElement("button"), { id: "floating" }));
    el("floating").focus();
    await render(view(true));
    await render(view(false));
    expect(document.activeElement).toBe(el("floating"));
    el("floating").remove();
  });

  it("returns to the page when the dialog that opened during loading closes", async () => {
    const view = (busy: boolean, open: boolean) => [button("page"), scrim(busy), dialog("d", { open })];
    await render(view(false, false));
    el("page").focus();
    await render(view(true, false));
    await render(view(true, true));
    await render(view(false, true));
    await render(view(false, false));
    expect(document.activeElement).toBe(el("page"));
  });
});

describe("changing `modal` while open", () => {
  it("keeps the frame's place, the focus and the scroll lock of the others", async () => {
    const closeLower = vi.fn();
    const closeUpper = vi.fn();
    const frame = (name: string, modal: boolean, onClose: () => void) =>
      createElement(
        DialogFrame,
        { key: name, open: true, onClose, variant: "drawer", modal, ariaLabel: name, children: null },
        button(`${name}-first`),
        button(`${name}-last`),
      );
    const view = (lowerModal: boolean) => [
      frame("lower", lowerModal, closeLower),
      frame("upper", true, closeUpper),
    ];
    await render(view(true));
    el("upper-last").focus();
    for (const lowerModal of [false, true]) {
      await render(view(lowerModal));
      expect(document.activeElement).toBe(el("upper-last"));
      expect(document.body.style.overflow).toBe("hidden");
    }
    key("Escape");
    expect(closeUpper).toHaveBeenCalledOnce();
    expect(closeLower).not.toHaveBeenCalled();
  });
});

describe("focus trap targets", () => {
  it("skips inert, hidden and undisplayed controls", async () => {
    const wrap = (id: string, props: object) =>
      createElement("div", { key: `${id}-wrap`, ...props }, button(id));
    await render(
      createElement(
        Dialog,
        { open: true, onOpenChange: () => undefined, title: "D", children: null },
        wrap("inert-first", { inert: true }),
        wrap("none-first", { style: { display: "none" } }),
        button("real-first"),
        button("real-last"),
        wrap("hidden-last", { hidden: true }),
        wrap("invisible-last", { style: { visibility: "hidden" } }),
      ),
    );
    expect(document.activeElement).toBe(el("real-first"));
    el("real-last").focus();
    key("Tab");
    expect(document.activeElement).toBe(el("real-first"));
    key("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(el("real-last"));
  });
});
