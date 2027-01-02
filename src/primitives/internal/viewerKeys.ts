import { isTopDialogLayer, type DialogLayer } from "./dialogStack";

const EDITABLE_SELECTOR =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]';

/**
 * Whether a page-wide key press is the image viewer's to answer: nobody handled
 * it, it is not a browser shortcut or typed into a field, and no other dialog
 * lies on top of `layer`. Shift is left to the caller (`+` needs it).
 */
export function isViewerKey(event: KeyboardEvent, layer: DialogLayer | null): boolean {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return false;
  if (event.target instanceof Element && event.target.closest(EDITABLE_SELECTOR)) return false;
  return layer != null && isTopDialogLayer(layer);
}
