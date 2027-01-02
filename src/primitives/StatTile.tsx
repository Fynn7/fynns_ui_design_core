import type { ReactNode } from "react";

export type StatTileTone = "default" | "success" | "danger" | "warning";

export type StatTileProps = {
  /** Short metric name. */
  label: ReactNode;
  /** Primary number, rendered large. */
  value: ReactNode;
  /** Secondary context, rendered small (for example a denominator). */
  detail?: ReactNode;
  /** Optional semantic color for the value. */
  tone?: StatTileTone;
  className?: string;
};

/**
 * Compact read-only metric tile: label, large value, optional detail line.
 * Uses a bordered surface and semantic color tokens; no interaction.
 */
export function StatTile({
  label,
  value,
  detail,
  tone = "default",
  className,
}: StatTileProps) {
  return (
    <div
      className={["fynns-stat-tile", `fynns-stat-tile--${tone}`, className ?? ""]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="fynns-stat-tile-label">{label}</div>
      <div className="fynns-stat-tile-value">{value}</div>
      {detail != null ? <div className="fynns-stat-tile-detail">{detail}</div> : null}
    </div>
  );
}
