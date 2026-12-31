import {
  createContext,
  forwardRef,
  useContext,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import {
  actionsAreIcons,
  leadingIsGlyph,
  leadingIsPicture,
  partitionCatalogTrailing,
  type CatalogTrailingMetaAlign,
} from "./catalogRowGeometry";
import { OverflowTip, overflowTipText } from "./OverflowTip";
import { isBlank } from "./internal/isBlank";
import { join } from "./internal/join";
import type { FynnsNamed } from "./internal/elementTypeName";

export type ListTrailingMetaAlign = CatalogTrailingMetaAlign;

export type ListProps = HTMLAttributes<HTMLUListElement> & {
  /**
   * Plain `trailingSupportingText` column across sibling rows. Pass `"start"`
   * for date / kind / timestamp catalogs: shared
   * `--fynns-list-trailing-meta-min-width` column (box **and** glyph start
   * edges align — **start-ink** ≥ **0.5.13**; not 0.4.148 end-ink that
   * staggered short dates). Ellipsizes when squeezed (≥ 0.4.145). Default
   * **omit** = content-width meta hugged to the trailing edge (short status
   * like “Current” stays next to actions — not stranded in a 17ch band).
   * Live: `#list` org+dates / run-summary
   * (`start`) vs Applications-style status+delete (default).
   */
  trailingMetaAlign?: ListTrailingMetaAlign;
  /**
   * Rows grow instead of ellipsizing: overline, headline, supporting and
   * trailing text wrap, and the side insets shrink. Trailing text sits level
   * with the first line, or under the title when both do not fit; end actions
   * take their own line where the title would get under half the row. Row
   * minimum height is unchanged. For narrow screens. Default false.
   */
  wrap?: boolean;
};

const ListWrapContext = createContext(false);

/**
 * M3 content List — vertical index of text / images for main content,
 * search results, settings, etc. Sidebar destinations: prefer
 * `NavigationDrawer` / `NavigationRail` / `NavigationBar` (not deleted
 * `ListGroup` / `ListRow` — see `llm/BREAKING_PURGE.md`).
 *
 * **Catalog / path / link rows:** one `List` of `ListItem`s — never wrap each
 * entry in `Surface` / `Card` (fat cards). See AGENTS.md **Content density**.
 *
 * **Expandable trees:** `ListItem`s must be **direct** `ul` children. Nested
 * `List` / `.fynns-table-wrap` belong in `ListItem` `detail` (same `<li>`;
 * JSX `children` is an alias), not a wrapper `div` around the item — and
 * **never** a `Collapsible` / `Card` as a List child (`ul > div` + flex-shrink
 * crushes bordered shells to skeleton pills). Expand via the row `onClick`;
 * keep the leading chevron decorative (`aria-hidden`; `ChevronRight` rotates
 * when `aria-expanded` is set). Keep `detail` mounted — core fades with
 * `.fynns-expand`; do not `detail={open ? … : null}`.
 * @see https://m3.material.io/components/lists/overview
 */
export const List = forwardRef<HTMLUListElement, ListProps>(function List(
  { className, trailingMetaAlign, wrap = false, ...rest },
  ref,
) {
  return (
    <ListWrapContext.Provider value={wrap}>
      <ul
        {...rest}
        {...(wrap ? { "data-wrap": "true" } : null)}
        ref={ref}
        data-trailing-meta-align={trailingMetaAlign || undefined}
        className={join("fynns-list", className)}
      />
    </ListWrapContext.Provider>
  );
});

export type ListItemLines = 1 | 2 | 3;

export type ListItemProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "type"
> & {
  /** Primary label (M3 headline / label text). */
  headline: ReactNode;
  /** Secondary body under the headline. */
  supportingText?: ReactNode;
  /** Small label above the headline (forces three-line height when present). */
  overline?: ReactNode;
  /**
   * Leading icon, avatar, image, or enable **`Checkbox`** (path/repo catalogs ≥
   * **0.5.168**). Decorative glyphs should set `aria-hidden` on themselves —
   * this slot is **not** force-hidden (Checkbox / other controls must stay in
   * the a11y tree). Expand chevrons stay decorative; disclosure is still row
   * `onClick` + `aria-expanded`. **`Checkbox` leading requires
   * `interactive={false}`** — never nest an input inside the row `button`.
   */
  leading?: ReactNode;
  /**
   * Trailing slot: decorative chevron **or** row actions (`IconButton` /
   * `.fynns-control-cluster`). Action clusters stay a **sibling** of the row
   * control (valid HTML — never nest a button in a button). Decorative
   * chevrons / glyphs render **inside** the row so click + hover match the
   * host wash. Never park actions in `.fynns-list-item-trailing-icon` (16dp
   * crushes clusters). Prefer `ghost` **`md`** IconButtons on destination
   * catalog surfaces (same size as sibling ControlRow tool strips); dense-only
   * Card heads may use `sm` when no md strip shares the surface.
   */
  trailing?: ReactNode;
  /**
   * Compact meta at the trailing edge (duration, count, status, dates, …).
   * Optional `.fynns-control-cluster` of muted spans — not `ControlRow`.
   * Duration units are spaced (`1m 47s`, never `1m47s`) — consumer-owned
   * strings. Cross-row **column** for mixed-length dates / timestamps →
   * parent `List` `trailingMetaAlign="start"` (column ink **start**-aligned ≥
   * **0.5.13**); short status beside IconButton `--with-end` leave that prop
   * unset so meta hugs the end. **Inspector** rows (Select / labeled Button
   * trailing ≥ **0.5.56**): gap / status meta is co-located in the pinned
   * end strip (before the action cluster) so it stays glued to CTA|Select
   * when end widths vary — do not invent a second private status column.
   */
  trailingSupportingText?: ReactNode;
  /**
   * Nested catalog / table under this row. Renders **inside the same `<li>`**
   * so the parent `List` stays `ul > li`. Use a nested `List` or
   * `.fynns-table-wrap.fynns-scroll` — never wrap this `ListItem` in a `div`.
   * Prefer `detail` over JSX `children` (same slot; `detail` wins).
   */
  detail?: ReactNode;
  /** Alias of `detail` — nested tree / table in this `<li>`. */
  children?: ReactNode;
  /**
   * Extra class on the outer `<li>` (layout hooks only). Do **not** wrap
   * `ListItem` in a `div` — that breaks `ul > li` and clips the selected
   * pill. Do **not** paint start ticks, inset rails, or a second host wash
   * for builtin / readonly kind — use `leading` + `trailingSupportingText`.
   * `className` stays on the row control.
   */
  hostClassName?: string;
  /**
   * Row height band. Default inferred: overline → 3; supportingText → 2;
   * else 1 (56 / 72 / 88dp).
   */
  lines?: ListItemLines;
  /**
   * Selected / active row — `secondary-container` + `radius-3xl` (same
   * long-strip highlight as `NavigationDrawerItem` / Select / menu).
   */
  selected?: boolean;
  /**
   * When false, renders a non-interactive surface (`div`) instead of a
   * button. Default true when `onClick` is set; otherwise false.
   */
  interactive?: boolean;
};

function resolveLines(
  lines: ListItemLines | undefined,
  overline: ReactNode | undefined,
  supportingText: ReactNode | undefined,
): ListItemLines {
  if (lines != null) return lines;
  if (overline != null) return 3;
  if (supportingText != null) return 2;
  return 1;
}

/**
 * M3 ListItem — one-, two-, or three-line content row with optional
 * leading / trailing slots. Use inside `List`.
 *
 * Trailing **actions** sit **outside** the row control so `IconButton` /
 * menus stay valid HTML **and** keep ghost-md size — even when
 * `interactive={false}` (static row + end actions). Decorative chevrons
 * stay **inside** the row. The **host** paints one `radius-3xl` hover /
 * selected wash (including trailing actions via host `:hover`) so actions
 * are not a floating island. Path / link catalogs: headline + supporting
 * path + trailing ghost actions — not a padded `Surface` per row.
 * Expandable trees: `detail` stays in this `<li>`; set `aria-expanded` on
 * the row and **keep `detail` mounted** (core fades via `.fynns-expand` —
 * do not `detail={open ? … : null}`). Leading chevron stays `ChevronRight`;
 * open state rotates via `aria-expanded`. String `headline` /
 * `supportingText` / `trailingSupportingText` / `overline` use `OverflowTip`
 * (ellipsis + Tooltip when clipped — never `title=`). Prefer OverflowTip over
 * a permanent Tooltip so tips stay disabled when the line fits. Control-cluster
 * / `__grow` / `.fynns-table-meta` compositions stay caller-owned — wrap those
 * string cells in OverflowTip at the call site. Do not put `Divider` between
 * ListItem rows — sibling gap + pills separate rows.
 */
export const ListItem = forwardRef<HTMLButtonElement | HTMLDivElement, ListItemProps>(function ListItem(
  {
    headline,
    supportingText,
    overline,
    leading,
    trailing,
    trailingSupportingText,
    detail,
    children,
    lines: linesProp,
    selected = false,
    interactive: interactiveProp,
    disabled = false,
    className,
    hostClassName,
    onClick,
    "aria-expanded": ariaExpanded,
    ...rest
  },
  ref,
) {
  const wrap = useContext(ListWrapContext);
  const lines = resolveLines(linesProp, overline, supportingText);
  const interactive = interactiveProp ?? onClick != null;
  const detailOpen =
    ariaExpanded === true || ariaExpanded === "true";
  const detailDisclosure = ariaExpanded !== undefined && ariaExpanded !== null;
  const itemClass = join(
    "fynns-list-item",
    `fynns-list-item--${lines}`,
    selected && "fynns-list-item--selected",
    interactive && "fynns-list-item--interactive",
    disabled && "fynns-list-item--disabled",
    wrap && "fynns-list-item--wrap",
    wrap && overline != null && "fynns-list-item--overline",
    className,
  );

  const leadingNode =
    leading != null ? (
      <span className="fynns-list-item-leading">{leading}</span>
    ) : null;

  // `wrap` shows the full text, so there is nothing for a tooltip to reveal.
  const headlineTip = wrap ? null : overflowTipText(headline);
  const supportingTip = wrap ? null : overflowTipText(supportingText);
  const trailingTextTip = wrap ? null : overflowTipText(trailingSupportingText);
  const overlineTip = wrap ? null : overflowTipText(overline);

  const contentNode = (
    <span className="fynns-list-item-content">
      {overline != null ? (
        <span className="fynns-list-item-overline">
          {overlineTip != null ? (
            <OverflowTip content={overlineTip}>{overline}</OverflowTip>
          ) : (
            overline
          )}
        </span>
      ) : null}
      <span className="fynns-list-item-headline">
        {headlineTip != null ? (
          <OverflowTip content={headlineTip}>{headline}</OverflowTip>
        ) : (
          headline
        )}
      </span>
      {supportingText != null ? (
        <span className="fynns-list-item-supporting">
          {supportingTip != null ? (
            <OverflowTip content={supportingTip}>{supportingText}</OverflowTip>
          ) : (
            supportingText
          )}
        </span>
      ) : null}
    </span>
  );

  // `wrap` has no trailing text for an empty or boolean value.
  const hasMeta = wrap ? !isBlank(trailingSupportingText) : trailingSupportingText != null;
  const metaTrailing =
    hasMeta ? (
      <span className="fynns-list-item-trailing-text">
        {trailingTextTip != null ? (
          <OverflowTip content={trailingTextTip}>
            {trailingSupportingText}
          </OverflowTip>
        ) : (
          trailingSupportingText
        )}
      </span>
    ) : null;

  const partition = partitionCatalogTrailing({
    trailing,
    hasTrailingSupportingText: hasMeta,
    // `wrap` keeps end actions in the flow, so the text never has to move there.
    pinInspectorMeta: !wrap,
  });
  const endMeta = partition.placeMetaInEnd ? metaTrailing : null;
  const rowMeta = partition.placeMetaInRow ? metaTrailing : null;
  const chromeTrailing = partition.chromeTrailing;
  const innerTrailing =
    rowMeta != null || chromeTrailing != null ? (
      <span className="fynns-list-item-trailing">
        {rowMeta}
        {chromeTrailing}
      </span>
    ) : null;
  // With `wrap`, trailing text shares a column with the title so it can drop
  // under it; decorative trailing stays at the row end.
  const body = wrap ? (
    <>
      <span className="fynns-list-item-main">
        {contentNode}
        {rowMeta != null ? (
          <span className="fynns-list-item-trailing fynns-list-item-trailing--meta">{rowMeta}</span>
        ) : null}
      </span>
      {chromeTrailing != null ? (
        <span className="fynns-list-item-trailing">{chromeTrailing}</span>
      ) : null}
    </>
  ) : (
    <>
      {contentNode}
      {innerTrailing}
    </>
  );

  const endTrailing =
    partition.endAction != null ? (
      <span className="fynns-list-item-trailing fynns-list-item-trailing--end">
        {endMeta}
        {partition.endAction}
      </span>
    ) : null;

  const nested = detail ?? children;
  const hasDetail = nested != null && nested !== false;
  const rowClass = itemClass;

  const rowControl = interactive ? (
    <button
      {...rest}
      ref={ref as Ref<HTMLButtonElement>}
      type="button"
      className={rowClass}
      disabled={disabled}
      aria-expanded={ariaExpanded}
      aria-current={selected ? "true" : undefined}
      onClick={onClick}
    >
      {leadingNode}
      {body}
    </button>
  ) : (
    <div
      {...(rest as HTMLAttributes<HTMLDivElement>)}
      ref={ref as Ref<HTMLDivElement>}
      className={rowClass}
      aria-disabled={disabled || undefined}
      aria-expanded={ariaExpanded}
    >
      {leadingNode}
      {body}
    </div>
  );

  const row = (
    <>
      {rowControl}
      {endTrailing}
    </>
  );

  const liveInteractive = interactive && !disabled;
  const hostStateClass = join(
    liveInteractive && "fynns-list-item-host--interactive",
    selected && "fynns-list-item-host--selected",
  );
  const rowShellClass = join(
    "fynns-list-item-row",
    liveInteractive && "fynns-list-item-row--interactive",
    selected && "fynns-list-item-row--selected",
  );

  const detailNode =
    hasDetail && detailDisclosure ? (
      <div
        className="fynns-expand"
        data-state={detailOpen ? "open" : "closed"}
        aria-hidden={!detailOpen}
      >
        <div className="fynns-expand-inner">
          <div className="fynns-list-item-detail" inert={detailOpen ? undefined : true}>
            {nested}
          </div>
        </div>
      </div>
    ) : hasDetail ? (
      <div className="fynns-list-item-detail">{nested}</div>
    ) : null;

  return (
    <li
      className={join(
        "fynns-list-item-host",
        wrap && "fynns-list-item-host--wrap",
        wrap &&
          leading != null &&
          (leadingIsGlyph(leading)
            ? "fynns-list-item-host--wrap-glyph"
            : "fynns-list-item-host--wrap-figure"),
        wrap && leadingIsPicture(leading) && "fynns-list-item-host--wrap-lead-wide",
        wrap && chromeTrailing != null && "fynns-list-item-host--wrap-chrome",
        wrap &&
          !isBlank(chromeTrailing) &&
          !actionsAreIcons(chromeTrailing) &&
          "fynns-list-item-host--wrap-chrome-wide",
        wrap && !actionsAreIcons(partition.endAction) && "fynns-list-item-host--wrap-wide",
        hostStateClass,
        endTrailing != null && "fynns-list-item-host--with-end",
        hasDetail && "fynns-list-item-host--with-detail",
        detailDisclosure && "fynns-list-item-host--disclosure",
        hostClassName,
      )}
    >
      {hasDetail ? <div className={rowShellClass}>{row}</div> : row}
      {detailNode}
    </li>
  );
});

(List as FynnsNamed).fynnsName = "List";
(ListItem as FynnsNamed).fynnsName = "ListItem";
