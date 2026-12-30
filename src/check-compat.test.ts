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

it("reports generated files that no longer match", () => {
  const files = { "a.css": "new", "b.ts": "same" };
  expect(findStale(files, (file: string) => (file === "a.css" ? "old" : "same"))).toEqual([
    "a.css is out of date: run npm run gen:legacy",
  ]);
});
