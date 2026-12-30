import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { clampChartPointerTooltipBox } from "../layout/clampChartPointerTooltipBox";
import { Button } from "./Button";

export type LineChartPoint = {
  x: number;
  /** Null means no value at this x; the line skips it, the tooltip still receives it. */
  y: number | null;
};

export type LineChartSeries = {
  id: string;
  label: ReactNode;
  points: LineChartPoint[];
  /** CSS color; use a chart token such as `var(--fynns-chart-series-2)`. */
  color?: string;
};

export type LineChartReferenceLine = {
  y: number;
  label?: ReactNode;
  tone?: "danger" | "warning" | "neutral";
};

export type LineChartTooltipEntry = {
  series: LineChartSeries;
  point: LineChartPoint;
};

export type LineChartTooltipState = {
  x: number;
  entries: LineChartTooltipEntry[];
};

export type LineChartProps = {
  series: LineChartSeries[];
  ariaLabel: string;
  referenceLines?: LineChartReferenceLine[];
  xLabel?: ReactNode;
  yLabel?: ReactNode;
  xDomain?: [number, number];
  yDomain?: [number, number];
  xTicks?: number[];
  yTicks?: number[];
  formatX?: (value: number) => string;
  formatY?: (value: number) => string;
  /**
   * Full control over the hover flyout. The caller decides how to label
   * missing values (for example an unscored `pass === null` run).
   */
  tooltip?: (state: LineChartTooltipState) => ReactNode;
  onSeriesClick?: (id: string) => void;
  activeSeriesId?: string | null;
  emptyLabel?: ReactNode;
  className?: string;
};

const VIEW_WIDTH = 720;
const VIEW_HEIGHT = 240;
const MARGIN = { top: 16, right: 16, bottom: 44, left: 56 };
const PLOT_WIDTH = VIEW_WIDTH - MARGIN.left - MARGIN.right;
const PLOT_HEIGHT = VIEW_HEIGHT - MARGIN.top - MARGIN.bottom;
const SERIES_TOKEN_COUNT = 7;

function seriesColor(series: LineChartSeries, index: number): string {
  return (
    series.color ??
    `var(--fynns-chart-series-${(index % SERIES_TOKEN_COUNT) + 1})`
  );
}

function finitePoints(series: LineChartSeries[]): LineChartPoint[] {
  return series.flatMap((entry) =>
    entry.points.filter((point) => Number.isFinite(point.x) && point.y !== null && Number.isFinite(point.y)),
  );
}

function uniqueSortedXs(series: LineChartSeries[]): number[] {
  const values = new Set<number>();
  for (const entry of series) {
    for (const point of entry.points) {
      if (Number.isFinite(point.x)) values.add(point.x);
    }
  }
  return [...values].sort((a, b) => a - b);
}

function defaultTicks(min: number, max: number, count: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return [min];
  }
  const step = (max - min) / count;
  return Array.from({ length: count + 1 }, (_, index) =>
    Number((min + step * index).toPrecision(6)),
  );
}

/**
 * SVG line chart with multiple series, optional reference lines, a hover
 * flyout clamped by `clampChartPointerTooltipBox`, and a clickable legend.
 * Point meaning is caller-owned: pass a `tooltip` renderer to label values
 * such as unscored runs. Colors must be `--fynns-*` tokens.
 */
export function LineChart({
  series,
  ariaLabel,
  referenceLines = [],
  xLabel,
  yLabel,
  xDomain,
  yDomain,
  xTicks,
  yTicks,
  formatX = (value) => String(value),
  formatY = (value) => String(value),
  tooltip,
  onSeriesClick,
  activeSeriesId,
  emptyLabel = "No data",
  className,
}: LineChartProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ x: number; px: number; py: number } | null>(null);
  const [tipSize, setTipSize] = useState({ width: 0, height: 0 });

  const points = useMemo(() => finitePoints(series), [series]);
  const xs = useMemo(() => uniqueSortedXs(series), [series]);
  const [xMin, xMax] = useMemo<[number, number]>(() => {
    if (xDomain) return xDomain;
    if (xs.length === 0) return [0, 1];
    const min = xs[0];
    const max = xs[xs.length - 1];
    return min === max ? [min, min + 1] : [min, max];
  }, [xDomain, xs]);
  const [yMin, yMax] = useMemo<[number, number]>(() => {
    if (yDomain) return yDomain;
    const values = points.map((point) => point.y as number);
    for (const line of referenceLines) values.push(line.y);
    if (values.length === 0) return [0, 1];
    const min = Math.min(0, ...values);
    const max = Math.max(...values);
    return min === max ? [min, min + 1] : [min, max];
  }, [points, referenceLines, yDomain]);

  const resolvedXTicks = xTicks ?? defaultTicks(xMin, xMax, 4);
  const resolvedYTicks = yTicks ?? defaultTicks(yMin, yMax, 4);
  const xSpan = xMax - xMin || 1;
  const ySpan = yMax - yMin || 1;
  const xScale = useCallback(
    (value: number) => MARGIN.left + ((value - xMin) / xSpan) * PLOT_WIDTH,
    [xMin, xSpan],
  );
  const yScale = useCallback(
    (value: number) => MARGIN.top + (1 - (value - yMin) / ySpan) * PLOT_HEIGHT,
    [yMin, ySpan],
  );

  const entriesAt = useCallback(
    (x: number): LineChartTooltipEntry[] => {
      const result: LineChartTooltipEntry[] = [];
      for (const entry of series) {
        const point = entry.points.find((candidate) => candidate.x === x);
        if (point) result.push({ series: entry, point });
      }
      return result;
    },
    [series],
  );

  const showAtX = useCallback(
    (x: number) => {
      const host = hostRef.current;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const svgX = xScale(x);
      const px = (svgX / VIEW_WIDTH) * rect.width;
      const py = (MARGIN.top + PLOT_HEIGHT / 2) / VIEW_HEIGHT * rect.height;
      setHover({ x, px, py });
    },
    [xScale],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<SVGRectElement>) => {
      const host = hostRef.current;
      if (!host || xs.length === 0) return;
      const rect = host.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const scale = VIEW_WIDTH / rect.width;
      const svgX = (event.clientX - rect.left) * scale;
      let nearest = xs[0];
      let distance = Math.abs(xScale(nearest) - svgX);
      for (const candidate of xs) {
        const next = Math.abs(xScale(candidate) - svgX);
        if (next < distance) {
          nearest = candidate;
          distance = next;
        }
      }
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      setHover({ x: nearest, px, py });
    },
    [xScale, xs],
  );

  useLayoutEffect(() => {
    if (!hover || !tipRef.current) return;
    const width = tipRef.current.offsetWidth;
    const height = tipRef.current.offsetHeight;
    setTipSize((current) => {
      const next = {
        width: Math.max(current.width, width),
        height: Math.max(current.height, height),
      };
      return next.width === current.width && next.height === current.height ? current : next;
    });
  }, [hover]);

  const host = hostRef.current;
  const tooltipBox =
    hover && host
      ? clampChartPointerTooltipBox(
          { x: hover.px, y: hover.py },
          { width: host.clientWidth, height: host.clientHeight },
          tipSize,
          { inset: 8, gap: 8, preferAbove: true },
        )
      : null;

  const hoverEntries = hover ? entriesAt(hover.x) : [];

  const moveKeyboard = (event: KeyboardEvent<SVGSVGElement>) => {
    if (xs.length === 0) return;
    if (event.key === "Escape") {
      if (!hover) return;
      event.preventDefault();
      setHover(null);
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") {
      return;
    }
    event.preventDefault();
    const current = hover ? xs.indexOf(hover.x) : -1;
    let next = current;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = xs.length - 1;
    else if (event.key === "ArrowLeft") next = current <= 0 ? 0 : current - 1;
    else next = current < 0 ? 0 : Math.min(xs.length - 1, current + 1);
    showAtX(xs[next]);
  };

  if (points.length === 0) {
    return <div className={["fynns-line-chart-empty", className ?? ""].filter(Boolean).join(" ")}>{emptyLabel}</div>;
  }

  return (
    <div className={["fynns-line-chart", className ?? ""].filter(Boolean).join(" ")}>
      <div ref={hostRef} className="fynns-line-chart-plot">
        <svg
          className="fynns-line-chart-svg"
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          onKeyDown={moveKeyboard}
          onBlur={() => setHover(null)}
        >
          {resolvedYTicks.map((tick) => (
            <g key={`y-${tick}`}>
              <line
                className="fynns-line-chart-grid"
                x1={MARGIN.left}
                x2={VIEW_WIDTH - MARGIN.right}
                y1={yScale(tick)}
                y2={yScale(tick)}
              />
              <text
                className="fynns-line-chart-tick"
                x={MARGIN.left - 8}
                y={yScale(tick)}
                textAnchor="end"
                dominantBaseline="middle"
              >
                {formatY(tick)}
              </text>
            </g>
          ))}
          <line
            className="fynns-line-chart-axis"
            x1={MARGIN.left}
            x2={VIEW_WIDTH - MARGIN.right}
            y1={MARGIN.top + PLOT_HEIGHT}
            y2={MARGIN.top + PLOT_HEIGHT}
          />
          {referenceLines.map((line) => (
            <g key={`ref-${line.y}`}>
              <line
                className={`fynns-line-chart-ref fynns-line-chart-ref--${line.tone ?? "neutral"}`}
                x1={MARGIN.left}
                x2={VIEW_WIDTH - MARGIN.right}
                y1={yScale(line.y)}
                y2={yScale(line.y)}
              />
              {line.label != null ? (
                <text
                  className={`fynns-line-chart-ref-label fynns-line-chart-ref-label--${line.tone ?? "neutral"}`}
                  x={VIEW_WIDTH - MARGIN.right}
                  y={yScale(line.y) - 4}
                  textAnchor="end"
                >
                  {line.label}
                </text>
              ) : null}
            </g>
          ))}
          {resolvedXTicks.map((tick) => (
            <text
              key={`x-${tick}`}
              className="fynns-line-chart-tick"
              x={xScale(tick)}
              y={VIEW_HEIGHT - 20}
              textAnchor="middle"
            >
              {formatX(tick)}
            </text>
          ))}
          {xLabel != null ? (
            <text
              className="fynns-line-chart-axis-label"
              x={MARGIN.left + PLOT_WIDTH / 2}
              y={VIEW_HEIGHT - 2}
              textAnchor="middle"
            >
              {xLabel}
            </text>
          ) : null}
          {yLabel != null ? (
            <text
              className="fynns-line-chart-axis-label"
              x={12}
              y={MARGIN.top + PLOT_HEIGHT / 2}
              textAnchor="middle"
              transform={`rotate(-90 12 ${MARGIN.top + PLOT_HEIGHT / 2})`}
            >
              {yLabel}
            </text>
          ) : null}
          {series.map((entry, seriesIndex) => {
            const color = seriesColor(entry, seriesIndex);
            const pointsForLine = entry.points
              .filter((point) => point.y !== null && Number.isFinite(point.x) && Number.isFinite(point.y))
              .slice()
              .sort((a, b) => a.x - b.x)
              .map((point) => `${xScale(point.x)},${yScale(point.y as number)}`);
            const dimmed = activeSeriesId != null && activeSeriesId !== entry.id;
            return (
              <g
                key={entry.id}
                className={dimmed ? "fynns-line-chart-series fynns-line-chart-series--dimmed" : "fynns-line-chart-series"}
              >
                {pointsForLine.length > 1 ? (
                  <polyline
                    className="fynns-line-chart-line"
                    points={pointsForLine.join(" ")}
                    fill="none"
                    style={{ stroke: color }}
                  />
                ) : null}
                {entry.points
                  .filter((point) => point.y !== null && Number.isFinite(point.x) && Number.isFinite(point.y))
                  .map((point) => (
                    <circle
                      key={`${entry.id}-${point.x}`}
                      className="fynns-line-chart-point"
                      cx={xScale(point.x)}
                      cy={yScale(point.y as number)}
                      r={hover?.x === point.x ? 4 : 3}
                      style={{ fill: color }}
                    />
                  ))}
              </g>
            );
          })}
          <rect
            className="fynns-line-chart-hit"
            x={MARGIN.left}
            y={MARGIN.top}
            width={PLOT_WIDTH}
            height={PLOT_HEIGHT}
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHover(null)}
          />
          {hover ? (
            <line
              className="fynns-line-chart-cursor"
              x1={xScale(hover.x)}
              x2={xScale(hover.x)}
              y1={MARGIN.top}
              y2={MARGIN.top + PLOT_HEIGHT}
            />
          ) : null}
        </svg>
        {hover && tooltipBox ? (
          <div
            className="fynns-chart-tooltip-shell"
            style={{ left: tooltipBox.left, top: tooltipBox.top }}
          >
            <div ref={tipRef}>
              {tooltip ? (
                tooltip({ x: hover.x, entries: hoverEntries })
              ) : (
                <div className="fynns-chart-tooltip" role="status">
                  <div className="fynns-chart-tooltip__title">
                    {xLabel != null ? `${xLabel}: ` : ""}
                    {formatX(hover.x)}
                  </div>
                  <dl className="fynns-chart-tooltip__rows">
                    {hoverEntries.map(({ series: entry, point }) => (
                      <div key={entry.id} className="fynns-chart-tooltip__row">
                        <dt>
                          <span
                            className="fynns-chart-tooltip__swatch"
                            style={{
                              background: seriesColor(
                                entry,
                                series.findIndex((item) => item.id === entry.id),
                              ),
                            }}
                            aria-hidden
                          />
                          {entry.label}
                        </dt>
                        <dd>{point.y === null ? "n/a" : formatY(point.y)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
      <ul className="fynns-chart-legend">
        {series.map((entry, index) => {
          const dimmed = activeSeriesId != null && activeSeriesId !== entry.id;
          const content = (
            <>
              <span
                className="fynns-chart-legend__swatch"
                style={{ background: seriesColor(entry, index) }}
                aria-hidden
              />
              <span>{entry.label}</span>
            </>
          );
          return (
            <li
              key={entry.id}
              className={dimmed ? "fynns-line-chart-legend-item fynns-line-chart-legend-item--dimmed" : "fynns-line-chart-legend-item"}
            >
              {onSeriesClick ? (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={typeof entry.label === "string" ? entry.label : undefined}
                  onClick={() => onSeriesClick(entry.id)}
                >
                  {content}
                </Button>
              ) : (
                <span className="fynns-chart-legend__item">{content}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
