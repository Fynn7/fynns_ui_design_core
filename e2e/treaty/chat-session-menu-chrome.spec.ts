import { test, expect } from "@playwright/test";
import { openLayoutsDemo, layoutsDemo, resetSandboxSession } from "../helpers/sandbox";

for (const theme of ["dark", "light"] as const) {
  test(`chat menu shares the bar edge and divider clearance (${theme})`, async ({ page }) => {
    await resetSandboxSession(page);
    await openLayoutsDemo(page, "chat-session-menu");
    if (theme === "light") await page.getByRole("button", { name: "Switch to light theme", exact: true }).click();
    const demo = layoutsDemo(page, "chat-session-menu");
    await demo.locator("textarea").fill("Check menu alignment");
    await demo.locator("textarea").press("Enter");
    const trigger = demo.getByRole("button", { name: "Chat session options", exact: true });
    const inspector = demo.getByRole("button", { name: "Inspector", exact: true });
    const bar = demo.locator(".fynns-top-app-bar");
    const well = demo.locator(".fynns-fill-column-main");
    const check = async () => {
      // One evaluate, one layout: separate boundingBox() calls can straddle the
      // resize below and compare an old position with a new one.
      // The well menu sits as far below the bar as the bar centers its own 40dp
      // targets: 8dp by default. (It was the 2dp action gap until ecb4139.)
      const { a, b, c, gap } = await bar.evaluate((el, [upper, lower]) => {
        const probe = document.createElement("span");
        probe.style.width =
          "calc((var(--fynns-appbar-row-height) - var(--fynns-size-icon-target)) / 2)";
        probe.style.position = "absolute";
        el.append(probe);
        const gap = probe.getBoundingClientRect().width;
        probe.remove();
        const box = (node: Element) => {
          const { x, y, width, height } = node.getBoundingClientRect();
          return { x, y, width, height };
        };
        return { a: box(upper!), b: box(lower!), c: box(el), gap };
      }, [await inspector.elementHandle(), await trigger.elementHandle()] as const);
      expect(b.x + b.width / 2).toBeCloseTo(a.x + a.width / 2, 0);
      expect(b.y - c.y - c.height).toBeCloseTo(gap, 0);
    };
    await check();
    const bounds = await well.boundingBox();
    await trigger.click();
    await page.getByRole("menuitem", { name: "Export chat as…", exact: true }).click();
    await expect(page.getByRole("menuitem", { name: "JSON (.json)", exact: true })).toBeVisible();
    expect(await well.boundingBox()).toEqual(bounds);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    // Shrink the actual shell, not the content column; menu must still follow its edge.
    await demo.locator(".sandbox-chat-product-stage").evaluate(el => { el.style.width = "640px"; });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await check();
  });
}
