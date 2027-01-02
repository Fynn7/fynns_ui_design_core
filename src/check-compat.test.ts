import { expect, it } from "vitest";
// @ts-expect-error Node CLI module has no declaration file.
import { findCssProblems, findJsProblems, findStale } from "../scripts/check-compat.mjs";

const css = (source: string): string[] => findCssProblems([{ file: "a.css", source }]);
const js = (source: string, file = "src/x.ts"): string[] => findJsProblems([{ file, source }]);

it("fails on CSS newer than 114 without @supports", () => {
  for (const source of [
    ".a { width: round(down, 10px, 3px); }",
    ".a { grid-template-columns: subgrid; }",
    "@starting-style { .a { opacity: 0; } }",
    ".a { field-sizing: content; }",
    ".a { color: light-dark(red, blue); }",
    ".a { mask-image: none; }",
    ".a { anchor-name: --a; }",
  ]) {
    expect(css(source), source).toHaveLength(1);
  }
});

it("fails on CSS between 99 and 114 that the generator cannot rewrite", () => {
  for (const source of [
    ".a { rotate: 10deg; }",
    ".a { color: oklch(0.5 0.1 200); }",
    ".a { text-wrap: balance; }",
    ".a { .b { color: red; } }",
    "@media (width < 30rem) { .a {} }",
    ".a { width: 50cqw; }",
    ".a { height: 2lh; }",
  ]) {
    expect(css(source).length, source).toBeGreaterThan(0);
  }
});

it("accepts what has a fallback, is harmless or is rewritten", () => {
  for (const source of [
    "@supports (width: round(down, 10px, 3px)) { .a { width: round(down, 10px, 3px); } }",
    ".a { grid-template-columns: subgrid; } @supports not (grid-template-columns: subgrid) { .a { grid-template-columns: 1fr; } }",
    ".a { -webkit-mask-image: none; mask-image: none; }",
    ".a { scrollbar-width: none; field-sizing: fixed; }",
    ".a::spelling-error { color: inherit; }",
    ".a:has(.b) { color: color-mix(in srgb, red, blue); height: 100dvh; translate: 1px; }",
    "@container (max-width: 2rem) { .a {} }",
    "/* round( subgrid */ .a { width: 1px; }",
  ]) {
    expect(css(source), source).toEqual([]);
  }
});

it("fails on new JavaScript without a feature test", () => {
  expect(js("const a = list.toSorted();")).toHaveLength(1);
  expect(js("Object.groupBy(list, key);")).toHaveLength(1);
  expect(js('el.addEventListener("scrollend", done);')).toHaveLength(1);
  expect(js('document.querySelector(".a:has(.b)");')).toHaveLength(1);
});

it("accepts a tested or older one, and comments", () => {
  expect(js('if ("onscrollend" in window) el.addEventListener("scrollend", done);')).toEqual([]);
  expect(js("list.at(-1); list.findLast(Boolean); // list.toSorted()")).toEqual([]);
  expect(js("return <div inert={closed} />;", "src/primitives/A.tsx")).toEqual([]);
  expect(js("return <div inert={closed} />;", "src/other/A.tsx")).toHaveLength(1);
});

it("fails on newer CSS the generator leaves as it is", () => {
  for (const source of [
    ".a { height: 100dvb; }",
    ".a { width: 50dvi; }",
    ".a { width: calc(sin(30deg) * 10px); }",
    ".a { width: calc(cos(1) * 1px); }",
    ".a { width: calc(pow(2, 2) * 1px); }",
    ".a { width: abs(-1px); }",
    ".a { width: sqrt(4); }",
    ".a { transition: translate 1s; }",
    ".a { transition: opacity 1s, scale 1s ease; }",
    ".a { transition-property: color, rotate; }",
    ".a { width: if(media(print): 1px; else: 2px); }",
    ".a { min-inline-size: stretch; }",
  ]) {
    expect(css(source), source).toHaveLength(1);
  }
  for (const source of [
    ".a { transition: transform 1s, opacity 1s; transform: translate(1px) scale(2) rotate(3deg); }",
    ".a { height: 100dvmin; width: calc(min(1px, 2px)); }",
    "@supports (width: calc(sin(1deg) * 1px)) { .a { width: calc(sin(1deg) * 1px); } }",
  ]) {
    expect(css(source), source).toEqual([]);
  }
});

it("fails on newer CSS written from JavaScript", () => {
  for (const source of [
    'const s = { translate: "0 4px" };',
    "const s = { rotate: `${deg}deg` };",
    "return <i style={{ scale: zoom }} />;",
    'el.animate({ translate: ["0", "4px"] }, {});',
    'el.style.translate = "0 4px";',
    'el.style.setProperty("scale", "2");',
    'el.style.cssText = "rotate: 3deg";',
    "const s = { height: `${n}dvh` };",
    'const s = { height: "100dvmin" };',
    "const s = { width: `calc(100svb - ${n}px)` };",
    'const s = { maxHeight: "10lvmax" };',
    "el.querySelector(`\n  .a,\n  .b:has(\n  .c)`);",
    'const s = { color: "light-dark(red, blue)" };',
    'const s = { width: "round(down, 10px, 3px)" };',
    'const s = { width: "50cqw" };',
    "const s = { width: `${n}cqi` };",
    'const s = { textWrap: "balance" };',
    'el.style.textWrap = "balance";',
    'const s = { width: "calc(pow(2, 2) * 1px)" };',
    'el.animate([], { easing: "linear(0, 1)" });',
  ]) {
    expect(js(source), source).toHaveLength(1);
  }
});

it("does not take data, Math or gradients for CSS", () => {
  for (const source of [
    "const view = { scale: 1, x: 0 }; const next = { scale: view.scale, rotate: turn };",
    "type View = { scale: number; translate: string };",
    'const a = Math.round(x) + Math.abs(y) + round(z); log("done");',
    'const s = { background: "linear-gradient(red, blue)", transform: "translate(1px) scale(2)" };',
    'return <p translate="no" />;',
    "const p = { translate: \"no\" };",
    '<input accept="image/*" />; const later = 1; /* note: :has() and 100dvh */',
  ]) {
    expect(js(source), source).toEqual([]);
  }
});

it("lets a feature test excuse only the name it tests", () => {
  const test = 'const can = typeof Array.prototype.toSorted === "function";';
  expect(js(`${test} list.toSorted();`)).toEqual([]);
  expect(js(`${test}\nlist.toReversed();`)).toHaveLength(1);
  expect(js('if ("showPopover" in el) el.showPopover();\nel.hidePopover();')).toHaveLength(1);
  expect(js('if (typeof el?.union === "function") el.union(b); el.intersection(b);')).toHaveLength(1);
  expect(js("list.with(i + 1, value);")).toHaveLength(1);
});

it("reports generated files that no longer match", () => {
  const files = { "a.css": "new", "b.ts": "same" };
  expect(findStale(files, (file: string) => (file === "a.css" ? "old" : "same"))).toEqual([
    "a.css is out of date: run npm run gen:legacy",
  ]);
});
