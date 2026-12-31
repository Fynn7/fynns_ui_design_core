/**
 * Old-engine support (`src/legacy`) on the phone demo. A current Chromium does
 * the proving: `force` installs it here, and `becomeOldEngine` takes away what
 * Chromium 99 would not understand. The real old kernels: `npm run test:legacy`.
 */
import { expect, test, type Page } from "@playwright/test";
import { buildLegacy } from "../../scripts/legacy-css.mjs";
import { readLibraryCss } from "../../scripts/gen-legacy.mjs";
import {
  becomeOldEngine,
  hasProblems,
  installLegacy,
  markedIds,
  sameStyle,
  styleDifferences,
  styleSnapshot,
} from "../helpers/legacy";
import { closeOverlay, openDemo, openOverlay, OVERLAYS, settled } from "../helpers/mobile";

const TABS = ["status", "list", "files", "overlays"] as const;
const tab = (page: Page, index: number) =>
  page.locator(".sandbox-mobile > .fynns-nav-bar button").nth(index);

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("a current engine installs nothing and downloads nothing", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await openDemo(page);
  expect(requests.filter((url) => /\/legacy\/(install|legacy\.css|has|inert|place)/.test(url))).toEqual([]);
  expect(requests.some((url) => url.includes("/src/legacy/index.ts"))).toBe(true);
  await expect(page.locator("[data-fynns-has]")).toHaveCount(0);
});

test("marks match real :has() through tabs, overlays, focus and typing", async ({ page }) => {
  test.setTimeout(180_000);
  await openDemo(page, "&legacy=force");
  const seen = new Set<string>();
  const check = async (step: string) => {
    await settled(page);
    expect(await hasProblems(page), step).toEqual([]);
    for (const id of await markedIds(page)) seen.add(id);
  };

  await check("status tab");
  for (const index of [1, 2, 3, 0, 3]) {
    await tab(page, index).click();
    await check(`tab ${TABS[index]}`);
  }

  for (const [name, label] of Object.entries(OVERLAYS)) {
    await openOverlay(page, label);
    await check(`${name} open`);
    await page.keyboard.press("Tab");
    await check(`${name} after Tab`);
    await page.keyboard.press("Shift+Tab");
    await check(`${name} after Shift+Tab`);
    if (name !== "snackbar") {
      await closeOverlay(page);
      await check(`${name} closed`);
    }
  }

  await tab(page, 2).click();
  await page.locator(".sandbox-mobile .fynns-list-item--interactive").first().click();
  await check("image viewer open");
  await closeOverlay(page);
  await check("image viewer closed");

  // Keyboard focus, hover and press change matches without changing the DOM.
  await tab(page, 1).click();
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press("Tab");
    await check(`focus step ${i}`);
  }
  await page.locator(".sandbox-mobile .fynns-list-item--interactive").nth(1).hover();
  await check("hover");
  await page.mouse.down();
  await check("pressed");
  await page.mouse.up();
  await check("released");

  expect(seen.size).toBeGreaterThan(10);
});

test("computed colours equal color-mix() in every theme and platform", async ({ page }) => {
  const { mixes, localMixes, report } = buildLegacy({ css: readLibraryCss() });
  expect(report.errors).toEqual([]);
  await openDemo(page, "&legacy=force");
  for (const theme of ["dark", "light"]) {
    for (const platform of ["default", "mobile"]) {
      const results = await page.evaluate(
        ({ theme, platform, mixes, localMixes }) => {
          const html = document.documentElement;
          if (theme === "light") html.setAttribute("data-fynns-theme", "light");
          else html.removeAttribute("data-fynns-theme");
          if (platform === "mobile") html.setAttribute("data-fynns-platform", "mobile");
          else html.removeAttribute("data-fynns-platform");
          const paint = (host: Element, value: string) => {
            const probe = host.appendChild(document.createElement("i"));
            probe.style.transition = "none";
            probe.style.backgroundColor = value;
            const painted = getComputedStyle(probe).backgroundColor;
            probe.remove();
            return painted;
          };
          const rows = mixes.map(({ id, expression }) => [
            expression,
            paint(document.body, expression),
            paint(document.body, `var(--fynns-legacy-mix-${id})`),
          ]);
          // Mixes of a local property: probe inside each element that sets one.
          const hosts = [
            ["fynns-chat-thinking fynns-chat-thinking--structured", ""],
            ["fynns-chat-thinking fynns-chat-thinking--nested", ""],
            ["fynns-diff-token fynns-code-keyword", "--fynns-diff-token-ink: var(--fynns-code-keyword)"],
            ["fynns-diff-token fynns-code-constant-named", "--fynns-diff-token-ink: var(--fynns-code-constant-named)"],
            ["fynns-diff-token fynns-code-plain", "--fynns-diff-token-ink: var(--fynns-code-fg)"],
          ];
          let local = 0;
          for (const [className, style] of hosts) {
            const host = document.body.appendChild(document.createElement("div"));
            host.className = className;
            host.style.cssText = style;
            for (const { id, expression, names } of localMixes) {
              if (!names.every((name) => getComputedStyle(host).getPropertyValue(name))) continue;
              local += 1;
              rows.push([
                `${className}: ${expression}`,
                paint(host, expression),
                paint(host, `var(--fynns-legacy-mix-${id})`),
              ]);
            }
            host.remove();
          }
          return { rows, local };
        },
        { theme, platform, mixes, localMixes },
      );
      expect(results.local).toBeGreaterThanOrEqual(5);
      expect(results.rows.length).toBeGreaterThan(70);
      // A value that failed to compute paints nothing on both sides.
      const wrong = results.rows.filter(
        ([, expected, actual]) => expected === "rgba(0, 0, 0, 0)" || !sameStyle(expected, actual),
      );
      expect(wrong, `${theme} ${platform}`).toEqual([]);
    }
  }
});

test("the rewritten styles look like the originals once an old engine drops them", async ({ page }) => {
  test.setTimeout(240_000);
  const scenes: [string, (page: Page) => Promise<void>][] = [
    ...TABS.map((name) => [`&tab=${name}`, async () => {}] as [string, (page: Page) => Promise<void>]),
    ["&tab=status&theme=dark&platform=default", async () => {}],
    ["&tab=list&size=xlarge", async () => {}],
    ["&tab=overlays&theme=dark", (p) => openOverlay(p, OVERLAYS.sheetActions)],
    ["&tab=overlays", (p) => openOverlay(p, OVERLAYS.dialog)],
    ["&tab=overlays", (p) => openOverlay(p, OVERLAYS.fullscreen)],
    ["&tab=overlays", (p) => openOverlay(p, OVERLAYS.drawer)],
    ["&tab=overlays&theme=dark", (p) => openOverlay(p, OVERLAYS.snackbar)],
  ];
  for (const [query, act] of scenes) {
    const scene = async (old: boolean) => {
      await openDemo(page, query);
      if (old) await becomeOldEngine(page);
      await act(page);
      return async () => {
        await page.mouse.move(0, 0);
        await settled(page);
        return styleSnapshot(page);
      };
    };
    const modern = await (await scene(false))();
    const readOld = await scene(true);
    const without = await readOld();
    expect(await installLegacy(page)).toBe(true);
    const rewritten = await readOld();
    expect(styleDifferences(modern, rewritten), query).toEqual([]);
    // The check can fail: without the support something is visibly missing.
    expect(styleDifferences(modern, without).length, query).toBeGreaterThan(0);
  }
});

test("uninstall leaves no trace", async ({ page }) => {
  await openDemo(page);
  await settled(page);
  const before = await styleSnapshot(page);
  const count = () =>
    page.evaluate(() => [
      document.querySelectorAll("style, link[rel=stylesheet]").length,
      [...document.styleSheets].reduce((sum, sheet) => sum + sheet.cssRules.length, 0),
      document.querySelectorAll("[data-fynns-has]").length,
    ]);
  const clean = await count();
  expect(await installLegacy(page)).toBe(true);
  const [, rules, marked] = await count();
  expect(rules).toBeGreaterThan(clean[1] + 2000);
  expect(marked).toBeGreaterThan(0);
  await page.evaluate(async () => {
    const styles = [...document.querySelectorAll("style[data-vite-dev-id]")].map(
      (el) => el.getAttribute("data-vite-dev-id")!,
    );
    const library = styles.find((id) => id.endsWith("/src/theme/theme.css"))!;
    const url = `/@fs/${library.replace(/src\/theme\/theme\.css$/, "src/legacy/index.ts")}`;
    const { installLegacySupport } = await import(/* @vite-ignore */ url);
    (await installLegacySupport({ force: true })).uninstall();
  });
  expect(await count()).toEqual(clean);
  await settled(page);
  expect(styleDifferences(before, await styleSnapshot(page))).toEqual([]);
});
