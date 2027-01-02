/**
 * Every manifest entry of `src/legacy`, on a document built to match it: the
 * sandbox walk only reaches the states its demos happen to take. For each branch
 * of each entry: build the elements, bring them into the state, compare the
 * marks with real `:has()`, then take the match away and compare again.
 */
import { expect, test } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { splitComplex, splitCompound, splitTopLevel } from "../scripts/legacy-css.mjs";
import { HAS_ATTRIBUTES, HAS_ENTRIES } from "../src/legacy/hasEntries";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RUNTIME = `/@fs/${path.join(root, "src/legacy/hasRuntime.ts").replaceAll("\\", "/")}`;

type Step = { combinator: string; simples: string[] };

/** A compound as simple selectors, taking the first choice of `:is()` / `:where()`. */
function simplesOf(compound: string): string[] {
  return (splitCompound(compound) as string[]).flatMap((simple) => {
    const choice = simple.match(/^:(?:is|where)\(([\s\S]*)\)$/);
    if (!choice) return [simple];
    const first = (splitTopLevel(choice[1]) as string[])[0];
    return (splitComplex(first) as { compound: string }[]).flatMap((part) => simplesOf(part.compound));
  });
}

const fixtures = HAS_ENTRIES.flatMap((entry) =>
  entry.scopes.flatMap((scope) =>
    entry.branches.map(([combinator, , selector]) => ({
      id: entry.id,
      scope,
      argument: selector,
      subject: scope === "*" ? [] : simplesOf(scope),
      steps: (splitComplex(selector.replace(/^\s*[>+~]\s*/, "")) as { combinator: string; compound: string }[]).map(
        (part, index): Step => ({
          combinator: index === 0 ? combinator || " " : part.combinator,
          simples: simplesOf(part.compound),
        }),
      ),
    })),
  ),
);

test("every manifest entry marks a document built to match it", async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto("/");
  await expect(page.locator(".fynns-nav-drawer-item").first()).toBeVisible({ timeout: 30_000 });
  await page.evaluate(
    async ({ url, entries, attributes }) => {
      const { startHasRuntime } = await import(/* @vite-ignore */ url);
      startHasRuntime(entries, attributes);
      const host = document.body.appendChild(document.createElement("div"));
      host.id = "fixture";
      // On top of the app, so the pointer reaches it.
      host.style.cssText = "position:fixed;inset:0;z-index:99999;background:#fff";
    },
    { url: RUNTIME, entries: HAS_ENTRIES, attributes: HAS_ATTRIBUTES },
  );

  const tick = () => page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 150)));
  const compare = (id: string, scope: string, argument: string) =>
    page.evaluate(
      ({ id, scope, argument }) => {
        const all = Array.from(document.querySelectorAll("#fixture *"));
        const want = all.filter((el) => el.matches(`${scope}:has(${argument})`));
        const got = all.filter((el) => el.getAttribute("data-fynns-has")?.split(" ").includes(id));
        // A mark may come from another branch or scope of the same entry.
        const missing = want.filter((el) => !got.includes(el));
        const extra = got.filter((el) => !el.matches(`:has(${argument})`));
        return { matches: want.length, missing: missing.length, extra: extra.length };
      },
      { id, scope, argument },
    );

  const unbuilt: string[] = [];
  const wrong: string[] = [];
  for (const fixture of fixtures) {
    const name = `${fixture.id} ${fixture.scope} :has(${fixture.argument})`;
    await page.mouse.move(0, 0);
    await page.evaluate(({ subject, steps }) => {
      const host = document.getElementById("fixture")!;
      host.textContent = "";
      const make = (simples: string[]): HTMLElement | SVGElement => {
        const has = (pseudo: string) => simples.includes(pseudo);
        let tag = simples.find((simple) => /^[a-zA-Z]/.test(simple)) ?? "div";
        if (has(":checked")) tag = "input";
        else if (has(":disabled") || has(":focus-visible")) tag = tag === "div" ? "button" : tag;
        const element =
          tag === "svg"
            ? document.createElementNS("http://www.w3.org/2000/svg", "svg")
            : document.createElement(tag);
        if (has(":checked")) element.setAttribute("type", "checkbox");
        for (const simple of simples) {
          if (simple.startsWith(".")) element.classList.add(simple.slice(1));
          else if (simple.startsWith("#")) element.id = simple.slice(1);
          else if (simple.startsWith("[")) {
            const [, key, value = ""] = simple.match(/^\[([\w-]+)(?:[~|^$*]?="?([^"\]]*)"?)?\]$/)!;
            element.setAttribute(key, value);
          } else if (simple === ":checked") (element as HTMLInputElement).checked = true;
          else if (simple === ":disabled") element.setAttribute("disabled", "");
        }
        // A visible box, so the pointer and the keyboard can reach it.
        (element as HTMLElement).style.cssText += ";min-width:20px;min-height:20px;display:block";
        return element;
      };
      const position = (element: Element, parent: Element, simples: string[]) => {
        const nth = simples.map((s) => s.match(/^:nth-child\((\d+)\)$/)?.[1]).find(Boolean);
        for (let i = parent.childElementCount + 1; nth && i < Number(nth); i += 1) {
          parent.append(document.createElement("i"));
        }
        parent.append(element);
      };
      const top = make(subject);
      host.append(top);
      let current: Element = top;
      steps.forEach((step, index) => {
        const element = make(step.simples);
        if (step.combinator === "+" || step.combinator === "~") {
          position(element, current.parentElement!, step.simples);
        } else position(element, current, step.simples);
        if (index === steps.length - 1) element.setAttribute("data-target", "");
        current = element;
      });
    }, fixture);

    const states = fixture.argument;
    const target = page.locator("#fixture [data-target]");
    if (states.includes(":focus-visible")) {
      await page.keyboard.press("Shift");
      await target.focus();
    }
    if (states.includes(":hover") || states.includes(":active")) await target.hover({ force: true });
    if (states.includes(":active")) await page.mouse.down();
    await tick();
    const positive = await compare(fixture.id, fixture.scope, fixture.argument);
    if (states.includes(":active")) await page.mouse.up();
    if (positive.matches === 0) unbuilt.push(name);
    if (positive.missing || positive.extra) wrong.push(`${name}: ${JSON.stringify(positive)}`);

    await page.evaluate(() => document.querySelector("#fixture [data-target]")!.remove());
    await tick();
    const negative = await compare(fixture.id, fixture.scope, fixture.argument);
    if (negative.missing || negative.extra) wrong.push(`${name} after removal: ${JSON.stringify(negative)}`);
  }
  console.log(`${fixtures.length} fixtures for ${HAS_ENTRIES.length} entries, ${unbuilt.length} not built`);
  expect(wrong).toEqual([]);
  expect(unbuilt).toEqual([]);
});
