/** The part only old engines download: see `index.ts`. */
import sheet from "./legacy.css?inline";
import { HAS_ATTRIBUTES, HAS_ENTRIES, LIBRARY_END } from "./hasEntries";
import { startHasRuntime } from "./hasRuntime";
import { startInertRuntime } from "./inertRuntime";
import { placeSheet } from "./placeSheet";

export function install({ css, inert }: { css: boolean; inert: boolean }): () => void {
  const undo: (() => void)[] = [];
  if (css) {
    undo.push(placeSheet(sheet, LIBRARY_END));
    undo.push(startHasRuntime(HAS_ENTRIES, HAS_ATTRIBUTES).stop);
  }
  if (inert) undo.push(startInertRuntime());
  return () => {
    for (const step of undo.reverse()) step();
  };
}
