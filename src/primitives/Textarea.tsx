import type {
  ChangeEvent,
  ForwardedRef,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";
import {
  forwardRef,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import {
  clearScrollEdgeFade,
  copyScrollEdgeFadeAttrs,
  syncScrollEdgeFade,
} from "./scrollEdgeFade";
import { measureContentHeight } from "./autoGrowMeasure";
import { join } from "./internal/join";
import type { FynnsNamed } from "./internal/elementTypeName";

export type TextareaSize = "sm" | "md";
export type TextareaVariant = "filled" | "outlined";

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  invalid?: boolean;
  size?: TextareaSize;
  /** @default "outlined" */
  variant?: TextareaVariant;
  supportingText?: ReactNode;
  errorText?: ReactNode;
  /**
   * When true (default), height tracks content from `minRows` up to
   * `--fynns-layout-textarea-max-height`. Pass `false` for a fixed well
   * with native vertical resize.
   */
  autoGrow?: boolean;
  /**
   * Auto-grow floor (also empty-state height). Defaults to `rows` when set,
   * otherwise `1` so short copy does not sit in a tall well.
   */
  minRows?: number;
  /**
   * Optional row-unit soft cap. When set, overrides the CSS
   * `--fynns-layout-textarea-max-height` for this instance.
   */
  maxRows?: number;
};

function resolveMinRows(
  minRows: number | undefined,
  rows: TextareaHTMLAttributes<HTMLTextAreaElement>["rows"],
): number {
  if (minRows != null && minRows > 0) return minRows;
  if (typeof rows === "number" && rows > 0) return rows;
  if (typeof rows === "string") {
    const n = Number.parseInt(rows, 10);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return 1;
}

/** Multiline form control sharing Input chrome. Not a full M3 Text Field
 * (no floating label; `filled` is a dense fill, not M3 filled anatomy).
 * `.fynns-input .fynns-textarea`. Default `autoGrow` — height follows text.
 * Default `spellCheck={false}` (same as `Input`); pass `spellCheck` to opt in. */
export const Textarea = forwardRef(function Textarea(
  {
    className,
    invalid = false,
    size = "md",
    variant = "outlined",
    supportingText,
    errorText,
    id,
    "aria-describedby": ariaDescribedBy,
    autoGrow = true,
    minRows: minRowsProp,
    maxRows,
    rows,
    value,
    defaultValue,
    onChange,
    onCompositionStart,
    onCompositionEnd,
    style,
    spellCheck = false,
    ...rest
  }: TextareaProps,
  ref: ForwardedRef<HTMLTextAreaElement>,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = `${fieldId}-hint`;
  const isInvalid = invalid || !!errorText;
  const hint = errorText ?? supportingText;
  const minRows = resolveMinRows(minRowsProp, rows);
  const localRef = useRef<HTMLTextAreaElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  /* True between compositionstart and compositionend (CJK IME). */
  const composingRef = useRef(false);

  /**
   * The fade mask lives on the inner viewport, never on the `<textarea>`: a
   * mask on the native control lets Chromium composite its inner editor past
   * the border box (content paints above the rounded top edge) and resolves
   * the hairline strips against the wrong box. The frame owns border,
   * background and radius, the viewport owns the clip and the fade, so the
   * top stroke and its corner arcs stay whole.
   */
  const syncFade = useCallback(() => {
    const el = localRef.current;
    if (!el) return;
    syncScrollEdgeFade(el);
    const viewport = viewportRef.current;
    if (viewport) copyScrollEdgeFadeAttrs(el, viewport);
  }, []);

  const setRefs = useCallback(
    (node: HTMLTextAreaElement | null) => {
      localRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const resize = useCallback(() => {
    const el = localRef.current;
    if (!el || !autoGrow) return;
    const cs = getComputedStyle(el);
    const lineHeight =
      Number.parseFloat(cs.lineHeight) ||
      Number.parseFloat(cs.fontSize) * 1.5 ||
      24;
    const padY =
      (Number.parseFloat(cs.paddingTop) || 0) +
      (Number.parseFloat(cs.paddingBottom) || 0);
    const borderY =
      (Number.parseFloat(cs.borderTopWidth) || 0) +
      (Number.parseFloat(cs.borderBottomWidth) || 0);
    // border-box: scrollHeight covers content + padding, not borders.
    const floor = minRows * lineHeight + padY + borderY;
    const rowCap =
      maxRows != null && maxRows > 0
        ? maxRows * lineHeight + padY + borderY
        : null;
    // Explicit maxRows wins over the layout token soft cap.
    el.style.maxHeight = rowCap != null ? `${rowCap}px` : "";
    // Re-read after clearing / setting inline maxHeight so `min()` token
    // caps (`min(70dvh, 40rem)`) resolve to used px.
    const csAfter = getComputedStyle(el);
    const cssMax = Number.parseFloat(csAfter.maxHeight);
    const tokenCap =
      Number.isFinite(cssMax) && cssMax > 0
        ? cssMax
        : 40 * lineHeight + padY + borderY;
    const cap = rowCap ?? tokenCap;

    // Empty: minRows floor only — ignore placeholder wrap scrollHeight.
    if (!el.value) {
      el.style.height = `${floor}px`;
      syncFade();
      return;
    }

    /* Measure with the collapsed probe, but keep the page where it is: the
       0px probe shrinks every ancestor scroll range, so the browser clamps
       their offsets and the page jumped back to the top on every keystroke.
       An active IME composition skips the probe: collapsing the focused
       field under the IME cancels the composition. */
    const contentHeight = measureContentHeight(
      el,
      borderY,
      composingRef.current,
    );
    let next = Math.min(Math.max(contentHeight, floor), cap);
    el.style.height = `${next}px`;
    // Absorb subpixel / last-line clip while still under the soft cap —
    // otherwise the final glyph row can be half-cropped with no thumb.
    if (next < cap - 0.5 && el.scrollHeight > el.clientHeight + 0.5) {
      next = Math.min(Math.ceil(el.scrollHeight + borderY), cap);
      el.style.height = `${next}px`;
    }
    syncFade();
  }, [autoGrow, maxRows, minRows, syncFade]);

  useLayoutEffect(() => {
    resize();
  }, [resize, value, defaultValue]);

  // Rewrap when the host **width** changes (aside morph, font load, column
  // resize) — value alone does not remeasure wrapped line count. Ignore
  // height-only notifications so setting `style.height` cannot loop.
  useLayoutEffect(() => {
    if (!autoGrow) return;
    const el = localRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let lastWidth = el.getBoundingClientRect().width;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      if (Math.abs(w - lastWidth) < 0.5) return;
      lastWidth = w;
      resize();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [autoGrow, resize]);

  /* Soft edge fade when the well is capped and content scrolls inside
     (autoGrow soft max / maxRows / fixed height). Same attrs as CodeBlock. */
  useLayoutEffect(() => {
    const el = localRef.current;
    if (!el) return;
    const viewport = viewportRef.current;
    const sync = () => syncFade();
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(sync)
        : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", sync);
      ro?.disconnect();
      clearScrollEdgeFade(el);
      if (viewport) clearScrollEdgeFade(viewport);
    };
  }, [autoGrow, maxRows, minRows, syncFade]);

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    onChange?.(event);
    // Uncontrolled: DOM already has the new value; measure now.
    if (value === undefined) resize();
    else {
      /* Controlled: value effect remeasures; fade after this paint's height. */
      requestAnimationFrame(syncFade);
    }
  };

  const control = (
    <div
      className={join(
        "fynns-textarea-frame",
        variant === "filled" && "fynns-textarea-frame--filled",
        isInvalid && "fynns-textarea-frame--invalid",
        rest.disabled && "fynns-textarea-frame--disabled",
        rest.readOnly && "fynns-textarea-frame--readonly",
      )}
    >
      <div className="fynns-textarea-viewport" ref={viewportRef}>
        <textarea
          {...rest}
          id={fieldId}
          ref={setRefs}
          rows={rows ?? (autoGrow ? minRows : undefined)}
          value={value}
          defaultValue={defaultValue}
          onChange={handleChange}
          /* CJK IME: never resize the field under an active composition — the
             collapsed probe can cancel the composed text. Measure again when the
             composition landed. */
          onCompositionStart={event => {
            composingRef.current = true;
            onCompositionStart?.(event);
          }}
          onCompositionEnd={event => {
            composingRef.current = false;
            onCompositionEnd?.(event);
            resize();
          }}
          style={style}
          spellCheck={spellCheck}
          aria-invalid={isInvalid || undefined}
          aria-describedby={hint ? join(ariaDescribedBy, hintId) : ariaDescribedBy}
          className={join(
            "fynns-input",
            "fynns-textarea",
            "fynns-scroll",
            autoGrow && "fynns-textarea--auto-grow",
            size === "sm" && "fynns-input--sm",
            variant === "filled" && "fynns-input--filled",
            isInvalid && "fynns-input--invalid",
            className,
          )}
        />
      </div>
    </div>
  );

  if (!hint) return control;

  return (
    <div className={join("fynns-field", isInvalid && "fynns-field--invalid")}>
      {control}
      <p
        id={hintId}
        className={join("fynns-field-hint", !!errorText && "fynns-field-hint--error")}
      >
        {hint}
      </p>
    </div>
  );
});

(Textarea as FynnsNamed).fynnsName = "Textarea";
