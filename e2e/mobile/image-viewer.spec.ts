/** `ImageViewer layout="fullscreen"` on a 390×844 touch screen, with real touches. */
import { expect, test, type Page } from "@playwright/test";
import {
  carried,
  chrome,
  control,
  counter,
  fileRow,
  loaded,
  openFixture,
  openPage,
  picture,
  requested,
  viewer,
} from "../helpers/imageViewer";
import { setInsets, settled } from "../helpers/mobile";
import { Touch } from "../helpers/touch";

const A4: [number, number] = [840, 1188];

/** The demo's A4 page on a 390×844 screen: full width, letterboxed. */
const FITTED = { left: 0, top: (844 - (390 * 1188) / 840) / 2, width: 390, height: (390 * 1188) / 840 };

async function expectPicture(page: Page, expected: typeof FITTED) {
  await settled(page);
  const at = await picture(page);
  for (const key of ["left", "top", "width", "height"] as const) {
    expect(at[key], key).toBeCloseTo(expected[key], 0);
  }
}

/** The picture reaches every edge of the screen it is larger than. */
async function expectNoGap(page: Page) {
  const at = await picture(page);
  const screen = page.viewportSize()!;
  for (const [start, size, host] of [
    [at.left, at.width, screen.width],
    [at.top, at.height, screen.height],
  ]) {
    if (size > host) {
      expect(start).toBeLessThanOrEqual(0.5);
      expect(start + size).toBeGreaterThanOrEqual(host - 0.5);
    } else {
      expect(start + size / 2).toBeCloseTo(host / 2, 0);
    }
  }
}

const trackShift = (page: Page) =>
  page
    .locator("[data-viewer-track]")
    .evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41);

test("an A4 page spans the screen, with no frame around it", async ({ page }) => {
  await openPage(page);
  await expectPicture(page, FITTED);
  await expect(page.locator("[data-viewer-active] img")).toHaveCSS("object-fit", "contain");
  await expect(viewer(page)).toHaveCSS("border-top-width", "0px");
  await expect(viewer(page)).toHaveCSS("border-top-left-radius", "0px");
  expect(await viewer(page).boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  await expect(page.locator(".fynns-image-viewer-full-stage")).toHaveCSS("touch-action", "none");
});

test("a pinch zooms around the fingers", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  const before = await picture(page);
  const from = [{ x: 170, y: 380 }, { x: 230, y: 420 }];
  const to = [{ x: 100, y: 330 }, { x: 320, y: 470 }];
  await touch.down(from[0]);
  await touch.down(from[0], from[1]);
  await touch.glide(from, to);
  await touch.up();
  await settled(page);
  const after = await picture(page);
  expect(after.width / before.width).toBeGreaterThan(1.8);
  const under = carried(before, after, 200, 400);
  expect(Math.abs(under.x - 210)).toBeLessThanOrEqual(3);
  expect(Math.abs(under.y - 400)).toBeLessThanOrEqual(3);
  await expect(counter(page)).toHaveText("1 / 3");
});

test("pinching in past the whole page springs back", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  const from = [{ x: 60, y: 300 }, { x: 330, y: 540 }];
  const to = [{ x: 180, y: 410 }, { x: 210, y: 430 }];
  await touch.down(from[0]);
  await touch.down(from[0], from[1]);
  await touch.glide(from, to);
  expect((await picture(page)).width).toBeLessThan(300);
  await touch.up();
  await expectPicture(page, FITTED);
});

test("a double tap zooms to 2.5× around the point, and back", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  const before = await picture(page);
  await touch.doubleTap({ x: 120, y: 350 });
  await settled(page);
  const after = await picture(page);
  expect(after.width).toBeCloseTo(390 * 2.5, 0);
  const under = carried(before, after, 120, 350);
  expect(under.x).toBeCloseTo(120, 0);
  expect(under.y).toBeCloseTo(350, 0);
  await page.waitForTimeout(400);
  // Neither tap of the pair hid the controls.
  await expect(chrome(page)).toHaveAttribute("data-chrome", "shown");

  await touch.doubleTap({ x: 250, y: 500 });
  await expectPicture(page, FITTED);
});

test("a double tap near an edge of the image leaves no gap", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  for (const at of [
    { x: 386, y: FITTED.top + 4 },
    { x: 4, y: FITTED.top + FITTED.height - 4 },
  ]) {
    await touch.doubleTap(at);
    await settled(page);
    expect((await picture(page)).width).toBeGreaterThan(900);
    await expectNoGap(page);
    await touch.doubleTap(at);
    await expectPicture(page, FITTED);
  }
});

test("a zoomed page is panned within its edges and never turned", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  await touch.doubleTap({ x: 195, y: 422 });
  await settled(page);
  const zoomed = await picture(page);

  await touch.swipe({ x: 300, y: 500 }, { x: 260, y: 470 });
  await settled(page);
  const moved = await picture(page);
  expect(moved.left - zoomed.left).toBeGreaterThan(-41);
  expect(moved.left - zoomed.left).toBeLessThan(-20);

  for (const [from, to] of [
    [{ x: 380, y: 400 }, { x: 10, y: 400 }],
    [{ x: 195, y: 700 }, { x: 195, y: 100 }],
    [{ x: 10, y: 400 }, { x: 380, y: 400 }],
    [{ x: 195, y: 100 }, { x: 195, y: 700 }],
  ]) {
    for (let i = 0; i < 3; i++) await touch.swipe(from, to, { steps: 3, stepMs: 8 });
    await settled(page);
    await expectNoGap(page);
    expect((await picture(page)).width).toBeCloseTo(zoomed.width, 0);
  }
  await expect(counter(page)).toHaveText("1 / 3");
});

test("swipes turn the page, following the finger, and spring back at the ends", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);

  // At the first image a right swipe resists and returns.
  await touch.down({ x: 80, y: 400 });
  await touch.glide([{ x: 80, y: 400 }], [{ x: 340, y: 400 }]);
  await expect.poll(() => trackShift(page)).toBeGreaterThan(60);
  expect(await trackShift(page)).toBeLessThan(100);
  await touch.up();
  await settled(page);
  await expect(counter(page)).toHaveText("1 / 3");
  expect(await trackShift(page)).toBe(0);

  // Mid drag both pages are on screen.
  await touch.down({ x: 340, y: 400 });
  await touch.glide([{ x: 340, y: 400 }], [{ x: 140, y: 400 }]);
  const next = await page.locator("[data-offset='1'] img").boundingBox();
  expect(next!.x).toBeGreaterThan(150);
  expect(next!.x).toBeLessThan(390);
  await touch.up();
  await expect(counter(page)).toHaveText("2 / 3");
  await expectPicture(page, FITTED);

  await touch.swipe({ x: 60, y: 400 }, { x: 330, y: 400 });
  await expect(counter(page)).toHaveText("1 / 3");

  await touch.swipe({ x: 330, y: 400 }, { x: 60, y: 400 });
  await touch.swipe({ x: 330, y: 400 }, { x: 60, y: 400 });
  await expect(counter(page)).toHaveText("3 / 3");
  await touch.swipe({ x: 330, y: 400 }, { x: 40, y: 400 });
  await settled(page);
  await expect(counter(page)).toHaveText("3 / 3");
  await expectPicture(page, FITTED);
});

test("a short slow drag stays; a short flick turns", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  await touch.down({ x: 300, y: 400 });
  await touch.glide([{ x: 300, y: 400 }], [{ x: 230, y: 400 }], { stepMs: 40 });
  await page.waitForTimeout(150);
  await touch.up();
  await settled(page);
  await expect(counter(page)).toHaveText("1 / 3");

  // Still under the quarter width that turns by distance; fast enough to turn
  // by speed even where touches are slow to send.
  await touch.swipe({ x: 300, y: 400 }, { x: 210, y: 400 }, { steps: 2, stepMs: 8 });
  await expect(counter(page)).toHaveText("2 / 3");
});

test("a mostly vertical drag does not turn the page", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  await touch.down({ x: 330, y: 250 });
  await touch.glide([{ x: 330, y: 250 }], [{ x: 180, y: 650 }]);
  expect(await trackShift(page).catch(() => 0)).toBe(0);
  await touch.up();
  await settled(page);
  await expect(counter(page)).toHaveText("1 / 3");
  await expectPicture(page, FITTED);
});

test("when one pinch finger lifts, the other carries on without a jump", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  const from = [{ x: 120, y: 360 }, { x: 200, y: 420 }];
  const to = [{ x: 60, y: 300 }, { x: 260, y: 470 }];
  await touch.down(from[0]);
  await touch.down(from[0], from[1]);
  await touch.glide(from, to);
  await page.waitForTimeout(60);
  const pinched = await picture(page);
  await touch.lift(null, to[1]);
  await page.waitForTimeout(60);
  expect((await picture(page)).left).toBeCloseTo(pinched.left, 0);
  expect((await picture(page)).top).toBeCloseTo(pinched.top, 0);

  await touch.glide([to[0]], [{ x: 90, y: 330 }]);
  await page.waitForTimeout(60);
  const panned = await picture(page);
  expect(panned.width).toBeCloseTo(pinched.width, 0);
  // It follows from the first move on: nothing is eaten and nothing jumps.
  expect(panned.left - pinched.left).toBeCloseTo(30, -1);
  expect(panned.top - pinched.top).toBeCloseTo(30, -1);
  await touch.up();
  await settled(page);
  await expectNoGap(page);
  await expect(counter(page)).toHaveText("1 / 3");
});

test("a second finger in mid swipe turns it into a pinch", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  const first = { x: 300, y: 420 };
  await touch.down(first);
  await touch.glide([first], [{ x: 200, y: 420 }]);
  await page.waitForTimeout(60);
  const swiped = await picture(page);
  expect(swiped.left).toBeLessThan(-60);

  const from = [{ x: 200, y: 420 }, { x: 120, y: 420 }];
  await touch.down(from[0], from[1]);
  await page.waitForTimeout(60);
  expect((await picture(page)).left).toBeCloseTo(swiped.left, 0);
  expect(await trackShift(page).catch(() => 0)).toBe(0);
  await touch.glide(from, [{ x: 280, y: 420 }, { x: 40, y: 420 }]);
  await touch.up();
  await settled(page);
  expect((await picture(page)).width).toBeGreaterThan(900);
  await expectNoGap(page);
  await expect(counter(page)).toHaveText("1 / 3");
});

test("a tap hides the controls, another brings them back", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  const top = page.locator(".fynns-image-viewer-full-top");
  await touch.tap({ x: 195, y: 422 });
  await expect(chrome(page)).toHaveAttribute("data-chrome", "hidden");
  await expect(top).toHaveCSS("opacity", "0");
  // Still there for screen readers.
  await expect(page.getByRole("button", { name: "关闭" })).toHaveCount(1);
  // Where the close button was, a tap now reaches the picture.
  await touch.tap({ x: 36, y: 36 });
  await expect(chrome(page)).toHaveAttribute("data-chrome", "shown");
  await expect(viewer(page)).toHaveCount(1);
  await expect(top).toHaveCSS("opacity", "1");

  await touch.tap({ x: 195, y: 422 });
  await expect(chrome(page)).toHaveAttribute("data-chrome", "hidden");
  // Keyboard focus must be visible.
  await page.keyboard.press("Tab");
  await expect(chrome(page)).toHaveAttribute("data-chrome", "shown");
});

test("a tap that turns into a drag is not a tap", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  await touch.swipe({ x: 195, y: 422 }, { x: 195, y: 480 });
  await page.waitForTimeout(450);
  await expect(chrome(page)).toHaveAttribute("data-chrome", "shown");
  // A tap, then a drag from the same spot: no double tap either.
  await touch.tap({ x: 195, y: 422 });
  await page.waitForTimeout(60);
  await touch.swipe({ x: 195, y: 422 }, { x: 250, y: 430 });
  await page.waitForTimeout(450);
  expect((await picture(page)).width).toBeCloseTo(390, 0);
  await expect(counter(page)).toHaveText("1 / 3");
});

test("quick swipes during the page animation each turn one page", async ({ page }) => {
  await openFixture(page, { images: [A4, A4, A4, A4, A4] });
  await loaded(page);
  const touch = await Touch.on(page);
  for (let i = 0; i < 4; i++) {
    await touch.swipe({ x: 330, y: 420 }, { x: 70, y: 420 }, { steps: 3, stepMs: 4 });
  }
  await expect(counter(page)).toHaveText("5 / 5");
  expect(await requested(page)).toEqual([1, 2, 3, 4]);
  await expectPicture(page, FITTED);
});

test("in StrictMode one swipe asks for one page", async ({ page }) => {
  await openFixture(page, { images: [A4, A4, A4], strict: true });
  await loaded(page);
  const touch = await Touch.on(page);
  await touch.swipe({ x: 330, y: 420 }, { x: 70, y: 420 });
  await expect(counter(page)).toHaveText("2 / 3");
  expect(await requested(page)).toEqual([1]);
  await page.keyboard.press("ArrowRight");
  await expect(counter(page)).toHaveText("3 / 3");
  expect(await requested(page)).toEqual([1, 2]);
});

test("an owner that refuses a page gets a spring back", async ({ page }) => {
  await openFixture(page, { images: [A4, A4], owner: "refuses" });
  await loaded(page);
  const touch = await Touch.on(page);
  await touch.swipe({ x: 330, y: 420 }, { x: 70, y: 420 });
  await expectPicture(page, FITTED);
  await expect(counter(page)).toHaveText("1 / 2");
  expect(await requested(page)).toEqual([1]);
});

test("an owner that takes its time still ends on the right page", async ({ page }) => {
  // Late enough that both swipes end before it even where touches are slow to send.
  await openFixture(page, { images: [A4, A4, A4], owner: 1500 });
  await loaded(page);
  const touch = await Touch.on(page);
  await touch.swipe({ x: 330, y: 420 }, { x: 70, y: 420 });
  await page.waitForTimeout(100);
  await touch.swipe({ x: 330, y: 420 }, { x: 70, y: 420 });
  await expect(counter(page)).toHaveText("2 / 3");
  await page.waitForTimeout(1600);
  await expect(counter(page)).toHaveText("2 / 3");
  expect(await requested(page)).toEqual([1, 1]);
  await expectPicture(page, FITTED);
});

test("an owner that passes a new images array every render keeps the zoom", async ({ page }) => {
  await openFixture(page, { images: [A4, A4], churn: true });
  await loaded(page);
  const touch = await Touch.on(page);
  await touch.doubleTap({ x: 195, y: 422 });
  await page.waitForTimeout(400);
  expect((await picture(page)).width).toBeCloseTo(975, 0);
  const from = { x: 250, y: 422 };
  await touch.down(from);
  await touch.glide([from], [{ x: 150, y: 422 }], { stepMs: 50 });
  await touch.up();
  await page.waitForTimeout(400);
  expect((await picture(page)).width).toBeCloseTo(975, 0);
  expect((await picture(page)).left).toBeLessThan(-350);
});

test("a picture that loads late cannot be zoomed before it arrives", async ({ page }) => {
  let release = () => undefined as void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/late.svg", async (route) => {
    await gate;
    await route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="840" height="1188"><rect width="100%" height="100%" fill="white"/></svg>',
    });
  });
  await openFixture(page, { images: ["/late.svg", A4] });
  const active = page.locator("[data-viewer-active]");
  await expect(active).toHaveAttribute("data-status", "loading");
  await expect(active.getByRole("status", { name: "Loading image" })).toBeVisible();
  const touch = await Touch.on(page);
  await touch.doubleTap({ x: 195, y: 422 });
  release();
  await loaded(page);
  await expectPicture(page, FITTED);
  await expect(active.getByRole("status")).toHaveCount(0);
});

test("a failed picture says so and is asked for again on return", async ({ page }) => {
  let requests = 0;
  await page.route("**/flaky.svg", async (route) => {
    requests += 1;
    if (requests === 1) return route.fulfill({ status: 404, body: "" });
    await route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="840" height="1188"><rect width="100%" height="100%" fill="white"/></svg>',
    });
  });
  await openFixture(page, { images: ["/flaky.svg", A4, A4] });
  const active = page.locator("[data-viewer-active]");
  await expect(active).toHaveAttribute("data-status", "error");
  await expect(active).toContainText("No image");
  const touch = await Touch.on(page);
  // No zoom, but the page still turns.
  await touch.doubleTap({ x: 195, y: 422 });
  await touch.swipe({ x: 330, y: 420 }, { x: 70, y: 420 });
  await expect(counter(page)).toHaveText("2 / 3");
  await touch.swipe({ x: 70, y: 420 }, { x: 330, y: 420 });
  await expect(counter(page)).toHaveText("1 / 3");
  await expect(active).toHaveAttribute("data-status", "loaded");
  expect(requests).toBe(2);
});

test("very tall and very wide pictures fit, zoom and stay inside", async ({ page }) => {
  await openFixture(page, { images: [[1000, 20000], [3000, 100]] });
  await loaded(page);
  const tall = await picture(page);
  expect(tall.height).toBeCloseTo(844, 0);
  expect(tall.width).toBeCloseTo(844 / 20, 0);
  const touch = await Touch.on(page);
  // Far past 5×: up to one image pixel per CSS px.
  for (let i = 0; i < 3; i++) {
    const from = [{ x: 180, y: 422 }, { x: 210, y: 422 }];
    await touch.down(from[0]);
    await touch.down(from[0], from[1]);
    await touch.glide(from, [{ x: 30, y: 422 }, { x: 360, y: 422 }], { steps: 4 });
    await touch.up();
    await settled(page);
  }
  expect((await picture(page)).width).toBeCloseTo(1000, 0);
  await expectNoGap(page);
  await touch.doubleTap({ x: 195, y: 422 });
  await settled(page);
  expect((await picture(page)).height).toBeCloseTo(844, 0);

  await touch.swipe({ x: 330, y: 420 }, { x: 70, y: 420 });
  await expect(counter(page)).toHaveText("2 / 2");
  await settled(page);
  await touch.doubleTap({ x: 30, y: 422 });
  await settled(page);
  expect((await picture(page)).width).toBeCloseTo(975, 0);
  await expectNoGap(page);
});

test("turning the phone keeps the zoomed picture inside the new screen", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  await touch.doubleTap({ x: 330, y: 300 });
  await settled(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await settled(page);
  await expectNoGap(page);
  expect((await picture(page)).height).toBeCloseTo(390 * 2.5, -1);
  await page.setViewportSize({ width: 390, height: 844 });
  await settled(page);
  await expectNoGap(page);
  await touch.doubleTap({ x: 195, y: 422 });
  await expectPicture(page, FITTED);
});

test("a cancelled touch leaves the viewer usable", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  await touch.down({ x: 330, y: 420 });
  await touch.glide([{ x: 330, y: 420 }], [{ x: 100, y: 420 }]);
  await touch.cancel();
  await expectPicture(page, FITTED);
  await expect(counter(page)).toHaveText("1 / 3");

  const from = [{ x: 150, y: 420 }, { x: 240, y: 420 }];
  await touch.down(from[0]);
  await touch.down(from[0], from[1]);
  await touch.glide(from, [{ x: 90, y: 420 }, { x: 300, y: 420 }]);
  await touch.cancel();
  await settled(page);
  await expectNoGap(page);

  await touch.doubleTap({ x: 195, y: 422 });
  await expectPicture(page, FITTED);
  await touch.swipe({ x: 330, y: 420 }, { x: 70, y: 420 });
  await expect(counter(page)).toHaveText("2 / 3");
  // A cancelled touch is not a tap.
  await page.waitForTimeout(450);
  await touch.down({ x: 195, y: 422 });
  await touch.cancel();
  await page.waitForTimeout(450);
  await expect(chrome(page)).toHaveAttribute("data-chrome", "shown");
});

test("closing in the middle of a swipe turns nothing and frees the page", async ({ page }) => {
  await openFixture(page, { images: [A4, A4] });
  await loaded(page);
  const touch = await Touch.on(page);
  await touch.down({ x: 330, y: 420 });
  await touch.glide([{ x: 330, y: 420 }], [{ x: 100, y: 420 }]);
  await page.keyboard.press("Escape");
  await touch.up();
  await expect(page.locator(".fynns-dialog-overlay")).toHaveCount(0);
  expect(await requested(page)).toEqual([]);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
  await expect(page.getByRole("button", { name: "Show pictures" })).toBeFocused();

  await page.getByRole("button", { name: "Show pictures" }).click();
  await loaded(page);
  await expectPicture(page, FITTED);
});

test("the close button gives focus and scrolling back", async ({ page }) => {
  await openPage(page);
  const row = fileRow(page);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
  const touch = await Touch.on(page);
  const close = (await page.getByRole("button", { name: "关闭" }).boundingBox())!;
  await touch.tap({ x: close.x + close.width / 2, y: close.y + close.height / 2 });
  await expect(page.locator(".fynns-dialog-overlay")).toHaveCount(0);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
  await expect(row).toBeFocused();
});

test("on top of another dialog, Esc closes only the viewer", async ({ page }) => {
  await openFixture(page, { images: [A4, A4], insideDialog: true });
  await loaded(page);
  await page.keyboard.press("Escape");
  await expect(viewer(page)).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Outer" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Show pictures" })).toBeFocused();
});

test("a single image has no pager, and a swipe returns", async ({ page }) => {
  await openFixture(page, { images: [A4] });
  await loaded(page);
  await expect(viewer(page).getByRole("button")).toHaveCount(1);
  await expect(counter(page)).toHaveText("1 / 1");
  const touch = await Touch.on(page);
  await touch.swipe({ x: 330, y: 420 }, { x: 40, y: 420 });
  await expectPicture(page, FITTED);
  expect(await requested(page)).toEqual([]);
});

test("reduced motion moves straight to the result", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPage(page);
  const touch = await Touch.on(page);
  await touch.doubleTap({ x: 195, y: 422 });
  // The library's reduced-motion reset leaves 1ms.
  await expect(page.locator("[data-viewer-active] [data-viewer-media]")).toHaveCSS(
    "transition-duration",
    /^0(\.001)?s$/,
  );
  await touch.doubleTap({ x: 195, y: 422 });
  await touch.swipe({ x: 330, y: 420 }, { x: 70, y: 420 });
  await expect(counter(page)).toHaveText("2 / 3");
  expect(await trackShift(page).catch(() => 0)).toBe(0);
  expect((await picture(page)).left).toBeCloseTo(0, 0);
});

test("controls clear the status bar and the home indicator", async ({ page }) => {
  await setInsets(page);
  await openPage(page, "", 1);
  const close = (await page.getByRole("button", { name: "关闭" }).boundingBox())!;
  expect(close.width).toBeGreaterThanOrEqual(48);
  expect(close.height).toBeGreaterThanOrEqual(48);
  expect(close.y).toBeGreaterThanOrEqual(47);
  for (const selector of [".fynns-image-viewer-full-next", ".fynns-image-viewer-full-caption"]) {
    const box = (await page.locator(selector).boundingBox())!;
    expect(box.y + box.height, selector).toBeLessThanOrEqual(844 - 34);
  }
});

for (const width of [360, 390]) {
  for (const theme of ["light", "dark"]) {
    test(`${width}px ${theme} xlarge: controls and a long caption fit`, async ({ page }) => {
      const height = width === 360 ? 640 : 844;
      await page.setViewportSize({ width, height });
      await setInsets(page);
      await openPage(page, `&theme=${theme}&size=xlarge`, 1);
      const boxes = [];
      for (const selector of [
        ".fynns-image-viewer-full-action >> nth=0",
        ".fynns-image-viewer-full-label",
        ".fynns-image-viewer-full-prev",
        ".fynns-image-viewer-full-caption",
        ".fynns-image-viewer-full-next",
      ]) {
        const box = (await page.locator(selector).boundingBox())!;
        expect(box.x, selector).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, selector).toBeLessThanOrEqual(width + 0.5);
        expect(box.y + box.height, selector).toBeLessThanOrEqual(height);
        boxes.push(box);
      }
      const [, , prev, caption, next] = boxes;
      // Too long for the room between the pager buttons: a row of its own above them.
      expect(caption.y + caption.height).toBeLessThanOrEqual(Math.min(prev.y, next.y));
      expect(prev.x + prev.width).toBeLessThanOrEqual(next.x);
      expect(caption.height).toBeLessThanOrEqual(height * 0.3 + 0.5);
    });
  }
}

test("the caption and a lone title bar sit on the middle of the screen", async ({ page }) => {
  await openFixture(page, { images: [A4, A4], caption: "Parcel" });
  const caption = async () => (await page.locator(".fynns-image-viewer-full-card").boundingBox())!;
  const counted = (await counter(page).boundingBox())!;
  const note = await caption();
  expect(note.x + note.width / 2).toBeCloseTo(195, 0);
  expect(counted.x + counted.width / 2).toBeCloseTo(195, 0);
  // The disabled pager button stays opaque over the picture.
  await expect(page.getByRole("button", { name: "Previous image" })).toHaveCSS("opacity", "1");
});

test("a very long caption stops at 30% of the screen and scrolls", async ({ page }) => {
  await openFixture(page, { images: [A4, A4], caption: "A long note about the parcel. ".repeat(60) });
  const scroller = page.locator(".fynns-image-viewer-full-caption");
  const box = (await scroller.boundingBox())!;
  expect(box.height).toBeCloseTo(844 * 0.3, 0);
  // Scrollable, and reachable by keyboard.
  await expect(scroller).toHaveAttribute("tabindex", "0");
  const touch = await Touch.on(page);
  await touch.swipe(
    { x: box.x + box.width / 2, y: box.y + box.height - 10 },
    { x: box.x + box.width / 2, y: box.y + 10 },
  );
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expect(counter(page)).toHaveText("1 / 2");
  // A tap hides the bars, and the caption's scrollbar with them.
  const rail = page.locator(
    `.fynns-scroll-rail[data-axis="y"][data-fynns-scroll-host="${await scroller.getAttribute("data-fynns-scroll-host")}"]`,
  );
  await expect(rail).toBeVisible();
  await touch.tap({ x: 195, y: 300 });
  await expect(rail).toBeHidden();
  await touch.tap({ x: 195, y: 300 });
  await expect(rail).toBeVisible();
  // In the caption the up and down keys scroll the text.
  await scroller.focus();
  const at = await scroller.evaluate((el) => el.scrollTop);
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(at);
});

/* ---------- the page's own zoom ---------- */

const pageScale = (page: Page) => page.evaluate(() => window.visualViewport!.scale);

type At = { x: number; y: number };

/** Two real fingers from `from` to `to`. */
async function twoFingers(touch: Touch, from: [At, At], to: [At, At]) {
  await touch.down(from[0]);
  await touch.down(from[0], from[1]);
  await touch.glide(from, to);
  await touch.up();
}

const middle = async (page: Page, selector: string) => {
  const box = (await page.locator(selector).first().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const NOTE = "A long note about the parcel. ".repeat(60);

for (const [where, selector] of [
  ["the caption", ".fynns-image-viewer-full-caption"],
  ["the close button", ".fynns-image-viewer-full-action"],
  ["a pager button", ".fynns-image-viewer-full-next"],
  ["the picture", ".fynns-image-viewer-full-stage"],
] as const) {
  test(`a pinch on ${where} never zooms the page`, async ({ page }) => {
    await openFixture(page, { images: [A4, A4], caption: NOTE });
    const at = await middle(page, selector);
    const near = (dx: number) => ({ x: at.x + dx, y: at.y });
    // Both fingers start on it, then spread towards the far corner.
    const towards = { x: at.x < 195 ? 1 : -1, y: at.y < 422 ? 1 : -1 };
    await twoFingers(
      await Touch.on(page),
      [near(-12), near(12)],
      [
        { x: at.x - towards.x * 12, y: at.y - towards.y * 12 },
        { x: at.x + towards.x * 160, y: at.y + towards.y * 220 },
      ],
    );
    await page.waitForTimeout(300);
    expect(await pageScale(page)).toBe(1);
  });
}

test("a viewer opened on a zoomed page lets the reader pinch back out", async ({ page }) => {
  await openFixture(page, { images: [A4, A4, A4], closed: true });
  const touch = await Touch.on(page);
  await twoFingers(
    touch,
    [{ x: 170, y: 500 }, { x: 220, y: 500 }],
    [{ x: 100, y: 440 }, { x: 290, y: 560 }],
  );
  await expect.poll(() => pageScale(page)).toBeGreaterThan(1.5);
  await page
    .getByRole("button", { name: "Show pictures" })
    .evaluate((el: HTMLElement) => el.click());
  await expect(viewer(page)).toHaveCount(1);
  await settled(page);

  await twoFingers(
    touch,
    [{ x: 40, y: 250 }, { x: 350, y: 600 }],
    [{ x: 185, y: 415 }, { x: 205, y: 430 }],
  );
  await expect.poll(() => pageScale(page)).toBeLessThan(1.01);
  // The viewer's own gestures are back.
  await page.waitForTimeout(400);
  await touch.swipe({ x: 330, y: 422 }, { x: 40, y: 422 });
  await expect(counter(page)).toHaveText("2 / 3");
});

test("a pinch that barely zooms goes back to the whole page", async ({ page }) => {
  await openPage(page);
  const touch = await Touch.on(page);
  await twoFingers(
    touch,
    [{ x: 95, y: 422 }, { x: 295, y: 422 }],
    [{ x: 92, y: 422 }, { x: 298, y: 422 }],
  );
  await expectPicture(page, FITTED);
  await touch.swipe({ x: 330, y: 422 }, { x: 40, y: 422 });
  await expect(counter(page)).toHaveText("2 / 3");
  await page.keyboard.press("ArrowRight");
  await expect(counter(page)).toHaveText("3 / 3");
});

test("quickly repeated arrow keys never leave the screen blank", async ({ page }) => {
  await openFixture(page, { images: Array(14).fill(A4) });
  await loaded(page);
  // Per frame, the share of the width that some page covers.
  await page.evaluate(() => {
    const samples: number[] = [];
    Object.assign(window, { samples });
    const sample = () => {
      let covered = 0;
      for (const slide of document.querySelectorAll(".fynns-image-viewer-full-slide")) {
        const box = slide.getBoundingClientRect();
        covered += Math.max(0, Math.min(innerWidth, box.right) - Math.max(0, box.left));
      }
      samples.push(covered / innerWidth);
      requestAnimationFrame(sample);
    };
    sample();
  });
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(30);
  }
  await settled(page);
  await expect(counter(page)).toHaveText("11 / 14");
  const least = await page.evaluate(() =>
    Math.min(...(window as unknown as { samples: number[] }).samples),
  );
  expect(least).toBeGreaterThan(0.9);
});

/* ---------- focus ---------- */

test("a held Enter stops at the last picture and the first, and keeps its button", async ({
  page,
}) => {
  await openFixture(page, { images: [A4, A4, A4] });
  const previous = page.getByRole("button", { name: "Previous image" });
  const next = page.getByRole("button", { name: "Next image" });
  /** One press, then thirteen auto-repeats. */
  const hold = async () => {
    for (let i = 0; i < 14; i++) await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
  };

  await next.focus();
  await hold();
  await expect(counter(page)).toHaveText("3 / 3");
  await expect(next).toBeFocused();
  await expect(next).toBeDisabled();
  await page.keyboard.press("Enter");
  await expect(counter(page)).toHaveText("3 / 3");
  expect(await requested(page)).toEqual([1, 2]);

  await previous.focus();
  await hold();
  await expect(counter(page)).toHaveText("1 / 3");
  await expect(previous).toBeFocused();
  expect(await requested(page)).toEqual([1, 2, 1, 0]);
});

test("the pager at an end looks disabled, hovered and pressed too", async ({ page }) => {
  await openFixture(page, { images: [A4, A4] });
  const previous = page.getByRole("button", { name: "Previous image" });
  const look = () =>
    previous.evaluate((el) => {
      const own = getComputedStyle(el);
      return {
        cursor: own.cursor,
        opacity: own.opacity,
        background: own.backgroundColor,
        border: own.borderTopColor,
        shadow: own.boxShadow,
        color: own.color,
        layer: getComputedStyle(el, "::before").opacity,
        glyph: getComputedStyle(el.firstElementChild!).opacity,
      };
    });
  await settled(page);
  const resting = await look();
  expect(resting).toMatchObject({ cursor: "not-allowed", opacity: "1", layer: "0", glyph: "0.45" });
  const box = (await previous.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await settled(page);
  expect(await look()).toEqual(resting);
  await page.mouse.down();
  await settled(page);
  expect(await look()).toEqual(resting);
  await page.mouse.up();
});

test("focus stays in the viewer when a page turn takes its element away", async ({ page }) => {
  await openFixture(page, { images: [A4, A4], captionLink: true });
  await page.getByRole("link", { name: "the packing list" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(counter(page)).toHaveText("2 / 2");
  await expect(viewer(page)).toBeFocused();
});

/* ---------- the owner ---------- */

test("a page changed by the owner under a finger is the one the finger drags on", async ({
  page,
}) => {
  await openFixture(page, { images: [A4, A4, A4, A4] });
  const touch = await Touch.on(page);
  await touch.down({ x: 300, y: 422 });
  await touch.glide([{ x: 300, y: 422 }], [{ x: 200, y: 422 }]);
  await control(page, { index: 2 });
  await expect(counter(page)).toHaveText("3 / 4");
  await page.waitForTimeout(60);
  const before = await trackShift(page).catch(() => 0);
  await touch.glide([{ x: 200, y: 422 }], [{ x: 40, y: 422 }]);
  await page.waitForTimeout(60);
  expect((await trackShift(page)) - before).toBeCloseTo(-160, -1);
  await touch.up();
  await expect(counter(page)).toHaveText("4 / 4");
  expect(await requested(page)).toEqual([3]);
});

test("reopened while it is still closing, the viewer starts fresh", async ({ page }) => {
  await openFixture(page, { images: [A4, A4, A4] });
  const touch = await Touch.on(page);
  await touch.doubleTap({ x: 195, y: 422 });
  await expect.poll(async () => (await picture(page)).width).toBeGreaterThan(900);
  await page.waitForTimeout(400);
  await touch.tap({ x: 195, y: 422 });
  await expect(chrome(page)).toHaveAttribute("data-chrome", "hidden");

  await page.evaluate(() => {
    const owner = window as unknown as { control: (patch: object) => void };
    owner.control({ open: false });
    window.setTimeout(() => owner.control({ open: true }), 60);
  });
  await page.waitForTimeout(100);
  await expect(viewer(page)).toHaveAttribute("data-state", "open");
  await expect(chrome(page)).toHaveAttribute("data-chrome", "shown");
  await expectPicture(page, FITTED);
  await expect(page.getByRole("button", { name: "Previous image" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Next image" })).toBeEnabled();
});

/* ---------- a long caption on a narrow screen ---------- */

const boxOf = async (page: Page, selector: string) =>
  (await page.locator(selector).boundingBox())!;

for (const [width, height, size] of [
  [390, 844, "default"],
  [360, 740, "xlarge"],
] as const) {
  test(`${width}px ${size}: a long caption gets the row above the pager`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await setInsets(page);
    await openFixture(page, { images: [A4, A4], captions: [NOTE, "Parcel"] }, `&size=${size}`);
    // --fynns-space-md at this text size.
    const margin = await page.evaluate(
      () => parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.75,
    );
    const card = await boxOf(page, ".fynns-image-viewer-full-card");
    const prev = await boxOf(page, ".fynns-image-viewer-full-prev");
    const next = await boxOf(page, ".fynns-image-viewer-full-next");
    expect(card.x).toBeCloseTo(margin, 0);
    expect(card.width).toBeCloseTo(width - 2 * margin, 0);
    expect(card.y + card.height).toBeLessThanOrEqual(prev.y);
    expect(prev.x).toBeCloseTo(margin, 0);
    expect(next.x + next.width).toBeCloseTo(width - margin, 0);
    const bar = await boxOf(page, ".fynns-image-viewer-full-bottom");
    expect(bar.height).toBeLessThanOrEqual(height * 0.4 + 0.5);
    const scroller = page.locator(".fynns-image-viewer-full-caption");
    expect((await scroller.boundingBox())!.height).toBeLessThanOrEqual(height * 0.3 + 0.5);
    await expect(scroller).toHaveAttribute("tabindex", "0");

    // A caption that fits one line stays between the pager buttons.
    await page.getByRole("button", { name: "Next image" }).click();
    await settled(page);
    const short = await boxOf(page, ".fynns-image-viewer-full-card");
    const beside = await boxOf(page, ".fynns-image-viewer-full-prev");
    expect(short.x).toBeGreaterThan(beside.x + beside.width);
    expect(short.y).toBeLessThan(beside.y + beside.height);
    expect(short.y + short.height).toBeGreaterThan(beside.y);
  });
}

test("on a wide screen a long caption stays between the pager buttons", async ({ page }) => {
  await openFixture(page, { images: [A4, A4], caption: NOTE });
  await page.setViewportSize({ width: 844, height: 390 });
  await settled(page);
  const card = await boxOf(page, ".fynns-image-viewer-full-card");
  const prev = await boxOf(page, ".fynns-image-viewer-full-prev");
  expect(card.x).toBeGreaterThan(prev.x + prev.width);
  expect(card.y + card.height).toBeCloseTo(prev.y + prev.height, 0);
  const bar = await boxOf(page, ".fynns-image-viewer-full-bottom");
  expect(bar.height).toBeLessThanOrEqual(390 * 0.4 + 0.5);
  // Back to portrait it takes its own row again.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(async () => (await boxOf(page, ".fynns-image-viewer-full-card")).width)
    .toBeCloseTo(366, 0);
});
