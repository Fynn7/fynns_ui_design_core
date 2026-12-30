import type { CSSProperties, FocusEvent, MouseEvent, ReactNode } from "react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DURATION_TOKENS } from "../theme/motionTokens";
import {
  anchorTargetRect,
  useFloatingBoxPosition,
  type Align,
  type Side,
} from "./floatingBox";
import {
  configureTooltipSkipDelay,
  isTooltipWarm,
  notifyTooltipClosed,
  notifyTooltipOpened,
} from "./tooltipWarmth";

/** Keep the caret clear of the bubble's rounded corners. */
const CARET_INSET = 12;

export type TooltipSide = Side;
export type TooltipAlign = Align;

export type TooltipProps = {
  /** Tooltip body shown on hover / focus of the trigger. */
  content: ReactNode;
  side?: TooltipSide;
  /**
   * Cross-axis alignment relative to the trigger. Defaults to `center` (the
   * expected convention for icon buttons). Use `start` for full-width rows /
   * truncated text so the bubble hugs the text instead of floating away.
   */
  align?: TooltipAlign;
  /**
   * When true, the bubble accepts pointer events and stays open while the
   * cursor moves from the trigger onto the tooltip (WCAG 1.4.13 hoverable).
   * Use for tooltips that contain buttons or other interactive content.
   */
  interactive?: boolean;
  /**
   * When true, never open (keeps the same trigger wrapper for layout — used by
   * `OverflowTip` so ellipsis measure does not thrash).
   */
  disabled?: boolean;
  /** Single trigger element / content. Wrapped in an inline anchor. */
  children: ReactNode;
  /** Class for the inline trigger wrapper. */
  className?: string;
};

/** Grace period to cross the trigger–bubble gap before closing (ms). */
const INTERACTIVE_HIDE_DELAY_MS = 200;

/** MDC plain-tooltip hover intent delay (`SHOW_DELAY_MS` / `--fynns-duration-tooltip-show-delay`). */
const SHOW_DELAY_MS = Number.parseFloat(DURATION_TOKENS["tooltip-show-delay"]);

/** Consecutive-hover skip window (`--fynns-duration-tooltip-skip-delay`). */
const SKIP_DELAY_MS = Number.parseFloat(DURATION_TOKENS["tooltip-skip-delay"]);
configureTooltipSkipDelay(SKIP_DELAY_MS);

/**
 * Hover / focus tooltip. Self-positioned portal bubble (replaces the radix
 * tooltip). The trigger is wrapped in an inline anchor so it also works for
 * disabled buttons (which do not emit pointer events themselves).
 *
 * Hover waits `SHOW_DELAY_MS` before opening (leave cancels), unless a tip was
 * recently open within `SKIP_DELAY_MS` — then the next tip opens instantly
 * (global warm state shared by all tooltips). Leave / blur hide immediately
 * (interactive tips keep a short hide grace). Focus opens at once.
 */
export function Tooltip({
  content,
  side = "top",
  align = "center",
  interactive = false,
  disabled = false,
  children,
  className,
}: TooltipProps) {
  const [open, setOpen] = useState(false);
  const [floatingEl, setFloatingEl] = useState<HTMLDivElement | null>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const floatingRef = useRef<HTMLDivElement | null>(null);
  const showTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tooltipId = useId();
  const pos = useFloatingBoxPosition(anchorRef.current, floatingEl, open, {
    side,
    align,
    offset: 6,
    /* Wrapper span — measure the child control, not the tip host. */
    anchorMode: "controlChild",
  });
  const placementReady = floatingEl != null && floatingEl.offsetWidth > 0;
  const [caretPos, setCaretPos] = useState<number | null>(null);

  const clearShowTimer = useCallback(() => {
    if (showTimerRef.current) {
      clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
  }, []);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const clearTimers = useCallback(() => {
    clearShowTimer();
    clearHideTimer();
  }, [clearShowTimer, clearHideTimer]);

  // Both supported compositions: Tooltip around a popup trigger, and
  // OverflowTip inside one. Query only the DOM anchor; portaled menu items
  // may have their own tooltips and must remain independent.
  const popupExpanded = useCallback(() => {
    const anchor = anchorRef.current;
    const selector = '[aria-haspopup]:not([aria-haspopup="false"])[aria-expanded="true"]';
    return Boolean(anchor?.closest(selector) || anchor?.querySelector(selector));
  }, []);

  /** Open immediately (focus, warm consecutive hover, interactive re-enter, or after show delay). */
  const showNow = useCallback(() => {
    if (disabled || popupExpanded()) return;
    clearTimers();
    setOpen(true);
  }, [clearTimers, disabled, popupExpanded]);

  /**
   * Hover intent: wait `SHOW_DELAY_MS`, unless the global tooltip pool is warm
   * (another tip is open or closed within the skip window) — then open now.
   */
  const scheduleShow = useCallback(() => {
    if (disabled || popupExpanded()) return;
    clearHideTimer();
    if (open) return;
    if (isTooltipWarm()) {
      showNow();
      return;
    }
    if (showTimerRef.current) return;
    showTimerRef.current = setTimeout(() => {
      showTimerRef.current = null;
      showNow();
    }, SHOW_DELAY_MS);
  }, [clearHideTimer, disabled, open, popupExpanded, showNow]);

  const hideNow = useCallback(() => {
    clearTimers();
    setOpen(false);
  }, [clearTimers]);

  const scheduleHide = useCallback(() => {
    clearShowTimer();
    if (!interactive) {
      hideNow();
      return;
    }
    clearHideTimer();
    hideTimerRef.current = setTimeout(() => {
      hideTimerRef.current = null;
      const active = document.activeElement;
      if (active && floatingRef.current?.contains(active)) return;
      setOpen(false);
    }, INTERACTIVE_HIDE_DELAY_MS);
  }, [clearHideTimer, clearShowTimer, hideNow, interactive]);

  useEffect(() => {
    if (disabled) hideNow();
  }, [disabled, hideNow, open]);

  // The popup can update in a child without rerendering this Tooltip. Its
  // expanded ARIA state is the shared contract, including controlled menus
  // and keyboard opens. Cancel already-open tips and pending hover timers.
  // One observer per scope element. The scope is looked up on each commit
  // because an ancestor may gain or lose `aria-haspopup`, but the observer is
  // rebuilt only when it is a different element.
  const popupWatchRef = useRef<{ scope: Element; observer: MutationObserver } | null>(null);
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const sync = () => {
      if (popupExpanded()) hideNow();
    };
    // Attribute mutations miss a trigger that mounts already expanded.
    sync();
    const scope = anchor.closest("[aria-haspopup]") ?? anchor;
    if (popupWatchRef.current?.scope === scope) return;
    popupWatchRef.current?.observer.disconnect();
    const observer = new MutationObserver(sync);
    observer.observe(scope, {
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-expanded", "aria-haspopup"],
    });
    popupWatchRef.current = { scope, observer };
  });
  useLayoutEffect(
    () => () => {
      popupWatchRef.current?.observer.disconnect();
      popupWatchRef.current = null;
    },
    [],
  );

  /**
   * OverflowTip flips `disabled` after measure. If the pointer is already
   * over the trigger when overflow becomes true, there is no second
   * mouseenter — re-arm show while `:hover`.
   */
  useEffect(() => {
    if (disabled || open) return;
    const el = anchorRef.current;
    if (!el || typeof el.matches !== "function") return;
    if (!el.matches(":hover")) return;
    scheduleShow();
  }, [disabled, open, scheduleShow]);

  useEffect(() => clearTimers, [clearTimers]);

  useEffect(() => {
    if (!open) {
      setFloatingEl(null);
      return;
    }
    notifyTooltipOpened();
    return () => notifyTooltipClosed();
  }, [open]);

  // Aim the caret at the trigger's visual center (prefer the child control over
  // the inline wrapper), clamped inside the bubble.
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!open || !pos || !floatingEl || !anchor) {
      setCaretPos(null);
      return;
    }
    const a = anchorTargetRect(anchor);
    const b = floatingEl.getBoundingClientRect();
    if (pos.side === "left" || pos.side === "right") {
      const raw = a.top + a.height / 2 - b.top;
      setCaretPos(Math.max(CARET_INSET, Math.min(b.height - CARET_INSET, raw)));
    } else {
      const raw = a.left + a.width / 2 - b.left;
      setCaretPos(Math.max(CARET_INSET, Math.min(b.width - CARET_INSET, raw)));
    }
  }, [open, pos, floatingEl]);

  const isVerticalCaret = pos?.side === "left" || pos?.side === "right";
  const caretStyle: CSSProperties | undefined =
    caretPos == null
      ? undefined
      : isVerticalCaret
        ? { top: caretPos, bottom: "auto", transform: "translateY(-50%) rotate(45deg)" }
        : { left: caretPos, right: "auto", transform: "translateX(-50%) rotate(45deg)" };

  const onTriggerBlur = (e: FocusEvent<HTMLSpanElement>) => {
    if (!anchorRef.current?.contains(e.target as Node)) return;
    const next = e.relatedTarget as Node | null;
    // Focus returning into the anchor (e.g. menu closed, focus restored to
    // the trigger) is not a leave — the matching focus event re-shows.
    if (next && anchorRef.current?.contains(next)) return;
    if (!interactive) {
      hideNow();
      return;
    }
    if (next && floatingRef.current?.contains(next)) return;
    scheduleHide();
  };

  /**
   * Focus inside the anchor shows the tip — but menu / dialog panels portal
   * to `document.body` while staying React-descendants of this span, so
   * focus bubbling up from an open menu must be ignored (otherwise the
   * trigger tip re-opens and sticks while the menu has focus).
   */
  const onTriggerFocus = (e: FocusEvent<HTMLSpanElement>) => {
    if (!anchorRef.current?.contains(e.target as Node)) return;
    showNow();
  };

  const onTriggerMouseEnter = (e: MouseEvent<HTMLSpanElement>) => {
    // React synthesizes enter along the React tree, including portals.
    // Hovering a menu item is not hovering its trigger's DOM anchor.
    if (!anchorRef.current?.contains(e.target as Node)) return;
    scheduleShow();
  };

  /**
   * Native `mouseleave` seatbelt: React derives `onMouseLeave` from
   * `mouseout` along the *React* tree, so moving the pointer onto a
   * portaled React-descendant (open menu) never dispatches it — while the
   * DOM pointer has truly left the anchor. The native event is DOM-based
   * and fires correctly in that case.
   */
  useEffect(() => {
    const el = anchorRef.current;
    if (!el) return;
    el.addEventListener("mouseleave", scheduleHide);
    return () => el.removeEventListener("mouseleave", scheduleHide);
  }, [scheduleHide]);

  return (
    <span
      ref={anchorRef}
      className={["fynns-tooltip-trigger", className ?? ""].filter(Boolean).join(" ")}
      onMouseEnter={onTriggerMouseEnter}
      onMouseLeave={scheduleHide}
      onFocus={onTriggerFocus}
      onBlur={onTriggerBlur}
      aria-describedby={open ? tooltipId : undefined}
    >
      {children}
      {open && pos
        ? createPortal(
            <div
              ref={(el) => {
                floatingRef.current = el;
                setFloatingEl(el);
              }}
              id={tooltipId}
              role="tooltip"
              className={["fynns-tooltip", interactive ? "fynns-tooltip--interactive" : ""]
                .filter(Boolean)
                .join(" ")}
              data-side={pos.side}
              data-align={pos.align}
              data-ready={placementReady ? "true" : "false"}
              style={{
                position: "fixed",
                top: pos.top,
                left: pos.left,
                // Tighten further when the viewport inset is smaller than the
                // CSS token (`min(14rem, 100vw − 1rem)`); never loosen it.
                maxWidth: `min(var(--fynns-layout-tooltip-max-width), ${pos.maxWidth}px)`,
                visibility: placementReady ? "visible" : "hidden",
              }}
              onMouseEnter={interactive ? showNow : undefined}
              onMouseLeave={interactive ? scheduleHide : undefined}
            >
              {content}
              <span className="fynns-tooltip__caret" aria-hidden="true" style={caretStyle} />
            </div>,
            document.body,
          )
        : null}
    </span>
  );
}

/**
 * Compat passthrough. Warm / skip-delay state is a document-wide module
 * singleton — no provider is required for consecutive-hover UX.
 */
export function TooltipProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
