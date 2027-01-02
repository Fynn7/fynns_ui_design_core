/**
 * A real tap leaves `:hover` on what was tapped. On the mobile platform that
 * element must then paint exactly as it did before the tap.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openLab, paint } from "../helpers/mobile";

/**
 * `tap()` may return before the browser has turned the touch into a tap, so
 * wait for `:hover` instead of reading it once.
 */
async function expectHovered(target: Locator, name?: string) {
  await expect.poll(() => target.evaluate((el) => el.matches(":hover")), { message: name }).toBe(true);
}

/** Tap, then compare what is painted while `:hover` still matches. */
async function expectRestingAfterTap(target: Locator, name: string) {
  const resting = await paint(target);
  await target.tap();
  await expectHovered(target, name);
  await expect.poll(() => paint(target), { message: name, timeout: 4000 }).toEqual(resting);
}

const open = async (page: Page, theme: string) => {
  await openLab(page, `&theme=${theme}`);
  expect(await page.evaluate(() => matchMedia("(hover: none)").matches)).toBe(true);
};

for (const theme of ["light", "dark"]) {
  test(`SplitButton halves look resting after a tap (${theme})`, async ({ page }) => {
    await open(page, theme);
    await page.evaluate(() => {
      const { h, ui, mount } = window.fynnsLab;
      mount(
        h(
          "div",
          { style: { padding: 24, display: "flex", flexDirection: "column", gap: 24 } },
          ["default", "primary", "tonal", "elevated"].map((variant) =>
            h(
              ui.SplitButton,
              {
                key: variant,
                variant: variant as "primary",
                label: variant,
                menuAriaLabel: `${variant} menu`,
                onMainClick: () => undefined,
              },
              h(ui.DropdownMenuItem, { onClick: () => undefined }, "Item"),
            ),
          ),
        ),
      );
    });
    for (const variant of ["default", "primary", "tonal", "elevated"]) {
      const split = page.locator(`.fynns-splitbtn[data-variant="${variant}"]`);
      const main = split.locator(".fynns-splitbtn-main");
      const trigger = split.locator(".fynns-splitbtn-menu-trigger");
      await expectRestingAfterTap(main, `${variant} main`);

      const resting = await paint(trigger);
      const seam = await paint(main);
      await trigger.tap();
      await expect(page.getByRole("menu")).toBeVisible();
      expect((await paint(trigger)).background, `${variant} open`).toBe(resting.background);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toHaveCount(0);
      await expectHovered(trigger, `${variant} trigger`);
      const after = await paint(trigger);
      expect([after.background, after.border], `${variant} trigger`).toEqual([
        resting.background,
        resting.border,
      ]);
      // The join line on the main half follows the trigger's hover.
      await expect.poll(() => paint(main), { message: `${variant} seam` }).toEqual(seam);
    }
  });

  test(`icon buttons, menu triggers and info hints look resting after a tap (${theme})`, async ({
    page,
  }) => {
    await open(page, theme);
    await page.evaluate(() => {
      const { h, ui, mount } = window.fynnsLab;
      const icon = h(ui.SearchIcon);
      const buttons = ["ghost", "default", "primary", "tonal", "elevated", "danger"].map(
        (variant) =>
          h(
            ui.IconButton,
            { key: variant, variant: variant as "ghost", "aria-label": `${variant} icon` },
            icon,
          ),
      );
      mount(
        h(
          "div",
          { style: { padding: 24, display: "flex", flexWrap: "wrap", gap: 24 } },
          buttons,
          h(
            ui.DropdownMenu,
            { trigger: "Menu", ariaLabel: "plain menu" },
            h(ui.DropdownMenuItem, { onClick: () => undefined }, "Item"),
          ),
          h(ui.InfoHint, { content: "tip", tone: "danger", ariaLabel: "danger hint" }),
          h(ui.InfoHint, { content: "tip", label: "labeled hint" }),
          h(ui.InfoHint, { content: "tip", label: "danger label", tone: "danger" }),
        ),
      );
    });
    for (const variant of ["ghost", "default", "primary", "tonal", "elevated", "danger"]) {
      await expectRestingAfterTap(
        page.getByRole("button", { name: `${variant} icon` }),
        `${variant} icon`,
      );
    }
    await expectRestingAfterTap(page.getByRole("button", { name: "danger hint" }), "danger hint");
    for (const name of ["labeled hint", "danger label"]) {
      const label = page.locator(".fynns-info-hint-label", { hasText: name });
      const resting = await paint(label);
      await label.tap();
      await expect.poll(() => paint(label), { message: name }).toEqual(resting);
    }

    const trigger = page.getByRole("button", { name: "plain menu" });
    const resting = await paint(trigger);
    await trigger.tap();
    // Escape before the menu is there closes nothing.
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expectHovered(trigger);
    await expect.poll(async () => (await paint(trigger)).border).toBe(resting.border);
  });
}

test("NavigationBar, ToggleGroup and Tabs look resting after a tap", async ({ page }) => {
  await open(page, "light");
  await page.evaluate(() => {
    const { h, ui, mount } = window.fynnsLab;
    // Selection is fixed, so a tap changes nothing but `:hover` / `:active`.
    mount(
      h(
        "div",
        { style: { display: "flex", flexDirection: "column", gap: 24 } },
        h(
          ui.NavigationBar,
          {},
          ["one", "two", "three"].map((id) =>
            h(ui.NavigationBarItem, {
              key: id,
              label: `nav ${id}`,
              icon: h(ui.SearchIcon),
              active: id === "one",
            }),
          ),
        ),
        h(ui.ToggleGroup, {
          ariaLabel: "toggle",
          value: "a",
          onChange: () => undefined,
          options: [
            { value: "a", label: "Alpha" },
            { value: "b", label: "Beta" },
          ],
        }),
        h(ui.Tabs, {
          ariaLabel: "tabs",
          activeId: "a",
          onChange: () => undefined,
          tabs: [
            { id: "a", label: "Tab A" },
            { id: "b", label: "Tab B" },
          ],
        }),
      ),
    );
  });
  const items = page.locator("#lab .fynns-nav-bar-item");
  for (const i of [1, 0]) {
    const item = items.nth(i);
    const parts = [".fynns-nav-bar-indicator", ".fynns-nav-bar-label"].map((s) => item.locator(s));
    const resting = [await paint(parts[0]), await paint(parts[1])];
    await item.tap();
    await expectHovered(item);
    await expect.poll(async () => [await paint(parts[0]), await paint(parts[1])]).toEqual(resting);
  }
  for (const name of ["Alpha", "Beta"]) {
    await expectRestingAfterTap(page.getByRole("radio", { name }), name);
  }
  for (const name of ["Tab A", "Tab B"]) {
    await expectRestingAfterTap(page.getByRole("tab", { name }), name);
  }
});
