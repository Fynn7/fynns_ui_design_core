#!/usr/bin/env node
/**
 * A production build must lay the List and Timeline demos out as the dev server
 * does. Bundlers rename and drop function names, so anything that decides
 * layout from a name shows up here and nowhere else.
 *
 * Builds the sandbox into a temporary directory, serves it next to a dev
 * server, and compares every element of `#list` and `#timeline`: tag, classes,
 * rounded size and corner radius.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { createServer, preview } from "vite";

const started = Date.now();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const configFile = path.join(root, "examples/sandbox/vite.config.ts");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "fynns-prod-parity-"));
const outDir = path.join(temp, "dist");
const DEMOS = [
  ["list", "List"],
  ["timeline", "Timeline"],
];

const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

/** Collect until two reads in a row agree, so running transitions do not count. */
async function settledElements(page, selector) {
  let previous = "";
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await page.waitForTimeout(400);
    const lines = await page.locator(selector).evaluate((demo) =>
      [demo, ...demo.querySelectorAll("*")]
        // Path data inside an icon is not layout.
        .filter((el) => !(el instanceof SVGElement) || el instanceof SVGSVGElement)
        .map((el) => {
          const box = el.getBoundingClientRect();
          const size = `${Math.round(box.width)}x${Math.round(box.height)}`;
          const radius = getComputedStyle(el).borderRadius;
          // The sandbox outlines the demo it just jumped to for a moment; that
          // is on or off depending on timing and changes no size.
          const classes = [...el.classList].filter((name) => name !== "sandbox-globals-demo--flash");
          return `${el.tagName.toLowerCase()} [${classes.join(" ")}] ${size} radius ${radius}`;
        }),
    );
    const current = lines.join("\n");
    if (current === previous) return lines;
    previous = current;
  }
  throw new Error(`${selector} never stopped changing`);
}

async function readDemos(browser, url) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    colorScheme: "dark",
    locale: "en-US",
    reducedMotion: "reduce",
  });
  await page.addInitScript("Math.random = () => 0.42;");
  await page.goto(url, { waitUntil: "load" });
  await page.getByRole("button", { name: "Components", exact: true }).click();
  const demos = {};
  for (const [id, name] of DEMOS) {
    const search = page.getByRole("searchbox", { name: "Search components" });
    await search.click();
    await search.fill(name);
    await page.locator(`#globals-search-result-${id}`).click();
    await page.locator(`#globals-demo-${id}`).waitFor();
    await page.evaluate(() => document.fonts.ready);
    demos[id] = await settledElements(page, `#globals-demo-${id}`);
  }
  await page.close();
  return demos;
}

/** Lines of `from` that `other` does not have, counting repeats. */
function missing(from, other) {
  const left = new Map();
  for (const line of other) left.set(line, (left.get(line) ?? 0) + 1);
  return from.filter((line) => {
    const count = left.get(line) ?? 0;
    left.set(line, count - 1);
    return count <= 0;
  });
}

let dev;
let prod;
let browser;
let failed = false;
try {
  // A child process: a build in this one would leave NODE_ENV=production behind
  // and the "dev" server below would not be a dev server.
  execFileSync(
    process.execPath,
    [path.join(root, "node_modules/vite/bin/vite.js"), "build", "--config", configFile, "--outDir", outDir, "--logLevel", "error"],
    { cwd: root, stdio: ["ignore", "ignore", "inherit"] },
  );
  const shared = { configFile, logLevel: "error", cacheDir: path.join(temp, "cache") };
  dev = await createServer({ ...shared, server: { host: "127.0.0.1", port: await freePort() } });
  await dev.listen();
  const prodPort = await freePort();
  prod = await preview({ ...shared, build: { outDir }, preview: { host: "127.0.0.1", port: prodPort, strictPort: true } });
  browser = await chromium.launch();
  const expected = await readDemos(browser, `http://127.0.0.1:${dev.config.server.port}/`);
  const actual = await readDemos(browser, `http://127.0.0.1:${prodPort}/`);
  for (const [id] of DEMOS) {
    if (expected[id].length < 50) throw new Error(`#${id}: only ${expected[id].length} elements, is the demo there?`);
    const same = expected[id].join("\n") === actual[id].join("\n");
    console.log(`check:prod-parity: #${id} ${expected[id].length} elements ${same ? "match" : "DIFFER"}`);
    if (same) continue;
    failed = true;
    for (const [label, lines] of [
      ["only in dev", missing(expected[id], actual[id])],
      ["only in the production build", missing(actual[id], expected[id])],
    ]) {
      console.error(`  ${lines.length} ${label}${lines.length ? ":" : ""}`);
      for (const line of lines.slice(0, 10)) console.error(`    ${line}`);
    }
  }
} finally {
  await browser?.close();
  await dev?.close();
  await prod?.close();
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log(`check:prod-parity: ${failed ? "FAILED" : "ok"} in ${((Date.now() - started) / 1000).toFixed(0)}s`);
process.exit(failed ? 1 : 0);
