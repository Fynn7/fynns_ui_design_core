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
  const focus = (id: string) => document.getElementById(id)!.focus();

  it("sends focus back out of an inert subtree", () => {
    focus("a");
    focus("b");
    expect(document.activeElement?.id).toBe("a");
  });

  it("blurs what turns inert while focused", async () => {
    focus("c");
    document.getElementById("c")!.setAttribute("inert", "");
    await delivered();
    expect(document.activeElement?.id).not.toBe("c");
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
