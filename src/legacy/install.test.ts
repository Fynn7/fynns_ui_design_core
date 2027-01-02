import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const entry = async () => {
  vi.resetModules();
  return import("./index");
};

describe("installLegacySupport", () => {
  beforeEach(() => {
    vi.stubGlobal("CSS", { supports: () => true });
    Object.defineProperty(HTMLElement.prototype, "inert", { value: false, configurable: true, writable: true });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete (HTMLElement.prototype as { inert?: boolean }).inert;
    document.head.innerHTML = "";
    document.body.innerHTML = "";
  });

  it("does nothing on an engine that needs nothing", async () => {
    const { installLegacySupport } = await entry();
    const support = await installLegacySupport();
    expect(support.active).toBe(false);
    expect(document.head.childElementCount).toBe(0);
  });

  it("does nothing without a browser", async () => {
    vi.stubGlobal("CSS", undefined);
    const { installLegacySupport } = await entry();
    expect((await installLegacySupport({ force: true })).active).toBe(false);
  });

  it("installs once, and uninstall undoes it", async () => {
    const { installLegacySupport } = await entry();
    const first = installLegacySupport({ force: true });
    expect(installLegacySupport()).toBe(first);
    const support = await first;
    expect(support.active).toBe(true);
    expect(document.head.childElementCount).toBeGreaterThan(0);
    support.uninstall();
    expect(document.head.childElementCount).toBe(0);
    expect(installLegacySupport({ force: true })).not.toBe(first);
    (await installLegacySupport()).uninstall();
  });
});
