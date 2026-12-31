/** The part only old engines download: see `index.ts`. */
import sheet from "./legacy.css?inline";
import { startContainerRuntime } from "./containerRuntime";
import { CONTAINERS, CONTAINER_QUERIES, HAS_ATTRIBUTES, HAS_ENTRIES, LIBRARY_END } from "./hasEntries";
import { startHasRuntime } from "./hasRuntime";
import { startInertRuntime } from "./inertRuntime";
import { placeSheet } from "./placeSheet";

export type Needs = { css: boolean; inert: boolean };

export function install({ css, inert }: Needs): () => void {
  const undo: (() => void)[] = [];
  if (css) {
    undo.push(placeSheet(sheet, LIBRARY_END));
    undo.push(startHasRuntime(HAS_ENTRIES, HAS_ATTRIBUTES).stop);
    // Also where the engine knows `@container` (Chromium 105–110): the sheet's
    // rewritten rules come after the library's queries and would override them.
    undo.push(startContainerRuntime(CONTAINERS, CONTAINER_QUERIES));
  }
  if (inert) undo.push(startInertRuntime());
  return () => {
    for (const step of undo.reverse()) step();
  };
}
