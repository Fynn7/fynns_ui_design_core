import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from "react";
import {
  partitionCatalogTrailing,
  type CatalogTrailingMetaAlign,
} from "./catalogRowGeometry";
import { CheckIcon } from "./icons";
import { OverflowTip, overflowTipText } from "./OverflowTip";
import { isBlank } from "./internal/isBlank";
import { join } from "./internal/join";
import type { FynnsNamed } from "./internal/elementTypeName";

export type TimelineTrailingMetaAlign = CatalogTrailingMetaAlign;

export type TimelineProps = HTMLAttributes<HTMLOListElement> & {
  /**
   * Plain `trailingSupportingText` column across sibling items. Pass
   * `"start"` for date catalogs (shared min-width column; **start**-aligned
   * ink so short and long dates share one glyph start edge — ≥ 0.5.13).
   * Live: `#timeline`.
   */
  trailingMetaAlign?: TimelineTrailingMetaAlign;
  /**
   * Rows grow instead of ellipsizing: headline, supporting text and date wrap,
   * the date (and `statusLabel`) sits on its own line above the headline, and
   * `trailingMetaAlign` has no effect. For narrow screens. Default false.
   */
  wrap?: boolean;
};

const TimelineWrapContext = createContext(false);

const STATUS_TEXT = { done: "Done", current: "Current", upcoming: "Upcoming" } as const;

export type TimelineItemStatus = keyof typeof STATUS_TEXT;

/**
 * The line into an `upcoming` node is dashed, and the row above draws most of
 * it. CSS cannot look at the next sibling without `:has()`, so mark that row.
 */
function markNextStatus(
  host: Element | null | undefined,
  next: Element | null | undefined = host?.nextElementSibling,
) {
  if (!host) return;
  if (next?.getAttribute("data-status") === "upcoming") {
    host.setAttribute("data-next-status", "upcoming");
  } else {
    host.removeAttribute("data-next-status");
  }
}

/**
 * Chronological timeline for experience / history catalogs.
 *
 * Vertical rail + nodes — **not** List `radius-3xl` pills, **not**
 * ChatActivity tool status, **not** Tree. Do **not** paint List start
 * ticks / inset rails to fake this. Live: sandbox `#timeline`.
 */
export const Timeline = forwardRef<HTMLOListElement, TimelineProps>(
  function Timeline({ className, trailingMetaAlign, wrap = false, ...rest }, ref) {
    const listRef = useRef<HTMLOListElement>(null);
    useImperativeHandle(ref, () => listRef.current!, []);
    // Memoized rows do not re-render when a sibling leaves or moves.
    useLayoutEffect(() => {
      for (const host of listRef.current?.children ?? []) markNextStatus(host);
    });
    return (
      <TimelineWrapContext.Provider value={wrap}>
        <ol
          {...rest}
          {...(wrap ? { "data-wrap": "true" } : null)}
          ref={listRef}
          data-trailing-meta-align={trailingMetaAlign || undefined}
          className={join("fynns-timeline", className)}
        />
      </TimelineWrapContext.Provider>
    );
  },
);

export type TimelineItemProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "type"
> & {
  /** Primary label (role / title). */
  headline: ReactNode;
  /** Secondary line (organization only for role / org history rows). */
  supportingText?: ReactNode;
  /**
   * Node content (icon). Omit → default disc. Always `aria-hidden` —
   * do **not** put buttons here.
   */
  leading?: ReactNode;
  /**
   * Trailing actions (`IconButton` / cluster) or decorative chrome.
   * Action clusters stay a **sibling** of the row control.
   * **Catalog edit:** prefer Dialog foot actions over `--with-end`
   * hover IconButtons — see sandbox `#timeline`.
   */
  trailing?: ReactNode;
  /** Compact meta (dates). Prefer parent `trailingMetaAlign="start"`. */
  trailingSupportingText?: ReactNode;
  /**
   * Nested detail under this item (bullets, nested List). Renders inside
   * the same `<li>` when expanded. Prefer `detail` over JSX `children`.
   */
  detail?: ReactNode;
  /** Alias of `detail`. */
  children?: ReactNode;
  /** Controlled expand when `detail` is set. */
  expanded?: boolean;
  /** Uncontrolled initial expand when `detail` is set. */
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  hostClassName?: string;
  /**
   * When false, non-interactive surface. Default true when `onClick` or
   * expandable detail is set.
   */
  interactive?: boolean;
  /**
   * Progress state, drawn as a shape (not color alone): `done` a filled circle
   * with a check, `current` a ring with a dot, `upcoming` a hollow circle with
   * a dashed line into it. `current` sets `aria-current="step"`. With `leading`,
   * that glyph sits inside the state circle.
   */
  status?: TimelineItemStatus;
  /**
   * Visible tag for the state (localized by the app): on the date line with
   * `wrap`, else before the trailing text. Without it, `status` adds English
   * screen-reader text.
   */
  statusLabel?: ReactNode;
};

/**
 * One timeline entry. Expandable when `detail` / `children` is set —
 * row click toggles expand.
 *
 * **Catalog edit (recommended):** flat row `onClick` → `Dialog`; put
 * edit / delete in the Dialog foot — LTR **Cancel → Delete → Save**
 * (≥ 0.5.17; `ConfirmDialog` for destroy) — do **not** park `--with-end`
 * hover IconButtons on the rail. Prefer omit `leading` (default disc).
 * Two-line rows center the disc on the full `.fynns-timeline-item-copy`
 * stack (`copy-band-2` rail, ≥ 0.5.16). Expandable chevron tucks into
 * `pad-inline-start` so flat ↔ detail headlines share one start (≥ 0.5.15).
 * Live: sandbox `#timeline`.
 */
export const TimelineItem = forwardRef<
  HTMLButtonElement | HTMLDivElement,
  TimelineItemProps
>(function TimelineItem(
  {
    headline,
    supportingText,
    leading,
    trailing,
    trailingSupportingText,
    detail,
    children,
    expanded: expandedProp,
    defaultExpanded = false,
    onExpandedChange,
    interactive: interactiveProp,
    disabled = false,
    className,
    hostClassName,
    onClick,
    status,
    statusLabel,
    ...rest
  },
  ref,
) {
  const wrap = useContext(TimelineWrapContext);
  const hostRef = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    markNextStatus(hostRef.current);
    markNextStatus(hostRef.current?.previousElementSibling);
  });
  // A row can leave while neither the timeline nor its neighbours render (its
  // own wrapper stops drawing it): redo the mark of the row above.
  useLayoutEffect(() => {
    const row = hostRef.current;
    // Still in the list when this runs.
    return () => markNextStatus(row?.previousElementSibling, row?.nextElementSibling ?? null);
  }, []);
  const nested = detail ?? children;
  const expandable = nested != null && nested !== false;
  const controlled = expandedProp !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultExpanded);
  const open = expandable ? (controlled ? Boolean(expandedProp) : uncontrolledOpen) : false;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!expandable) return;
      if (!controlled) setUncontrolledOpen(next);
      onExpandedChange?.(next);
    },
    [controlled, expandable, onExpandedChange],
  );

  const interactive =
    interactiveProp ?? (onClick != null || expandable);
  const detailId = useId();

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (expandable && !disabled) setOpen(!open);
    onClick?.(event);
  };

  // With `status`, `leading={false}` is no figure, so `done` keeps its check.
  const figure = isBlank(leading) ? null : leading;
  const leadingNode = (
    <span className="fynns-timeline-node" aria-hidden>
      {status ? (
        <span
          className={join(
            "fynns-timeline-node-status",
            figure != null && "fynns-timeline-node-status--glyph",
          )}
        >
          {figure ?? (status === "done" ? <CheckIcon /> : null)}
        </span>
      ) : leading != null ? (
        <span className="fynns-timeline-node-glyph">{leading}</span>
      ) : (
        <span className="fynns-timeline-node-disc" />
      )}
    </span>
  );

  // `wrap` shows the full text, so there is nothing for a tooltip to reveal.
  const headlineTip = wrap ? null : overflowTipText(headline);
  const supportingTip = wrap ? null : overflowTipText(supportingText);
  const trailingTextTip = wrap ? null : overflowTipText(trailingSupportingText);

  const hasStatusLabel = !isBlank(statusLabel);
  const hasDate = !isBlank(trailingSupportingText);
  const statusTag = !hasStatusLabel ? null : (
    <span className="fynns-timeline-item-status">
      {/* Without `wrap` the tag gives way to the headline; see timeline.css. */}
      {wrap ? statusLabel : <span className="fynns-timeline-item-status-text">{statusLabel}</span>}
    </span>
  );
  const statusText =
    status && !hasStatusLabel ? (
      <span className="fynns-sr-only">{STATUS_TEXT[status]}</span>
    ) : null;
  const metaLine =
    wrap && (hasDate || hasStatusLabel) ? (
      <span className="fynns-timeline-item-meta">
        {hasDate ? (
          <span className="fynns-timeline-item-date">{trailingSupportingText}</span>
        ) : null}
        {statusTag}
        {statusText}
      </span>
    ) : null;

  const contentNode = (
    <span className="fynns-timeline-item-content">
      {expandable ? (
        <span
          className={join(
            "fynns-timeline-item-chevron",
            open && "fynns-timeline-item-chevron--open",
          )}
          aria-hidden
        >
          <svg viewBox="0 0 16 16" width="16" height="16" fill="none">
            <path
              d="M6 4l4 4-4 4"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      ) : null}
      <span className="fynns-timeline-item-copy">
        {metaLine ?? statusText}
        <span className="fynns-timeline-item-headline">
          {headlineTip != null ? (
            <OverflowTip content={headlineTip}>{headline}</OverflowTip>
          ) : (
            headline
          )}
        </span>
        {supportingText != null ? (
          <span className="fynns-timeline-item-supporting">
            {supportingTip != null ? (
              <OverflowTip content={supportingTip}>{supportingText}</OverflowTip>
            ) : (
              supportingText
            )}
          </span>
        ) : null}
      </span>
    </span>
  );

  const metaTrailing =
    !wrap && trailingSupportingText != null ? (
      <span className="fynns-timeline-item-trailing-text">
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
    hasTrailingSupportingText: !wrap && trailingSupportingText != null,
  });
  const rowMeta = partition.placeMetaInRow ? metaTrailing : null;
  const chromeTrailing = partition.chromeTrailing;
  const innerTrailing =
    rowMeta != null || chromeTrailing != null ? (
      <span className="fynns-timeline-item-trailing">
        {rowMeta}
        {chromeTrailing}
      </span>
    ) : null;

  const endTrailing =
    partition.endAction != null ? (
      <span className="fynns-timeline-item-trailing fynns-timeline-item-trailing--end">
        {partition.endAction}
      </span>
    ) : null;

  const itemClass = join(
    "fynns-timeline-item",
    supportingText != null && "fynns-timeline-item--2",
    interactive && "fynns-timeline-item--interactive",
    disabled && "fynns-timeline-item--disabled",
    open && "fynns-timeline-item--expanded",
    wrap && "fynns-timeline-item--wrap",
    !wrap && hasStatusLabel && "fynns-timeline-item--tagged",
    className,
  );

  const rowControl = interactive ? (
    <button
      {...rest}
      ref={ref as Ref<HTMLButtonElement>}
      type="button"
      {...(status ? { "data-status": status } : null)}
      className={itemClass}
      disabled={disabled}
      aria-expanded={expandable ? open : undefined}
      aria-controls={expandable && open ? detailId : undefined}
      onClick={handleClick}
    >
      {leadingNode}
      {contentNode}
      {wrap ? null : statusTag}
      {innerTrailing}
    </button>
  ) : (
    <div
      {...(rest as HTMLAttributes<HTMLDivElement>)}
      ref={ref as Ref<HTMLDivElement>}
      {...(status ? { "data-status": status } : null)}
      className={itemClass}
      aria-disabled={disabled || undefined}
    >
      {leadingNode}
      {contentNode}
      {wrap ? null : statusTag}
      {innerTrailing}
    </div>
  );

  const row = (
    <>
      {rowControl}
      {endTrailing}
    </>
  );

  const liveInteractive = interactive && !disabled;
  const rowShellClass = join(
    "fynns-timeline-item-row",
    liveInteractive && "fynns-timeline-item-row--interactive",
  );

  return (
    <li
      ref={hostRef}
      {...(status ? { "data-status": status } : null)}
      aria-current={status === "current" ? "step" : undefined}
      className={join(
        "fynns-timeline-item-host",
        metaLine != null && "fynns-timeline-item-host--meta-first",
        liveInteractive && "fynns-timeline-item-host--interactive",
        endTrailing != null && "fynns-timeline-item-host--with-end",
        expandable && "fynns-timeline-item-host--with-detail",
        open && "fynns-timeline-item-host--expanded",
        hostClassName,
      )}
    >
      {expandable ? <div className={rowShellClass}>{row}</div> : row}
      {expandable && open ? (
        <div id={detailId} className="fynns-timeline-item-detail">
          {nested}
        </div>
      ) : null}
    </li>
  );
});

(Timeline as FynnsNamed).fynnsName = "Timeline";
(TimelineItem as FynnsNamed).fynnsName = "TimelineItem";
