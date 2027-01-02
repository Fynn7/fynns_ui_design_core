import {
  forwardRef,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ButtonHTMLAttributes,
  type ForwardedRef,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { CloseIcon, SearchIcon } from "./icons";
import { IconButton } from "./IconButton";
import { observeInputEllipsisRefresh } from "./inputEllipsis";
import { OverflowTip, overflowTipText } from "./OverflowTip";
import type { FynnsNamed } from "./internal/elementTypeName";

function assignRef<T>(ref: ForwardedRef<T>, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

export type SearchBarProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "size" | "value" | "defaultValue" | "onChange" | "children"
> & {
  /** Controlled query text. */
  value: string;
  onChange: (value: string) => void;
  /**
   * Called when the user submits search (Enter / IME search action).
   * Defaults to a no-op.
   */
  onSearch?: (value: string) => void;
  /** Leading control — defaults to a search glyph. Pass a back `IconButton` when expanded. */
  leading?: ReactNode;
  /** Trailing controls (avatar, filters, …). Clear is built in when `value` is non-empty. */
  trailing?: ReactNode;
  /**
   * Docked results open state. When omitted, the bar stays collapsed (input only).
   * Prefer controlled expand for suggestion panels.
   */
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  /**
   * - `chrome` (default) — elevated capsule for TopAppBar / page search.
   *   Shares the `NavigationDrawerItem` 40dp row geometry (height / label
   *   type / icon gap / pads), so header search aligns with drawer rows.
   * - `destination` — legacy alias; identical 40dp geometry. Kept for
   *   compatibility (e.g. drawer GlobalSearch) — no visual difference.
   *   Also auto-applied to plain SearchBars inside `.fynns-nav-drawer-body`.
   */
  density?: "chrome" | "destination";
  /** Accessible name for the search field (required when no visible label). */
  ariaLabel: string;
  /** Clear-button `aria-label`. Default `"Clear"`. */
  clearAriaLabel?: string;
  /** Docked results body — shown under the bar when `expanded`. */
  children?: ReactNode;
  className?: string;
};

/**
 * M3 Search bar — elevated capsule for chrome search (not form fields).
 * Renders the `NavigationDrawerItem` 40dp row geometry everywhere, so
 * TopAppBar search aligns with drawer destinations. `density="destination"`
 * remains as a no-op alias. Optional docked
 * results via `expanded` + `children` merge into one shell (Google-style).
 * Expand/collapse animates via `.fynns-expand` (including blur/Esc). Prefer
 * `Input` inside dense forms / toolbars (SearchInput removed).
 * @see https://m3.material.io/components/search/overview
 */
export const SearchBar = forwardRef(function SearchBar(
  {
    value,
    onChange,
    onSearch,
    leading,
    trailing,
    expanded,
    onExpandedChange,
    density = "chrome",
    ariaLabel,
    clearAriaLabel = "Clear",
    children,
    className,
    placeholder,
    disabled,
    id,
    onFocus,
    onBlur,
    onKeyDown,
    ...rest
  }: SearchBarProps,
  ref: ForwardedRef<HTMLInputElement>,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const resultsId = `${fieldId}-results`;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const blurFrameRef = useRef(0);
  const isExpanded = Boolean(expanded);
  const showClear = value.length > 0 && !disabled;
  const isDestination = density === "destination";

  useLayoutEffect(() => {
    const root = rootRef.current;
    const input = inputRef.current;
    if (!root || !input) return;
    return observeInputEllipsisRefresh(root, input);
  }, []);

  // Once unmounted, focus is never inside: the check would always report a collapse.
  useEffect(() => () => cancelAnimationFrame(blurFrameRef.current), []);

  const setExpanded = (next: boolean) => {
    onExpandedChange?.(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    // Without a handler nothing collapses: leave the key to a surrounding dialog.
    if (event.key === "Escape" && isExpanded && onExpandedChange) {
      event.preventDefault();
      setExpanded(false);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      onSearch?.(value);
    }
  };

  const rootClass = [
    "fynns-search-bar",
    isDestination ? "fynns-search-bar--destination" : "",
    isExpanded ? "fynns-search-bar--expanded" : "",
    disabled ? "fynns-search-bar--disabled" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={rootRef}
      className={rootClass}
      data-expanded={isExpanded ? "true" : undefined}
      data-density={density}
    >
      <div className="fynns-search-bar-field">
        <span className="fynns-search-bar-leading">
          {leading ?? <SearchIcon aria-hidden />}
        </span>
        <input
          {...rest}
          id={fieldId}
          ref={(node) => {
            inputRef.current = node;
            assignRef(ref, node);
          }}
          type="text"
          role="searchbox"
          className="fynns-search-bar-input"
          enterKeyHint="search"
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-expanded={onExpandedChange ? isExpanded : undefined}
          aria-controls={children != null ? resultsId : undefined}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            onChange(event.target.value);
            if (onExpandedChange && !isExpanded) setExpanded(true);
          }}
          onFocus={(event) => {
            onFocus?.(event);
            if (onExpandedChange) setExpanded(true);
          }}
          onBlur={(event) => {
            onBlur?.(event);
            if (!onExpandedChange || !rootRef.current) return;
            // relatedTarget is null when clicking non-focusable chrome; re-check
            // after the browser updates document.activeElement.
            const root = rootRef.current;
            const next = event.relatedTarget as Node | null;
            if (next && root.contains(next)) return;
            blurFrameRef.current = requestAnimationFrame(() => {
              if (!root.contains(document.activeElement)) {
                setExpanded(false);
              }
            });
          }}
          onKeyDown={handleKeyDown}
        />
        <span className="fynns-search-bar-trailing">
          {showClear ? (
            <IconButton
              type="button"
              size={isDestination ? "sm" : "md"}
              aria-label={clearAriaLabel}
              disabled={disabled}
              onMouseDown={(event) => {
                // Keep focus on the input / avoid blur-collapse before clear.
                event.preventDefault();
              }}
              onClick={() => {
                onChange("");
                if (onExpandedChange) setExpanded(true);
              }}
            >
              <CloseIcon />
            </IconButton>
          ) : null}
          {trailing}
        </span>
      </div>
      {children != null ? (
        <div
          className="fynns-expand fynns-search-bar-panel"
          data-state={isExpanded ? "open" : "closed"}
        >
          <div className="fynns-expand-inner">
            <div
              id={resultsId}
              className="fynns-search-bar-results fynns-scroll"
              role="group"
              aria-label={ariaLabel}
              aria-hidden={!isExpanded}
              inert={isExpanded ? undefined : true}
            >
              {children}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
});

export type SearchBarResultProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Selected / highlighted result. */
  active?: boolean;
};

/** Single docked search suggestion row. */
export const SearchBarResult = forwardRef(function SearchBarResult(
  {
    active = false,
    className,
    type = "button",
    children,
    ...rest
  }: SearchBarResultProps,
  ref: ForwardedRef<HTMLButtonElement>,
) {
  const tip = overflowTipText(children);
  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      className={[
        "fynns-search-bar-result",
        active ? "fynns-search-bar-result--active" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {tip != null ? <OverflowTip content={tip}>{children}</OverflowTip> : children}
    </button>
  );
});

(SearchBar as FynnsNamed).fynnsName = "SearchBar";
(SearchBarResult as FynnsNamed).fynnsName = "SearchBarResult";
