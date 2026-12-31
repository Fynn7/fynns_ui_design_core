/**
 * The Tab trap of a modal dialog against the browser's own idea of what takes
 * focus: real keys, so anything the helper miscounts shows as a stuck or an
 * escaped focus.
 */
import { expect, test, type Page } from "@playwright/test";
import { dialogEntered, openLab } from "../helpers/mobile";

/** Open a dialog whose body is `body`. */
async function openWith(page: Page, body: string): Promise<void> {
  await openLab(page);
  await page.evaluate((html) => {
    const { h, ui, mount } = window.fynnsLab;
    mount(
      h(ui.Dialog, {
        open: true,
        onOpenChange: () => undefined,
        title: "Trap",
        children: h("div", { dangerouslySetInnerHTML: { __html: html } }),
      }),
    );
  }, body);
  await dialogEntered(page);
}

/** The focused element: its id, `panel` for the dialog, else `outside`. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    const panel = document.querySelector('[role="dialog"]')!;
    if (!active || !panel.contains(active)) return "outside";
    return active === panel ? "panel" : active.id || active.tagName;
  });

/** Press `key` once per expected stop. */
async function walk(page: Page, key: "Tab" | "Shift+Tab", stops: string[]): Promise<void> {
  const seen: string[] = [];
  for (let i = 0; i < stops.length; i += 1) {
    await page.keyboard.press(key);
    seen.push(await focused(page));
  }
  expect(seen, key).toEqual(stops);
}

const button = (id: string, attributes = "") => `<button id="${id}" ${attributes}>${id}</button>`;
const radio = (id: string, attributes = "") =>
  `<input type="radio" name="group" id="${id}" ${attributes}>`;

test("controls of a disabled fieldset are no stops, those of its legend are", async ({ page }) => {
  await openWith(
    page,
    `<fieldset disabled>${button("off1")}<input></fieldset>${button("a")}${button("b")}
     <fieldset disabled><legend>${button("legend")}</legend>${button("off2")}</fieldset>`,
  );
  expect(await focused(page)).toBe("a");
  await walk(page, "Tab", ["b", "legend", "a"]);
  await walk(page, "Shift+Tab", ["legend", "b", "a"]);
});

test("a summary is a stop and keeps initial focus where it was", async ({ page }) => {
  await openWith(
    page,
    `<details><summary id="more">more</summary>${button("folded")}</details>${button("a")}${button("b")}`,
  );
  expect(await focused(page)).toBe("a");
  await walk(page, "Shift+Tab", ["more", "b", "a"]);
  await walk(page, "Tab", ["b", "more", "a"]);
});

test("the contents of a closed details are no stops", async ({ page }) => {
  await openWith(
    page,
    `${button("a")}<details><summary id="more">more</summary>${button("folded")}
     <details open><summary id="inner">inner</summary>${button("deep")}</details></details>`,
  );
  await walk(page, "Tab", ["more", "a"]);
  await walk(page, "Shift+Tab", ["more", "a"]);
});

test("the contents of an open details are stops", async ({ page }) => {
  await openWith(
    page,
    `${button("a")}<details open><summary id="more">more</summary>${button("shown")}</details>`,
  );
  await walk(page, "Tab", ["more", "shown", "a"]);
  await walk(page, "Shift+Tab", ["shown", "more", "a"]);
});

test("an editor is a stop and keeps initial focus where it was", async ({ page }) => {
  await openWith(page, `<div contenteditable="true" id="editor">text</div>${button("a")}${button("b")}`);
  expect(await focused(page)).toBe("a");
  await walk(page, "Shift+Tab", ["editor", "b", "a"]);
  await walk(page, "Tab", ["b", "editor", "a"]);
});

test("what is editable inside an editor adds no stop", async ({ page }) => {
  await openWith(
    page,
    `${button("a")}<div contenteditable="" id="editor">text
     <span contenteditable="true" id="nested">nested</span>
     <span contenteditable="false">${button("chip")}</span>
     <span contenteditable="true" id="tail">tail</span> <a href="#x" id="link">link</a></div>`,
  );
  await walk(page, "Tab", ["editor", "chip", "a"]);
  await walk(page, "Shift+Tab", ["chip", "editor", "a"]);
});

test("a dialog with only an editor still focuses itself first", async ({ page }) => {
  await openWith(page, `<div contenteditable="true" id="editor">text</div>`);
  expect(await focused(page)).toBe("panel");
  await walk(page, "Tab", ["editor", "editor"]);
  await walk(page, "Shift+Tab", ["editor"]);
});

test("media with controls is a stop", async ({ page }) => {
  await openWith(page, `<video controls id="video"></video>${button("a")}`);
  expect(await focused(page)).toBe("a");
  await walk(page, "Shift+Tab", ["video", "a"]);
});

test("what the browser skips at either end does not open the trap", async ({ page }) => {
  await openWith(
    page,
    `<input type="hidden"><div inert>${button("i1")}</div>${button("v1", 'style="visibility:hidden"')}
     ${button("a")}${button("b")}${button("roving", 'tabindex="-1"')}
     <a href="#x" tabindex="-1" id="skipped">link</a>${button("off", 'disabled tabindex="0"')}
     <div inert>${button("i2")}</div>${button("v2", 'style="visibility:hidden"')}<input type="hidden">`,
  );
  expect(await focused(page)).toBe("a");
  await walk(page, "Tab", ["b", "a"]);
  await walk(page, "Shift+Tab", ["b", "a"]);
  // Focus put there by a click or a script, past the last stop.
  await page.locator("#roving").focus();
  await walk(page, "Tab", ["a"]);
  await page.locator("#roving").focus();
  await walk(page, "Shift+Tab", ["b"]);
});

test("a radio group at the end is one stop, on its checked button", async ({ page }) => {
  await openWith(page, `${button("a")}${radio("r1", "checked")}${radio("r2")}`);
  await walk(page, "Tab", ["r1", "a"]);
  await walk(page, "Shift+Tab", ["r1", "a"]);
});

test("a radio group at the start is one stop, on its checked button", async ({ page }) => {
  await openWith(page, `${radio("r1")}${radio("r2", "checked")}${button("a")}`);
  // Initial focus is the first control in the document, checked or not.
  expect(await focused(page)).toBe("r1");
  // From the unchecked one the browser itself goes on to the checked one.
  await walk(page, "Tab", ["r2", "a", "r2"]);
  await walk(page, "Shift+Tab", ["a", "r2"]);
});

test("an unchecked radio beyond the last stop does not open the trap", async ({ page }) => {
  await openWith(page, `${button("a")}${radio("r1", "checked")}${radio("r2")}`);
  await page.locator("#r2").focus();
  await walk(page, "Tab", ["a"]);
  await page.locator("#r2").focus();
  await walk(page, "Shift+Tab", ["r1"]);
});

test("an unchecked radio group is one stop, entered from the near side", async ({ page }) => {
  await openWith(page, `${button("a")}${radio("r1")}${radio("r2")}`);
  await walk(page, "Tab", ["r1", "a"]);
  await walk(page, "Shift+Tab", ["r2", "a"]);
});
