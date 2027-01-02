/**
 * Text contrast of the mobile light theme, computed from the token tables
 * (WCAG 2.x relative luminance, 4.5:1 for text).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  COLOR_TOKENS,
  LIGHT_THEME_OVERRIDES,
  MOBILE_LIGHT_THEME_OVERRIDES,
} from "./tokens";

type Rgba = [number, number, number, number];

const colorTable = (overrides: typeof LIGHT_THEME_OVERRIDES) =>
  Object.fromEntries(overrides.filter(([group]) => group === "color").flatMap(([, t]) => Object.entries(t)));

const colors: Record<string, string> = {
  ...COLOR_TOKENS,
  ...colorTable(LIGHT_THEME_OVERRIDES),
  ...colorTable(MOBILE_LIGHT_THEME_OVERRIDES),
};

function parse(value: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [n >> 16, (n >> 8) & 255, n & 255, 1];
  }
  const rgba = /^rgba\(([^)]+)\)$/.exec(value);
  if (rgba) return rgba[1].split(",").map(Number) as Rgba;
  throw new Error(`not a plain color: ${value}`);
}

const color = (name: string) => parse(colors[name]);

/** `top` painted over an opaque `bottom`. */
const over = (top: Rgba, bottom: Rgba): Rgba => [
  top[0] * top[3] + bottom[0] * (1 - top[3]),
  top[1] * top[3] + bottom[1] * (1 - top[3]),
  top[2] * top[3] + bottom[2] * (1 - top[3]),
  1,
];

function luminance([r, g, b]: Rgba) {
  const linear = (v: number) =>
    v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4;
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrast(a: Rgba, b: Rgba) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const SURFACES = ["app-bg", "surface-1", "surface-2"];
const TEXT_ROLES = ["text", "text-muted", "accent", "success", "warning", "danger", "info"];

/** `color-mix(… N%, transparent)` behind a StatusBadge tone, read from its CSS. */
const statusCss = readFileSync(path.join(__dirname, "../primitives/css/status.css"), "utf8");
function badgeWash(tone: string): number {
  const rule = new RegExp(
    `\\.fynns-status-badge--${tone} \\{[^}]*background: color-mix\\(in srgb, var\\(--fynns-color-${tone}\\) (\\d+)%, transparent\\)`,
  ).exec(statusCss);
  if (!rule) throw new Error(`no badge wash for ${tone}`);
  return Number(rule[1]) / 100;
}

describe("mobile light theme contrast", () => {
  it.each(TEXT_ROLES.flatMap((role) => SURFACES.map((surface) => [role, surface])))(
    "%s text reads on %s",
    (role, surface) => {
      expect(contrast(color(role), color(surface))).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(["accent", "accent-hover", "accent-active", "danger"])("on-accent reads on %s", (fill) => {
    expect(contrast(color("on-accent"), color(fill))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["success", "danger", "warning"].flatMap((tone) => SURFACES.map((s) => [tone, s])))(
    "the %s StatusBadge reads on its own wash over %s",
    (tone, surface) => {
      const [r, g, b] = color(tone);
      const wash = over([r, g, b, badgeWash(tone)], color(surface));
      expect(contrast(color(tone), wash)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(SURFACES)("the neutral StatusBadge and tonal ink read over %s", (surface) => {
    expect(contrast(color("text-muted"), color("surface-2"))).toBeGreaterThanOrEqual(4.5);
    const container = over(color("accent-container"), color(surface));
    expect(contrast(color("on-accent-container"), container)).toBeGreaterThanOrEqual(4.5);
  });
});

/** The dark theme has no mobile overrides of its own. */
const darkColors = COLOR_TOKENS as Record<string, string>;
const mobileCss = readFileSync(path.join(__dirname, "../primitives/css/mobile.css"), "utf8");

describe("mobile count badges", () => {
  it("use the on-accent ink", () => {
    expect(mobileCss).toMatch(
      /\.fynns-nav-rail-badge \{\s*color: var\(--fynns-color-on-accent\);\s*\}/,
    );
  });

  it.each([
    ["light", colors],
    ["dark", darkColors],
  ])("read on the %s danger fill", (_theme, table) => {
    expect(contrast(parse(table["on-accent"]), parse(table.danger))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("mobile light theme placeholders", () => {
  it.each(SURFACES)("text-muted reads in an Input on %s", (surface) => {
    const filled = over(color("input-fill"), color(surface));
    expect(contrast(color("text-muted"), filled)).toBeGreaterThanOrEqual(4.5);
  });
});
