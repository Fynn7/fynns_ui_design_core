import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startHasRuntime, type HasEntry, type HasRuntime } from "./hasRuntime";
import { startInertRuntime } from "./inertRuntime";
import { placeSheet, splitRules } from "./placeSheet";

const ENTRIES: HasEntry[] = [
  { id: "child", scopes: [".row"], branches: [[">", ".icon", "> .icon"]] },
  { id: "deep", scopes: [".card"], branches: [["", ".flag", ".head .flag"]] },
  { id: "next", scopes: [".label"], branches: [["+", "input", "+ input:checked"]] },
  { id: "later", scopes: ["em"], branches: [["~", ".end", "~ .end"]] },
];

const marks = (selector: string) =>
  document.querySelector(selector)!.getAttribute("data-fynns-has");
const delivered = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("the :has() runtime", () => {
  let runtime: HasRuntime;
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="row"><i class="icon"></i></div>
      <div class="row row--empty"><span><i class="icon"></i></span></div>
      <section class="card"><header class="head"><b></b></header></section>
      <span class="label"></span><input type="checkbox" />
      <em></em><em class="end"></em>`;
    runtime = startHasRuntime(ENTRIES, ["class", "checked"]);
  });
  afterEach(() => runtime.stop());

  it("marks what matches, for each kind of relation", () => {
    expect(marks(".row")).toBe("child");
    expect(marks(".row--empty")).toBeNull();
    expect(marks(".card")).toBeNull();
    expect(marks("em")).toBe("later");
  });

  it("follows the document as it changes", async () => {
    document.querySelector("b")!.className = "flag";
    document.querySelector(".row--empty")!.append(Object.assign(document.createElement("i"), { className: "icon" }));
    await delivered();
    expect(marks(".card")).toBe("deep");
    expect(marks(".row--empty")).toBe("child");
    document.querySelector(".icon")!.remove();
    await delivered();
    expect(marks(".row")).toBeNull();
  });

  it("follows `checked` set by a script and by the user", async () => {
    const input = document.querySelector("input")!;
    expect(marks(".label")).toBeNull();
    input.checked = true;
    await delivered();
    expect(marks(".label")).toBe("next");
    input.checked = false;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await delivered();
    expect(marks(".label")).toBeNull();
  });

  it("walks an ancestor shared by many matches once", () => {
    runtime.stop();
    const rows = 50;
    const depth = 10;
    document.body.innerHTML =
      '<div class="card panel">'.repeat(depth) +
      '<p><i class="flag flag--on"></i></p>'.repeat(rows) +
      "</div>".repeat(depth);
    const matching = vi.spyOn(Element.prototype, "matches");
    const searching = vi.spyOn(Element.prototype, "querySelector");
    runtime = startHasRuntime(
      [{ id: "f", scopes: [".card", ".panel"], branches: [["", ".flag", ".flag.flag--on"]] }],
      ["class"],
    );
    const calls = [matching.mock.calls.length, searching.mock.calls.length];
    matching.mockRestore();
    searching.mockRestore();
    expect(document.querySelectorAll('[data-fynns-has="f"]')).toHaveLength(depth);
    // One test per match and per ancestor, and no search inside the ancestors.
    expect(calls[0]).toBeLessThanOrEqual(2 * (rows + depth));
    expect(calls[1]).toBe(0);
  });

  it("removes every mark and listener when stopped", async () => {
    runtime.stop();
    expect(document.querySelector("[data-fynns-has]")).toBeNull();
    const input = document.querySelector("input")!;
    input.checked = true;
    document.querySelector("b")!.className = "flag";
    await delivered();
    expect(document.querySelector("[data-fynns-has]")).toBeNull();
    expect(Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "checked")!.set!.toString()).not.toContain(
      "schedule",
    );
  });
});

describe("the inert runtime", () => {
  let stop: () => void;
  beforeEach(() => {
    document.body.innerHTML = `<button id="a">a</button><div inert><button id="b">b</button></div><button id="c">c</button>`;
    stop = startInertRuntime();
  });
  afterEach(() => stop());
  /**
   * happy-dom implements `inert`, the engines this is for do not: hide the
   * attribute from its focus() (selectors still match it).
   */
  const focus = (id: string) => {
    for (const host of document.querySelectorAll<HTMLElement>("[inert]")) {
      const read = Element.prototype.getAttribute.bind(host);
      host.getAttribute = (name) => (name === "inert" ? null : read(name));
    }
    document.getElementById(id)!.focus();
  };

  it("sends focus back out of an inert subtree", () => {
    focus("a");
    focus("b");
    expect(document.activeElement?.id).toBe("a");
  });

  it("leaves focus nowhere when it was nowhere", () => {
    focus("a");
    (document.activeElement as HTMLElement).blur();
    focus("b");
    expect(document.activeElement).toBe(document.body);
  });

  it("blurs what turns inert while focused", async () => {
    focus("c");
    document.getElementById("c")!.setAttribute("inert", "");
    await delivered();
    expect(document.activeElement?.id).not.toBe("c");
  });

  /** Press Tab; the browser, knowing no `inert`, then focuses `lands`. */
  const tab = (from: string, lands: string, shiftKey = false) => {
    focus(from);
    const key = new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(key);
    // Nothing is held back before focus has moved.
    expect(key.defaultPrevented).toBe(false);
    focus(lands);
    return document.activeElement?.id;
  };

  it("moves on in the direction of the Tab", () => {
    expect(tab("a", "b")).toBe("c");
    expect(tab("c", "b", true)).toBe("a");
  });

  it("goes round past inert content at the end", () => {
    document.body.innerHTML = `<button id="a">a</button><button id="c">c</button><div inert><button id="b">b</button></div>`;
    expect(tab("c", "b")).toBe("a");
  });

  it("tries the next control when one refuses focus", () => {
    document.body.innerHTML = `<button id="a">a</button><div inert><button id="b">b</button></div><button id="no">no</button><button id="c">c</button>`;
    document.getElementById("no")!.focus = () => {};
    expect(tab("a", "b")).toBe("c");
  });

  it("follows positive tabindex and takes a radio group as one stop", () => {
    document.body.innerHTML = `
      <button id="a">a</button><div inert><button id="b" tabindex="2">b</button></div>
      <button id="two" tabindex="3">two</button><button id="one" tabindex="1">one</button>
      <div inert><button id="x">x</button></div>
      <input type="radio" name="r" id="r1" /><input type="radio" name="r" id="r2" checked />`;
    expect(tab("one", "b")).toBe("two");
    expect(tab("a", "x")).toBe("r2");
  });

  it("stays in the dialog", () => {
    document.body.innerHTML = `<button id="out">out</button>
      <div aria-modal="true"><button id="a">a</button><button id="c">c</button><div inert><button id="b">b</button></div></div>`;
    expect(tab("c", "b")).toBe("a");
  });

  it("lets go when nothing else can take focus", () => {
    document.body.innerHTML = `<div inert><button id="b">b</button></div>`;
    const key = new KeyboardEvent("keydown", { key: "Tab", bubbles: true });
    document.body.dispatchEvent(key);
    focus("b");
    expect(document.activeElement).toBe(document.body);
  });
});

describe("the inert stand-in's rule", () => {
  afterEach(() => (document.head.innerHTML = ""));
  const RULE = /\[inert\] \*/;
  const texts = () =>
    Array.from(document.styleSheets).flatMap((sheet) => Array.from(sheet.cssRules, (rule) => rule.cssText));

  // A strict content security policy refuses a new `<style>`, not the CSSOM.
  it("goes into a stylesheet the page already has", () => {
    document.head.innerHTML = "<style>.p {}</style><style>.a {}</style>";
    // A sheet that applies to nothing is no place for it.
    document.styleSheets[0].disabled = true;
    const stop = startInertRuntime();
    expect(document.querySelectorAll("style")).toHaveLength(2);
    expect(texts().filter((text) => RULE.test(text))).toHaveLength(1);
    expect(document.styleSheets[1].cssRules).toHaveLength(2);
    stop();
    expect(texts()).toHaveLength(2);
  });

  it("brings its own sheet when there is none to write to", () => {
    const stop = startInertRuntime();
    expect(texts().filter((text) => RULE.test(text))).toHaveLength(1);
    stop();
    expect(document.querySelector("style")).toBeNull();
  });
});

describe("placing the sheet", () => {
  afterEach(() => (document.head.innerHTML = ""));
  const add = (css: string) =>
    document.head.appendChild(Object.assign(document.createElement("style"), { textContent: css }));
  const selectors = (style: HTMLStyleElement) =>
    Array.from(style.sheet!.cssRules).map((rule) => (rule as CSSStyleRule).selectorText ?? "@");

  it("splits top-level rules, braces in strings and comments included", () => {
    expect(splitRules('a::after { content: "}"; } /* { */ @media print { b {} }')).toEqual([
      'a::after { content: "}"; }',
      "/* { */ @media print { b {} }",
    ]);
  });

  it("goes after the library's last rule and before the app's", () => {
    const style = add(".fynns-a {} @media print { .fynns-z   .end {} } .app {} .fynns-a .end {}");
    const remove = placeSheet(".legacy {}", ".fynns-z .end", document);
    expect(selectors(style)).toEqual([".fynns-a", "@", ".legacy", ".app", ".fynns-a .end"]);
    remove();
    expect(selectors(style)).toHaveLength(4);
  });

  it("waits for the library sheet when it is not there yet", async () => {
    const remove = placeSheet(".legacy {}", ".fynns-z", document);
    expect(document.querySelectorAll("style[data-fynns-legacy]")).toHaveLength(1);
    const style = add(".fynns-z {}");
    await vi.waitFor(() => expect(document.querySelector("style[data-fynns-legacy]")).toBeNull());
    expect(selectors(style)).toEqual([".fynns-z", ".legacy"]);
    remove();
    expect(selectors(style)).toHaveLength(1);
  });
});
