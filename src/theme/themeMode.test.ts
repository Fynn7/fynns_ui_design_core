import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyFynnsThemeMode,
  getFynnsThemeMode,
  restoreFynnsThemeMode,
} from "./themeMode";

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute("data-fynns-theme");
  localStorage.clear();
});

describe("theme mode persistence", () => {
  it("restores the persisted mode", () => {
    applyFynnsThemeMode("light");
    document.documentElement.removeAttribute("data-fynns-theme");
    expect(restoreFynnsThemeMode()).toBe("light");
    expect(getFynnsThemeMode()).toBe("light");
  });

  it("does not persist when asked not to", () => {
    applyFynnsThemeMode("light", { persist: false });
    expect(restoreFynnsThemeMode()).toBe("dark");
  });

  const denied = () => {
    throw new DOMException("denied", "SecurityError");
  };
  it.each([
    ["is null (WebView without DOM storage)", null],
    ["throws on use", { getItem: denied, setItem: denied }],
  ])("still applies modes when storage %s", (_name, storage) => {
    vi.stubGlobal("localStorage", storage);
    expect(() => applyFynnsThemeMode("light")).not.toThrow();
    expect(getFynnsThemeMode()).toBe("light");
    expect(restoreFynnsThemeMode()).toBe("dark");
    expect(getFynnsThemeMode()).toBe("dark");
  });

  it("still applies modes when reading the storage property throws", () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get: denied });
    try {
      expect(() => applyFynnsThemeMode("light")).not.toThrow();
      expect(getFynnsThemeMode()).toBe("light");
      expect(restoreFynnsThemeMode()).toBe("dark");
    } finally {
      if (original) Object.defineProperty(globalThis, "localStorage", original);
    }
  });
});
