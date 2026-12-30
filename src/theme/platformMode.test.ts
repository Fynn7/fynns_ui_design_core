import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyFynnsPlatform,
  applyFynnsTextSize,
  getFynnsPlatform,
  getFynnsTextSize,
} from "./platformMode";

const html = document.documentElement;

afterEach(() => {
  vi.unstubAllGlobals();
  html.removeAttribute("data-fynns-platform");
  html.removeAttribute("data-fynns-text-size");
});

describe("platform and text-size switches", () => {
  it("are off until applied", () => {
    expect(getFynnsPlatform()).toBe("default");
    expect(getFynnsTextSize()).toBe("default");
  });

  it("set and remove the platform attribute on <html>", () => {
    applyFynnsPlatform("mobile");
    expect(html.getAttribute("data-fynns-platform")).toBe("mobile");
    expect(getFynnsPlatform()).toBe("mobile");
    applyFynnsPlatform("default");
    expect(html.hasAttribute("data-fynns-platform")).toBe(false);
    expect(getFynnsPlatform()).toBe("default");
  });

  it.each(["large", "xlarge"] as const)("round-trips text size %s", (size) => {
    applyFynnsTextSize(size);
    expect(html.getAttribute("data-fynns-text-size")).toBe(size);
    expect(getFynnsTextSize()).toBe(size);
    applyFynnsTextSize("default");
    expect(html.hasAttribute("data-fynns-text-size")).toBe(false);
  });

  it("writes to the given root only", () => {
    const root = document.createElement("div");
    applyFynnsPlatform("mobile", { root });
    applyFynnsTextSize("large", { root });
    expect(getFynnsPlatform(root)).toBe("mobile");
    expect(getFynnsTextSize(root)).toBe("large");
    expect(getFynnsPlatform()).toBe("default");
    expect(getFynnsTextSize()).toBe("default");
  });

  it("reads an unknown attribute value as default", () => {
    html.setAttribute("data-fynns-platform", "watch");
    html.setAttribute("data-fynns-text-size", "huge");
    expect(getFynnsPlatform()).toBe("default");
    expect(getFynnsTextSize()).toBe("default");
  });

  it("stays quiet without a document", () => {
    vi.stubGlobal("document", undefined);
    expect(() => applyFynnsPlatform("mobile")).not.toThrow();
    expect(() => applyFynnsTextSize("xlarge")).not.toThrow();
    expect(getFynnsPlatform()).toBe("default");
    expect(getFynnsTextSize()).toBe("default");
  });
});
