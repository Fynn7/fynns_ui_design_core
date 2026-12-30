/**
 * `Timeline wrap` / `status` and `List wrap` on the phone demo: nothing is cut
 * off, the rail joins node centers across rows of any height, actions never
 * cover text.
 */
import { expect, test, type Page } from "@playwright/test";
import { openDemo, settled } from "../helpers/mobile";

const WIDTHS = [360, 390] as const;
const SIZES = ["default", "large", "xlarge"] as const;
const THEMES = ["light", "dark"] as const;
const CATALOGS = ".sandbox-mobile .fynns-timeline, .sandbox-mobile .fynns-list";

/** Long Chinese and an unbreakable Latin word in every kind of text slot. */
async function stretchText(page: Page): Promise<void> {
  await page.evaluate((catalogs) => {
    const cjk = "暂存分拨中心等寄件人确认取件时间窗口后再装车发往南部城市配送站";
    const word = "PKG2048NORTHDEPOTSOUTHCITYNIGHTRUN0611TRUCK62CONFIRMATION";
    for (const host of document.querySelectorAll(catalogs)) {
      const slots = [
        ".fynns-timeline-item-headline",
        ".fynns-timeline-item-supporting",
        ".fynns-timeline-item-date",
        ".fynns-timeline-item-status",
        ".fynns-list-item-headline",
        ".fynns-list-item-supporting",
        ".fynns-list-item-trailing-text",
      ];
      slots.forEach((slot, i) => {
        const [first, second] = host.querySelectorAll(slot);
        if (first) first.textContent = i % 2 ? word : cjk;
        if (second) second.textContent = i % 2 ? cjk : word;
      });
    }
  }, CATALOGS);
  await settled(page);
}

/** Text that is ellipsized, clipped, held on one line or off screen. */
async function cutText(page: Page): Promise<string[]> {
  return page.evaluate((catalogs) => {
    const failures: string[] = [];
    for (const host of document.querySelectorAll(catalogs)) {
      for (const el of host.querySelectorAll<HTMLElement>("*")) {
        if (el.closest(".fynns-sr-only, svg, .fynns-btn")) continue;
        const texts = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent!.trim());
        if (texts.length === 0) continue;
        const style = getComputedStyle(el);
        const why: string[] = [];
        if (style.textOverflow === "ellipsis") why.push("ellipsis");
        if (style.whiteSpace === "nowrap") why.push("nowrap");
        if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth) why.push("scrolls sideways");
        if (el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 1) why.push("clipped");
        for (const text of texts) {
          const range = document.createRange();
          range.selectNodeContents(text);
          for (const rect of range.getClientRects()) {
            if (rect.left < -0.5 || rect.right > innerWidth + 0.5) why.push("off screen");
          }
        }
        if (why.length) failures.push(`${el.className}: ${why.join(", ")}`);
      }
    }
    if (document.documentElement.scrollWidth > innerWidth) failures.push("page scrolls sideways");
    for (const el of document.querySelectorAll(".fynns-page-scroll, .fynns-list")) {
      if (el.scrollWidth > el.clientWidth + 1) failures.push(`${el.className} scrolls sideways`);
    }
    return failures;
  }, CATALOGS);
}

/** Row actions whose box crosses any text of their row. */
async function coveredText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const failures: string[] = [];
    const hosts = document.querySelectorAll(
      ".sandbox-mobile .fynns-timeline-item-host--with-end, .sandbox-mobile .fynns-list-item-host--with-end",
    );
    for (const host of hosts) {
      const row = host.querySelector(".fynns-timeline-item, .fynns-list-item")!;
      const action = host.querySelector(
        ".fynns-timeline-item-trailing--end .fynns-btn, .fynns-list-item-trailing--end .fynns-btn",
      )!;
      const button = action.getBoundingClientRect();
      const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        if (text.parentElement!.closest(".fynns-sr-only")) continue;
        const range = document.createRange();
        range.selectNodeContents(text);
        for (const rect of range.getClientRects()) {
          if (
            rect.right > button.left + 0.5 &&
            rect.left < button.right - 0.5 &&
            rect.bottom > button.top + 0.5 &&
            rect.top < button.bottom - 0.5
          ) {
            failures.push(`${action.textContent || action.getAttribute("aria-label")} / ${text.textContent}`);
          }
        }
      }
    }
    return failures;
  });
}

/** Every way the rail can miss a node center, or a segment can have the wrong style. */
async function railFaults(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const faults: string[] = [];
    const rows = [...document.querySelectorAll(".sandbox-mobile .fynns-timeline > li")];
    const near = (label: string, a: number, b: number, tolerance = 1) => {
      if (!(Math.abs(a - b) <= tolerance)) faults.push(`${label}: ${a} vs ${b}`);
    };
    const center = (rect: DOMRect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
    const node = (li: Element) =>
      center(li.querySelector(".fynns-timeline-node-status")!.getBoundingClientRect());
    const segment = (li: Element, pseudo: "::before" | "::after") => {
      const style = getComputedStyle(li, pseudo);
      if (style.content === "none" || style.content === "normal") return null;
      const box = li.getBoundingClientRect();
      const top = box.top + parseFloat(style.top);
      return {
        top,
        bottom: top + parseFloat(style.height),
        x: box.left + parseFloat(style.left) + parseFloat(style.borderLeftWidth) / 2,
        line: style.borderLeftStyle,
      };
    };
    rows.forEach((li, i) => {
      // The node sits level with the first line of text.
      const first = li.querySelector(".fynns-timeline-item-date, .fynns-timeline-item-headline")!;
      const range = document.createRange();
      range.selectNodeContents(first);
      near(`row ${i} node vs first line`, node(li).y, center(range.getClientRects()[0]).y, 1.5);

      const before = segment(li, "::before");
      const next = rows[i + 1];
      if (i === 0 && segment(li, "::after")) faults.push("a rail above the first node");
      if (!next) {
        if (before) faults.push("a rail below the last node");
        return;
      }
      const after = segment(next, "::after");
      if (!before || !after) {
        faults.push(`row ${i}: missing segment`);
        return;
      }
      near(`row ${i} starts at its node`, before.top, node(li).y);
      near(`row ${i} segments meet`, before.bottom, after.top);
      near(`row ${i} ends at the next node`, after.bottom, node(next).y);
      near(`row ${i} x`, before.x, node(li).x);
      near(`row ${i + 1} x`, after.x, node(next).x);
      const want = next.getAttribute("data-status") === "upcoming" ? "dashed" : "solid";
      if (before.line !== want || after.line !== want) {
        faults.push(`row ${i} → ${i + 1}: ${before.line}/${after.line}, want ${want}`);
      }
    });
    if (rows.length < 4) faults.push(`only ${rows.length} rows`);
    return faults;
  });
}

for (const width of WIDTHS) {
  for (const size of SIZES) {
    for (const theme of THEMES) {
      test(`${width}px, ${size}, ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 740 });
        for (const tab of ["status", "list", "files"]) {
          await openDemo(page, `&tab=${tab}&size=${size}&theme=${theme}`);
          // A Button trailing keeps its own label tip; row text must have none.
          await expect(
            page.locator(CATALOGS).locator(".fynns-overflow-tip:not(.fynns-btn *)"),
          ).toHaveCount(0);
          for (const pass of ["demo copy", "long copy"]) {
            if (pass === "long copy") await stretchText(page);
            expect(await cutText(page), `${tab}, ${pass}`).toEqual([]);
            expect(await coveredText(page), `${tab}, ${pass}`).toEqual([]);
            if (tab === "status") expect(await railFaults(page), pass).toEqual([]);
          }
        }
      });
    }
  }
}

test("the date has its own line above the headline", async ({ page }) => {
  await openDemo(page, "&tab=status");
  const rows = page.locator(".sandbox-mobile .fynns-timeline > li");
  for (const row of await rows.all()) {
    const date = (await row.locator(".fynns-timeline-item-date").boundingBox())!;
    const headline = (await row.locator(".fynns-timeline-item-headline").boundingBox())!;
    expect(date.y + date.height).toBeLessThanOrEqual(headline.y);
  }
});

test("at 390px a headline gets at least 300px", async ({ page }) => {
  await openDemo(page, "&tab=status");
  const widths = await page
    .locator(".sandbox-mobile .fynns-timeline > li:not(.fynns-timeline-item-host--with-end)")
    .locator(".fynns-timeline-item-headline")
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().width));
  expect(widths.length).toBeGreaterThanOrEqual(5);
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(300);
});

test("the rail stays joined when a detail block closes and opens", async ({ page }) => {
  await openDemo(page, "&tab=status");
  const toggle = page.locator(".sandbox-mobile .fynns-timeline-item[aria-expanded]");
  for (const open of ["false", "true"]) {
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", open);
    await settled(page);
    expect(await railFaults(page), open).toEqual([]);
  }
});

test("list trailing text is top-aligned and leaves the title at least half", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openDemo(page, "&tab=list&size=xlarge");
  await stretchText(page);
  const measure = () =>
    page.locator(".sandbox-mobile .fynns-list-item").evaluateAll((rows) =>
      rows.map((row) => {
        const firstLine = (el: Element) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const rect = range.getClientRects()[0];
          return rect.top + rect.height / 2;
        };
        const content = row.querySelector(".fynns-list-item-content")!;
        const meta = row.querySelector(".fynns-list-item-trailing-text");
        const box = row.getBoundingClientRect();
        return {
          title: content.getBoundingClientRect().width / box.width,
          meta: meta ? meta.getBoundingClientRect().width / box.width : 0,
          // Trailing text belongs to the first line, not to the row's middle.
          offLine: meta
            ? firstLine(meta) - firstLine(content.querySelector(".fynns-list-item-headline")!)
            : 0,
        };
      }),
    );
  for (const align of [null, "start"]) {
    if (align) {
      await page
        .locator(".sandbox-mobile .fynns-list")
        .evaluate((el, value) => el.setAttribute("data-trailing-meta-align", value), align);
    }
    for (const row of await measure()) {
      expect(row.meta).toBeLessThanOrEqual(0.4);
      expect(Math.abs(row.offLine)).toBeLessThanOrEqual(1.5);
      // Rows with end actions give up width to them as well.
      if (row.meta > 0) expect(row.title).toBeGreaterThan(0.3);
    }
  }
  // The fixed column of `start` must not push a title under half the row.
  for (const row of (await measure()).slice(0, 2)) {
    expect(row.title).toBeGreaterThanOrEqual(0.5);
  }
});

test("status shapes differ without color, also in forced colors", async ({ page }) => {
  await openDemo(page, "&tab=status");
  const figure = (status: string) =>
    page
      .locator(`.sandbox-mobile .fynns-timeline-item[data-status="${status}"]`)
      .first()
      .locator(".fynns-timeline-node-status")
      .evaluate((el) => ({
        check: el.querySelectorAll("polyline").length,
        dot: getComputedStyle(el, "::after").content !== "none",
        fill: getComputedStyle(el).backgroundColor,
        ink: getComputedStyle(el).borderTopColor,
        dotFill: getComputedStyle(el, "::after").backgroundColor,
      }));
  for (const forcedColors of ["none", "active"] as const) {
    await page.emulateMedia({ forcedColors });
    const done = await figure("done");
    const current = await figure("current");
    const upcoming = await figure("upcoming");
    expect([done.check, current.check, upcoming.check]).toEqual([1, 0, 0]);
    expect([done.dot, current.dot, upcoming.dot]).toEqual([false, true, false]);
    // Filled, ring with a filled dot, hollow.
    expect(done.fill).toBe(done.ink);
    expect(current.dotFill).toBe(current.ink);
    expect(current.fill).not.toBe(current.ink);
    expect(upcoming.fill).not.toBe(upcoming.ink);
  }
  await expect(page.locator('.sandbox-mobile [aria-current="step"]')).toHaveCount(1);
});
