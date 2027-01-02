/**
 * Chromium 105–110 answers container queries itself but lacks `color-mix()`, so
 * old-engine support installs its stylesheet there. The rewritten rules of that
 * sheet come after the library's `@container` ones, so it has to answer the
 * queries too. A current Chromium stands in by denying `color-mix()` in
 * `CSS.supports`.
 */
import { expect, test, type Page } from "@playwright/test";

/** Narrow hosts of three query containers. */
const FIXTURE = `
<div style="width:250px">
  <div class="fynns-control-block">
    <div class="fynns-control-row">
      <span class="fynns-control-row__label">Digest schedule</span>
      <div class="fynns-control-row__controls"><button type="button" class="fynns-btn fynns-btn--ghost"><span class="fynns-btn-label">Daily</span></button></div>
    </div>
    <p class="fynns-field-hint">A sample hint long enough to wrap in a narrow host.</p>
  </div>
</div>
<div class="fynns-workspace-canvas" style="width:600px;height:240px">
  <div class="fynns-workspace-tools"><div class="fynns-toolbar"><button type="button" class="fynns-btn">Tool</button></div></div>
</div>
<div style="width:340px">
  <div class="fynns-chat-composer">
    <div class="fynns-chat-composer-shell"><div class="fynns-chat-composer-body"><div class="fynns-chat-composer-toolbar">
      <div class="fynns-chat-composer-leading">
        <div class="fynns-menu-root"><button type="button" class="fynns-menu-trigger-btn"><span class="fynns-menu-trigger-label">A sample menu label that runs long</span></button></div>
      </div>
      <div class="fynns-chat-composer-primary-slot">
        <span class="fynns-tooltip-trigger"><button type="button" class="fynns-chat-composer-toggle"><span class="fynns-chat-composer-toggle-label">Sample mode</span></button></span>
      </div>
    </div></div></div>
  </div>
</div>`;

async function open(page: Page, query: string) {
  await page.goto(`/${query}`);
  await expect(page.locator(".fynns-nav-drawer-item").first()).toBeVisible({ timeout: 30_000 });
  await page.evaluate((html) => {
    const host = document.body.appendChild(document.createElement("div"));
    host.id = "fixture";
    host.style.cssText = "position:fixed;top:0;left:0;width:640px;z-index:99999";
    host.innerHTML = html;
  }, FIXTURE);
}

const read = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll("#fixture *"), (element) => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      return [
        element.getAttribute("class"),
        [box.x, box.y, box.width, box.height].map(Math.round).join(" "),
        style.gridTemplateColumns,
        style.gridRowStart,
        style.position,
        style.maxWidth,
        style.bottom,
      ].join(" | ");
    }),
  );

test("narrow hosts look as they do natively on an engine like Chromium 105–110", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "?legacy=off");
  await page.waitForTimeout(500);
  const native = await read(page);
  // The fixture is narrow enough for every query to apply.
  const answered = await page.evaluate(() => [
    getComputedStyle(document.querySelector("#fixture .fynns-control-row__controls")!).gridRowStart,
    getComputedStyle(document.querySelector("#fixture .fynns-workspace-tools")!).bottom,
    getComputedStyle(document.querySelector("#fixture .fynns-chat-composer-toggle-label")!).position,
  ]);
  expect(answered).toEqual(["3", "16px", "absolute"]);

  await page.addInitScript(() => {
    const real = CSS.supports.bind(CSS) as (...args: string[]) => boolean;
    CSS.supports = ((...args: string[]) => !args.join(" ").includes("color-mix") && real(...args)) as typeof CSS.supports;
  });
  await open(page, "");
  // The support installed itself.
  await expect(page.locator("[data-fynns-has]").first()).toBeAttached();
  await expect.poll(() => read(page)).toEqual(native);
});
