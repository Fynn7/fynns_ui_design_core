import type { ForwardedRef, InputHTMLAttributes, ReactNode } from "react";
import { forwardRef, useId } from "react";
import { join } from "./internal/join";
import type { FynnsNamed } from "./internal/elementTypeName";

export type InputSize = "sm" | "md";
export type InputVariant = "filled" | "outlined";

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & {
  /** Marks the field invalid and sets `aria-invalid`. */
  invalid?: boolean;
  size?: InputSize;
  /** @default "outlined" */
  variant?: InputVariant;
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Muted helper under the control (ignored when `errorText` is set). */
  supportingText?: ReactNode;
  /** Danger helper under the control; implies invalid styling. */
  errorText?: ReactNode;
};

/** Text input primitive. `.fynns-input` (+ optional field chrome).
 *
 * Narrow hosts: idle single-line value/placeholder uses ellipsis (not mid-glyph
 * hard clip); focused allows caret scroll with a hidden scrollbar — same
 * contract as SearchBar / Autocomplete text fields.
 *
 * With `leading` / `trailing` / hint chrome, `className` lands on the outer
 * `.fynns-field` host (so `--end-align` + `fynns-control-cluster__grow` works
 * for secret Save-key rows ≥ **0.5.252**). Without chrome, `className` stays
 * on the bare `<input>`.
 *
 * Default `spellCheck={false}` — multilingual / technical copy must not show
 * browser red squiggles; pass `spellCheck` to opt in.
 *
 * **Numeric values:** use `NumberInput` (custom steppers). Do **not** pass
 * `type="number"` here — UA spin buttons are not fynns chrome (CSS hides them
 * as a safety net ≥ **0.5.301**; still no steppers / spinbutton a11y).
 */
export const Input = forwardRef(function Input(
  {
    className,
    invalid = false,
    size = "md",
    variant = "outlined",
    leading,
    trailing,
    supportingText,
    errorText,
    id,
    "aria-describedby": ariaDescribedBy,
    spellCheck = false,
    ...rest
  }: InputProps,
  ref: ForwardedRef<HTMLInputElement>,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const isInvalid = invalid || !!errorText;
  const hint = errorText ?? supportingText;
  const needsShell = !!(leading || trailing || hint);

  const inputClass = (...extra: Array<string | false | null | undefined>) =>
    join(
      "fynns-input",
      size === "sm" && "fynns-input--sm",
      variant === "filled" && "fynns-input--filled",
      isInvalid && "fynns-input--invalid",
      ...extra,
    );

  const bareInput = (
    opts: {
      inShell?: boolean;
      hostClassName?: string | undefined;
    } = {},
  ) => (
    <input
      {...rest}
      id={inputId}
      ref={ref}
      spellCheck={spellCheck}
      aria-invalid={isInvalid || undefined}
      aria-describedby={hint ? join(ariaDescribedBy, hintId) : ariaDescribedBy}
      className={inputClass(
        opts.inShell && "fynns-input--in-shell",
        opts.hostClassName,
      )}
    />
  );

  if (!needsShell) return bareInput({ hostClassName: className });

  return (
    <div
      className={join(
        "fynns-field",
        isInvalid && "fynns-field--invalid",
        className,
      )}
    >
      {leading || trailing ? (
        <div
          className={join(
            "fynns-field-shell",
            size === "sm" && "fynns-field-shell--sm",
            variant === "filled" && "fynns-field-shell--filled",
            isInvalid && "fynns-field-shell--invalid",
          )}
        >
          {leading ? <span className="fynns-field-affix fynns-field-affix--leading">{leading}</span> : null}
          {bareInput({ inShell: true })}
          {trailing ? <span className="fynns-field-affix fynns-field-affix--trailing">{trailing}</span> : null}
        </div>
      ) : (
        bareInput()
      )}
      {hint ? (
        <p
          id={hintId}
          className={join("fynns-field-hint", !!errorText && "fynns-field-hint--error")}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
});

(Input as FynnsNamed).fynnsName = "Input";
