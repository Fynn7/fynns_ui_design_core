/**
 * CONSUMER_TREATY slug: `SyncSideFilter / ToggleGroup segment wash bleed`
 * Segments keep to their own column in every host width: no label, selected
 * fill or hover wash may cover a neighbor. Sandbox: #toggle-group.
 */
import { test, expect } from "@playwright/test";
import {
  openGlobalsDemo,
  globalsDemo,
  resetSandboxSession,
} from "../helpers/sandbox";

const SLUG = "SyncSideFilter / ToggleGroup segment wash bleed";

test.beforeEach(async ({ page }) => {
  await resetSandboxSession(page);
});

test(`${SLUG}: no segment paints over its neighbor`, async ({ page }) => {
  await openGlobalsDemo(page, "toggle-group", "ToggleGroup");
  const groups = globalsDemo(page, "toggle-group").locator(
    ".fynns-toggle-group",
  );
  await expect(groups).toHaveCount(5);
  const metrics = await groups.evaluateAll((els) =>
    els.map((group) => {
      const box = group.getBoundingClientRect();
      const host = group.parentElement!.getBoundingClientRect();
      const chips = [...group.querySelectorAll(".fynns-toggle-chip")].map(
        (chip) => chip.getBoundingClientRect(),
      );
      return {
        name: group.getAttribute("aria-label"),
        pastHost: box.right - host.right,
        pastGroup: chips[chips.length - 1].right - box.right,
        overlap: Math.max(
          ...chips.slice(1).map((chip, i) => chips[i].right - chip.left),
        ),
      };
    }),
  );
  for (const m of metrics) {
    expect(m.overlap, `${m.name}: chip over next chip`).toBeLessThanOrEqual(0.5);
    expect(m.pastGroup, `${m.name}: chip past group`).toBeLessThanOrEqual(0.5);
    expect(m.pastHost, `${m.name}: group past host`).toBeLessThanOrEqual(0.5);
  }
});

test(`${SLUG}: labels are cut only when the host is too narrow`, async ({
  page,
}) => {
  await openGlobalsDemo(page, "toggle-group", "ToggleGroup");
  const demo = globalsDemo(page, "toggle-group");
  const cutLabels = (name: string) =>
    demo
      .getByRole("radiogroup", { name })
      .locator('.fynns-overflow-tip-label[data-overflowing="true"]');

  await expect(demo.getByRole("radiogroup", { name: "Period" })).toBeVisible();
  await expect(cutLabels("Period")).toHaveCount(0);

  const tight = cutLabels("Content-sized sample filter in a tight host");
  await expect(tight).toHaveCount(2);
  await tight.last().hover();
  await expect(page.getByRole("tooltip")).toHaveText(
    "Sample region Gamma longer",
  );
});
