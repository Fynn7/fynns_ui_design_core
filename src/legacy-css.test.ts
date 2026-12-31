import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { statSync } from "node:fs";
import postcss from "postcss";
// @ts-expect-error Node CLI modules have no declaration files.
import * as legacy from "../scripts/legacy-css.mjs";
// @ts-expect-error Node CLI modules have no declaration files.
import { readLibraryCss } from "../scripts/gen-legacy.mjs";

const THEME = `
:root { --accent: #22d3ee; --surface: #101010; --ink: var(--accent); }
:root[data-fynns-theme="light"] { --accent: #0e7490; --surface: #ffffff; }
:root[data-fynns-platform="mobile"] { --surface: #000000; }
`;
// The sheet has to end with a rule every engine keeps.
const build = (css: string) => legacy.buildLegacy({ css: `${THEME}${css}\n.end {}`, inline: {} });
const rules = (css: string) => {
  const found: Record<string, Record<string, string>> = {};
  postcss.parse(css).walkRules((rule) => {
    const declarations: Record<string, string> = {};
    rule.walkDecls((decl) => void (declarations[decl.prop] = decl.value));
    found[rule.selector] = { ...found[rule.selector], ...declarations };
  });
  return found;
};

describe("colours", () => {
  const mix = (text: string) => legacy.formatColor(legacy.evaluateColor(text));

  it("mixes with premultiplied alpha, as CSS does", () => {
    expect(mix("color-mix(in srgb, #ff0000 50%, #0000ff)")).toBe("rgba(128, 0, 128, 1)");
    expect(mix("color-mix(in srgb, #22d3ee 12%, transparent)")).toBe("rgba(34, 211, 238, 0.12)");
    expect(mix("color-mix(in srgb, rgba(255, 0, 0, 0.5) 50%, #0000ff)")).toBe("rgba(85, 0, 170, 0.75)");
  });

  it("normalises percentages, and scales the alpha when they fall short", () => {
    expect(mix("color-mix(in srgb, white, black)")).toBe("rgba(128, 128, 128, 1)");
    expect(mix("color-mix(in srgb, white 30%, black 30%)")).toBe("rgba(128, 128, 128, 0.6)");
    expect(mix("color-mix(in srgb, white 80%, black 80%)")).toBe("rgba(128, 128, 128, 1)");
    expect(mix("color-mix(in srgb, white, black 25%)")).toBe("rgba(191, 191, 191, 1)");
  });

  it("refuses what it cannot compute", () => {
    expect(() => mix("color-mix(in oklab, white, black)")).toThrow(/cannot mix/);
    expect(() => mix("color-mix(in srgb, rebeccapurple, black)")).toThrow(/unknown colour/);
  });
});

describe("color-mix() declarations", () => {
  it("become one property per expression, restated only where the value differs", () => {
    const { css, report } = build(`
.a { background: color-mix(in srgb, var(--ink) 10%, transparent); }
.b { border: 1px solid color-mix(in srgb, var(--ink) 10%, transparent); }
`);
    expect(report.errors).toEqual([]);
    const out = rules(css);
    const value = out[".a"].background;
    expect(value).toMatch(/^var\(--fynns-legacy-mix-\w+\)$/);
    expect(out[".b"].border).toBe(`1px solid ${value}`);
    const name = value.slice(4, -1);
    expect(out[":root"][name]).toBe("rgba(34, 211, 238, 0.1)");
    expect(out[':root[data-fynns-theme="light"]'][name]).toBe("rgba(14, 116, 144, 0.1)");
    // The platform does not change this colour, so no block repeats it.
    expect(out[':root[data-fynns-platform="mobile"]'][name]).toBeUndefined();
  });

  it("uses the text colour for currentColor and says so", () => {
    const { report } = build(`:root { --fynns-color-text: #fff; }
.a { color: color-mix(in srgb, currentColor 20%, transparent); }`);
    expect(report.errors).toEqual([]);
    expect(report.currentColor).toEqual([".a"]);
  });

  it("computes local properties at the rules that set them", () => {
    const { css, report } = build(`
.host { --tone: var(--accent); }
.host--plain { --tone: #000000; }
.text { color: color-mix(in srgb, var(--tone, var(--surface)) 50%, white); }
`);
    expect(report.errors).toEqual([]);
    const out = rules(css);
    const [, local, global] = out[".text"].color.match(/^var\((--[\w-]+), var\((--[\w-]+)\)\)$/)!;
    expect(out[".host"][local]).toMatch(/^var\(--fynns-legacy-mix-/);
    expect(out[".host--plain"][local]).toMatch(/^var\(--fynns-legacy-mix-/);
    expect(out[".host"][local]).not.toBe(out[".host--plain"][local]);
    expect(out[":root"][global]).toBe("rgba(136, 136, 136, 1)");
  });

  it("reports a local property nothing sets", () => {
    const { report } = build(`.host { --tone: red; } .a { color: color-mix(in srgb, var(--other), white); }`);
    expect(report.errors.join()).toMatch(/--other has no value/);
  });
});

describe(":has()", () => {
  it("becomes an attribute selector of the same weight", () => {
    const { css, hasEntries, report } = build(`.card:has(> .head button) .body { color: red; }`);
    expect(report.errors).toEqual([]);
    expect(hasEntries).toHaveLength(1);
    const [{ id, scopes, branches }] = hasEntries;
    expect(scopes).toEqual([".card"]);
    expect(branches).toEqual([{ combinator: ">", anchor: ".head", selector: "> .head button" }]);
    // (0,1,1): one class and one type, as `:has(> .head button)` weighs.
    expect(css).toContain(`.card[data-fynns-has~="${id}"]:not(fynns-x) .body`);
  });

  it("keeps ids and weightless arguments weighing the same", () => {
    for (const argument of ["#a", ":where(.a)", "input:checked", "> * + [open]"]) {
      const original = `.x:has(${argument})`;
      const selectors = Object.keys(rules(build(`${original} {}`).css));
      const rewritten = selectors.find((selector) => selector.startsWith(".x"))!;
      expect(legacy.specificity(rewritten), original).toEqual(legacy.specificity(original));
    }
  });

  it("asks every element once when one of an argument's rules has no class", () => {
    const { hasEntries } = build(`.card:has(.x) {} [data-y]:has(.x) {} .row:has(.y) {} .list:has(.y) {}`);
    expect(hasEntries.map((entry) => entry.scopes)).toEqual([["*"], [".list", ".row"]]);
  });

  it("is rewritten inside :not() and :is()", () => {
    const { css, report } = build(`.a:not(:has(.b)) :is(.c:has(~ .d), .e) {}`);
    expect(report.errors).toEqual([]);
    expect(css).not.toContain(":has(");
  });

  it("leaves a rule with a nested :has() out, as every engine does", () => {
    const { css, report } = build(`.a:has(.b:has(.c)) { color: red; } .z { color: red; }`);
    expect(report.omittedRules).toEqual([".a:has(.b:has(.c))"]);
    expect(Object.keys(rules(css))).toContain(".z");
    expect(css).not.toContain(".a:");
  });
});

describe("other newer features", () => {
  it("rewrites dynamic viewport units and translate", () => {
    const { css, report } = build(`.a { height: min(90dvh, 100svh); translate: -50% 0; }`);
    expect(report.errors).toEqual([]);
    expect(css).toContain("height: min(90vh, 100vh)");
    expect(css).toContain("transform: translate(-50%, 0)");
  });

  it("turns a container query into a rule that asks the runtime's answer", () => {
    const result = legacy.buildLegacy({
      css: `
.host { container: list / inline-size; }
@container list (max-width: 32rem) { .a .b::after { display: none; } }
.z { color: red; }
`,
    });
    expect(result.report.errors).toEqual([]);
    expect(result.containers).toEqual([[".host", "list"]]);
    const [[id, name, bound, length, unit]] = result.containerQueries;
    expect([name, bound, length, unit]).toEqual(["list", "max", 32, "rem"]);
    expect(result.css).toContain(
      `.a .b:where([data-fynns-cq~="${id}"] *):not(:where([data-fynns-cq~="${id}"] [data-fynns-cq~="!${id}"] *))::after`,
    );
    expect(result.css).not.toContain("@container");
  });

  it("reports what it cannot rewrite", () => {
    const { report } = build(`
.a { transform: rotate(1deg); translate: 1px; }
.b { scale: 2; }
.c { width: round(down, 10px, 3px); }
@container (min-width: 1px) and (max-width: 2px) { .d {} }
@layer x { .e {} }
@container nowhere (max-width: 2rem) { .f {} }
.g .h { container-type: inline-size; }
`);
    expect(report.errors).toHaveLength(7);
  });
});

describe("npm run gen:legacy", () => {
  it("refuses arguments it does not know, and writes nothing", () => {
    const written = () => ["src/legacy/legacy.css", "src/legacy/hasEntries.ts"].map((file) => statSync(file).mtimeMs);
    const before = written();
    const run = spawnSync(process.execPath, ["scripts/gen-legacy.mjs", "--check"], { encoding: "utf8" });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("--check");
    expect(written()).toEqual(before);
  });
});

describe("the library stylesheet", () => {
  const source = readLibraryCss();
  const result = legacy.buildLegacy({ css: source });

  it("is rewritten without errors or leftovers", () => {
    expect(result.report.errors).toEqual([]);
    const text = result.css;
    for (const leftover of [/color-mix\(/, /:has\(/, /\d[dsl]vh\b/, /@container/]) {
      expect(text).not.toMatch(leftover);
    }
  });

  it("keeps the weight of every selector that used :has()", () => {
    const sheet = postcss.parse(source);
    let checked = 0;
    sheet.walkRules((rule) => {
      if (!rule.selector.includes(":has(")) return;
      for (const selector of legacy.splitTopLevel(rule.selector) as string[]) {
        if (!selector.includes(":has(")) continue;
        const built = legacy.buildLegacy({ css: `${selector}{}`, tokens: legacy.environmentsFromCss(""), inline: {} });
        if (built.report.omittedRules.length) continue;
        const rewritten = built.css.slice(0, built.css.lastIndexOf("{")).trim();
        expect(legacy.specificity(rewritten), selector).toEqual(legacy.specificity(selector));
        checked += 1;
      }
    });
    expect(checked).toBeGreaterThan(150);
  });
});
