/**
 * `BottomSheet dragToDismiss` with real touch input (CDP), so `touch-action`,
 * implicit pointer capture and native scrolling all take part.
 */
import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { openDemo, openOverlay, OVERLAYS, settled } from "../helpers/mobile";

type Point = { x: number; y: number };

async function touch(
  session: CDPSession,
  type: "touchStart" | "touchMove" | "touchEnd",
  points: Point[],
) {
  await session.send("Input.dispatchTouchEvent", { type, touchPoints: points });
}

/** Drag straight down from `from`, `distance` px in `steps` moves `stepMs` apart. */
async function drag(
  page: Page,
  from: Point,
  distance: number,
  { steps = 12, stepMs = 40, release = true } = {},
) {
  const session = await page.context().newCDPSession(page);
  await touch(session, "touchStart", [from]);
  for (let i = 1; i <= steps; i++) {
    await page.waitForTimeout(stepMs);
    await touch(session, "touchMove", [{ x: from.x, y: from.y + (distance * i) / steps }]);
  }
  const lift = () => touch(session, "touchEnd", []);
  if (release) await lift();
  return { lift };
}

const sheet = (page: Page) => page.locator(".fynns-dialog-panel--sheet");

async function openSheet(page: Page, label: string = OVERLAYS.sheetHalf) {
  await openDemo(page, "&tab=overlays");
  await openOverlay(page, label);
  const panel = (await sheet(page).boundingBox())!;
  const centre = async (selector: string) => {
    const box = (await sheet(page).locator(selector).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  return { panel, centre };
}

const panelTop = (page: Page) => sheet(page).evaluate((el) => el.getBoundingClientRect().top);

for (const region of [".fynns-sheet-handle", ".fynns-sheet-title", ".fynns-sheet-description"]) {
  test(`a slow 20% drag on ${region} follows the finger and springs back`, async ({ page }) => {
    const { panel, centre } = await openSheet(page);
    const distance = Math.round(panel.height * 0.2);
    const { lift } = await drag(page, await centre(region), distance, { release: false });
    await expect.poll(() => panelTop(page)).toBeCloseTo(panel.y + distance, 0);
    await page.waitForTimeout(150);
    await lift();
    await settled(page);
    await expect.poll(() => panelTop(page)).toBeCloseTo(panel.y, 0);
    await expect(sheet(page)).toHaveAttribute("data-state", "open");
  });
}

test("a 50% drag closes, leaving from where the finger let go", async ({ page }) => {
  const { panel, centre } = await openSheet(page);
  const distance = Math.round(panel.height * 0.5);
  const { lift } = await drag(page, await centre(".fynns-sheet-handle"), distance, {
    release: false,
  });
  await expect.poll(() => panelTop(page)).toBeCloseTo(panel.y + distance, 0);

  // Record the panel every frame through the release.
  await page.evaluate(() => {
    const tops: number[] = [];
    (window as unknown as { sheetTops: number[] }).sheetTops = tops;
    const sample = () => {
      const el = document.querySelector(".fynns-dialog-panel--sheet");
      if (!el) return;
      tops.push(el.getBoundingClientRect().top);
      requestAnimationFrame(sample);
    };
    sample();
  });
  await lift();
  await expect(sheet(page)).toHaveCount(0);
  const tops = await page.evaluate(() => (window as unknown as { sheetTops: number[] }).sheetTops);
  expect(tops.length).toBeGreaterThan(3);
  // Never back up towards the open position.
  expect(Math.min(...tops)).toBeGreaterThanOrEqual(panel.y + distance - 1);
  expect(Math.max(...tops)).toBeGreaterThan(panel.y + distance + 20);
});

test("a quick short flick closes", async ({ page }) => {
  const { panel, centre } = await openSheet(page);
  const distance = 60;
  expect(distance).toBeLessThan(panel.height * 0.3);
  await drag(page, await centre(".fynns-sheet-handle"), distance, { steps: 2, stepMs: 0 });
  await expect(sheet(page)).toHaveCount(0);
});

test("a drag that starts on the body scrolls it instead", async ({ page }) => {
  const { panel, centre } = await openSheet(page, OVERLAYS.sheetFull);
  const body = sheet(page).locator(".fynns-sheet-body");
  await body.evaluate((el) => {
    const list = el.firstElementChild!;
    for (const row of [...list.children]) list.append(row.cloneNode(true));
    el.scrollTop = el.scrollHeight / 2;
  });
  const before = await body.evaluate((el) => el.scrollTop);
  await drag(page, await centre(".fynns-sheet-body"), Math.round(panel.height * 0.3));
  await settled(page);
  await expect(sheet(page)).toHaveAttribute("data-state", "open");
  expect(await panelTop(page)).toBeCloseTo(panel.y, 0);
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeLessThan(before);
});

test("dragging works again after the sheet is reopened", async ({ page }) => {
  const first = await openSheet(page);
  await drag(page, await first.centre(".fynns-sheet-handle"), first.panel.height * 0.6);
  await expect(sheet(page)).toHaveCount(0);
  await openOverlay(page, OVERLAYS.sheetHalf);
  await expect.poll(() => panelTop(page)).toBeCloseTo(first.panel.y, 0);
  await drag(page, await first.centre(".fynns-sheet-handle"), first.panel.height * 0.6);
  await expect(sheet(page)).toHaveCount(0);
});
