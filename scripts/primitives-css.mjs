/**
 * Component CSS as the browser gets it: `src/primitives/primitives.css` with its
 * `@import`s replaced by the files they name, in cascade order. Checks search this
 * text, so moving a rule between files cannot hide it from them.
 */
import fs from "node:fs";
import path from "node:path";

export function readPrimitivesCss(root) {
  const barrel = path.join(root, "src/primitives/primitives.css");
  const files = [...fs.readFileSync(barrel, "utf8").matchAll(/^@import "(.+?)";$/gm)];
  if (files.length === 0) throw new Error(`no @import found in ${barrel}`);
  return files
    .map(([, rel]) => fs.readFileSync(path.join(path.dirname(barrel), rel), "utf8"))
    .join("");
}
