import { createContext } from "react";
import { focusFirst } from "./focusable";

/** One open `DialogFrame`. */
export type DialogLayer = {
  /** Frame whose children render this one; portals keep the React ancestry. */
  parent: DialogLayer | null;
  modal: boolean;
  /** Set from the end of the enter step until the frame starts to close. */
  panel: HTMLElement | null;
  /** Where focus was before this frame took it. */
  returnFocus: HTMLElement | null;
};

/** Nearest enclosing frame, for nested frames and their content. */
export const DialogLayerContext = createContext<DialogLayer | null>(null);

/** Open frames, bottom to top. */
const open: DialogLayer[] = [];
/** Frames that took focus and have not given it back. */
const entered = new Set<DialogLayer>();

function isInside(layer: DialogLayer, ancestor: DialogLayer): boolean {
  for (let at = layer.parent; at; at = at.parent) if (at === ancestor) return true;
  return false;
}

/** Register an open frame. Returns the function that removes it. */
export function pushDialogLayer(layer: DialogLayer): () => void {
  // React runs child effects first, so a nested frame that opens in the same
  // commit registers before the frame around it.
  const firstInner = open.findIndex((other) => isInside(other, layer));
  open.splice(firstInner < 0 ? open.length : firstInner, 0, layer);
  return () => {
    const index = open.indexOf(layer);
    if (index >= 0) open.splice(index, 1);
  };
}

/** Only the topmost frame answers Escape and other page-wide keys. */
export function isTopDialogLayer(layer: DialogLayer): boolean {
  return open[open.length - 1] === layer;
}

/** Whether `layer` traps Tab for an event from `target`. */
export function trapsTab(layer: DialogLayer, target: Node): boolean {
  if (open.filter((other) => other.modal).pop() !== layer) return false;
  // A non-modal frame above keeps its own natural Tab order.
  return !open.some((other) => other !== layer && other.panel?.contains(target));
}

/**
 * Move focus into a frame once it is visible.
 *
 * @returns Function that gives focus back when the frame closes. Frames close in
 * any order, so it leaves focus alone while another open modal frame holds it.
 */
export function enterDialogLayer(layer: DialogLayer, panel: HTMLElement): () => void {
  const active = document.activeElement as HTMLElement | null;
  const inner = open.find((other) => isInside(other, layer) && other.panel?.contains(active));
  // An inner frame that entered first already holds focus; keep it there, but
  // the place to return to is the one it came from.
  layer.returnFocus = inner ? inner.returnFocus : active;
  layer.panel = panel;
  entered.add(layer);
  if (!inner) focusFirst(panel);

  return () => {
    layer.panel = null;
    entered.delete(layer);
    const target = layer.returnFocus;
    // Frames opened from this one must not return to a control that goes away.
    for (const other of entered) {
      if (panel.contains(other.returnFocus)) other.returnFocus = target;
    }
    const current = document.activeElement;
    const below = open.filter((other) => other.modal && other.panel).pop();
    if (!below?.panel) {
      target?.focus?.();
      return;
    }
    const lostFocus = !current || current === document.body || panel.contains(current);
    if (!lostFocus) return;
    if (below.panel.contains(target)) target?.focus();
    else focusFirst(below.panel);
  };
}
