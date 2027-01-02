/**
 * Guard: Pagination rows-per-page Select must stay stock Keep-set Select.
 * Fail if absolute upward overlay CSS is reintroduced under .fynns-pagination-bar.
 * Slug: Pagination Select invents absolute overlay (≥ 0.5.208 portaled menu).
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readPrimitivesCss } from "./primitives-css.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const css = readPrimitivesCss(root);

if (!/\.fynns-pagination-bar\s*\{/.test(css)) {
  console.error("check:pagination-select: missing .fynns-pagination-bar rule in src/primitives/css");
  process.exit(1);
}
const banned = [
  /pagination-bar__start\s*>\s*\.fynns-select\s*>\s*\.fynns-search-bar-panel\s*\{[^}]*position:\s*absolute/is,
  /pagination-bar__start\s*>\s*\.fynns-select\s*>\s*\.fynns-search-bar-panel\s*\{[^}]*bottom:\s*100%/is,
];
for (const re of banned) {
  if (re.test(css)) {
    console.error(
      "check:pagination-select: FORBIDDEN absolute upward overlay CSS under .fynns-pagination-bar (use stock #select portaled .fynns-select-menu).",
    );
    process.exit(1);
  }
}
console.log("check:pagination-select: ok (no absolute overlay)");
