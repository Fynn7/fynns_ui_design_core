/** Reading the full-screen ImageViewer, for the phone and desktop specs. */
import { expect, type Page } from "@playwright/test";
import { dialogEntered, openDemo, openLab, settled } from "./mobile";

export const viewer = (page: Page) => page.locator(".fynns-image-viewer--fullscreen");
export const counter = (page: Page) => viewer(page).locator(".fynns-image-viewer-counter");
export const chrome = (page: Page) => viewer(page).locator(".fynns-image-viewer-full");

/** Where the current picture is painted (`object-fit: contain` inside its box). */
export function picture(page: Page) {
  return page.evaluate(() => {
    const img = document.querySelector<HTMLImageElement>("[data-viewer-active] img")!;
    const box = img.getBoundingClientRect();
    const k = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
    const width = img.naturalWidth * k;
    const height = img.naturalHeight * k;
    return {
      left: box.left + (box.width - width) / 2,
      top: box.top + (box.height - height) / 2,
      width,
      height,
    };
  });
}

export type Picture = Awaited<ReturnType<typeof picture>>;

/** Where the picture point under `(x, y)` in `before` is in `after`. */
export function carried(before: Picture, after: Picture, x: number, y: number) {
  return {
    x: after.left + ((x - before.left) / before.width) * after.width,
    y: after.top + ((y - before.top) / before.height) * after.height,
  };
}

export async function loaded(page: Page) {
  await expect(page.locator("[data-viewer-active]")).toHaveAttribute("data-status", "loaded");
}

export const fileRow = (page: Page, index = 0) =>
  page.locator(".sandbox-mobile .fynns-list").getByRole("button").nth(index);

/** Open one of the demo's A4 pages from the files list. */
export async function openPage(page: Page, query = "", index = 0) {
  await openDemo(page, `&tab=files${query}`);
  await fileRow(page, index).click();
  await dialogEntered(page);
  await loaded(page);
  await settled(page);
}

export type Fixture = {
  /** `[width, height]` of generated pictures, or a URL. */
  images: ([number, number] | string)[];
  index?: number;
  /** The owner ignores page requests, or takes them this much later. */
  owner?: "refuses" | number;
  /** Re-render the owner with a new `images` array every few frames. */
  churn?: boolean;
  insideDialog?: boolean;
  strict?: boolean;
  /** Caption of every picture. */
  caption?: string;
  /** One caption each, instead. */
  captions?: string[];
  /** A link inside every caption. */
  captionLink?: boolean;
  /** Mount only the trigger; the spec opens the viewer. */
  closed?: boolean;
};

/**
 * Mount a viewer behind a trigger button in the lab, and open it. Every page
 * request is recorded in `window.requested`.
 */
export async function openFixture(page: Page, fixture: Fixture, query = "") {
  await openLab(page, query);
  await page.evaluate((setup) => {
    const { h, useState, ui, StrictMode } = window.fynnsLab;
    const requested: number[] = [];
    Object.assign(window, { requested });
    const source = (item: [number, number] | string, at: number) => {
      if (typeof item === "string") return item;
      const [width, height] = item;
      const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
        `<rect width="100%" height="100%" fill="white"/>` +
        `<path d="M0 0L${width} ${height}M${width} 0L0 ${height}" stroke="black" stroke-width="2"/>` +
        `<text x="8" y="24" font-size="20">${at + 1}</text></svg>`;
      return `data:image/svg+xml,${encodeURIComponent(svg)}`;
    };
    let tick: (next: number) => void = () => undefined;
    function Owner() {
      const [open, setOpen] = useState(false);
      const [index, setIndex] = useState(setup.index ?? 0);
      const [render, setRender] = useState(0);
      tick = setRender;
      // The owner changing its mind, for specs that need it mid gesture.
      Object.assign(window, {
        control: (patch: { open?: boolean; index?: number }) => {
          if (patch.open !== undefined) setOpen(patch.open);
          if (patch.index !== undefined) setIndex(patch.index);
        },
      });
      const viewer = h(ui.ImageViewer, {
        layout: "fullscreen",
        open,
        onOpenChange: setOpen,
        index,
        onIndexChange: (next: number) => {
          requested.push(next);
          if (setup.owner === "refuses") return;
          if (setup.owner) window.setTimeout(() => setIndex(next), setup.owner);
          else setIndex(next);
        },
        images: setup.images.map((item, at) => ({
          src: source(item, at),
          alt: `Picture ${at + 1}`,
          caption: setup.captionLink
            ? h("span", null, "Read ", h("a", { href: "#more" }, "the packing list"))
            : (setup.captions?.[at] ?? setup.caption ?? `Caption ${at + 1}`),
        })),
      });
      const trigger = h(ui.Button, { onClick: () => setOpen(true) }, "Show pictures");
      const content = h("div", { "data-render": render }, trigger, viewer);
      return setup.insideDialog
        ? h(
            ui.Dialog,
            { open: true, onOpenChange: () => undefined, title: "Outer", children: content },
          )
        : content;
    }
    window.fynnsLab.mount(setup.strict ? h(StrictMode, null, h(Owner)) : h(Owner));
    if (setup.churn) {
      let n = 0;
      window.setInterval(() => tick(++n), 40);
    }
  }, fixture);
  if (fixture.closed) return;
  await page.getByRole("button", { name: "Show pictures" }).click();
  await expect(page.locator(".fynns-image-viewer--fullscreen[data-state=open]")).toHaveCount(1);
  await settled(page);
}

/** Change the fixture owner's state from outside the viewer. */
export const control = (page: Page, patch: { open?: boolean; index?: number }) =>
  page.evaluate(
    (next) => (window as unknown as { control: (patch: object) => void }).control(next),
    patch,
  );

export const requested = (page: Page) =>
  page.evaluate(() => (window as unknown as { requested: number[] }).requested);
