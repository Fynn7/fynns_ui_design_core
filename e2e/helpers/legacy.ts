/**
 * Proofs for `src/legacy` on a current Chromium:
 * - `hasProblems`: the marks match what real `:has()` matches, both per manifest
 *   entry and per rewritten selector of the stylesheet;
 * - `asOldEngine` + `installLegacy`: take out of the library sheet everything an
 *   old engine would drop, add the legacy support, and the computed styles must
 *   be what they were (`styleSnapshot`, `styleDifferences`).
 */
import type { Page } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postcss, { type Rule } from "postcss";
import { buildLegacy, environmentsFromCss, splitComplex, splitCompound, splitTopLevel } from "../../scripts/legacy-css.mjs";
import { readLibraryCss } from "../../scripts/gen-legacy.mjs";
import { readPrimitivesCss } from "../../scripts/primitives-css.mjs";
import { HAS_ENTRIES } from "../../src/legacy/hasEntries";
import fs from "node:fs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const themeCss = () => fs.readFileSync(path.join(root, "src/theme/theme.css"), "utf8");
const fsUrl = (file: string) => `/@fs/${path.join(root, file).replaceAll("\\", "/")}`;

const dropPseudoElements = (selector: string) =>
  splitComplex(selector)
    .map(({ combinator, compound }) => {
      const kept = splitCompound(compound).filter(
        (simple: string) => !/^::|^:(before|after)$/.test(simple),
      );
      return `${combinator === " " ? " " : combinator ? ` ${combinator} ` : ""}${kept.join("") || "*"}`;
    })
    .join("");

let pairs: [string, string][] | undefined;
/** `[selector with :has(), the same selector as legacy.css writes it]` */
function selectorPairs(): [string, string][] {
  if (pairs) return pairs;
  const tokens = environmentsFromCss(themeCss());
  const seen = new Set<string>();
  pairs = [];
  postcss.parse(readLibraryCss()).walkRules((rule) => {
    if (!rule.selector.includes(":has(")) return;
    for (const selector of splitTopLevel(rule.selector)) {
      if (!selector.includes(":has(") || seen.has(selector)) continue;
      seen.add(selector);
      const built = buildLegacy({ css: `${selector}{}`, tokens });
      // A nested :has() makes the whole rule invalid; it is left out.
      if (built.report.omittedRules.length) continue;
      const rewritten = built.css.slice(0, built.css.lastIndexOf("{")).trim();
      pairs!.push([dropPseudoElements(selector), dropPseudoElements(rewritten)]);
    }
  });
  return pairs;
}

/**
 * Empty when every mark is exactly right at this moment. `selectors` also
 * compares every rewritten selector of the sheet, which is slow on big pages.
 */
export async function hasProblems(page: Page, selectors = true): Promise<string[]> {
  return page.evaluate(
    async ({ entries, pairs }) => {
      // Let the observer and the event microtasks run.
      await new Promise((resolve) => setTimeout(resolve, 0));
      const problems: string[] = [];
      const compare = (what: string, expected: Element[], actual: Element[]) => {
        const want = new Set(expected);
        const got = new Set(actual);
        const missing = [...want].filter((el) => !got.has(el));
        const extra = [...got].filter((el) => !want.has(el));
        if (missing.length || extra.length) {
          const name = (el: Element) => `${el.tagName.toLowerCase()}.${el.getAttribute("class")}`;
          problems.push(
            `${what}: missing [${missing.slice(0, 3).map(name)}] extra [${extra.slice(0, 3).map(name)}]`,
          );
        }
      };
      for (const entry of entries) {
        const argument = entry.branches.map((branch) => branch[2]).join(", ");
        const truth = entry.scopes.flatMap((scope) =>
          Array.from(document.querySelectorAll(`${scope}:has(${argument})`)),
        );
        compare(
          `${entry.id} :has(${argument})`,
          truth,
          Array.from(document.querySelectorAll(`[data-fynns-has~="${entry.id}"]`)),
        );
      }
      for (const [original, rewritten] of pairs) {
        compare(
          original,
          Array.from(document.querySelectorAll(original)),
          Array.from(document.querySelectorAll(rewritten)),
        );
      }
      return problems;
    },
    { entries: HAS_ENTRIES, pairs: selectors ? selectorPairs() : [] },
  );
}

/** Ids of the manifest entries that match something right now. */
export async function markedIds(page: Page): Promise<string[]> {
  return page.evaluate(() => [
    ...new Set(
      Array.from(document.querySelectorAll("[data-fynns-has]")).flatMap((el) =>
        el.getAttribute("data-fynns-has")!.split(" "),
      ),
    ),
  ]);
}

/** A selector an old engine accepts, or null when it drops the whole rule. */
function withoutHas(selector: string): string | null {
  const parts = splitComplex(selector).map(({ combinator, compound }) => {
    let valid = true;
    const simples = splitCompound(compound).map((simple: string) => {
      if (!simple.includes(":has(")) return simple;
      const forgiving = simple.match(/^:(is|where)\(([\s\S]*)\)$/);
      if (!forgiving) {
        valid = false;
        return simple;
      }
      const kept = splitTopLevel(forgiving[2]).filter((item: string) => !item.includes(":has("));
      return `:${forgiving[1]}(${kept.join(", ") || ":not(*)"})`;
    });
    if (!valid) return null;
    return `${combinator === " " ? " " : combinator ? ` ${combinator} ` : ""}${simples.join("")}`;
  });
  return parts.includes(null) ? null : parts.join("");
}

/**
 * The sheet as Chromium 99 applies it: rules with `:has()` and container queries
 * gone, values it cannot compute invalid, `@supports` answered its way.
 */
export function asOldEngine(css: string): string {
  const sheet = postcss.parse(css);
  sheet.walkAtRules("supports", (rule) => {
    if (/^not \(grid-template-columns: subgrid\)$/.test(rule.params)) rule.replaceWith(rule.nodes ?? []);
    else if (/round\(/.test(rule.params)) rule.remove();
  });
  sheet.walkAtRules("container", (rule) => void rule.remove());
  sheet.walkRules((rule: Rule) => {
    if (!rule.selector.includes(":has(")) return;
    const list = splitTopLevel(rule.selector).map(withoutHas);
    if (list.includes(null)) rule.remove();
    else rule.selector = list.join(", ");
  });
  sheet.walkDecls((decl) => {
    const unsupported = /color-mix\(|\d[dsl]v[hw]\b/.test(decl.value);
    if (decl.prop === "translate" || decl.value === "subgrid") decl.remove();
    else if (unsupported) {
      // With var() the parser accepts it and it fails later, as `unset`.
      if (decl.value.includes("var(") || decl.prop.startsWith("--")) decl.value = "var(--unsupported)";
      else decl.remove();
    }
  });
  return sheet.toString();
}

/**
 * What a current engine must look like to be compared on a wide screen:
 * container queries out (old engines ask the viewport instead), and without a
 * library defect that the rewritten sheet works around: with reduced motion an
 * auto-growing textarea reads its old height while measuring.
 */
const asBaseline = (css: string) => {
  const sheet = postcss.parse(css);
  sheet.walkAtRules("container", (rule) => void rule.remove());
  return `${sheet.toString()}
@media (prefers-reduced-motion: reduce) {
  .fynns-textarea--auto-grow { transition-property: none !important; }
}`;
};

/** Replace the library styles of the dev server by what an old engine makes of them. */
export async function becomeOldEngine(page: Page): Promise<void> {
  await replaceLibrarySheets(page, asOldEngine);
}

/** Make the dev server's library styles the reference of a comparison. */
export async function becomeBaseline(page: Page): Promise<void> {
  await replaceLibrarySheets(page, asBaseline);
}

async function replaceLibrarySheets(page: Page, change: (css: string) => string): Promise<void> {
  const sheets = { theme: change(themeCss()), primitives: change(readPrimitivesCss(root)) };
  await page.evaluate(({ theme, primitives }) => {
    let replaced = 0;
    for (const style of document.querySelectorAll("style[data-vite-dev-id]")) {
      const id = style.getAttribute("data-vite-dev-id")!;
      if (id.endsWith("/src/theme/theme.css")) style.textContent = theme;
      else if (id.endsWith("/src/primitives/primitives.css")) style.textContent = primitives;
      else continue;
      replaced += 1;
    }
    if (replaced !== 2) throw new Error(`replaced ${replaced} library sheets, expected 2`);
  }, sheets);
}

export async function installLegacy(page: Page): Promise<boolean> {
  return page.evaluate(async (url) => {
    const { installLegacySupport } = await import(/* @vite-ignore */ url);
    return (await installLegacySupport({ force: true })).active;
  }, fsUrl("src/legacy/index.ts"));
}

const PROPERTIES = [
  "display", "visibility", "position", "width", "height", "min-width", "max-width", "min-height",
  "max-height", "padding-top", "padding-right", "padding-bottom", "padding-left", "margin-top",
  "margin-right", "margin-bottom", "margin-left", "top", "left", "flex-direction", "flex-wrap",
  "flex-grow", "flex-shrink", "flex-basis", "align-items", "align-self", "justify-content",
  "justify-self", "row-gap", "column-gap", "grid-template-columns", "grid-column-start",
  "grid-row-start", "color", "background-color", "background-image", "border-top-color",
  "border-left-color", "border-bottom-color", "border-top-width", "border-top-left-radius",
  "outline-color", "outline-style", "outline-width", "box-shadow", "opacity", "transform",
  "pointer-events", "z-index", "overflow-x", "overflow-y", "text-overflow", "white-space",
  "font-size", "font-weight", "line-height", "fill", "stroke", "-webkit-text-fill-color",
];

export type StyleRecord = { at: string; text: string; values: string[] };

export async function styleSnapshot(page: Page): Promise<StyleRecord[]> {
  return page.evaluate((properties) => {
    const records: StyleRecord[] = [];
    for (const element of document.body.querySelectorAll("*")) {
      if (element.closest(".fynns-scroll-overlay-portal, script, style")) continue;
      if (element instanceof SVGElement && !(element instanceof SVGSVGElement)) continue;
      const name = `${element.tagName.toLowerCase()}.${element.getAttribute("class") ?? ""}`;
      for (const pseudo of ["", "::before", "::after"]) {
        const style = getComputedStyle(element, pseudo || null);
        // Nothing drawn, nothing to compare.
        if (pseudo && (style.content === "none" || style.opacity === "0")) continue;
        // `force` also adds the stylesheet of the `inert` stand-in.
        const inert = element.closest("[inert]") !== null;
        records.push({
          at: `${name}${pseudo}`,
          text: element.childElementCount ? "" : (element.textContent ?? "").slice(0, 60),
          values: properties.map((p) => {
            if (inert && p === "pointer-events") return "inert";
            // `translate` becomes `transform` in the rewritten sheet: compare the sum.
            const translate = style.getPropertyValue("translate");
            if (p === "transform" && translate && translate !== "none") {
              const [x, y = "0px"] = translate.split(" ");
              const px = (value: string, size: string) =>
                value.endsWith("%") ? (parseFloat(value) / 100) * parseFloat(size) : parseFloat(value);
              return `matrix(1, 0, 0, 1, ${px(x, style.width)}, ${px(y, style.height)})`;
            }
            return style.getPropertyValue(p);
          }),
        });
      }
    }
    return records;
  }, PROPERTIES);
}

const COLOR = /color\(srgb [^)]*\)|rgba?\([^)]*\)/g;

function channels(color: string): number[] {
  const numbers = color.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number);
  const [r, g, b, a = 1] = numbers;
  const scale = color.startsWith("color(") ? 255 : 1;
  return [r * scale, g * scale, b * scale, a];
}

/** Equal, allowing the rounding of precomputed colours (2 of 255 per channel). */
export function sameStyle(a: string, b: string): boolean {
  if (a === b) return true;
  const left = a.match(COLOR) ?? [];
  const right = b.match(COLOR) ?? [];
  if (left.length !== right.length || a.replace(COLOR, "C") !== b.replace(COLOR, "C")) return false;
  return left.every((color, index) => {
    const x = channels(color);
    const y = channels(right[index]);
    // Fully transparent colours look alike whatever their channels say.
    if (x[3] === 0 && y[3] === 0) return true;
    return x.every((value, i) => Math.abs(value - y[i]) <= (i === 3 ? 2 / 255 : 2));
  });
}

export function styleDifferences(expected: StyleRecord[], actual: StyleRecord[]): string[] {
  const problems: string[] = [];
  if (expected.length !== actual.length) {
    problems.push(`${expected.length} boxes became ${actual.length}`);
  }
  for (let i = 0; i < Math.min(expected.length, actual.length); i += 1) {
    if (expected[i].at !== actual[i].at) {
      problems.push(`box ${i}: ${expected[i].at} became ${actual[i].at}`);
      break;
    }
    expected[i].values.forEach((value, p) => {
      if (!sameStyle(value, actual[i].values[p])) {
        const text = expected[i].text === actual[i].text ? "" : ` (text "${expected[i].text}" -> "${actual[i].text}")`;
        problems.push(`${expected[i].at} ${PROPERTIES[p]}: ${value} -> ${actual[i].values[p]}${text}`);
      }
    });
  }
  return problems;
}
