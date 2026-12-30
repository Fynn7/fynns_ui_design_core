import { expect, type CDPSession, type Locator, type Page } from "@playwright/test";
import type { Lab } from "../../examples/sandbox/src/mobile/lab";

declare global {
  interface Window {
    fynnsLab: Lab;
  }
}

/** Home-indicator and status-bar insets of a notched phone. */
export const INSETS = { top: 47, bottom: 34 };

/** Sheet / dialog open buttons on the overlays tab (zh, the demo default). */
export const OVERLAYS = {
  sheetContent: "内容高度",
  sheetActions: "带操作",
  sheetHalf: "半屏",
  sheetFull: "全屏高度",
  fullscreen: "全屏对话框",
  dialog: "带按钮的对话框",
  confirm: "确认对话框",
  drawer: "抽屉导航",
  snackbar: "显示提示条",
} as const;

export async function openDemo(page: Page, query = ""): Promise<void> {
  await page.goto(`/?demo=mobile${query}`);
  await expect(page.locator(".sandbox-mobile")).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  // The switches are applied after mount, so sizes still transition here.
  await settled(page);
}

/** Set the safe-area insets that `env()` reads. Returns the session for reuse. */
export async function setInsets(
  page: Page,
  insets: { top: number; bottom: number; left?: number; right?: number } = INSETS,
): Promise<CDPSession> {
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setSafeAreaInsetsOverride" as never, { insets } as never);
  return session;
}

/** Open an overlay from the overlays tab and wait for its enter transition. */
export async function openOverlay(page: Page, label: string): Promise<void> {
  await page.getByRole("button", { name: label, exact: true }).click();
  if (label === OVERLAYS.snackbar) {
    await expect(page.locator(".fynns-snackbar")).toBeVisible();
    await settled(page);
  } else {
    await dialogEntered(page);
  }
}

/** Wait for the dialog that was just opened to be on screen and at rest. */
export async function dialogEntered(page: Page): Promise<void> {
  await expect(page.locator(".fynns-dialog-overlay[data-state=open]")).toHaveCount(1);
  await settled(page);
}

/** Wait until no CSS transition or animation is running. */
export async function settled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    for (let i = 0; i < 3; i++) await frame();
    await Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    );
    await frame();
  });
}

export async function closeOverlay(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await expect(page.locator(".fynns-dialog-overlay")).toHaveCount(0);
}

/**
 * Controls whose 44×44 box around the centre does not hit them. Probes real
 * hit testing, so clipping and overlapping neighbours count.
 */
export async function smallTargets(page: Page, scope: string): Promise<string[]> {
  return page.evaluate((scopeSelector) => {
    const failures: string[] = [];
    const scopeElement = document.querySelector(scopeSelector)!;
    for (const el of scopeElement.querySelectorAll<HTMLElement>(
      "button, [role=tab], [role=radio], a",
    )) {
      if (el.matches(":disabled, [aria-hidden=true]") || el.getClientRects().length === 0) continue;
      if (getComputedStyle(el).visibility === "hidden") continue;
      el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      const rect = el.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const missed = [
        [0, 0],
        [-21, 0],
        [21, 0],
        [0, -21],
        [0, 21],
      ].filter(([dx, dy]) => {
        const hit = document.elementFromPoint(x + dx, y + dy);
        return !hit || !el.contains(hit);
      });
      if (missed.length > 0) {
        const name = el.getAttribute("aria-label") || el.textContent?.trim().slice(0, 30);
        failures.push(
          `${name} (${el.className}) ${Math.round(rect.width)}×${Math.round(rect.height)} misses ${JSON.stringify(missed)}`,
        );
      }
    }
    return failures;
  }, scope);
}

/**
 * Open the demo and replace its content with the test fixture, reachable in
 * the page as `window.fynnsLab` (see `examples/sandbox/src/mobile/lab.ts`).
 */
export async function openLab(page: Page, query = ""): Promise<void> {
  await openDemo(page, query);
  await page.addScriptTag({ type: "module", url: "/src/mobile/lab.ts" });
  await page.waitForFunction(() => "fynnsLab" in window);
}

/**
 * What an element visibly paints, ignoring layers that are not drawn (a zero
 * width border, a transparent-opacity pseudo element). Waits for transitions.
 */
export async function paint(locator: Locator): Promise<Record<string, string>> {
  await settled(locator.page());
  return locator.evaluate((el) => {
    const out: Record<string, string> = {};
    const own = getComputedStyle(el);
    out.background = own.backgroundColor;
    out.color = own.color;
    out.shadow = own.boxShadow;
    out.border = parseFloat(own.borderTopWidth) > 0 ? own.borderTopColor : "none";
    for (const pseudo of ["::before", "::after"]) {
      const style = getComputedStyle(el, pseudo);
      const drawn = style.content !== "none" && style.opacity !== "0";
      out[pseudo] = drawn
        ? `${style.backgroundColor} ${style.boxShadow} @${style.opacity}`
        : "none";
    }
    return out;
  });
}
