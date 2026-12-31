/**
 * Old-engine support (`src/legacy`) across the whole sandbox: every route, every
 * component demo, and the states interaction brings. `LEGACY_FULL=1` drives
 * three times as many controls (about ten minutes).
 */
import { expect, test, type Page } from "@playwright/test";
import {
  becomeBaseline,
  becomeOldEngine,
  hasProblems,
  installLegacy,
  markedIds,
  styleDifferences,
  styleSnapshot,
  type StyleRecord,
} from "./helpers/legacy";
import { resetSandboxSession } from "./helpers/sandbox";

const ROUTES = ["Components", "Layout templates", "Foundations", "Motion", "Preview"];
/** Which demo controls are driven: every n-th. */
const STRIDE = process.env.LEGACY_FULL ? 3 : 10;

/** Where `currentColor` mixes use the text colour instead (see the generator). */
const CURRENT_COLOR = /fynns-(splitbtn-main|loading-spinner-ring)[^ ]*(::after)? (background-color|border-)/;
/** A sample that changes its text on a timer, so two runs differ anyway. */
const ROTATING_SAMPLE = /sandbox-chat-starter|fynns-surface--soft fynns-surface--padded fynns-surface--interactive height/;

async function open(page: Page, query: string) {
  await resetSandboxSession(page);
  await page.addInitScript("Math.random = () => 0.42;");
  // A sample shows its running time: hold the clock so both runs read the same.
  await page.clock.setFixedTime(new Date("2026-01-05T09:00:00Z"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/${query}`);
  await expect(page.locator(".fynns-nav-drawer-item").first()).toBeVisible({ timeout: 30_000 });
}

async function goTo(page: Page, route: string) {
  await page.getByRole("button", { name: route, exact: true }).first().click();
  await page.waitForTimeout(400);
}

/** Open every closed category of the Components page. */
async function expandCategories(page: Page) {
  for (let i = 0; i < 40; i += 1) {
    const opened = await page.evaluate(() => {
      const next = [...document.querySelectorAll<HTMLElement>("button[aria-expanded=false]")].find(
        (button) =>
          button.closest(".fynns-collapsible") &&
          !button.closest("[id^=globals-demo-]") &&
          !button.dataset.opened,
      );
      if (!next) return false;
      next.dataset.opened = "1";
      next.click();
      return true;
    });
    if (!opened) break;
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(800);
}

/** Drive every n-th control of one component category, comparing the marks. */
async function walkCategory(
  page: Page,
  index: number,
  check: (step: string) => Promise<void>,
): Promise<void> {
  const category = page.locator(".sandbox-globals-category").nth(index);
  await category.locator("button[aria-expanded]").first().click();
  await page.waitForTimeout(600);
  await check(`category ${index} open`);

  const controls = category.locator(
    "[id^=globals-demo-] :is(button, input, textarea, [role=tab], [role=radio], [role=switch], [role=checkbox], [role=treeitem], summary)",
  );
  const total = await controls.count();
  for (let at = 0, step = 0; at < total; at += STRIDE, step += 1) {
    const control = controls.nth(at);
    if (!(await control.isVisible().catch(() => false))) continue;
    if (!(await control.isEnabled({ timeout: 500 }).catch(() => false))) continue;
    const kind = await control
      .evaluate(
        (el) =>
          el.matches("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), textarea")
            ? "text"
            : el.matches("input[type=file]")
              ? "file"
              : "press",
        null,
        { timeout: 500 },
      )
      .catch(() => "gone");
    if (kind === "file" || kind === "gone") continue;
    await control.focus({ timeout: 500 }).catch(() => {});
    if (kind === "text") await control.fill("abc", { timeout: 500 }).catch(() => {});
    // Not a pointer click: an overlay an earlier control left open would hold
    // every later one up until its timeout.
    else await control.evaluate((el) => (el as HTMLElement).click(), null, { timeout: 500 }).catch(() => {});
    const overlays = await page.locator(".fynns-dialog-overlay, [role=menu], [role=listbox]").count();
    if (step % 4 === 0 || overlays) await check(`category ${index}, control ${at}`);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Escape");
    if (step % 8 === 0) await check(`category ${index}, control ${at}, after Tab and Escape`);
  }
  await check(`category ${index} done`);
}

test("marks match real :has() on every route and under interaction", async ({ page }) => {
  test.setTimeout(900_000);
  await open(page, "?legacy=force");
  const seen = new Set<string>();
  let checks = 0;
  const check = async (step: string, selectors = false) => {
    expect(await hasProblems(page, selectors), step).toEqual([]);
    for (const id of await markedIds(page)) seen.add(id);
    checks += 1;
  };

  for (const route of ROUTES) {
    await goTo(page, route);
    await check(route, true);
  }
  await goTo(page, "Components");
  await expandCategories(page);
  await check("all categories open", true);
  const categories = await page.locator(".sandbox-globals-category").count();
  expect(categories).toBeGreaterThan(5);
  for (const route of ROUTES) {
    await goTo(page, route);
    await check(`${route} again`);
  }

  // One category per fresh page: with all of them open every change to the
  // document takes a current engine a quarter of a second by itself.
  for (let index = 0; index < categories; index += 1) {
    await open(page, "?legacy=force");
    await goTo(page, "Components");
    await walkCategory(page, index, check);
  }
  console.log(`checked ${checks} states; ${seen.size} of the manifest entries matched something`);
  expect(seen.size).toBeGreaterThan(60);
});

test("every page looks as before once an old engine drops the originals", async ({ page }) => {
  test.setTimeout(600_000);
  const look = async (old: boolean, theme: string): Promise<[string, StyleRecord[]][]> => {
    await open(page, "");
    if (old) {
      await becomeOldEngine(page);
      expect(await installLegacy(page)).toBe(true);
    } else {
      await becomeBaseline(page);
    }
    await page.evaluate((theme) => {
      if (theme === "light") document.documentElement.setAttribute("data-fynns-theme", "light");
    }, theme);
    const pages: [string, StyleRecord[]][] = [];
    for (const route of ROUTES) {
      await goTo(page, route);
      if (route === "Components") await expandCategories(page);
      await page.mouse.move(0, 0);
      await page.waitForTimeout(1_500);
      pages.push([route, await styleSnapshot(page)]);
    }
    return pages;
  };
  for (const theme of ["dark", "light"]) {
    const modern = await look(false, theme);
    const rewritten = await look(true, theme);
    expect(modern.flatMap(([, records]) => records).length).toBeGreaterThan(8_000);
    for (const [index, [route, records]] of modern.entries()) {
      const differences = styleDifferences(records, rewritten[index][1]).filter(
        (line) => !CURRENT_COLOR.test(line) && !ROTATING_SAMPLE.test(line),
      );
      expect.soft(differences.slice(0, 40), `${route}, ${theme}: ${differences.length} differences`).toEqual([]);
    }
  }
});
