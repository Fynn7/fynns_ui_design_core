/**
 * `BottomSheet dragToDismiss` with real touch input (CDP), so `touch-action`,
 * implicit pointer capture and native scrolling all take part.
 */
import { expect, test, type CDPSession, type Page } from "@playwright/test";
import {
  dialogEntered,
  openDemo,
  openLab,
  openOverlay,
  OVERLAYS,
  settled,
} from "../helpers/mobile";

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

/** A sheet whose drag regions and `dragToDismiss` the test can change live. */
async function openControlledSheet(page: Page) {
  await openLab(page);
  await page.evaluate(() => {
    const { h, ui, useState, mount } = window.fynnsLab;
    function Host() {
      const [state, set] = useState<Record<string, boolean>>({
        open: true,
        drag: true,
        title: true,
        description: true,
        handle: true,
      });
      (window as unknown as { change: (p: object) => void }).change = (patch) =>
        set((old) => ({ ...old, ...patch }));
      return h(
        ui.BottomSheet,
        {
          open: state.open,
          onClose: () => set((old) => ({ ...old, open: false })),
          dragToDismiss: state.drag,
          showHandle: state.handle,
          title: state.title ? "Parcel" : undefined,
          description: state.description ? "Leave at the front desk" : undefined,
          size: "half",
        },
        h("p", null, "body"),
      );
    }
    mount(h(Host));
  });
  await dialogEntered(page);
}

const change = (page: Page, patch: Record<string, boolean>) =>
  page.evaluate((p) => (window as unknown as { change: (p: object) => void }).change(p), patch);

const centreOf = async (page: Page, selector: string) => {
  const box = (await sheet(page).locator(selector).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** After an interrupted drag, a new long drag must still close the sheet. */
async function expectStillDraggable(page: Page) {
  const panel = (await sheet(page).boundingBox())!;
  const header = ".fynns-sheet-handle, .fynns-sheet-title, .fynns-sheet-description";
  const box = (await sheet(page).locator(header).first().boundingBox())!;
  await drag(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, panel.height * 0.6);
  await expect(sheet(page)).toHaveCount(0);
}

test("turning dragToDismiss off under the finger lets the panel go", async ({ page }) => {
  await openControlledSheet(page);
  const top = await panelTop(page);
  const { lift } = await drag(page, await centreOf(page, ".fynns-sheet-handle"), 80, {
    release: false,
  });
  await expect.poll(() => panelTop(page)).toBeCloseTo(top + 80, 0);
  await change(page, { drag: false });
  await expect.poll(() => panelTop(page)).toBeCloseTo(top, 0);
  await lift();
  await change(page, { drag: true });
  await settled(page);
  await expectStillDraggable(page);
});

for (const [region, patch] of [
  [".fynns-sheet-title", { title: false }],
  [".fynns-sheet-description", { description: false }],
  [".fynns-sheet-handle", { handle: false }],
] as const) {
  test(`a drag survives ${region} being removed under the finger`, async ({ page }) => {
    await openControlledSheet(page);
    const from = await centreOf(page, region);
    const session = await page.context().newCDPSession(page);
    await touch(session, "touchStart", [from]);
    for (const dy of [20, 40]) {
      await page.waitForTimeout(40);
      await touch(session, "touchMove", [{ x: from.x, y: from.y + dy }]);
    }
    await change(page, patch);
    await expect(sheet(page).locator(region)).toHaveCount(0);
    const top = (await sheet(page).boundingBox())!.y;
    for (const dy of [50, 60]) {
      await page.waitForTimeout(80);
      await touch(session, "touchMove", [{ x: from.x, y: from.y + dy }]);
    }
    // Still following: 20px further than where the region vanished.
    await expect.poll(() => panelTop(page)).toBeGreaterThan(top + 15);
    await page.waitForTimeout(150);
    await touch(session, "touchEnd", []);
    await settled(page);
    await expect(sheet(page)).toHaveAttribute("data-state", "open");
    expect(await sheet(page).evaluate((el) => el.style.transform)).toBe("");
    await expectStillDraggable(page);
  });
}
