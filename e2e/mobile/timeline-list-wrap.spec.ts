/**
 * `Timeline wrap` / `status` and `List wrap` on the phone demo: nothing is cut
 * off, the rail joins node centers across rows of any height, actions never
 * cover text.
 */
import { expect, test, type Page } from "@playwright/test";
import { openDemo, openLab, settled } from "../helpers/mobile";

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
async function cutText(page: Page, scope = CATALOGS): Promise<string[]> {
  return page.evaluate((catalogs) => {
    const failures: string[] = [];
    for (const host of document.querySelectorAll(catalogs)) {
      for (const el of host.querySelectorAll<HTMLElement>("*")) {
        if (el.closest(".fynns-sr-only, svg, .fynns-btn, .fynns-select, .fynns-avatar")) continue;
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
  }, scope);
}

/** Row controls whose box crosses any text of their row, or leaves the screen. */
async function coveredText(page: Page, scope = ".sandbox-mobile"): Promise<string[]> {
  return page.evaluate((root) => {
    const failures: string[] = [];
    const hosts = document.querySelectorAll(
      `${root} .fynns-timeline-item-host--with-end, ${root} .fynns-list-item-host--with-end`,
    );
    for (const host of hosts) {
      const row = host.querySelector(".fynns-timeline-item, .fynns-list-item")!;
      const controls = host.querySelectorAll(
        ":scope > [class*='-trailing--end'] button, :scope > [class*='-item-row'] > [class*='-trailing--end'] button",
      );
      if (controls.length === 0) failures.push(`no control: ${row.textContent}`);
      for (const control of controls) {
        const button = control.getBoundingClientRect();
        const name = control.getAttribute("aria-label") || control.textContent;
        if (button.left < -0.5 || button.right > innerWidth + 0.5) failures.push(`${name} off screen`);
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
              failures.push(`${name} / ${text.textContent}`);
            }
          }
        }
      }
    }
    return failures;
  }, scope);
}

/** Every way the rail can miss a node center, or a segment can have the wrong style. */
async function railFaults(page: Page, scope = ".sandbox-mobile"): Promise<string[]> {
  return page.evaluate((root) => {
    const faults: string[] = [];
    const rows = [...document.querySelectorAll(`${root} .fynns-timeline[data-wrap] > li`)];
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
      const first = li.querySelector(
        ".fynns-timeline-item-date, .fynns-timeline-item-status, .fynns-timeline-item-headline",
      )!;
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
  }, scope);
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

/**
 * Every list row under `scope`: the title column is at least half the row, and
 * trailing text is level with the first line or, below the title, lined up
 * with it. `row` is the `<li>`.
 */
async function listFaults(page: Page, scope: string): Promise<string[]> {
  return page.evaluate((root) => {
    const faults: string[] = [];
    for (const [index, host] of document.querySelectorAll(`${root} .fynns-list[data-wrap] > li`).entries()) {
      const content = host.querySelector(".fynns-list-item-content")!;
      const box = content.getBoundingClientRect();
      const name = `row ${index} ${content.textContent!.slice(0, 12)}`;
      const share = box.width / host.getBoundingClientRect().width;
      if (share < 0.5) faults.push(`${name}: title ${Math.round(share * 100)}%`);
      const leading = host.querySelector(".fynns-list-item-leading")?.getBoundingClientRect();
      if (leading && leading.bottom <= box.top + 1) faults.push(`${name}: leading above the title`);
      const meta = host.querySelector(".fynns-list-item-trailing--meta .fynns-list-item-trailing-text");
      if (!meta) continue;
      const lines = (el: Element) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return [...range.getClientRects()];
      };
      const first = lines(meta)[0]!;
      if (first.top >= box.bottom - 1) {
        if (Math.abs(first.left - box.left) > 1) faults.push(`${name}: date below, ${first.left - box.left}px in`);
      } else {
        const title = lines(content.querySelector(".fynns-list-item-headline")!)[0]!;
        const off = first.top + first.height / 2 - (title.top + title.height / 2);
        if (first.left < box.right - 1) faults.push(`${name}: date over the title column`);
        if (Math.abs(off) > 1.5) faults.push(`${name}: date ${off}px off the first line`);
      }
    }
    return faults;
  }, scope);
}

test("list trailing text stays on the first line or moves under the title", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openDemo(page, "&tab=list&size=xlarge");
  await stretchText(page);
  for (const align of [null, "start"]) {
    if (align) {
      await page
        .locator(".sandbox-mobile .fynns-list")
        .evaluate((el, value) => el.setAttribute("data-trailing-meta-align", value), align);
    }
    expect(await listFaults(page, ".sandbox-mobile"), String(align)).toEqual([]);
  }
});

/**
 * Arrangements the demo has no reason to show: wide row actions, leading
 * figures of several sizes, long dates.
 */
async function mountLab(page: Page, kind: "timeline" | "list", align?: "start"): Promise<void> {
  await page.evaluate(
    ([which, trailingMetaAlign]) => {
      const { h, ui, mount } = window.fynnsLab;
      const cjk = "暂存分拨中心等寄件人确认取件时间窗口后再装车发往南部城市配送站";
      const date = "预计 2026年12月下旬";
      const icon = (label: string) =>
        h(ui.IconButton, { key: label, "aria-label": label }, h(ui.TrashIcon));
      const icons = (...labels: string[]) =>
        h("div", { className: "fynns-control-cluster" }, labels.map(icon));
      const button = (label: string) => h(ui.Button, { size: "sm", variant: "tonal" }, label);
      const select = () =>
        h(ui.Select, {
          ariaLabel: "slot",
          value: "am",
          onChange: () => {},
          options: [{ value: "am", label: "上午送达" }],
        });
      // A menu button that is not `iconOnly`: labeled-button chrome with a chevron.
      const menu = () =>
        h(
          ui.DropdownMenu,
          { ariaLabel: "more", trigger: h(ui.MoreHorizontalIcon) },
          h(ui.DropdownMenuItem, { onSelect: () => {} }, "打开"),
        );
      const picture = () =>
        h("img", {
          width: 96,
          height: 64,
          alt: "",
          src: `data:image/svg+xml,${encodeURIComponent(
            "<svg xmlns='http://www.w3.org/2000/svg' width='96' height='64'><rect width='96' height='64' fill='teal'/></svg>",
          )}`,
        });
      const step = (key: string, props: object) =>
        h(ui.TimelineItem, { key, headline: cjk, status: "upcoming", ...props });
      const row = (key: string, props: object) =>
        h(ui.ListItem, { key, headline: cjk, ...props });
      const body =
        which === "timeline"
          ? h(ui.Timeline, { wrap: true }, [
              step("button", {
                status: "current",
                statusLabel: "现在",
                trailingSupportingText: "6月12日",
                trailing: button("预约送达时间"),
                onClick: () => {},
              }),
              step("select", { trailing: select() }),
              step("three", { trailing: icons("a", "b", "c") }),
              step("two", { statusLabel: "下一步", trailing: icons("d", "e") }),
              step("one", { trailingSupportingText: date, trailing: icon("f"), onClick: () => {} }),
              step("detail", { trailing: button("约时间"), defaultExpanded: true, detail: cjk }),
              step("short", { headline: "签收", trailing: button("约时间") }),
              step("text", { trailing: h("span", null, "需要签字确认"), onClick: () => {} }),
              step("last", {}),
            ])
          : h(ui.List, { wrap: true, trailingMetaAlign }, [
              row("icon-date-button", {
                leading: h(ui.FolderOpenIcon),
                trailingSupportingText: date,
                trailing: button("约时间"),
                onClick: () => {},
              }),
              row("icon-date-icon", {
                leading: h(ui.FolderOpenIcon),
                supportingText: cjk,
                trailingSupportingText: date,
                trailing: icon("g"),
                onClick: () => {},
              }),
              row("icon-date", { leading: h(ui.ArchiveIcon), trailingSupportingText: date }),
              row("date", { trailingSupportingText: date }),
              row("short-date", { headline: "样品盒", trailingSupportingText: "明天" }),
              row("button", { trailingSupportingText: "6月9日", trailing: button("约时间") }),
              row("select", { trailingSupportingText: "未约", trailing: select() }),
              row("three", { trailingSupportingText: "6月9日", trailing: icons("h", "i", "j") }),
              row("chevron", {
                trailingSupportingText: date,
                trailing: h(ui.ChevronRightIcon),
                onClick: () => {},
              }),
              row("avatar", {
                leading: h(ui.Avatar, { name: "North Depot" }),
                trailingSupportingText: "6月9日",
                trailing: icon("k"),
              }),
              row("checkbox", {
                interactive: false,
                leading: h(ui.Checkbox, { label: "", checked: true, onCheckedChange: () => {} }),
                trailingSupportingText: date,
              }),
              row("tips", {
                headline: h(ui.Tooltip, { content: "t" }, h("span", null, cjk)),
                supportingText: h(ui.OverflowTip, { content: cjk }, cjk),
              }),
              row("words", { trailing: h("span", null, "需要签字确认") }),
              row("words-date", {
                trailingSupportingText: "6月9日",
                trailing: h("span", null, "需要签字确认"),
                onClick: () => {},
              }),
              row("picture", { leading: picture(), trailingSupportingText: "6月9日" }),
              row("picture-icon", { leading: picture(), trailing: icon("l"), onClick: () => {} }),
              row("picture-chevron", {
                leading: picture(),
                trailingSupportingText: "6月9日",
                trailing: h(ui.ChevronRightIcon),
              }),
              row("menu", { trailingSupportingText: "6月9日", trailing: menu() }),
              row("menu-folder", {
                leading: h(ui.FolderOpenIcon),
                trailingSupportingText: "6月9日",
                trailing: menu(),
              }),
              row("fits", { headline: "样品盒", trailing: button("约时间"), onClick: () => {} }),
            ]);
      mount(h("div", { style: { padding: "0 16px" } }, body));
    },
    [kind, align] as const,
  );
  await settled(page);
}

for (const width of WIDTHS) {
  for (const size of SIZES) {
    test(`row actions never cover text, ${width}px ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      await openLab(page, `&size=${size}`);
      await mountLab(page, "timeline");
      expect(await coveredText(page, "#lab")).toEqual([]);
      expect(await cutText(page, "#lab .fynns-timeline")).toEqual([]);
      expect(await railFaults(page, "#lab")).toEqual([]);
      // Beside its actions the text keeps half the row, else they go below it.
      const squeezed = await page.locator("#lab .fynns-timeline-item-host--with-end").evaluateAll((hosts) =>
        hosts
          .filter((host) => {
            const content = host.querySelector(".fynns-timeline-item-content")!.getBoundingClientRect();
            const end = host.querySelector("[class*='-trailing--end']")!.getBoundingClientRect();
            const beside = end.top < content.bottom - 1;
            return beside && content.width < host.getBoundingClientRect().width / 2;
          })
          .map((host) => host.textContent!.slice(0, 20)),
      );
      expect(squeezed).toEqual([]);
      // Decorative text beside the title is not squeezed to a sliver.
      const text = await page.locator("#lab .fynns-timeline-item > .fynns-timeline-item-trailing").boundingBox();
      expect(text!.width).toBeGreaterThanOrEqual(70);
      const share = await page
        .locator("#lab .fynns-timeline-item:has(> .fynns-timeline-item-trailing)")
        .evaluate((row) => row.querySelector(".fynns-timeline-item-content")!.getBoundingClientRect().width / row.getBoundingClientRect().width);
      expect(share).toBeGreaterThanOrEqual(0.5);
    });

    test(`list titles keep half the row, ${width}px ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      await openLab(page, `&size=${size}`);
      for (const align of [undefined, "start"] as const) {
        await mountLab(page, "list", align);
        expect(await listFaults(page, "#lab"), String(align)).toEqual([]);
        expect(await coveredText(page, "#lab"), String(align)).toEqual([]);
        expect(await cutText(page, "#lab .fynns-list"), String(align)).toEqual([]);
      }
    });
  }
}

test("a button that fits stays beside a list row", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const size of SIZES) {
    await openLab(page, `&size=${size}`);
    await mountLab(page, "list");
    const host = page.locator("#lab .fynns-list > li").last();
    const item = (await host.locator(".fynns-list-item").boundingBox())!;
    const action = (await host.locator(".fynns-list-item-trailing--end button").boundingBox())!;
    expect(action.y, size).toBeLessThan(item.y + item.height - 1);
    expect(action.x, size).toBeGreaterThanOrEqual(item.x + item.width - 1);
  }
});

test("without wrap a long status label leaves the headline its room", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const size of SIZES) {
    await openLab(page, `&size=${size}`);
    const measure = async (labelled: boolean) => {
      await page.evaluate((withLabel) => {
        const { h, ui, mount } = window.fynnsLab;
        const cjk = "暂存分拨中心等寄件人确认取件时间窗口";
        const step = (key: string, headline: string, label: string, props: object) =>
          h(ui.TimelineItem, {
            key,
            headline,
            status: "current",
            ...(withLabel ? { statusLabel: label } : null),
            onClick: () => {},
            ...props,
          });
        const lists = [undefined, "start" as const].map((trailingMetaAlign) =>
          h(ui.Timeline, { key: String(trailingMetaAlign), trailingMetaAlign }, [
            step("a", cjk, "已完成", { trailingSupportingText: "6月9日", supportingText: "x" }),
            step("b", cjk, "正在等待寄件人确认", { trailingSupportingText: "预计 2026年12月下旬" }),
            step("c", cjk, "正在等待寄件人确认取件时间窗口", {}),
            step("d", cjk, "下一步", {
              trailing: h(ui.IconButton, { "aria-label": "d" }, h(ui.TrashIcon)),
            }),
          ]),
        );
        mount(h("div", { style: { padding: "0 16px" } }, lists));
      }, labelled);
      await settled(page);
      return page.locator("#lab .fynns-timeline > li").evaluateAll((rows) =>
        rows.map((row) => ({
          title: row.querySelector(".fynns-timeline-item-headline")!.getBoundingClientRect().width,
          row: row.getBoundingClientRect().width,
          overflow: row.querySelector(".fynns-timeline-item")!.scrollWidth - row.clientWidth,
          right: Math.max(
            ...[...row.querySelectorAll(".fynns-timeline-item > *")].map((el) => el.getBoundingClientRect().right),
          ),
        })),
      );
    };
    const plain = await measure(false);
    const labelled = await measure(true);
    labelled.forEach((row, i) => {
      expect(row.title, `${size} row ${i}`).toBeGreaterThanOrEqual(
        Math.min(plain[i]!.title, plain[i]!.row * 0.4) - 0.5,
      );
      expect(row.right, `${size} row ${i} right edge`).toBeLessThanOrEqual(360);
    });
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
