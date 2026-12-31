/**
 * Arrangements the demo does not show by itself: narrow hosts, landscape safe
 * areas and components sharing a row, mounted through the test fixture.
 */
import { expect, test, type Page } from "@playwright/test";
import { dialogEntered, openLab, setInsets, settled } from "../helpers/mobile";

const SIZES = ["default", "large", "xlarge"] as const;

const width = (page: Page) => page.evaluate(() => innerWidth);

/** Pairs of visible matches whose boxes cover each other. */
async function overlaps(page: Page, selector: string): Promise<string[]> {
  return page.evaluate((s) => {
    const all = [...document.querySelectorAll(s)].filter((e) => e.getBoundingClientRect().width);
    const out: string[] = [];
    all.forEach((a, i) => {
      for (const b of all.slice(i + 1)) {
        const p = a.getBoundingClientRect();
        const q = b.getBoundingClientRect();
        const x = Math.min(p.right, q.right) - Math.max(p.left, q.left);
        const y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
        if (x > 0.5 && y > 0.5) {
          out.push(`${a.getAttribute("aria-label") ?? a.textContent}|${b.getAttribute("aria-label") ?? b.textContent} ${x.toFixed(1)}`);
        }
      }
    });
    return out;
  }, selector);
}

test.describe("count badges", () => {
  for (const theme of ["light", "dark"]) {
    test(`the number reads on the red pill (${theme})`, async ({ page }) => {
      await openLab(page, `&theme=${theme}`);
      await page.evaluate(() => {
        const { h, ui, mount } = window.fynnsLab;
        const item = { icon: h(ui.SearchIcon), label: "one", badge: 3 };
        mount(
          h(
            "div",
            { style: { padding: 24 } },
            h(ui.NavigationBar, {}, h(ui.NavigationBarItem, item)),
            h(ui.NavigationRail, {}, h(ui.NavigationRailItem, item)),
          ),
        );
      });
      const ratios = await page.locator("#lab .fynns-nav-rail-badge").evaluateAll((badges) =>
        badges.map((badge) => {
          const lum = (color: string) => {
            const [r, g, b] = color.match(/[\d.]+/g)!.map(Number);
            const f = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
            return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
          };
          const style = getComputedStyle(badge);
          const [hi, lo] = [lum(style.color), lum(style.backgroundColor)].sort((a, b) => b - a);
          return (hi + 0.05) / (lo + 0.05);
        }),
      );
      expect(ratios).toHaveLength(2);
      for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
    });
  }
});

test.describe("360px hosts", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  for (const size of SIZES) {
    test(`Pagination wraps instead of overflowing (${size})`, async ({ page }) => {
      await openLab(page, `&size=${size}`);
      await page.evaluate(() => {
        const { h, ui, mount } = window.fynnsLab;
        const onPageChange = () => undefined;
        mount(
          h(
            "div",
            { style: { padding: 12 } },
            h(ui.Pagination, { page: 5, pageCount: 20, onPageChange }),
            h(ui.Pagination, { page: 1, pageCount: 12, onPageChange }),
          ),
        );
      });
      for (const list of await page.locator("#lab .fynns-pagination-list").all()) {
        const rows = await list.evaluate((el) => {
          const byTop = new Map<number, DOMRect[]>();
          for (const item of el.children) {
            const rect = item.getBoundingClientRect();
            const middle = Math.round(rect.top + rect.height / 2);
            byTop.set(middle, [...(byTop.get(middle) ?? []), rect]);
          }
          const outer = el.parentElement!.getBoundingClientRect();
          return [...byTop.values()].map((rects) => ({
            left: rects[0].left,
            right: rects[rects.length - 1].right,
            top: Math.min(...rects.map((r) => r.top)),
            bottom: Math.max(...rects.map((r) => r.bottom)),
            middle: (outer.left + outer.right) / 2,
          }));
        });
        for (const row of rows) {
          expect(row.left).toBeGreaterThanOrEqual(12);
          expect(row.right).toBeLessThanOrEqual((await width(page)) - 12);
          expect((row.left + row.right) / 2).toBeCloseTo(row.middle, 0);
        }
        for (let i = 1; i < rows.length; i++) {
          expect(rows[i].top - rows[i - 1].bottom).toBeCloseTo(8 * (size === "default" ? 1 : size === "large" ? 1.125 : 1.25), 0);
        }
      }
    });
  }

  test("Tabs give way to a neighbour in a row and in the TopAppBar", async ({ page }) => {
    await openLab(page);
    await page.evaluate(() => {
      const { h, ui, mount } = window.fynnsLab;
      const tabs = ["One location", "Second location", "Third location", "Fourth location"].map(
        (label, i) => ({ id: String(i), label }),
      );
      const onChange = () => undefined;
      const strip = (size: "sm" | "md") =>
        h(ui.Tabs, { tabs, activeId: "0", onChange, ariaLabel: size, size });
      const add = (name: string) => h(ui.IconButton, { "aria-label": name }, h(ui.PlusIcon));
      mount(
        h(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: 24 } },
          h("div", { style: { display: "flex", alignItems: "center", gap: 8 } }, strip("md"), add("row add")),
          h(ui.TopAppBar, { title: "Parcels", trailing: h("span", { style: { display: "contents" } }, strip("sm"), add("bar add")) }),
          // A short column must not squash the strip.
          h(
            "div",
            { id: "column", style: { display: "flex", flexDirection: "column", height: 60, flex: "0 0 auto" } },
            strip("md"),
            h("div", { style: { height: 200, flex: "0 0 auto" } }),
          ),
        ),
      );
    });
    // The bar title keeps a readable share next to the strip.
    expect((await page.locator("#lab .fynns-top-app-bar-title").boundingBox())!.width).toBeGreaterThanOrEqual(64);
    for (const name of ["row add", "bar add"]) {
      const box = (await page.getByRole("button", { name }).boundingBox())!;
      expect(box.x + box.width, name).toBeLessThanOrEqual(360);
      expect(box.width, name).toBeGreaterThanOrEqual(44);
    }
    for (const strip of await page.locator("#lab .fynns-tabs").all()) {
      const size = await strip.evaluate((el) => [el.clientWidth, el.scrollWidth, el.clientHeight, el.scrollHeight]);
      expect(size[1]).toBeGreaterThan(size[0]);
      expect(size[2]).toBeGreaterThanOrEqual(44);
      expect(size[3]).toBeLessThanOrEqual(size[2] + 1);
    }
  });

  for (const size of SIZES) {
    test(`composer controls keep their size and do not overlap (${size})`, async ({ page }) => {
      const sizes: string[][] = [];
      for (const platform of ["default", "mobile"]) {
        await openLab(page, `&platform=${platform}&size=${size}`);
        await page.evaluate((hostWidth) => {
          const { h, ui, mount } = window.fynnsLab;
          const menu = (name: string) =>
            h(
              ui.DropdownMenu,
              { trigger: name, ariaLabel: name, size: "sm", variant: "ghost" },
              h(ui.DropdownMenuItem, { onClick: () => undefined }, "Item"),
            );
          const toggle = (name: string) =>
            h(ui.ChatComposerToggle, {
              pressed: false,
              onPressedChange: () => undefined,
              ariaLabel: name,
              leadingIcon: h(ui.SearchIcon),
              children: name,
            });
          mount(
            h(
              "div",
              // The width the sandbox demo gives its composer on this screen.
              { style: { width: hostWidth, margin: "24px auto" } },
              h(ui.ChatComposer, {
                value: "",
                onChange: () => undefined,
                ariaLabel: "Message",
                leading: h(
                  "span",
                  { style: { display: "contents" } },
                  h(ui.IconButton, { size: "sm", "aria-label": "add" }, h(ui.PlusIcon)),
                  menu("Sample volume"),
                ),
                endActions: h(
                  "span",
                  { style: { display: "contents" } },
                  menu("Sample model"),
                  toggle("Thinking"),
                  toggle("Vision"),
                ),
              }),
            ),
          );
        }, size === "default" ? 272 : 340);
        await settled(page);
        sizes.push(
          await page.locator("#lab .fynns-chat-composer button").evaluateAll((buttons) =>
            buttons.map((b) => {
              const r = b.getBoundingClientRect();
              return `${b.getAttribute("aria-label")} ${Math.round(r.width)}x${Math.round(r.height)}`;
            }),
          ),
        );
        expect(await overlaps(page, "#lab .fynns-chat-composer button"), platform).toEqual([]);
      }
      // The switch resizes no control. Menu labels give way to the row, and the
      // mobile composer fits the host and wraps, so theirs are not crushed.
      const label = /^Sample /;
      const fixed = (list: string[]) => list.filter((entry) => !label.test(entry));
      expect(fixed(sizes[1]!)).toEqual(fixed(sizes[0]!));
      const menus = (list: string[]) =>
        list.filter((entry) => label.test(entry)).map((entry) => entry.match(/(\d+)x(\d+)$/)!.slice(1).map(Number));
      menus(sizes[1]!).forEach(([width, height], i) => {
        expect(height).toBe(menus(sizes[0]!)[i]![1]);
        expect(width!).toBeGreaterThanOrEqual(menus(sizes[0]!)[i]![0]!);
      });
      expect(menus(sizes[1]!)).toHaveLength(2);
    });
  }

  for (const size of SIZES) {
    test(`composer stays inside its host with every control usable (${size})`, async ({ page }) => {
      for (const screen of [360, 390]) {
        await page.setViewportSize({ width: screen, height: 844 });
        await openLab(page, `&size=${size}`);
        for (const hostWidth of [272, 336]) {
          for (const state of ["empty", "draft", "busy"]) {
            await page.evaluate(
              ([width, which]) => {
                const { h, ui, mount } = window.fynnsLab;
                const menu = (name: string) =>
                  h(
                    ui.DropdownMenu,
                    { trigger: name, ariaLabel: name, size: "sm", variant: "ghost" },
                    h(ui.DropdownMenuItem, { onClick: () => undefined }, "Item"),
                  );
                const toggle = (name: string) =>
                  h(ui.ChatComposerToggle, {
                    pressed: false,
                    onPressedChange: () => undefined,
                    ariaLabel: name,
                    leadingIcon: h(ui.SearchIcon),
                    children: name,
                  });
                mount(
                  h(
                    "div",
                    { id: "composer-host", style: { width, margin: "24px auto" } },
                    h(ui.ChatComposer, {
                      key: `${width}-${which}`,
                      value: which === "draft" ? "A first line\nand a second one" : "",
                      busy: which === "busy",
                      onStop: () => undefined,
                      onDictate: () => undefined,
                      onChange: () => undefined,
                      ariaLabel: "Message",
                      leading: h(
                        "span",
                        { style: { display: "contents" } },
                        h(ui.IconButton, { size: "sm", "aria-label": "add" }, h(ui.PlusIcon)),
                        menu("Sample volume"),
                      ),
                      endActions: h(
                        "span",
                        { style: { display: "contents" } },
                        menu("Sample model"),
                        toggle("Thinking"),
                        toggle("Vision"),
                      ),
                    }),
                  ),
                );
              },
              [hostWidth, state] as const,
            );
            await settled(page);
            const at = `${screen}px, host ${hostWidth}, ${state}`;
            const faults = await page.evaluate(() => {
              const host = document.querySelector("#composer-host")!.getBoundingClientRect();
              const shell = document.querySelector("#composer-host .fynns-chat-composer-shell")!;
              const box = shell.getBoundingClientRect();
              const out: string[] = [];
              const composer = document.querySelector("#composer-host .fynns-chat-composer")!;
              const outer = composer.getBoundingClientRect();
              if (outer.left < host.left - 0.5 || outer.right > host.right + 0.5) {
                out.push(`composer ${outer.width} in a host of ${host.width}`);
              }
              for (const button of shell.querySelectorAll("button")) {
                const r = button.getBoundingClientRect();
                const name = button.getAttribute("aria-label");
                const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
                if (r.left < box.left - 0.5 || r.right > box.right + 0.5) out.push(`${name} outside`);
                if (!hit || !button.contains(hit)) out.push(`${name} not hit`);
              }
              const field = shell.querySelector("textarea")!.getBoundingClientRect();
              if (field.width < 64) out.push(`field ${field.width}px wide`);
              return out;
            });
            expect(faults, at).toEqual([]);
            expect(await overlaps(page, "#composer-host button, #composer-host textarea"), at).toEqual([]);
          }
        }
      }
    });
  }

  for (const size of SIZES) {
    test(`SplitButton label, icon and chevron share one center (${size})`, async ({ page }) => {
      await openLab(page, `&size=${size}`);
      await page.evaluate(() => {
        const { h, ui, mount } = window.fynnsLab;
        const split = (buttonSize: "sm" | "md" | "lg", icon: boolean) =>
          h(
            "div",
            { key: `${buttonSize}${icon}` },
            h(
              ui.SplitButton,
              {
                size: buttonSize,
                label: "保存 Save",
                leadingIcon: icon ? h(ui.SearchIcon) : undefined,
                onMainClick: () => undefined,
                menuAriaLabel: "more",
              },
              h(ui.DropdownMenuItem, { onClick: () => undefined }, "Item"),
            ),
          );
        mount(
          h(
            "div",
            { style: { padding: 16 } },
            (["sm", "md", "lg"] as const).flatMap((s) => [split(s, false), split(s, true)]),
          ),
        );
      });
      await settled(page);
      const offsets = await page.locator("#lab .fynns-splitbtn").evaluateAll((buttons) =>
        buttons.flatMap((split) => {
          const middle = (rect: DOMRect) => rect.top + rect.height / 2;
          const button = middle(split.getBoundingClientRect());
          const range = document.createRange();
          range.selectNodeContents(split.querySelector(".fynns-splitbtn-main-label")!);
          const parts = [
            ["label", middle(range.getClientRects()[0]!)],
            ["chevron", middle(split.querySelector(".fynns-splitbtn-chevron")!.getBoundingClientRect())],
          ] as [string, number][];
          const icon = split.querySelector(".fynns-splitbtn-main-icon svg");
          if (icon) parts.push(["icon", middle(icon.getBoundingClientRect())]);
          return parts.map(([name, y]) => ({ name, off: Math.round((y - button) * 100) / 100 }));
        }),
      );
      expect(offsets.filter((part) => Math.abs(part.off) > 0.5)).toEqual([]);
    });
  }

  test("icon-only segments are 44px wide, and a long group scrolls", async ({ page }) => {
    await openLab(page);
    await page.evaluate(() => {
      const { h, ui, mount } = window.fynnsLab;
      const group = (name: string, count: number) =>
        h(ui.ToggleGroup, {
          ariaLabel: name,
          value: "0",
          onChange: () => undefined,
          options: Array.from({ length: count }, (_, i) => ({
            value: String(i),
            label: h(ui.SearchIcon),
            ariaLabel: `${name} ${i}`,
            showCheck: false,
          })),
          showCheck: false,
        });
      mount(h("div", { style: { padding: 12, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 24 } }, group("short", 3), group("long", 10)));
    });
    for (const chip of await page.locator("#lab .fynns-toggle-chip").all()) {
      expect(await chip.evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThanOrEqual(43.5);
    }
    const long = page.locator("#lab .fynns-toggle-group").nth(1);
    expect(await long.evaluate((el) => el.getBoundingClientRect().right)).toBeLessThanOrEqual(360);
    const last = page.getByRole("radio", { name: "long 9" });
    await last.tap();
    const box = (await last.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  });
});

test.describe("current tab stays in view", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  const mountTabs = (page: Page, activeId: string, hidden: boolean) =>
    page.evaluate(
      ([id, hide]) => {
        const { h, ui, mount } = window.fynnsLab;
        const tabs = Array.from({ length: 8 }, (_, i) => ({ id: String(i), label: `Depot ${i}` }));
        mount(
          h(
            "div",
            { id: "pane", style: { display: hide ? "none" : "block", padding: 12 } },
            h(ui.Tabs, { tabs, activeId: id as string, onChange: () => undefined, ariaLabel: "depots" }),
          ),
        );
      },
      [activeId, hidden] as const,
    );

  const inView = (page: Page) =>
    page.locator("#lab .fynns-tabs").evaluate((strip) => {
      const tab = strip.querySelector("[aria-selected=true]")!.getBoundingClientRect();
      const outer = strip.getBoundingClientRect();
      return tab.width > 0 && tab.left >= outer.left - 1 && tab.right <= outer.right + 1;
    });

  const resize = (page: Page, size: string) =>
    page.evaluate((value) => document.documentElement.setAttribute("data-fynns-text-size", value), size);

  test("after a hidden pane is shown", async ({ page }) => {
    await openLab(page);
    await mountTabs(page, "6", true);
    await page.evaluate(() => (document.getElementById("pane")!.style.display = "block"));
    await expect.poll(() => inView(page)).toBe(true);
  });

  test("after the text size grows", async ({ page }) => {
    await openLab(page);
    await mountTabs(page, "6", false);
    await expect.poll(() => inView(page)).toBe(true);
    await resize(page, "xlarge");
    await expect.poll(() => inView(page)).toBe(true);
  });

  test("but not against the user's own scrolling", async ({ page }) => {
    await openLab(page);
    await mountTabs(page, "6", false);
    await expect.poll(() => inView(page)).toBe(true);
    const strip = page.locator("#lab .fynns-tabs");
    await strip.evaluate((el) => el.scrollTo({ left: 0 }));
    await page.waitForTimeout(100);
    await resize(page, "xlarge");
    await page.waitForTimeout(400);
    expect(await strip.evaluate((el) => el.scrollLeft)).toBe(0);
  });

  test("and without ResizeObserver nothing breaks", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await openLab(page);
    // Removed once the demo is up: only the strip mounted next has to cope.
    await page.evaluate(() => {
      delete (window as { ResizeObserver?: unknown }).ResizeObserver;
    });
    await mountTabs(page, "6", false);
    await expect.poll(() => inView(page)).toBe(true);
    expect(errors).toEqual([]);
  });
});

test.describe("side safe areas", () => {
  const drawer = (page: Page, side: "left" | "right") =>
    page.evaluate((s) => {
      const { h, ui, mount } = window.fynnsLab;
      mount(
        h(
          ui.NavigationDrawer,
          {
            open: true,
            side: s,
            onClose: () => undefined,
            headline: "Depots",
            footer: h(ui.Button, {}, "Sign out"),
          },
          h(ui.NavigationDrawerItem, {}, "East"),
        ),
      );
    }, side);

  for (const [name, viewport, insets] of [
    ["portrait", { width: 390, height: 844 }, { top: 47, bottom: 34, left: 0, right: 0 }],
    ["landscape", { width: 844, height: 390 }, { top: 0, bottom: 21, left: 47, right: 47 }],
  ] as const) {
    for (const side of ["left", "right"] as const) {
      test(`the ${side} modal drawer clears them once (${name})`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await setInsets(page, insets);
        await openLab(page);
        await drawer(page, side);
        await dialogEntered(page);
        const panel = (await page.locator(".fynns-dialog-panel--nav-drawer").boundingBox())!;
        const inner = (await page.locator(".fynns-dialog-panel--nav-drawer .fynns-nav-drawer").boundingBox())!;
        const own = side === "left" ? insets.left : insets.right;
        // The sheet keeps its width and reaches the screen edge behind the inset.
        const sheetWidth = await page.evaluate(() => {
          const probe = document.createElement("div");
          probe.style.width = "var(--fynns-navdrawer-width)";
          document.body.append(probe);
          const value = probe.getBoundingClientRect().width;
          probe.remove();
          return value;
        });
        expect(inner.width).toBeCloseTo(sheetWidth, 0);
        expect(inner.y).toBeCloseTo(insets.top, 0);
        expect(inner.y + inner.height).toBeCloseTo(viewport.height - insets.bottom, 0);
        if (side === "left") {
          expect(panel.x).toBeCloseTo(0, 0);
          expect(inner.x).toBeCloseTo(own, 0);
        } else {
          expect(panel.x + panel.width).toBeCloseTo(viewport.width, 0);
          expect(inner.x + inner.width).toBeCloseTo(viewport.width - own, 0);
        }
      });
    }
  }

  test("landscape: edge chrome clears a left inset, a centred sheet adds none", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await setInsets(page, { top: 0, bottom: 21, left: 47, right: 47 });
    await openLab(page);
    await page.evaluate(() => {
      const { h, ui, mount } = window.fynnsLab;
      mount(
        h(
          "div",
          {},
          h(ui.TopAppBar, { title: "Parcels" }),
          h(ui.NavigationBar, {}, h(ui.NavigationBarItem, { icon: h(ui.SearchIcon), label: "one" })),
          h(ui.BottomSheet, { open: true, onClose: () => undefined, title: "Options" }, h("p", {}, "body")),
        ),
      );
    });
    await dialogEntered(page);
    const panel = page.locator(".fynns-dialog-panel--sheet");
    await expect(panel).toHaveCSS("padding-left", "0px");
    await expect(panel).toHaveCSS("padding-right", "0px");
    for (const selector of ["#lab .fynns-top-app-bar-title", "#lab .fynns-nav-bar-item"]) {
      expect((await page.locator(selector).boundingBox())!.x, selector).toBeGreaterThanOrEqual(47);
    }

    // 700px wide: the 640px sheet is 30px from each edge, so 17px is missing.
    await page.setViewportSize({ width: 700, height: 390 });
    await expect(panel).toHaveCSS("padding-left", "17px");
    // Narrower than the sheet: it touches the edges and takes the whole inset.
    await page.setViewportSize({ width: 600, height: 390 });
    await expect(panel).toHaveCSS("padding-left", "47px");
    await expect(panel).toHaveCSS("padding-right", "47px");
  });

  test("the EndAside bottom sheet clears the home indicator", async ({ page }) => {
    await setInsets(page);
    await openLab(page);
    await page.evaluate(() => {
      const { h, ui, mount } = window.fynnsLab;
      mount(
        h(
          "div",
          { style: { position: "relative", height: "100%", flex: "0 0 100%" } },
          h(
            "div",
            { style: { position: "absolute", inset: 0 } },
            h(ui.EndAside, { open: true }, h("div", { id: "aside", style: { height: "100%" } }, "body")),
          ),
        ),
      );
    });
    await settled(page);
    const content = (await page.locator("#aside").boundingBox())!;
    expect(content.y + content.height).toBeCloseTo(844 - 34, 0);
  });
});

// A small field is 32px high; the switch draws the button in it at 44px.
for (const platform of ["mobile", "default"] as const) {
  test(`a small field holds its button inside its border (${platform})`, async ({ page }) => {
    await openLab(page, `&platform=${platform}`);
    await page.evaluate(() => {
      const { h, ui, mount } = window.fynnsLab;
      const button = () => h(ui.IconButton, { "aria-label": "clear", size: "sm", variant: "ghost" }, h(ui.CloseIcon));
      const field = (size: "sm" | "md", trailing?: unknown, leading?: unknown) =>
        h(ui.Input, { size, "aria-label": "value", defaultValue: "text", trailing: trailing as never, leading: leading as never });
      mount(
        h(
          "div",
          { style: { padding: 16, display: "grid", gap: 16 } },
          field("sm", button()),
          field("md", button()),
          field("sm"),
          field("sm", undefined, h(ui.SearchIcon)),
          h(ui.NumberInput, { size: "sm", "aria-label": "count", value: 1, onChange: () => undefined }),
        ),
      );
    });
    // A field without affixes is the input itself, with no shell around it.
    const shells = await page.locator("#lab > div > *").evaluateAll((elements) =>
      elements.map((field) => {
        const shell = field.matches(".fynns-field-shell, input") ? field : field.querySelector(".fynns-field-shell, input")!;
        const outer = shell.getBoundingClientRect();
        const button = shell.querySelector(".fynns-btn")?.getBoundingClientRect();
        const input = (shell.matches("input") ? shell : shell.querySelector("input")!).getBoundingClientRect();
        return {
          height: Math.round(outer.height),
          inside: button ? button.top >= outer.top && button.bottom <= outer.bottom : true,
          input: Math.round(input.height),
        };
      }),
    );
    const [small, regular, bare, decorated, stepped] = shells;
    expect(shells.every((shell) => shell.inside)).toBe(true);
    // Without a button a small field keeps its height; steppers are not buttons of this kind.
    expect([bare.height, decorated.height, stepped.height]).toEqual([32, 32, 32]);
    if (platform === "mobile") {
      expect(small.height).toBe(regular.height);
      expect(small.height).toBe(46);
      // The text field still fills the box.
      expect(small.input).toBeGreaterThanOrEqual(44);
    } else {
      expect(small.height).toBe(32);
    }
  });
}
