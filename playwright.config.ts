import { defineConfig, devices } from "@playwright/test";

// Default 5174. Set FYNNS_E2E_PORT to run against a sandbox of your own when
// 5174 may already belong to another checkout (`reuseExistingServer` would
// silently test that code). examples/sandbox/vite.config.ts reads the same var.
const PORT = Number(process.env.FYNNS_E2E_PORT) || 5174;
// Prefer `localhost` over `127.0.0.1` — on Windows Vite may bind only one of
// the twin hosts (same issue documented in examples/sandbox/vite.config.ts).
const baseURL = `http://localhost:${PORT}`;

const MOBILE_SPECS = /e2e[\\/]mobile[\\/]/;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Shared sandbox on one port — one worker so treaty navigations / BusyScrim /
  // Dialog state cannot stomp sibling workers' layout measurements.
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    ...devices["Desktop Chrome"],
    colorScheme: "dark",
    locale: "en-US",
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: MOBILE_SPECS },
    {
      // Phone specs: a touch viewport, so `(hover: none)` and real touches apply.
      name: "mobile",
      testMatch: MOBILE_SPECS,
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
        colorScheme: "light",
      },
    },
  ],
  webServer: {
    command: "npm run sandbox",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
