import { expect, it } from "vitest";
// @ts-expect-error Node CLI module has no declaration file.
import { findUndefinedByRoot, findUndefinedVars } from "../scripts/check-css-vars.mjs";

const names = (files: { file: string; source: string }[]) =>
  findUndefinedVars(files).map((use: { name: string; line: number }) => `${use.name}@${use.line}`);

it("reports an undefined property used without a fallback, with its line", () => {
  expect(
    names([
      { file: "theme.css", source: ":root { --known: 1px; }" },
      { file: "a.css", source: ".a {\n  width: var(--known);\n  height: var(--unknwon);\n}" },
    ]),
  ).toEqual(["--unknwon@3"]);
});

it("accepts a fallback, but still checks what the fallback names", () => {
  expect(
    names([{ file: "a.css", source: ".a { width: var(--x, 1px); height: var(--y, var(--z)); }" }]),
  ).toEqual(["--z@1"]);
});

it("ignores comments, in uses and in definitions", () => {
  expect(
    names([{ file: "a.css", source: "/* var(--gone) */\n/* --b: 1 */ .a { width: var(--b); }" }]),
  ).toEqual(["--b@2"]);
});

it("counts custom properties that components set from TypeScript", () => {
  const tsx = `
    const style = { "--one": "1px", ["--two" as string]: "2px" };
    el.style.setProperty("--three", "3px");
    const other = { width: "var(--four)" };`;
  expect(
    names([
      { file: "a.tsx", source: tsx },
      { file: "a.css", source: ".a { inset: var(--one) var(--two) var(--three); }" },
    ]),
  ).toEqual(["--four@4"]);
});

it("does not let the sandbox define a property the library lacks", () => {
  const library = [{ file: "src/a.css", source: ".a { width: var(--x); --y: 1px; }" }];
  const sandbox = [{ file: "sandbox/b.css", source: ":root { --x: 1px; } .b { width: var(--y); }" }];
  expect(
    findUndefinedByRoot([library, sandbox]).map((use: { file: string; name: string }) => [
      use.file,
      use.name,
    ]),
  ).toEqual([["src/a.css", "--x"]]);
});
