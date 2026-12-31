/**
 * Writes `src/legacy/legacy.css` and `src/legacy/hasEntries.ts` from
 * `theme.css` and the component styles. Both are committed; `check:compat`
 * fails when they are stale. Run after editing any style: `npm run gen:legacy`.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildLegacy } from "./legacy-css.mjs";
import { readPrimitivesCss } from "./primitives-css.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const header =
  "/*\n" +
  " * GENERATED FILE -- do not edit by hand.\n" +
  " * Source: src/theme/theme.css + src/primitives/primitives.css\n" +
  " * Regenerate with: npm run gen:legacy\n" +
  " */\n";

/**
 * Rules the old-engine sheet has on top of the rewritten library.
 *
 * Old engines lay out once before the `:has()` marks are in place, so an
 * auto-growing textarea can measure itself too narrow and must be able to shrink
 * again. With reduced motion every change is a 1ms transition, which hides the
 * new height from that measurement.
 */
const OLD_ENGINE_RULES = `@media (prefers-reduced-motion: reduce) {
  .fynns-textarea--auto-grow {
    transition-property: none !important;
  }
}
`;

/** The sheet as the browser gets it from the barrel: tokens, then components. */
export function readLibraryCss(root = repoRoot) {
  return fs.readFileSync(path.join(root, "src/theme/theme.css"), "utf8") + readPrimitivesCss(root);
}

/** The two files as they should be on disk. */
export function generateLegacy(css = readLibraryCss()) {
  const result = buildLegacy({ css });
  const entries = result.hasEntries.map(({ id, scopes, branches }) => ({
    id,
    scopes,
    branches: branches.map(({ combinator, anchor, selector }) => [combinator, anchor, selector]),
  }));
  const module =
    header +
    'import type { Container, ContainerQuery } from "./containerRuntime";\n' +
    'import type { HasEntry } from "./hasRuntime";\n\n' +
    "/** The library's last rule: the rewritten sheet goes right after it. */\n" +
    `export const LIBRARY_END = ${JSON.stringify(result.libraryEnd)};\n\n` +
    "/** Attributes a mark can depend on. */\n" +
    `export const HAS_ATTRIBUTES: readonly string[] = ${JSON.stringify(result.hasAttributes)};\n\n` +
    "/** The library's query containers and the conditions asked of them. */\n" +
    `export const CONTAINERS: readonly Container[] = ${JSON.stringify(result.containers)};\n` +
    `export const CONTAINER_QUERIES: readonly ContainerQuery[] = ${JSON.stringify(result.containerQueries)};\n\n` +
    "/** One per distinct `:has()` argument of the library styles. */\n" +
    "export const HAS_ENTRIES: readonly HasEntry[] = [\n" +
    entries.map((entry) => `  ${JSON.stringify(entry)},\n`).join("") +
    "];\n";
  return {
    result,
    files: {
      "src/legacy/legacy.css": header + result.css + OLD_ENGINE_RULES,
      "src/legacy/hasEntries.ts": module,
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // It takes none: `--check` or a typo must not end in rewritten files.
  if (process.argv.length > 2) {
    console.error(`[gen-legacy] unknown argument: ${process.argv.slice(2).join(" ")} (stale files: npm run check:compat)`);
    process.exit(1);
  }
  const { result, files } = generateLegacy();
  if (result.report.errors.length) {
    console.error(`[gen-legacy] cannot rewrite:\n  ${result.report.errors.join("\n  ")}`);
    process.exit(1);
  }
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(repoRoot, file)), { recursive: true });
    fs.writeFileSync(path.join(repoRoot, file), text, "utf8");
    console.log(`Wrote ${file} (${(text.length / 1024).toFixed(0)} KB)`);
  }
  const { report, hasEntries, mixes, localMixes } = result;
  console.log(
    `[gen-legacy] ${hasEntries.length} :has() arguments, ${mixes.length} computed colours, ` +
      `${localMixes.length} mixes of local properties`,
  );
  console.log(`  currentColor approximated by --fynns-color-text in:\n    ${report.currentColor.join("\n    ")}`);
  console.log(`  rules no engine accepts (:has() inside :has()), left out:\n    ${report.omittedRules.join("\n    ")}`);
  console.log(`  container queries answered by the runtime:\n    ${report.containers.join("\n    ")}`);
}
