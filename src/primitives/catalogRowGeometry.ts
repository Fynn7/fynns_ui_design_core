import { isValidElement, type ReactNode } from "react";
import { DropdownMenu } from "./DropdownMenu";
import { IconButton } from "./IconButton";
import { elementTypeName, type FynnsNamed } from "./internal/elementTypeName";

/**
 * Shared catalog-row geometry for ListItem and TimelineItem.
 *
 * Decides whether `trailing` stays **outside** the interactive row control
 * (`--with-end` / end sibling) so IconButton / clusters never nest inside a
 * `<button>`. Also partitions meta vs chrome vs end action for skins.
 * Skins stay separate (List pill vs Timeline rail) — this module owns only
 * the nesting / action-vs-decorative / meta-band decision.
 *
 * Internal seam — not a public Consumer API.
 */

/** As {@link elementTypeName}, plus DOM tags and a consumer's `forwardRef` render name. */
function elementName(type: unknown): string {
  if (typeof type === "string") return type;
  const own = elementTypeName(type);
  if (own) return own;
  if (type && typeof type === "object" && "render" in type) {
    return elementTypeName((type as { render?: unknown }).render);
  }
  return "";
}

/**
 * True when `trailing` must stay outside the row control (IconButton / cluster).
 * Prefer **outside** for unknown / minified composites so production builds
 * never nest `<button>` inside the interactive row (Vite name-mangling lesson).
 * Only leave clearly decorative leaves (text, svg, `*Icon`) inside.
 */
export function trailingIsRowAction(node: ReactNode, depth = 0): boolean {
  if (node == null || typeof node === "boolean" || depth > 5) return false;
  if (typeof node === "string" || typeof node === "number") return false;
  if (Array.isArray(node)) {
    return node.some((child) => trailingIsRowAction(child, depth));
  }
  if (!isValidElement(node)) return false;

  if (node.type === "button" || node.type === "a") return true;
  if (typeof node.type === "string") {
    if (node.type === "svg" || node.type === "path" || node.type === "span") {
      return trailingIsRowAction(
        (node.props as { children?: ReactNode }).children,
        depth + 1,
      );
    }
    return true;
  }

  const name = elementName(node.type);
  const className = (node.props as { className?: unknown }).className;
  if (
    typeof className === "string" &&
    /fynns-btn|fynns-control-cluster/.test(className)
  ) {
    return true;
  }
  if (/IconButton|Button|SplitButton|DropdownMenu|Tooltip/.test(name)) {
    return true;
  }
  // Named decorative glyphs (ChevronRightIcon, …) stay inside the row.
  if (/Icon$/.test(name)) return false;
  // Fragment / anonymous wrappers: inspect children; empty → treat as action.
  const children = (node.props as { children?: ReactNode }).children;
  if (children != null && (name === "" || /Fragment/.test(name))) {
    return trailingIsRowAction(children, depth + 1);
  }
  // Unknown or minified component names → outside (safe nesting).
  return true;
}

/**
 * True when `--with-end` must pin in-flow (Select / labeled Button) instead of
 * IconButton overlay reveal. Mirrors list-item-trailing.css `:has(.fynns-select)` /
 * `.fynns-btn:not(.fynns-btn--icon)`. Used so gap meta
 * (`trailingSupportingText`) can co-locate in the end strip without hiding
 * under IconButton opacity:0 reveal.
 */
export function trailingIsPinnedInspectorEnd(node: ReactNode, depth = 0): boolean {
  if (node == null || typeof node === "boolean" || depth > 5) return false;
  if (typeof node === "string" || typeof node === "number") return false;
  if (Array.isArray(node)) {
    return node.some((child) => trailingIsPinnedInspectorEnd(child, depth));
  }
  if (!isValidElement(node)) return false;

  const className = (node.props as { className?: unknown }).className;
  if (typeof className === "string") {
    if (/\bfynns-select\b/.test(className)) return true;
    if (/\bfynns-btn\b/.test(className) && !/\bfynns-btn--icon\b/.test(className)) {
      return true;
    }
  }

  const name = elementName(node.type);
  if (/^Select$|Select\b/.test(name) && !/IconButton/.test(name)) return true;
  // The library's `Button` never matched by name (bundlers call it `Button2`):
  // its meta stays in the row and CSS alone pins the strip. Keep it that way.
  const libraryButton = (node.type as FynnsNamed).fynnsName === "Button";
  if (!libraryButton && /^Button$|SplitButton/.test(name)) return true;

  const children = (node.props as { children?: ReactNode }).children;
  if (children != null) {
    return trailingIsPinnedInspectorEnd(children, depth + 1);
  }
  return false;
}

/** A leading `<svg>` or `*Icon`, no wider than the list's icon slot. */
export function leadingIsGlyph(node: ReactNode): boolean {
  // Bundlers may number a renamed function: `ArchiveIcon2`.
  return isValidElement(node) && (node.type === "svg" || /Icon\d*$/.test(elementName(node.type)));
}

/** As wide as `--fynns-size-icon-target`, in px. */
const ICON_TARGET_PX = 40;

/**
 * A leading picture (`img`, `video`, `canvas`, also inside DOM wrappers) not
 * declared, through a numeric `width`, to be as small as an icon target. A
 * component that draws one cannot be seen into.
 */
export function leadingIsPicture(node: ReactNode, depth = 0): boolean {
  if (depth > 5) return false;
  if (Array.isArray(node)) return node.some((child) => leadingIsPicture(child, depth + 1));
  if (!isValidElement(node) || typeof node.type !== "string" || node.type === "svg") return false;
  const { width, children } = node.props as { width?: number | string; children?: ReactNode };
  if (/^(img|video|canvas)$/.test(node.type)) return !(Number(width) <= ICON_TARGET_PX);
  return leadingIsPicture(children, depth + 1);
}

/**
 * True when row actions are only icon-sized ones: `IconButton`s, alone or in
 * wrappers (a cluster, `Tooltip`, the `trigger` of an `iconOnly` menu). A
 * label anywhere, a menu button with its chevron, or anything unrecognized
 * counts as wide. Component identity, not names, which
 * bundlers change.
 */
export function actionsAreIcons(node: ReactNode, depth = 0): boolean {
  if (node == null || typeof node === "boolean") return true;
  if (depth > 5) return false;
  if (Array.isArray(node)) return node.every((child) => actionsAreIcons(child, depth + 1));
  if (!isValidElement(node)) return false;
  if (node.type === IconButton || leadingIsGlyph(node)) return true;
  const { trigger, children, iconOnly } = node.props as {
    trigger?: ReactNode;
    children?: ReactNode;
    iconOnly?: boolean;
  };
  // Not `iconOnly`, the menu button is a labeled one with a chevron.
  if (node.type === DropdownMenu && !iconOnly) return false;
  const inner = trigger ?? children;
  return inner != null && actionsAreIcons(inner, depth + 1);
}

/** Shared min-width trailing meta column (`"start"`) for date / timestamp catalogs. */
export type CatalogTrailingMetaAlign = "start";

export type CatalogTrailingPartition = {
  /** Park trailing outside the row control (`--with-end`). */
  withEnd: boolean;
  /** List inspector Select/CTA: park supporting meta in the end strip. */
  placeMetaInEnd: boolean;
  /** Supporting meta stays inside the row (default / Timeline). */
  placeMetaInRow: boolean;
  /** Decorative trailing that stays inside the row control. */
  chromeTrailing: ReactNode | null;
  /** Action trailing rendered in the end sibling. */
  endAction: ReactNode | null;
};

/**
 * Partition catalog trailing into row chrome vs end action / meta bands.
 * List passes `pinInspectorMeta: true`; Timeline omits it.
 */
export function partitionCatalogTrailing(opts: {
  trailing?: ReactNode;
  hasTrailingSupportingText: boolean;
  /** When true, co-locate supporting meta with pinned inspector end. */
  pinInspectorMeta?: boolean;
}): CatalogTrailingPartition {
  const trailing = opts.trailing;
  const actionTrailing = trailing != null && trailingIsRowAction(trailing);
  const pinnedInspectorEnd =
    Boolean(opts.pinInspectorMeta) &&
    actionTrailing &&
    trailing != null &&
    trailingIsPinnedInspectorEnd(trailing);
  const hasMeta = opts.hasTrailingSupportingText;

  return {
    withEnd: actionTrailing,
    placeMetaInEnd: Boolean(pinnedInspectorEnd && hasMeta),
    placeMetaInRow: Boolean(hasMeta && !pinnedInspectorEnd),
    chromeTrailing: trailing != null && !actionTrailing ? trailing : null,
    endAction: actionTrailing && trailing != null ? trailing : null,
  };
}
