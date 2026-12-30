#!/usr/bin/env node
/**
 * Every `var(--name)` without a fallback must resolve to a custom property that
 * something defines. A misspelled token parses fine and then silently drops the
 * whole declaration at computed-value time.
 *
 * Definitions: `--name:` in CSS, plus `"--name":` / `["--name"]:` style keys and
 * `setProperty("--name")` in TS. Names built at runtime (`--x-${id}`) are skipped.
 *
 * Roots build on the ones before them: the library must define what it uses by
 * itself, while the sandbox may also use what the library defines.
 *
 * Usage: node scripts/check-css-vars.mjs [root ...]   (default: src, examples/sandbox/src)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_ROOTS = ["src", "examples/sandbox/src"].map((dir) => path.join(repoRoot, dir));

const blank = (text) => text.replace(/[^\n]/g, " ");
/** Remove comments but keep offsets, so reported line numbers stay right. */
const stripComments = (source, isCss) => {
  const blocks = source.replace(/\/\*[\s\S]*?\*\//g, blank);
  return isCss ? blocks : blocks.replace(/(^|\s)\/\/.*$/gm, blank);
};

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (/\.(css|tsx?)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) yield full;
  }
}

/** @param {{ file: string, source: string }[]} files */
export function findUndefinedVars(files) {
  const defined = new Set();
  const uses = [];
  for (const { file, source } of files) {
    const isCss = file.endsWith(".css");
    const text = stripComments(source, isCss);
    const definitions = isCss
      ? /(?<![\w-])(--[\w-]+)\s*:/g
      : /["'`](--[\w-]+)["'`](?=\s*(?:\]\s*)?(?:as [^:\]]+\]\s*)?:)|setProperty\(\s*["'`](--[\w-]+)["'`]/g;
    for (const match of text.matchAll(definitions)) defined.add(match[1] ?? match[2]);
    // `)` right after the name means there is no fallback.
    for (const match of text.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) {
      uses.push({ name: match[1], file, line: text.slice(0, match.index).split("\n").length });
    }
  }
  return uses.filter((use) => !defined.has(use.name));
}

/** @param {{ file: string, source: string }[][]} roots files per root, base first */
export function findUndefinedByRoot(roots) {
  return roots.flatMap((files, index) => {
    const own = new Set(files.map(({ file }) => file));
    return findUndefinedVars(roots.slice(0, index + 1).flat()).filter((use) => own.has(use.file));
  });
}

function main(roots) {
  const filesByRoot = roots.map((root) =>
    [...walk(root)].map((file) => ({ file, source: fs.readFileSync(file, "utf8") })),
  );
  const files = filesByRoot.flat();
  const missing = findUndefinedByRoot(filesByRoot);
  if (missing.length > 0) {
    console.error(`[check-css-vars] ${missing.length} use(s) of an undefined property without a fallback:`);
    for (const { name, file, line } of missing) {
      console.error(`  ${path.relative(process.cwd(), file)}:${line}  ${name}`);
    }
    process.exit(1);
  }
  console.log(`[check-css-vars] OK — ${files.length} files.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const roots = process.argv.slice(2).map((root) => path.resolve(root));
  main(roots.length > 0 ? roots : DEFAULT_ROOTS);
}
