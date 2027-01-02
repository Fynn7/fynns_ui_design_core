#!/usr/bin/env node
/**
 * The phone demo on real old kernels, built for Chromium 99 and compared with
 * the Chromium that Playwright ships. Not part of `npm run check`: it needs the
 * old browsers, which are not in the repository and are not downloaded here.
 *
 *   FYNNS_OLD_CHROMIUM=<chrome> npm run test:legacy [-- --out <dir>]
 *
 * `FYNNS_LEGACY_CHROMIUM_99` and `_114` name one build each, to run both at
 * once. With none set it fails: nothing was tested.
 *
 * Old browsers have known security holes: they only ever see the local build,
 * with a fresh profile and no name resolution for anything else.
 */
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TARGET = "chrome99";

const kernels = [
  process.env.FYNNS_OLD_CHROMIUM,
  process.env.FYNNS_LEGACY_CHROMIUM_99,
  process.env.FYNNS_LEGACY_CHROMIUM_114,
].filter(Boolean);

if (kernels.length === 0) {
  console.error(
    "test:legacy: set FYNNS_OLD_CHROMIUM (or FYNNS_LEGACY_CHROMIUM_99 / _114) to an old " +
      "browser executable. Nothing was tested.",
  );
  process.exit(1);
}

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "fynns-legacy-"));
const outArg = process.argv.indexOf("--out");
const out = path.resolve(outArg > 0 ? process.argv[outArg + 1] : path.join(temp, "shots"));

const { chromium } = await import("@playwright/test");
const { build, preview } = await import("vite");

const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

const launch = (executablePath) =>
  chromium.launch({
    executablePath,
    args: [
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
      "--disable-background-networking",
      "--disable-component-update",
    ],
  });

/* -------------------------------------------------------------- reading -- */

const TABS = ["status", "list", "files", "overlays"];
const SCENES = TABS.flatMap((tab) =>
  [390, 360].flatMap((width) =>
    ["light", "dark"].flatMap((theme) =>
      ["default", "xlarge"].map((size) => ({ tab, width, theme, size })),
    ),
  ),
);
const sceneName = ({ surface, tab, width, theme, size }) =>
  `${surface ?? tab}-${width}-${theme}-${size}`;

/**
 * Differences that follow from the documented limits, not from a defect.
 * `at` matches "tag.classes" of the element.
 */
const EXPECTED = [];

/**
 * Wait until nothing moves. Under reduced motion every property still changes
 * over 1ms, so a theme or text size set after mount reaches a deep element one
 * level per frame: one round of `getAnimations()` is not enough.
 */
const settle = (page) =>
  page.evaluate(async () => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    await document.fonts.ready;
    for (let quiet = 0, round = 0; quiet < 3 && round < 200; round += 1) {
      await frame();
      const running = document
        .getAnimations()
        .filter((a) => a.playState !== "finished" && a.effect?.getTiming().iterations !== Infinity);
      quiet = running.length ? 0 : quiet + 1;
      await Promise.all(running.map((a) => a.finished.catch(() => undefined)));
    }
  });

async function open(browser, base, { width = 390, theme = "light", size = "default", tab = "status", extra = "" }) {
  const page = await browser.newPage({
    viewport: { width, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    colorScheme: theme,
    reducedMotion: "reduce",
    locale: "zh-CN",
  });
  page.problems = [];
  page.on("pageerror", (error) => page.problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" || /legacy/.test(message.text())) page.problems.push(message.text());
  });
  await page.addInitScript("Math.random = () => 0.42;");
  await page.goto(`${base}/?demo=mobile&tab=${tab}&theme=${theme}&size=${size}${extra}`);
  await page.locator(".sandbox-mobile").waitFor({ timeout: 60_000 });
  await settle(page);
  return page;
}

/** Every box with what a reader sees of it. */
const read = (page) =>
  page.evaluate(() => {
    const boxes = [];
    for (const element of document.body.querySelectorAll("*")) {
      if (element.closest(".fynns-scroll-overlay-portal, script, style")) continue;
      if (element instanceof SVGElement && !(element instanceof SVGSVGElement)) continue;
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const rect = element.getBoundingClientRect();
      const text = [...element.childNodes]
        .filter((node) => node.nodeType === 3)
        .map((node) => node.textContent.trim())
        .join("");
      boxes.push({
        at: `${element.tagName.toLowerCase()}.${[...element.classList].join(".")}`,
        rect: [rect.x, rect.y, rect.width, rect.height].map((v) => Math.round(v * 10) / 10),
        color: style.color,
        background: style.backgroundColor,
        border: parseFloat(style.borderTopWidth) ? style.borderTopColor : "",
        opacity: style.opacity,
        text: text.slice(0, 30),
        clipped:
          !!text && style.overflowX !== "visible" && element.scrollWidth > element.clientWidth + 1,
      });
    }
    return boxes;
  });

function channels(color) {
  if (!color) return null;
  const numbers = color.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number);
  const [r, g, b, a = 1] = numbers;
  const scale = color.startsWith("color(") ? 255 : 1;
  return [r * scale, g * scale, b * scale, a];
}

function sameColor(a, b) {
  const x = channels(a);
  const y = channels(b);
  if (!x || !y) return x === y;
  if (x[3] === 0 && y[3] === 0) return true;
  return x.every((value, i) => Math.abs(value - y[i]) <= (i === 3 ? 3 / 255 : 3));
}

function compare(modern, old) {
  const differences = [];
  if (modern.length !== old.length) {
    differences.push({ kind: "structure", at: "page", was: modern.length, is: old.length });
  }
  for (let i = 0; i < Math.min(modern.length, old.length); i += 1) {
    const a = modern[i];
    const b = old[i];
    if (a.at !== b.at) {
      differences.push({ kind: "structure", at: a.at, was: a.at, is: b.at });
      break;
    }
    const add = (kind, was, is) => differences.push({ kind, at: a.at, text: a.text, was, is });
    if (a.rect.some((value, j) => Math.abs(value - b.rect[j]) > 2)) add("rect", a.rect, b.rect);
    for (const key of ["color", "background", "border"]) {
      // Text colour only shows where there is text or an icon.
      if (key === "color" && !a.text && !a.at.startsWith("svg.")) continue;
      if (!sameColor(a[key], b[key])) add(key, a[key], b[key]);
    }
    if (a.opacity !== b.opacity) add("opacity", a.opacity, b.opacity);
    if (a.clipped !== b.clipped) add("clipped", a.clipped, b.clipped);
  }
  return differences.filter(
    (difference) =>
      !EXPECTED.some((known) => known.kind === difference.kind && known.at.test(difference.at)),
  );
}

/* --------------------------------------------------------------- acting -- */

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

const box = async (locator) => {
  const found = await locator.boundingBox();
  expect(found, "element has no box");
  return found;
};

/** Real touch through the browser's input pipeline. */
async function fingers(page) {
  const session = await page.context().newCDPSession(page);
  const send = (type, points) =>
    session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map((point, id) => ({ ...point, id })),
    });
  const glide = async (from, to, steps = 8, { rest = false } = {}) => {
    await send("touchStart", [from[0]]);
    if (from.length > 1) await send("touchStart", from);
    for (let i = 1; i <= steps; i += 1) {
      await page.waitForTimeout(25);
      await send(
        "touchMove",
        from.map((p, k) => ({
          x: p.x + ((to[k].x - p.x) * i) / steps,
          y: p.y + ((to[k].y - p.y) * i) / steps,
        })),
      );
    }
    // Come to rest first: after a synthetic flick the engine takes the next tap
    // to stop a fling, and no click follows it.
    for (let i = 0; rest && i < 5; i += 1) {
      await page.waitForTimeout(100);
      await send(
        "touchMove",
        to.map((p) => ({ x: p.x, y: p.y - (i % 2) })),
      );
    }
    await send("touchEnd", []);
  };
  const tap = async (at) => {
    await send("touchStart", [at]);
    await page.waitForTimeout(30);
    await send("touchEnd", []);
  };
  return { glide, tap };
}

const pictureWidth = (page) =>
  page.evaluate(() => {
    const img = document.querySelector("[data-viewer-active] img");
    const rect = img.getBoundingClientRect();
    return (
      img.naturalWidth * Math.min(rect.width / img.naturalWidth, rect.height / img.naturalHeight)
    );
  });

const solid = (page, selector) =>
  page.locator(selector).first().evaluate((el) => {
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const alpha = Number(style.backgroundColor.match(/[\d.]+/g)?.[3] ?? 1);
    return {
      alpha,
      inside: rect.left >= -1 && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1,
      width: rect.width,
      height: rect.height,
    };
  });

const OVERLAYS = {
  sheet: "内容高度",
  half: "半屏",
  fullscreen: "全屏对话框",
  dialog: "带按钮的对话框",
  confirm: "确认对话框",
  drawer: "抽屉导航",
  snackbar: "显示提示条",
};

const openOverlay = async (page, label) => {
  await page.getByRole("button", { name: label, exact: true }).tap();
  await page.waitForTimeout(150);
  await settle(page);
};

const closed = async (page, selector = ".fynns-dialog-overlay") => {
  await page.locator(selector).waitFor({ state: "detached", timeout: 5_000 });
};

/** What opens on top of a tab, compared like the tabs themselves. */
const SURFACES = {
  ...Object.fromEntries(
    Object.entries(OVERLAYS).map(([surface, label]) => [
      surface,
      { tab: "overlays", act: (page) => openOverlay(page, label) },
    ]),
  ),
  menu: {
    tab: "overlays",
    act: async (page) => {
      await page.locator(".sandbox-mobile .fynns-splitbtn-menu-trigger").tap();
      await page.locator("[role=menu]").waitFor();
    },
  },
  viewer: {
    tab: "files",
    act: async (page) => {
      await page.locator(".sandbox-mobile .fynns-list").getByRole("button").first().tap();
      await page.locator("[data-viewer-active][data-status=loaded]").waitFor();
      // The pressed wash of the tapped row outlives the tap by a moment.
      await page.waitForTimeout(500);
    },
  },
};

const ALL_SCENES = [
  ...SCENES,
  ...Object.entries(SURFACES).flatMap(([surface, { tab, act }]) =>
    [
      [390, "light", "default"],
      [390, "dark", "default"],
      [360, "light", "xlarge"],
    ].map(([width, theme, size]) => ({ surface, tab, act, width, theme, size })),
  ),
];

async function openScene(browser, base, scene) {
  const page = await open(browser, base, scene);
  if (scene.act) {
    await scene.act(page);
    await settle(page);
  }
  return page;
}

const INTERACTIONS = {
  "bottom bar switches the four tabs": async (page) => {
    const items = page.locator(".sandbox-mobile > .fynns-nav-bar button");
    const marks = [".fynns-timeline", ".fynns-list", ".fynns-list", ".sandbox-mobile-heading"];
    for (const index of [1, 2, 3, 0]) {
      await items.nth(index).tap();
      await settle(page);
      expect((await items.nth(index).getAttribute("aria-current")) === "page", `tab ${index} not current`);
      expect(await page.locator(marks[index]).first().isVisible(), `tab ${index} content missing`);
    }
  },
  "list row selects and its buttons act": async (page) => {
    await page.locator(".sandbox-mobile > .fynns-nav-bar button").nth(1).tap();
    const rows = page.locator(".sandbox-mobile .fynns-list-item--interactive");
    await rows.nth(1).tap();
    await settle(page);
    const selected = await rows
      .nth(1)
      .evaluate((el) => !!el.closest("li, .fynns-list-item")?.matches("[data-fynns-selected], .fynns-list-item--selected"));
    expect(selected, "row not selected");
  },
  "image viewer: pinch, double tap, swipe, Escape": async (page) => {
    await page.locator(".sandbox-mobile > .fynns-nav-bar button").nth(2).tap();
    await page.locator(".sandbox-mobile .fynns-list").getByRole("button").first().tap();
    await page.locator("[data-viewer-active][data-status=loaded]").waitFor();
    await settle(page);
    const view = await solid(page, ".fynns-image-viewer--fullscreen");
    expect(view.width === 390 && view.height === 844, `viewer is ${view.width}×${view.height}`);
    const touch = await fingers(page);
    const fitted = await pictureWidth(page);
    await touch.glide(
      [{ x: 170, y: 380 }, { x: 230, y: 420 }],
      [{ x: 100, y: 330 }, { x: 320, y: 470 }],
    );
    await settle(page);
    const pinched = await pictureWidth(page);
    expect(pinched > fitted * 1.5, `pinch: ${fitted} → ${pinched}`);
    for (let i = 0; i < 2; i += 1) {
      await touch.tap({ x: 195, y: 420 });
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(400);
    await settle(page);
    expect(Math.abs((await pictureWidth(page)) - fitted) < 2, "double tap did not return to the whole picture");
    await touch.glide([{ x: 330, y: 420 }], [{ x: 60, y: 420 }]);
    await page.waitForTimeout(500);
    await settle(page);
    const counter = await page.locator(".fynns-image-viewer-counter").textContent();
    expect(/^2\s*\/\s*3$/.test(counter.trim()), `after the swipe the counter says ${counter}`);
    await page.keyboard.press("Escape");
    await closed(page);
  },
  "bottom sheet drags shut and Escape closes dialogs": async (page) => {
    await page.locator(".sandbox-mobile > .fynns-nav-bar button").nth(3).tap();
    await openOverlay(page, OVERLAYS.half);
    const panel = await solid(page, ".fynns-dialog-panel--sheet");
    expect(panel.alpha > 0.9 && panel.inside, `half sheet: ${JSON.stringify(panel)}`);
    const handle = await box(page.locator(".fynns-sheet-handle"));
    const from = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
    const drag = await fingers(page);
    await drag.glide([from], [{ x: from.x, y: from.y + 300 }], 12, { rest: true });
    await closed(page);
    for (const name of ["sheet", "fullscreen", "dialog", "confirm"]) {
      await openOverlay(page, OVERLAYS[name]);
      const shown = await solid(page, ".fynns-dialog-overlay [role=dialog], .fynns-dialog-overlay [role=alertdialog]");
      expect(shown.alpha > 0.9 && shown.inside, `${name}: ${JSON.stringify(shown)}`);
      await page.keyboard.press("Escape");
      await closed(page);
    }
  },
  "drawer closes on a choice and on the scrim; snackbar shows": async (page) => {
    await page.locator(".sandbox-mobile > .fynns-nav-bar button").nth(3).tap();
    await openOverlay(page, OVERLAYS.drawer);
    await page.locator(".fynns-dialog-overlay .fynns-nav-drawer-item").nth(1).tap();
    await closed(page);
    await openOverlay(page, OVERLAYS.drawer);
    await page.mouse.click(370, 400);
    await closed(page);
    await openOverlay(page, OVERLAYS.snackbar);
    const bar = await solid(page, ".fynns-snackbar");
    expect(bar.alpha > 0.9 && bar.inside, `snackbar: ${JSON.stringify(bar)}`);
  },
  "Tab passes by inert content in both directions": async (page) => {
    await page.evaluate(() => {
      const inert = "<div inert><button>inert</button></div>";
      const radio = (id, more) => `<input type="radio" name="probe" id="${id}" ${more}>`;
      const host = document.createElement("div");
      host.innerHTML =
        `<button id="first">first</button>${inert}<fieldset disabled><button>off</button></fieldset>` +
        `<input id="name">${inert}<details><summary id="summary">more</summary><a href="#">closed</a></details>` +
        `${inert}<div id="editable" contenteditable>text</div>${inert}` +
        `${radio("one", "")}${radio("two", "checked")}${inert}<button id="last">last</button>`;
      document.body.prepend(host);
      document.querySelector("#first").focus();
    });
    const walk = async (key) => {
      const seen = [];
      for (let i = 0; i < 5; i += 1) {
        await page.keyboard.press(key);
        seen.push(await page.evaluate(() => document.activeElement.id));
      }
      return seen.join(" ");
    };
    const forward = await walk("Tab");
    expect(forward === "name summary editable two last", `Tab went: ${forward}`);
    const back = await walk("Shift+Tab");
    expect(back === "two editable summary name first", `Shift+Tab went: ${back}`);
  },
};

/* ------------------------------------------------------------- measuring -- */

const BUDGET_MS = 8;

/** One full recompute of the `:has()` marks, at a sixth of the speed. */
async function recomputeCost(browser, base) {
  const results = [];
  for (const tab of TABS) {
    const page = await open(browser, base, { tab });
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setCPUThrottlingRate", { rate: 6 });
    const times = await page.evaluate(async () => {
      const found = [];
      for (let i = 0; i < 31; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 20));
        const start = performance.now();
        // Any class change makes the runtime recompute, in a microtask.
        document.body.classList.toggle("fynns-cost-probe");
        await null;
        found.push(performance.now() - start);
      }
      return found.sort((a, b) => a - b);
    });
    const marks = await page.locator("[data-fynns-has]").count();
    const over = times.filter((time) => time > BUDGET_MS).length;
    results.push({ tab, elements: await page.locator("*").count(), marks, median: times[15], worst: times[30], over });
    await page.close();
  }
  return results;
}

/* ------------------------------------------------------------------ run -- */

let server;
let failures = 0;
const report = { scenes: ALL_SCENES.length, kernels: {} };
try {
  const dist = path.join(temp, "dist");
  const shared = {
    configFile: path.join(root, "examples/sandbox/vite.config.ts"),
    logLevel: "error",
    cacheDir: path.join(temp, "cache"),
  };
  console.log(`building the sandbox for ${TARGET}…`);
  await build({ ...shared, build: { outDir: dist, target: TARGET, cssTarget: TARGET, emptyOutDir: true } });
  const port = await freePort();
  server = await preview({ ...shared, build: { outDir: dist }, preview: { host: "127.0.0.1", port, strictPort: true } });
  const base = `http://127.0.0.1:${port}`;

  const reference = new Map();
  fs.mkdirSync(path.join(out, "now"), { recursive: true });
  const modern = await launch(undefined);
  report.modern = modern.version();
  for (const scene of ALL_SCENES) {
    const page = await openScene(modern, base, scene);
    reference.set(sceneName(scene), await read(page));
    await page.screenshot({ path: path.join(out, "now", `${sceneName(scene)}.png`) });
    await page.close();
  }
  await modern.close();

  // One old browser at a time.
  for (const executablePath of kernels) {
    const browser = await launch(executablePath);
    const name = `m${browser.version().split(".")[0]}`;
    const result = (report.kernels[name] = { version: browser.version(), scenes: {}, interactions: {} });
    console.log(`\n${name}: Chromium ${result.version}`);
    fs.mkdirSync(path.join(out, name), { recursive: true });

    for (const scene of ALL_SCENES) {
      const page = await openScene(browser, base, scene);
      const scenario = sceneName(scene);
      const differences = compare(reference.get(scenario), await read(page));
      await page.screenshot({ path: path.join(out, name, `${scenario}.png`) });
      if (differences.length || page.problems.length) {
        result.scenes[scenario] = { differences, errors: page.problems };
        failures += 1;
        console.log(`  ✗ ${scenario}: ${differences.length} differences, ${page.problems.length} errors`);
      }
      await page.close();
    }
    const matching = ALL_SCENES.length - Object.keys(result.scenes).length;
    console.log(`  ${matching}/${ALL_SCENES.length} scenes match`);

    for (const [action, run] of Object.entries(INTERACTIONS)) {
      const page = await open(browser, base, {});
      try {
        await run(page);
        expect(page.problems.length === 0, page.problems.join("; "));
        result.interactions[action] = "ok";
        console.log(`  ✓ ${action}`);
      } catch (error) {
        failures += 1;
        result.interactions[action] = error.message.split("\n")[0];
        console.log(`  ✗ ${action}: ${result.interactions[action]}`);
        await page.screenshot({ path: path.join(out, name, `failed-${Object.keys(result.interactions).length}.png`) });
      }
      await page.close();
    }

    result.recompute = await recomputeCost(browser, base);
    for (const { tab, elements, marks, median, worst, over } of result.recompute) {
      console.log(
        marks
          ? `  recompute ${tab} (${elements} elements, CPU ÷6): median ${median.toFixed(1)} ms, worst ${worst.toFixed(1)} ms, ${over}/31 over ${BUDGET_MS} ms`
          : `  recompute ${tab}: this engine has :has(), nothing to compute`,
      );
    }

    // What the same build looks like without the support.
    if (result.recompute.some(({ marks }) => marks)) {
      fs.mkdirSync(path.join(out, `${name}-without`), { recursive: true });
      for (const tab of TABS) {
        for (const theme of ["light", "dark"]) {
          const page = await open(browser, base, { tab, theme, extra: "&legacy=off" });
          await page.screenshot({ path: path.join(out, `${name}-without`, `${tab}-390-${theme}.png`) });
          await page.close();
        }
      }
    }
    await browser.close();
  }
  fs.writeFileSync(path.join(out, "report.json"), JSON.stringify(report, null, 2));
  console.log(`\nscreenshots and report.json: ${out}`);
} finally {
  await server?.close();
  // Keep the screenshots when they went to the temporary directory.
  for (const name of out.startsWith(temp) ? ["dist", "cache"] : ["."]) {
    fs.rmSync(path.join(temp, name), { recursive: true, force: true });
  }
}
console.log(`test:legacy ${failures ? `FAILED (${failures})` : "ok"}`);
process.exit(failures ? 1 : 0);
