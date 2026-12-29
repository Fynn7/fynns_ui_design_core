import { test, expect, type Locator } from "@playwright/test";
import { layoutsDemo, openLayoutsDemo, resetSandboxSession } from "../helpers/sandbox";

const STEP = 16;
const LABEL_MIN = 48;

/** Label start, label width and row box of every row, top to bottom. */
function rows(drawer: Locator) {
  return drawer
    .locator(".fynns-nav-drawer-group-trigger, .fynns-nav-drawer-item")
    .evaluateAll((els) =>
      els.map((el) => {
        const row = el.getBoundingClientRect();
        const label = el.querySelector(".fynns-nav-drawer-label")!.getBoundingClientRect();
        return {
          text: el.querySelector(".fynns-nav-drawer-label")!.textContent,
          start: Math.round(label.left - row.left),
          labelWidth: label.width,
          left: Math.round(row.left),
          width: Math.round(row.width),
        };
      }),
    );
}

test.beforeEach(async ({ page }) => {
  await resetSandboxSession(page);
  await page.setViewportSize({ width: 1600, height: 1100 });
  await openLayoutsDemo(page, "nav-drawer-nested-groups");
});

test("nested group titles and their items step in once per level", async ({ page }) => {
  const list = await rows(
    layoutsDemo(page, "nav-drawer-nested-groups").getByRole("navigation", {
      name: "Nested sample groups", exact: true,
    }),
  );
  expect(list.map((row) => [row.text, row.start])).toEqual([
    ["Library", STEP],
    ["Main shelf", STEP * 2],
    ["Volume 1", STEP * 3],
    ["Volume 2", STEP * 3],
    ["Side shelf", STEP * 2],
    ["Volume 3", STEP * 3],
  ]);
  // Only the label moves; pills stay full width.
  expect(new Set(list.map((row) => `${row.left}/${row.width}`)).size).toBe(1);
});

test("a level without room for its label keeps its parent's indent", async ({ page }) => {
  const drawer = layoutsDemo(page, "nav-drawer-nested-groups").getByRole("navigation", {
    name: "Deeply nested sample groups", exact: true,
  });
  const caps: number[] = [];
  for (const width of ["28rem", "17.5rem", "12rem"]) {
    await drawer.evaluate((el, value) => {
      el.parentElement!.style.width = value;
      el.style.width = value;
    }, width);
    const list = await rows(drawer);
    expect(list).toHaveLength(10);
    const steps = list.map((row) => (row.start - list[0]!.start) / STEP);
    const cap = Math.max(...steps);
    // Whole steps up to the cap, then every deeper row stays there.
    expect(steps).toEqual(list.map((_, depth) => Math.min(depth, cap)));
    expect(Math.min(...list.map((row) => row.labelWidth))).toBeGreaterThanOrEqual(LABEL_MIN);
    caps.push(cap);
  }
  // The cap follows the sheet width.
  expect(caps[0]).toBeGreaterThan(caps[1]!);
  expect(caps[1]).toBeGreaterThan(caps[2]!);
  expect(caps[2]).toBeGreaterThanOrEqual(0);
  expect(caps[1]).toBeGreaterThanOrEqual(3);
});
