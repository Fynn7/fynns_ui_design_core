/** `ImageViewer layout="fullscreen"` with a mouse, a wheel and a keyboard. */
import { expect, test } from "@playwright/test";
import { carried, counter, openPage, picture, viewer } from "./helpers/imageViewer";
import { settled } from "./helpers/mobile";

test("wheel, mouse drag and keys zoom, pan and turn pages", async ({ page }) => {
  await openPage(page, "&platform=default");
  const screen = page.viewportSize()!;
  const fitted = await picture(page);
  expect(fitted.height).toBeCloseTo(screen.height, 0);
  expect(fitted.width).toBeLessThan(screen.width);

  // The wheel zooms around the pointer and never scrolls or zooms the page.
  const at = { x: screen.width / 2 + 100, y: screen.height / 2 - 80 };
  await page.mouse.move(at.x, at.y);
  // While the page is narrower than the screen it stays centred, so zoom past that first.
  for (let i = 0; i < 9; i++) await page.mouse.wheel(0, -100);
  await expect.poll(async () => (await picture(page)).width).toBeGreaterThan(screen.width);
  await settled(page);
  const wide = await picture(page);
  await page.mouse.wheel(0, -100);
  await expect.poll(async () => (await picture(page)).width).toBeGreaterThan(wide.width + 100);
  const zoomed = await picture(page);
  const under = carried(wide, zoomed, at.x, at.y);
  expect(under.x).toBeCloseTo(at.x, 0);
  expect(under.y).toBeCloseTo(at.y, 0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // Dragging pans, and does not turn the page.
  await page.mouse.down();
  await page.mouse.move(at.x - 60, at.y - 40, { steps: 5 });
  await page.mouse.up();
  await settled(page);
  const dragged = await picture(page);
  expect(dragged.top).toBeLessThan(zoomed.top - 20);
  await expect(counter(page)).toHaveText("1 / 3");

  await page.keyboard.press("0");
  await settled(page);
  expect((await picture(page)).height).toBeCloseTo(screen.height, 0);
  await page.keyboard.press("+");
  await page.keyboard.press("=");
  await settled(page);
  expect((await picture(page)).height).toBeCloseTo(screen.height * 2.25, 0);
  await page.keyboard.press("-");
  await settled(page);
  expect((await picture(page)).height).toBeCloseTo(screen.height * 1.5, 0);

  // Zoomed, the arrows pan; unzoomed, they turn pages.
  const before = await picture(page);
  await page.keyboard.press("ArrowDown");
  await settled(page);
  expect((await picture(page)).top).toBeLessThan(before.top - 20);
  await page.keyboard.press("ArrowRight");
  await expect(counter(page)).toHaveText("1 / 3");
  await page.keyboard.press("0");
  await page.keyboard.press("ArrowRight");
  await expect(counter(page)).toHaveText("2 / 3");
  await page.keyboard.press("ArrowLeft");
  await expect(counter(page)).toHaveText("1 / 3");

  // A drag with the mouse turns the page too; a double click zooms.
  await page.mouse.move(900, 360);
  await page.mouse.down();
  await page.mouse.move(400, 360, { steps: 6 });
  await page.mouse.up();
  await expect(counter(page)).toHaveText("2 / 3");
  await settled(page);
  await page.mouse.dblclick(screen.width / 2, screen.height / 2);
  await expect.poll(async () => (await picture(page)).height).toBeCloseTo(screen.height * 2.5, 0);

  // Browser shortcuts are not ours.
  await page.keyboard.press("Control+0");
  await settled(page);
  expect((await picture(page)).height).toBeCloseTo(screen.height * 2.5, 0);

  await page.keyboard.press("Escape");
  await expect(viewer(page)).toHaveCount(0);
});

test("the wheel never zooms the page, and settles on a whole page", async ({ page }) => {
  await openPage(page, "&platform=default");
  const fitted = await picture(page);
  await page.evaluate(() => {
    const wheels: { ctrl: boolean; prevented: boolean }[] = [];
    Object.assign(window, { wheels });
    window.addEventListener(
      "wheel",
      (event) =>
        window.setTimeout(() =>
          wheels.push({ ctrl: event.ctrlKey, prevented: event.defaultPrevented }),
        ),
      true,
    );
  });
  const wheels = () =>
    page.evaluate(
      () => (window as unknown as { wheels: { ctrl: boolean; prevented: boolean }[] }).wheels,
    );

  // A trackpad pinch is ctrl + wheel: over every part of the viewer.
  await page.keyboard.down("Control");
  for (const selector of [
    ".fynns-image-viewer-full-caption",
    ".fynns-image-viewer-full-action",
    ".fynns-image-viewer-full-next",
  ]) {
    await page.locator(selector).first().hover();
    await page.mouse.wheel(0, -40);
  }
  await page.keyboard.up("Control");
  await expect.poll(async () => (await wheels()).length).toBe(3);
  expect(await wheels()).toEqual(Array(3).fill({ ctrl: true, prevented: true }));

  const screen = page.viewportSize()!;
  await page.mouse.move(screen.width / 2, screen.height / 2);
  // Sideways scrolling is not zooming.
  for (let i = 0; i < 6; i++) await page.mouse.wheel(60, -2);
  await page.waitForTimeout(400);
  expect((await picture(page)).height).toBeCloseTo(fitted.height, 0);
  // Too little to be seen as zoomed: it goes back.
  await page.mouse.wheel(0, -30);
  await page.waitForTimeout(500);
  expect((await picture(page)).height).toBeCloseTo(fitted.height, 0);
  // Slow zooming still adds up.
  for (let i = 0; i < 8; i++) {
    await page.mouse.wheel(0, -30);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(400);
  expect((await picture(page)).height).toBeGreaterThan(fitted.height * 1.3);
  expect((await wheels()).every((wheel) => wheel.prevented)).toBe(true);
});
