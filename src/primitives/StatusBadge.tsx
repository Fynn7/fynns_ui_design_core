import type { ReactNode } from "react";

export type StatusBadgeTone = "success" | "danger" | "neutral" | "warning";

export type StatusBadgeProps = {
  /** Semantic tone; colors come from `--fynns-color-*` only. */
  tone?: StatusBadgeTone;
  /** Short status text. Badges are static, never interactive. */
  children: ReactNode;
  className?: string;
};

/**
 * Non-interactive status pill for compact state labels (pass / fail / unknown).
 * Renders a `<span>`; use it for read-only status, not as a button.
 */
export function StatusBadge({
  tone = "neutral",
  children,
  className,
}: StatusBadgeProps) {
  return (
    <span
      className={["fynns-status-badge", `fynns-status-badge--${tone}`, className ?? ""]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </span>
  );
}
