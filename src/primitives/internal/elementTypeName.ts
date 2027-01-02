/**
 * Component names that survive a production build.
 *
 * Row geometry and the chat block rules ask what an element is. Bundlers rename
 * or drop function names, so the library's own components carry a static
 * `fynnsName`, set in their own module (nothing here imports them). Consumer
 * components fall back to `displayName`, then the function name.
 */
export type FynnsNamed = { fynnsName?: string };

export function elementTypeName(type: unknown): string {
  if (typeof type !== "function" && (typeof type !== "object" || type === null)) return "";
  const { fynnsName, displayName, name } = type as FynnsNamed & {
    displayName?: unknown;
    name?: unknown;
  };
  return String(fynnsName || displayName || name || "");
}

/**
 * Marks a library icon. A call, so that `/* @__PURE__ *\/` lets every bundler
 * drop the icons nobody imports; a property assignment would keep them all.
 */
export function ownIcon<T extends object>(icon: T): T {
  (icon as FynnsNamed).fynnsName = "Icon";
  return icon;
}
