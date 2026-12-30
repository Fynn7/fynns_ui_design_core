/**
 * `data-fynns-platform="mobile"` on the phone demo: safe areas, touch targets,
 * no sticky hover, scrolling tabs — and the unchanged default geometry.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  closeOverlay,
  dialogEntered,
  INSETS,
  openDemo,
  openOverlay,
  OVERLAYS,
  setInsets,
  settled,
  smallTargets,
} from "../helpers/mobile";

const box = async (locator: Locator) => (await locator.boundingBox())!;
const bottomOf = async (locator: Locator) => {
  const { y, height } = await box(locator);
  return y + height;
};
const viewportHeight = (page: Page) => page.evaluate(() => innerHeight);

test.describe("safe areas", () => {
  test("bars and snackbar clear the insets", async ({ page }) => {
    await setInsets(page);
    await openDemo(page, "&tab=overlays");
    const height = await viewportHeight(page);

    for (const item of await page.locator(".sandbox-mobile > .fynns-nav-bar button").all()) {
      expect(await bottomOf(item)).toBeLessThanOrEqual(height - INSETS.bottom);
    }
    const nav = page.locator(".sandbox-mobile > .fynns-nav-bar");
    expect(await bottomOf(nav)).toBeCloseTo(height, 0);
    const title = page.locator(".sandbox-mobile > .fynns-top-app-bar h1");
    expect((await box(title)).y).toBeGreaterThanOrEqual(INSETS.top);

    // The in-page bar samples zero the insets; as screen chrome they keep them.
    await page.evaluate(() =>
      document.querySelector(".sandbox-mobile-frame")!.classList.remove("sandbox-mobile-frame"),
    );
    const appBar = page.locator(".fynns-bottom-app-bar");
    const barBottom = await bottomOf(appBar);
    for (const action of await appBar.locator("button").all()) {
      expect(await bottomOf(action)).toBeLessThanOrEqual(barBottom - INSETS.bottom);
    }

    await openOverlay(page, OVERLAYS.snackbar);
    const snackbar = page.locator(".fynns-snackbar");
    expect(await bottomOf(snackbar)).toBeLessThanOrEqual((await box(nav)).y);
  });

  test("bottom sheets keep actions and the last row above the home indicator", async ({ page }) => {
    await setInsets(page);
    await openDemo(page, "&tab=overlays");
    const height = await viewportHeight(page);
    const panel = page.locator(".fynns-dialog-panel--sheet");

    await openOverlay(page, OVERLAYS.sheetActions);
    for (const action of await panel.locator(".fynns-sheet-actions button").all()) {
      expect(await bottomOf(action)).toBeLessThanOrEqual(height - INSETS.bottom);
    }
    await closeOverlay(page);

    await openOverlay(page, OVERLAYS.sheetContent);
    expect(await bottomOf(panel.locator(".fynns-list-item").last())).toBeLessThanOrEqual(
      height - INSETS.bottom,
    );
    await closeOverlay(page);

    await openOverlay(page, OVERLAYS.sheetFull);
    expect((await box(panel)).y).toBeGreaterThanOrEqual(INSETS.top);
    expect(await bottomOf(panel.locator(".fynns-sheet-actions button").first())).toBeLessThanOrEqual(
      height - INSETS.bottom,
    );
  });

  test("fullscreen and centered dialogs stay inside the insets", async ({ page }) => {
    await setInsets(page);
    await openDemo(page, "&tab=overlays");
    const height = await viewportHeight(page);

    await openOverlay(page, OVERLAYS.fullscreen);
    const panel = page.locator(".fynns-dialog--fullscreen");
    expect((await box(panel.locator(".fynns-dialog-close"))).y).toBeGreaterThanOrEqual(INSETS.top);
    // Make the body long, then scroll to its end.
    const body = panel.locator(".fynns-dialog-body");
    await body.evaluate((el) => {
      const last = el.lastElementChild!;
      for (let i = 0; i < 20; i++) el.append(last.cloneNode(true));
      el.scrollTop = el.scrollHeight;
    });
    expect(await bottomOf(body.locator("p").last())).toBeLessThanOrEqual(height - INSETS.bottom);
    await closeOverlay(page);

    await openOverlay(page, OVERLAYS.dialog);
    const centered = await box(page.locator(".fynns-dialog-panel--centered"));
    expect(centered.y).toBeGreaterThanOrEqual(INSETS.top);
    expect(centered.y + centered.height).toBeLessThanOrEqual(height - INSETS.bottom);
  });

  test("a 360px screen gives a centered dialog at least 328px", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    for (const size of ["default", "xlarge"]) {
      await openDemo(page, `&tab=overlays&size=${size}`);
      await openOverlay(page, OVERLAYS.dialog);
      const overlay = page.locator(".fynns-dialog-overlay--centered");
      const available = await overlay.evaluate((el) => {
        const style = getComputedStyle(el);
        return el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      });
      expect(available).toBeGreaterThanOrEqual(328);
    }
  });
});

test.describe("touch targets are at least 44×44", () => {
  for (const [width, size] of [
    [390, "default"],
    [360, "xlarge"],
  ] as const) {
    test(`${width}px, ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      for (const tab of ["status", "list", "files", "overlays"]) {
        await openDemo(page, `&tab=${tab}&size=${size}`);
        expect(await smallTargets(page, ".sandbox-mobile"), tab).toEqual([]);
      }
      for (const [name, label] of Object.entries(OVERLAYS)) {
        if (name === "snackbar") continue;
        await openOverlay(page, label);
        expect(await smallTargets(page, ".fynns-dialog-panel"), name).toEqual([]);
        await closeOverlay(page);
      }
      await openOverlay(page, OVERLAYS.snackbar);
      expect(await smallTargets(page, ".fynns-snackbar"), "snackbar").toEqual([]);

      await openDemo(page, `&tab=files&size=${size}`);
      await page.locator(".fynns-list-item").first().click();
      await dialogEntered(page);
      expect(await smallTargets(page, ".fynns-dialog-panel"), "image viewer").toEqual([]);
    });
  }
});

test.describe("no sticky hover", () => {
  const styleOf = (locator: Locator, pseudo: string, property: string) =>
    locator.evaluate(
      (el, [p, prop]) => getComputedStyle(el, p).getPropertyValue(prop),
      [pseudo, property],
    );

  test("a tapped button and timeline row look resting again", async ({ page }) => {
    await openDemo(page, "&tab=overlays");
    expect(await page.evaluate(() => matchMedia("(hover: none)").matches)).toBe(true);

    const button = page.getByRole("button", { name: OVERLAYS.snackbar, exact: true });
    await button.tap();
    await settled(page);
    expect(await button.evaluate((el) => el.matches(":hover"))).toBe(true);
    await expect.poll(() => styleOf(button, "::before", "opacity")).toBe("0");

    await openDemo(page, "&tab=status");
    const row = page.locator(".fynns-timeline-item").first();
    await row.tap();
    await settled(page);
    expect(await row.evaluate((el) => el.matches(":hover"))).toBe(true);
    await expect.poll(() => styleOf(row, "::after", "background-color")).toBe("rgba(0, 0, 0, 0)");
  });

  test("control: without the platform switch the same tap leaves hover paint", async ({ page }) => {
    await openDemo(page, "&tab=overlays&platform=default");
    const button = page.getByRole("button", { name: OVERLAYS.snackbar, exact: true });
    await button.tap();
    await settled(page);
    await page.waitForTimeout(400);
    expect(Number(await styleOf(button, "::before", "opacity"))).toBeGreaterThan(0);
  });

  test("selection stays painted", async ({ page }) => {
    await openDemo(page, "&tab=list");
    const host = page.locator(".fynns-list-item-host").nth(1);
    await host.tap();
    await settled(page);
    const painted = await host.evaluate((el) => getComputedStyle(el).backgroundColor);
    const token = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.background = "var(--fynns-color-secondary-container)";
      document.body.append(probe);
      const color = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return color;
    });
    expect(painted).toBe(token);
  });
});

test("the tab strip scrolls and keeps the current tab in view", async ({ page }) => {
  await openDemo(page, "&tab=overlays&size=xlarge");
  const strip = page.getByRole("tablist");
  expect(await strip.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  const pageTop = await page.locator(".fynns-page-scroll").evaluate((el) => el.scrollTop);

  // A click that neither scrolls nor focuses: only the component moves the strip.
  const inView = (name: string) =>
    strip.evaluate((el, label) => {
      const tab = [...el.querySelectorAll("[role=tab]")].find((t) => t.textContent === label)!;
      const outer = el.getBoundingClientRect();
      const inner = tab.getBoundingClientRect();
      return inner.left >= outer.left - 1 && inner.right <= outer.right + 1;
    }, name);
  for (const name of ["机场货站", "全部地区"]) {
    expect(await inView(name)).toBe(false);
    await page.getByRole("tab", { name }).evaluate((el: HTMLElement) => el.click());
    await expect.poll(() => inView(name)).toBe(true);
  }
  expect(await page.locator(".fynns-page-scroll").evaluate((el) => el.scrollTop)).toBe(pageTop);
});

test("with the switches off the bottom bar keeps its default geometry", async ({ page }) => {
  await openDemo(page, "&platform=default&size=default");
  const html = page.locator("html");
  await expect(html).not.toHaveAttribute("data-fynns-platform");
  await expect(html).not.toHaveAttribute("data-fynns-text-size");
  const nav = page.locator(".sandbox-mobile > .fynns-nav-bar");
  expect((await box(nav)).height).toBe(80);
  await expect(nav.locator(".fynns-nav-bar-label").first()).toHaveCSS("font-size", "12px");
  const icon = await box(nav.locator(".fynns-nav-bar-icon").first());
  expect([icon.width, icon.height]).toEqual([16, 16]);
});
