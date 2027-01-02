import type { ReactNode } from "react";

/**
 * A slot value with nothing to show: `null`, `undefined`, a boolean, a string of
 * white space only, or an array of such values (also nested, or empty).
 */
export function isBlank(node: ReactNode): boolean {
  if (node == null || typeof node === "boolean") return true;
  if (typeof node === "string") return node.trim() === "";
  return Array.isArray(node) && node.every(isBlank);
}
