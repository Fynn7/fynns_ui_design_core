import { useState } from "react";
import {
  Button,
  Card,
  ImageViewer,
  LineChart,
  StatTile,
  StatusBadge,
} from "@fynns/ui";

const IMAGE_ONE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 200'%3E%3Crect width='320' height='200' fill='%23051a1d'/%3E%3Ccircle cx='160' cy='100' r='54' fill='none' stroke='%232dd4bf' stroke-width='8'/%3E%3Cpath d='M160 100 214 100' stroke='%232dd4bf' stroke-width='8' stroke-linecap='round'/%3E%3C/svg%3E";
const IMAGE_TWO =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 200'%3E%3Crect width='320' height='200' fill='%23051a1d'/%3E%3Crect x='96' y='36' width='128' height='128' rx='12' fill='none' stroke='%23f59e0b' stroke-width='8'/%3E%3C/svg%3E";

const SERIES = [
  {
    id: "run-a",
    label: "run-a",
    color: "var(--fynns-chart-series-1)",
    points: [
      { x: 0, y: 140 },
      { x: 1, y: 96 },
      { x: 2, y: 62 },
      { x: 3, y: 38 },
      { x: 4, y: 22 },
      { x: 5, y: 12 },
    ],
  },
  {
    id: "run-b",
    label: "run-b (unscored tail)",
    color: "var(--fynns-chart-series-3)",
    points: [
      { x: 0, y: 160 },
      { x: 1, y: 120 },
      { x: 2, y: 84 },
      { x: 3, y: 60 },
      { x: 4, y: null },
      { x: 5, y: null },
    ],
  },
];

const IMAGES = [
  { src: IMAGE_ONE, alt: "Demo frame with a dial", caption: "Start view" },
  { src: IMAGE_TWO, alt: "Demo frame with a square", caption: "Delivered view" },
];

export function StatusDataDemo() {
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [viewerLayout, setViewerLayout] = useState<"dialog" | "fullscreen">("dialog");
  const openViewer = (index: number, layout: "dialog" | "fullscreen" = "dialog") => {
    setViewerIndex(index);
    setViewerLayout(layout);
    setViewerOpen(true);
  };

  return (
    <div className="sandbox-globals-row sandbox-globals-row--stack">
      <Card title="StatusBadge">
        <div className="fynns-control-cluster">
          <StatusBadge tone="success">Pass</StatusBadge>
          <StatusBadge tone="danger">Fail</StatusBadge>
          <StatusBadge tone="warning">Excluded</StatusBadge>
          <StatusBadge tone="neutral">Unscored</StatusBadge>
        </div>
      </Card>

      <Card title="StatTile">
        <div className="sandbox-globals-cards">
          <StatTile label="Main metric" value="60%" detail="18 / 30, 5 runs per task" />
          <StatTile label="Ruler passes" value="42 / 48" detail="Upright readings" tone="success" />
          <StatTile label="Unscored" value="3" detail="No score row" tone="warning" />
          <StatTile label="Failures" value="12" detail="Bucket review" tone="danger" />
        </div>
      </Card>

      <Card title="ImageViewer">
        <div className="fynns-control-cluster">
          <Button size="sm" onClick={() => openViewer(0)}>
            Open first image
          </Button>
          <Button size="sm" variant="tonal" onClick={() => openViewer(1)}>
            Open second image
          </Button>
          <Button size="sm" variant="tonal" onClick={() => openViewer(0, "fullscreen")}>
            Open full screen
          </Button>
        </div>
        <ImageViewer
          layout={viewerLayout}
          images={IMAGES}
          index={viewerIndex}
          onIndexChange={setViewerIndex}
          open={viewerOpen}
          onOpenChange={setViewerOpen}
          title="Frame viewer"
          closeAriaLabel="Close viewer"
          previousAriaLabel="Previous frame"
          nextAriaLabel="Next frame"
        />
      </Card>

      <Card title="LineChart">
        <LineChart
          ariaLabel="Angle to target by step"
          series={SERIES}
          referenceLines={[{ y: 30, label: "30° threshold", tone: "danger" }]}
          xLabel="Step"
          yLabel="Degrees"
          xTicks={[0, 1, 2, 3, 4, 5]}
          yTicks={[0, 30, 60, 90, 180]}
          yDomain={[0, 180]}
          formatX={(value) => `step ${value}`}
          formatY={(value) => `${value}°`}
          tooltip={({ x, entries }) => (
            <div className="fynns-chart-tooltip" role="status">
              <div className="fynns-chart-tooltip__title">step {x}</div>
              <dl className="fynns-chart-tooltip__rows">
                {entries.map(({ series, point }) => (
                  <div key={series.id} className="fynns-chart-tooltip__row">
                    <dt>
                      <span
                        className="fynns-chart-tooltip__swatch"
                        style={{ background: series.color }}
                        aria-hidden
                      />
                      {series.label}
                    </dt>
                    <dd>{point.y === null ? "not scored" : `${point.y}°`}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        />
      </Card>
    </div>
  );
}
