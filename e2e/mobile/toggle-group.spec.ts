import { expect, test, type Page } from "@playwright/test";
import { openLab, settled } from "../helpers/mobile";

/** Two-character labels: the case where a segment used to shrink to its chrome. */
const LABELS = ["概览", "趋势", "记录", "提醒", "设置"];

/** Where the group sits: bare, or in a ControlRow, which sizes to its content. */
const HOSTS = ["block", "control", "card"] as const;

const mountGroup = (
  page: Page,
  host: (typeof HOSTS)[number],
  labels: string[],
  initial: number,
  extra: Record<string, unknown> = {},
) =>
  page.evaluate(
    ([where, names, start, props]) => {
      const { h, ui, mount, useState } = window.fynnsLab;
      function Group() {
        const [value, setValue] = useState(String(start));
        return h(ui.ToggleGroup, {
          ariaLabel: "views",
          value,
          onChange: setValue,
          options: (names as string[]).map((label, i) => ({ value: String(i), label })),
          ...(props as object),
        });
      }
      const group = h(Group, { key: `${where}-${start}` });
      const row = h(ui.ControlRow, { label: "View", children: group });
      const wrapped =
        where === "control" ? row : where === "card" ? h(ui.Card, { title: "Card", children: row }) : group;
      mount(h("div", { style: { padding: 12 } }, wrapped));
    },
    [host, labels, initial, extra] as const,
  );

/** Every segment's width, and how much of its label is cut off. */
const segments = (page: Page) =>
  page.locator("#lab .fynns-toggle-group__segment").evaluateAll((nodes) =>
    nodes.map((segment) => {
      const label = segment.querySelector<HTMLElement>(".fynns-toggle-chip-label")!;
      const range = document.createRange();
      range.selectNodeContents(label);
      const text = range.getBoundingClientRect();
      const box = segment.getBoundingClientRect();
      return {
        width: box.width,
        text: text.width,
        cut: Math.max(
          label.getBoundingClientRect().left - text.left,
          text.right - label.getBoundingClientRect().right,
          box.left - text.left,
          text.right - box.right,
          0,
        ),
      };
    }),
  );

const strip = (page: Page) =>
  page.locator("#lab .fynns-toggle-group").evaluate((el) => {
    const box = el.getBoundingClientRect();
    const on = el.querySelector("[aria-checked=true]")?.getBoundingClientRect();
    return {
      left: box.left,
      right: box.right,
      overflow: el.scrollWidth - el.clientWidth,
      scrolled: el.scrollLeft,
      selectedInView: !!on && on.left >= box.left - 1 && on.right <= box.right + 1,
    };
  });

for (const width of [360, 390]) {
  test.describe(`five segments at ${width}px`, () => {
    test.use({ viewport: { width, height: 740 } });

    for (const size of ["default", "xlarge"]) {
      for (const host of HOSTS) {
        test(`labels stay whole and the group scrolls (${size}, ${host})`, async ({ page }) => {
          await openLab(page, `&size=${size}`);
          await mountGroup(page, host, LABELS, 0);
          await settled(page);

          for (const segment of await segments(page)) {
            expect(segment.width).toBeGreaterThanOrEqual(43.5);
            expect(segment.text).toBeGreaterThan(20);
            expect(segment.cut).toBeLessThanOrEqual(0.5);
          }

          const before = await strip(page);
          expect(before.left).toBeGreaterThanOrEqual(0);
          expect(before.right).toBeLessThanOrEqual(width + 0.5);
          // Large text, and the narrow ControlRow column, are sure to overflow.
          if (size === "xlarge" || host !== "block") expect(before.overflow).toBeGreaterThan(1);

          const group = page.locator("#lab .fynns-toggle-group");
          await group.evaluate((el) => (el.scrollLeft = el.scrollWidth));
          const end = await strip(page);
          expect(Math.abs(end.scrolled - end.overflow)).toBeLessThanOrEqual(1);
          await page.getByRole("radio", { name: LABELS[4] }).tap();
          await expect.poll(async () => (await strip(page)).selectedInView).toBe(true);
        });
      }
    }

    test("the selected segment is scrolled into view", async ({ page }) => {
      await openLab(page, "&size=xlarge");
      await mountGroup(page, "block", LABELS, 4);
      await expect.poll(async () => (await strip(page)).selectedInView).toBe(true);
      expect((await strip(page)).scrolled).toBeGreaterThan(0);

      await page.getByRole("radio", { name: LABELS[4] }).press("Home");
      await expect.poll(async () => (await strip(page)).selectedInView).toBe(true);
      await page.getByRole("radio", { name: LABELS[0] }).press("End");
      await expect.poll(async () => (await strip(page)).selectedInView).toBe(true);
    });

    test("short groups that fit keep equal columns", async ({ page }) => {
      await openLab(page);
      for (const props of [{}, { fullWidth: true }, { size: "compact" }]) {
        await mountGroup(page, "block", ["日", "本周"], 0, props);
        await settled(page);
        const widths = (await segments(page)).map((s) => s.width);
        expect(Math.abs(widths[0] - widths[1])).toBeLessThanOrEqual(0.5);
        expect((await strip(page)).overflow).toBeLessThanOrEqual(0);
      }
    });
  });
}
