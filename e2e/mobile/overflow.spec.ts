/**
 * Nothing on the phone demo leaves the screen at 360 / 390px and any text size.
 */
import { expect, test, type Page } from "@playwright/test";
import { closeOverlay, openDemo, openOverlay, OVERLAYS } from "../helpers/mobile";

const SIZES = ["default", "large", "xlarge"] as const;
const WIDTHS = [360, 390] as const;

/**
 * Text that pokes out of the viewport. Content inside a strip that scrolls
 * sideways (tabs) is reachable, and screen-reader-only text is not painted.
 */
async function offscreenText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const scrollsSideways = (el: Element) => {
      for (let node: Element | null = el; node; node = node.parentElement) {
        const { overflowX } = getComputedStyle(node);
        if ((overflowX === "auto" || overflowX === "scroll") && node.scrollWidth > node.clientWidth) {
          return true;
        }
      }
      return false;
    };
    return [...document.body.querySelectorAll("*")]
      .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
      .filter((el) => !el.closest(".fynns-sr-only, svg") && el.getClientRects().length > 0)
      .filter((el) => {
        const { left, right } = el.getBoundingClientRect();
        return (left < -0.5 || right > innerWidth + 0.5) && !scrollsSideways(el);
      })
      .map((el) => `${el.className}: ${el.textContent!.trim().slice(0, 30)}`);
  });
}

/** Hosts that would gain a sideways scroll or clip their content. */
async function sidewaysOverflow(page: Page, selector: string): Promise<string[]> {
  return page.evaluate(
    (s) =>
      [...document.querySelectorAll(s)]
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => `${el.className}: ${el.scrollWidth} > ${el.clientWidth}`),
    selector,
  );
}

for (const width of WIDTHS) {
  for (const size of SIZES) {
    test(`${width}px, ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      for (const tab of ["status", "list", "files", "overlays"]) {
        await openDemo(page, `&tab=${tab}&size=${size}`);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
          tab,
        ).toBeLessThanOrEqual(0);
        expect(await offscreenText(page), tab).toEqual([]);
        expect(
          await sidewaysOverflow(
            page,
            ".fynns-page-scroll, .fynns-card, .fynns-toggle-group, .fynns-top-app-bar, .fynns-bottom-app-bar, .fynns-nav-bar, .fynns-pagination, .fynns-splitbtn",
          ),
          tab,
        ).toEqual([]);
      }
      for (const [name, label] of Object.entries(OVERLAYS)) {
        await openOverlay(page, label);
        expect(await offscreenText(page), name).toEqual([]);
        expect(
          await sidewaysOverflow(
            page,
            ".fynns-dialog-panel, .fynns-dialog-body, .fynns-sheet-body, .fynns-dialog-foot, .fynns-sheet-actions, .fynns-nav-drawer, .fynns-snackbar",
          ),
          name,
        ).toEqual([]);
        if (name !== "snackbar") await closeOverlay(page);
      }
    });
  }
}

test("bottom-bar labels of four CJK characters are not cut off", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const size of SIZES) {
    for (const count of [3, 4, 5]) {
      await openDemo(page, `&size=${size}`);
      const cut = await page.evaluate((n) => {
        const bar = document.querySelector(".sandbox-mobile > .fynns-nav-bar")!;
        const list = bar.querySelector(".fynns-nav-bar-destinations")!;
        while (list.children.length > n) list.lastElementChild!.remove();
        while (list.children.length < n) list.append(list.lastElementChild!.cloneNode(true));
        const labels = [...bar.querySelectorAll<HTMLElement>(".fynns-nav-bar-label")];
        for (const label of labels) label.textContent = "配送进度";
        return labels.filter((l) => l.scrollWidth > l.clientWidth).length;
      }, count);
      expect(cut, `${count} items, ${size}`).toBe(0);
    }
  }
});

// Some engines round glyph advances to whole pixels (17.5px text takes 18px a
// glyph), so the labels need that much room even where they do not.
test("bottom-bar items leave room for whole-pixel CJK advances", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const size of SIZES) {
    await openDemo(page, `&size=${size}`);
    const { needed, narrowest } = await page.evaluate(() => {
      const bar = document.querySelector(".sandbox-mobile > .fynns-nav-bar")!;
      const list = bar.querySelector(".fynns-nav-bar-destinations")!;
      while (list.children.length < 5) list.append(list.lastElementChild!.cloneNode(true));
      const label = bar.querySelector(".fynns-nav-bar-label")!;
      return {
        needed: 4 * Math.ceil(parseFloat(getComputedStyle(label).fontSize)),
        narrowest: Math.min(...[...list.children].map((item) => item.getBoundingClientRect().width)),
      };
    });
    expect(narrowest, size).toBeGreaterThanOrEqual(needed);
  }
});
