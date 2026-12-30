#!/usr/bin/env node
/**
 * The library promises: complete on Chromium 114, usable on 99 with
 * `src/legacy`. This fails when `src` uses CSS or JS newer than that without a
 * fallback, and when the generated legacy files are stale.
 *
 * Versions are the first Chrome release with the feature: caniuse-lite
 * (1.0.30001793) where it has the feature, MDN browser-compat-data otherwise.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import postcss from "postcss";
import { generateLegacy } from "./gen-legacy.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const BASELINE = 99;
export const COMPLETE = 114;

/* ------------------------------------------------------------------- CSS -- */

const value = (pattern) => (node) => node.type === "decl" && pattern.test(node.value);
const property = (pattern) => (node) => node.type === "decl" && pattern.test(node.prop);
const selector = (pattern) => (node) => node.type === "rule" && pattern.test(node.selector);
const atRule = (pattern) => (node) => node.type === "atrule" && pattern.test(node.name);

/**
 * `handled`: how a feature newer than the baseline is allowed to appear.
 * - "legacy": `scripts/legacy-css.mjs` rewrites it (only up to 114);
 * - "supports": inside `@supports`, or (`fallback`) next to an `@supports not`;
 * - a function: true when this use is harmless without support, and why.
 */
export const CSS_FEATURES = [
  { name: ":has()", version: 105, match: selector(/:has\(/), handled: "legacy" },
  { name: "@container", version: 105, match: atRule(/^container$/), handled: "legacy" },
  { name: "dynamic viewport units", version: 108, match: value(/\d[dsl]v(?:h|w|min|max)\b/), handled: "legacy" },
  { name: "color-mix()", version: 111, match: value(/color-mix\(/), handled: "legacy" },
  { name: "translate property", version: 104, match: property(/^translate$/), handled: "legacy" },
  { name: "rotate / scale properties", version: 104, match: property(/^(rotate|scale)$/) },
  { name: "lab(), lch(), oklab(), oklch(), color()", version: 111, match: value(/(?<![\w-])(?:ok)?(?:lab|lch)\(|(?<![\w-])color\(/) },
  { name: "text-wrap", version: 114, match: property(/^text-wrap/) },
  { name: "linear() easing", version: 113, match: value(/(?<![\w-])linear\(/) },
  { name: "media query ranges", version: 104, match: (node) => node.type === "atrule" && node.name === "media" && /[<>]/.test(node.params) },
  { name: "container query units", version: 105, match: value(/[\d.]cq(w|h|i|b|min|max)\b/) },
  { name: ":nth-child(… of …)", version: 111, match: selector(/:nth-(last-)?child\([^)]*\sof\s/) },
  { name: ":dir()", version: 120, match: selector(/:dir\(/) },
  { name: "lh / rlh units", version: 109, match: value(/[\d.]r?lh\b/) },
  { name: "unprefixed image-set()", version: 113, match: value(/(?<![\w-])image-set\(/) },
  { name: "animation-composition", version: 112, match: property(/^animation-composition$/) },
  { name: "white-space-collapse", version: 114, match: property(/^white-space-collapse$/) },
  { name: "nesting", version: 120, match: (node) => node.type === "rule" && (node.parent?.type === "rule" || node.selector.includes("&")) },
  { name: "@starting-style", version: 117, match: atRule(/^starting-style$/), handled: "supports" },
  { name: "@scope", version: 118, match: atRule(/^scope$/), handled: "supports" },
  { name: "subgrid", version: 117, match: value(/\bsubgrid\b/), handled: "supports", fallback: "subgrid" },
  { name: "round(), mod(), rem()", version: 125, match: value(/(?<![\w-])(?:round|mod|rem)\(/), handled: "supports" },
  { name: "light-dark()", version: 123, match: value(/light-dark\(/), handled: "supports" },
  { name: "relative colours", version: 119, match: value(/\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\(\s*from\s/), handled: "supports" },
  { name: "anchor positioning", version: 125, match: (node) => property(/^(anchor-name|position-anchor|position-area|position-try)/)(node) || value(/anchor(-size)?\(/)(node), handled: "supports" },
  { name: "calc-size(), interpolate-size", version: 129, match: (node) => value(/calc-size\(/)(node) || property(/^interpolate-size$/)(node), handled: "supports" },
  { name: "scroll-driven animations", version: 115, match: property(/^(animation-timeline|animation-range|view-timeline|scroll-timeline)/), handled: "supports" },
  { name: "discrete transitions", version: 117, match: (node) => property(/^transition-behavior$/)(node) || value(/allow-discrete/)(node), handled: "supports" },
  { name: ":popover-open, :modal, :user-valid", version: 119, match: selector(/:(popover-open|modal|user-valid|user-invalid)\b/) },
  {
    name: "::spelling-error / ::grammar-error",
    version: 121,
    match: selector(/::(spelling|grammar)-error/),
    handled: (node) =>
      node.selectors.every((s) => /::(spelling|grammar)-error$/.test(s.trim())) &&
      "an engine without it drops a rule that only hid its marks",
  },
  {
    name: "unprefixed mask",
    version: 120,
    match: property(/^mask(-|$)/),
    handled: (node) =>
      node.parent.some((other) => other.prop === `-webkit-${node.prop}`) &&
      "the -webkit- declaration beside it is what old engines read",
  },
  {
    name: "scrollbar-width / scrollbar-color",
    version: 121,
    match: property(/^scrollbar-(width|color)$/),
    handled: () => "decoration; ::-webkit-scrollbar rules cover older engines",
  },
  {
    name: "field-sizing",
    version: 123,
    match: property(/^field-sizing$/),
    handled: (node) => node.value === "fixed" && "the default, which old engines have anyway",
  },
];

const supportsAncestors = (node) => {
  const found = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === "atrule" && parent.name === "supports") found.push(parent.params);
  }
  return found;
};

/** Selectors that an `@supports not (…feature…)` block restyles. */
function fallbackSelectors(root, feature) {
  const covered = new Set();
  root.walkAtRules("supports", (rule) => {
    if (!rule.params.startsWith("not") || !rule.params.includes(feature)) return;
    rule.walkRules((inner) => inner.selectors.forEach((s) => covered.add(s.replace(/\s+/g, " "))));
  });
  return covered;
}

/** @param {{ file: string, source: string }[]} files */
export function findCssProblems(files) {
  const problems = [];
  const parsed = files.map(({ file, source }) => ({ file, root: postcss.parse(source, { from: file }) }));
  const fallbacks = new Map();
  for (const feature of CSS_FEATURES.filter((f) => f.fallback)) {
    const covered = new Set();
    for (const { root } of parsed) for (const s of fallbackSelectors(root, feature.fallback)) covered.add(s);
    fallbacks.set(feature, covered);
  }
  for (const { file, root } of parsed) {
    root.walk((node) => {
      for (const feature of CSS_FEATURES) {
        if (feature.version <= BASELINE || !feature.match(node)) continue;
        if (feature.handled === "legacy" && feature.version <= COMPLETE) continue;
        if (supportsAncestors(node).some((params) => !params.startsWith("not"))) continue;
        if (typeof feature.handled === "function" && feature.handled(node)) continue;
        if (feature.fallback && node.parent.selectors.every((s) => fallbacks.get(feature).has(s.replace(/\s+/g, " ")))) continue;
        const how =
          feature.version > COMPLETE
            ? "wrap it in @supports and give a fallback"
            : "the legacy generator cannot rewrite it";
        problems.push(
          `${file}:${node.source.start.line}  ${feature.name} (Chromium ${feature.version}): ${how}`,
        );
      }
    });
  }
  return problems;
}

/* -------------------------------------------------------------------- JS -- */

/** `guard`: a name whose feature test in the same file makes the use safe. */
export const JS_FEATURES = [
  { name: "Array#findLast", version: 97, pattern: /\.findLast(Index)?\(/ },
  { name: "structuredClone", version: 98, pattern: /\bstructuredClone\(/ },
  { name: "Array#at", version: 92, pattern: /\.at\(/ },
  { name: "Object.hasOwn", version: 93, pattern: /\bObject\.hasOwn\(/ },
  { name: "inert", version: 102, pattern: /(?<![\w-])inert=|\binert:\s*(true|!|undefined)|\.inert\s*=(?!=)|setAttribute\(\s*["']inert["']/, guard: "inert" },
  { name: "AbortSignal.timeout", version: 103, pattern: /\bAbortSignal\.timeout\b/, guard: "timeout" },
  { name: ":has() in a selector string", version: 105, pattern: /["'`][^"'`\n]*:has\([^"'`\n]*["'`]/ },
  { name: "checkVisibility", version: 105, pattern: /\bcheckVisibility\b/, guard: "checkVisibility" },
  { name: "dynamic viewport units in a style", version: 108, pattern: /["'`][^"'`\n]*\d[dsl]v[hw]\b[^"'`\n]*["'`]/ },
  { name: "Array#toSorted / toReversed / toSpliced / with", version: 110, pattern: /\.(toSorted|toReversed|toSpliced)\(|\.with\(\s*-?\w+\s*,/, guard: "toSorted" },
  { name: "color-mix() in a style", version: 111, pattern: /color-mix\(/ },
  { name: "View transitions", version: 111, pattern: /\bstartViewTransition\b/, guard: "startViewTransition" },
  { name: "String#isWellFormed", version: 111, pattern: /\.(isWellFormed|toWellFormed)\(/, guard: "isWellFormed" },
  { name: "Popover", version: 114, pattern: /\.(showPopover|hidePopover|togglePopover)\b|\bpopover=/, guard: "showPopover" },
  { name: "scrollend event", version: 114, pattern: /["'`]scrollend["'`]|\bonscrollend\b/, guard: "onscrollend" },
  { name: "AbortSignal.any", version: 116, pattern: /\bAbortSignal\.any\b/, guard: "any" },
  { name: "Object.groupBy / Map.groupBy", version: 117, pattern: /\b(Object|Map)\.groupBy\b/, guard: "groupBy" },
  { name: "Promise.withResolvers", version: 119, pattern: /\bPromise\.withResolvers\b/, guard: "withResolvers" },
  { name: "URL.canParse", version: 120, pattern: /\bURL\.canParse\b/, guard: "canParse" },
  { name: "Array.fromAsync", version: 121, pattern: /\bArray\.fromAsync\b/, guard: "fromAsync" },
  { name: "Set methods", version: 122, pattern: /\.(union|intersection|symmetricDifference|isSubsetOf|isSupersetOf|isDisjointFrom)\(/, guard: "union" },
];

/** Uses that are safe without a feature test in the file. */
export const JS_ALLOWED = [
  { feature: "inert", file: /src[\\/]primitives[\\/]/, reason: "src/legacy/inertRuntime.ts blocks focus and clicks where it is missing" },
  { feature: "scrollend event", file: /Carousel\.tsx$/, reason: "an extra listener: the scroll listener and a timeout do the work without it" },
  { feature: "color-mix() in a style", file: /src[\\/]theme[\\/]tokens\.ts$/, reason: "token source of theme.css, which the legacy generator rewrites" },
  { feature: "color-mix() in a style", file: /src[\\/]legacy[\\/]index\.ts$/, reason: "the feature test itself" },
  { feature: ":has() in a selector string", file: /src[\\/]legacy[\\/]index\.ts$/, reason: "the feature test itself" },
  { feature: "dynamic viewport units in a style", file: /src[\\/]legacy[\\/]index\.ts$/, reason: "the feature test itself" },
  { feature: "dynamic viewport units in a style", file: /src[\\/]theme[\\/]tokens\.ts$/, reason: "token source of theme.css, which the legacy generator rewrites" },
];

/** Comments out, line numbers kept. */
const stripComments = (source) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, (text) => text.replace(/[^\n]/g, " "))
    .replace(/(^|\s)\/\/.*$/gm, "$1");

/** @param {{ file: string, source: string }[]} files */
export function findJsProblems(files) {
  const problems = [];
  for (const { file, source } of files) {
    const text = stripComments(source);
    const lines = text.split("\n");
    for (const feature of JS_FEATURES) {
      if (feature.version <= BASELINE) continue;
      if (JS_ALLOWED.some((entry) => entry.feature === feature.name && entry.file.test(file))) continue;
      const guarded =
        feature.guard &&
        new RegExp(`["']${feature.guard}["']\\s+in\\b|typeof\\s+[\\w.]*\\b${feature.guard}\\b`).test(text);
      if (guarded) continue;
      lines.forEach((line, index) => {
        if (feature.pattern.test(line)) {
          problems.push(
            `${file}:${index + 1}  ${feature.name} (Chromium ${feature.version}): test for it, or list it in JS_ALLOWED with the reason`,
          );
        }
      });
    }
  }
  return problems;
}

/* --------------------------------------------------------------- generated -- */

/** Generated files whose content on disk differs. */
export function findStale(files, read) {
  return Object.entries(files)
    .filter(([file, text]) => read(file) !== text)
    .map(([file]) => `${file} is out of date: run npm run gen:legacy`);
}

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

function main() {
  const src = [...walk(path.join(repoRoot, "src"))].map((full) => ({
    full,
    file: path.relative(repoRoot, full).replaceAll("\\", "/"),
  }));
  const read = ({ full, file }) => ({ file, source: fs.readFileSync(full, "utf8") });
  const css = src.filter(({ file }) => file.endsWith(".css") && file !== "src/legacy/legacy.css");
  const js = src.filter(({ file }) => /\.tsx?$/.test(file) && !/\.(test\.tsx?|d\.ts)$/.test(file));

  const { result, files } = generateLegacy();
  const problems = [
    ...findCssProblems(css.map(read)),
    ...findJsProblems(js.map(read)),
    ...result.report.errors.map((error) => `legacy generator: ${error}`),
    ...findStale(files, (file) => {
      const full = path.join(repoRoot, file);
      return fs.existsSync(full) ? fs.readFileSync(full, "utf8") : undefined;
    }),
  ];
  if (problems.length) {
    console.error(`[check-compat] ${problems.length} problem(s):\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`[check-compat] OK — ${css.length} stylesheets, ${js.length} scripts.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
