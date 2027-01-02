import type { HTMLAttributes } from "react";
import type { FynnsNamed } from "./internal/elementTypeName";

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export type LinearProgressProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  /**
   * Progress in `[0, 1]`. Omit for an indeterminate (unspecified wait) bar.
   */
  value?: number;
  /** Accessible name (`aria-label`). */
  label: string;
};

/**
 * Linear progress — determinate active fill + remaining track (optional gap),
 * or indeterminate sliding segments. No end-stop / “dot” mark (removed —
 * see `llm/BREAKING_PURGE.md`). Use for real percentages; unknown waits use LoadingSkeleton / BusyRegion.
 */
export function LinearProgress({
  value,
  label,
  className,
  style,
  ...rest
}: LinearProgressProps) {
  const indeterminate = value == null;
  const ratio = indeterminate ? 0 : clamp01(value);
  const showGap = !indeterminate && ratio > 0 && ratio < 1;
  const rootClass = [
    "fynns-linear-progress",
    indeterminate ? "fynns-linear-progress--indeterminate" : "",
    showGap ? "fynns-linear-progress--active" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      {...rest}
      className={rootClass}
      style={
        indeterminate
          ? style
          : {
              ...style,
              ["--fynns-progress-value" as string]: String(ratio),
            }
      }
      role="progressbar"
      aria-label={label}
      aria-valuemin={indeterminate ? undefined : 0}
      aria-valuemax={indeterminate ? undefined : 100}
      aria-valuenow={indeterminate ? undefined : Math.round(ratio * 100)}
    >
      {indeterminate ? (
        <div className="fynns-linear-progress-indeterminate" aria-hidden>
          <span className="fynns-linear-progress-indeterminate-bar fynns-linear-progress-indeterminate-bar--1" />
          <span className="fynns-linear-progress-indeterminate-bar fynns-linear-progress-indeterminate-bar--2" />
        </div>
      ) : (
        <>
          {ratio > 0 ? <div className="fynns-linear-progress-active" aria-hidden /> : null}
          {ratio < 1 ? <div className="fynns-linear-progress-track" aria-hidden /> : null}
        </>
      )}
    </div>
  );
}

export type CircularProgressSize = "sm" | "md" | "lg";

export type CircularProgressProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  /** Progress in `[0, 1]`. Omit for indeterminate. */
  value?: number;
  label: string;
  /** Default `md` (48dp). */
  size?: CircularProgressSize;
};

/** ViewBox units; stroke stays 4 at 48×48 → scales with CSS size. */
const CIRCULAR_R = 20;
const CIRCULAR_C = 2 * Math.PI * CIRCULAR_R;
/** ~4dp gap at the default 48dp size. */
const CIRCULAR_GAP = (4 / 48) * CIRCULAR_C;

/**
 * @deprecated Permanently archived M3 circular progress, retained for compatibility.
 * Strongly discouraged for consumers. Loading convention:
 * unknown waits use LoadingSkeleton / BusyRegion; real values use LinearProgress.
 */
export function CircularProgress({
  value,
  label,
  size = "md",
  className,
  ...rest
}: CircularProgressProps) {
  const indeterminate = value == null;
  const ratio = indeterminate ? 0 : clamp01(value);
  const rootClass = [
    "fynns-circular-progress",
    `fynns-circular-progress--${size}`,
    indeterminate ? "fynns-circular-progress--indeterminate" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const activeLen = Math.max(0, (CIRCULAR_C - CIRCULAR_GAP) * ratio);
  const trackLen = Math.max(0, CIRCULAR_C - CIRCULAR_GAP);

  return (
    <div
      {...rest}
      className={rootClass}
      role="progressbar"
      aria-label={label}
      aria-valuemin={indeterminate ? undefined : 0}
      aria-valuemax={indeterminate ? undefined : 100}
      aria-valuenow={indeterminate ? undefined : Math.round(ratio * 100)}
    >
      <svg className="fynns-circular-progress-svg" viewBox="0 0 48 48" aria-hidden>
        <g transform="rotate(-90 24 24)">
          {!indeterminate ? (
            <circle
              className="fynns-circular-progress-track"
              cx="24"
              cy="24"
              r={CIRCULAR_R}
              fill="none"
              strokeDasharray={`${trackLen} ${CIRCULAR_GAP}`}
              strokeDashoffset={-activeLen - CIRCULAR_GAP}
            />
          ) : null}
          <circle
            className="fynns-circular-progress-active"
            cx="24"
            cy="24"
            r={CIRCULAR_R}
            fill="none"
            strokeDasharray={
              indeterminate
                ? `${CIRCULAR_C * 0.2} ${CIRCULAR_C * 0.8}`
                : `${activeLen} ${CIRCULAR_C - activeLen}`
            }
          />
        </g>
      </svg>
    </div>
  );
}

(LinearProgress as FynnsNamed).fynnsName = "LinearProgress";
(CircularProgress as FynnsNamed).fynnsName = "CircularProgress";
