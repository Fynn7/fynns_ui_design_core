import type { ReactNode } from "react";

/** A slot value that renders nothing: `null`, `undefined`, a boolean or `""`. */
export function isBlank(node: ReactNode): boolean {
  return node == null || typeof node === "boolean" || node === "";
}
