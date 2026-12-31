/**
 * Rewrites the library stylesheet for engines without `color-mix()`, `:has()`,
 * `dvh` or container queries (Chromium < 111). Pure: the generator, the
 * compatibility check and the tests all call it.
 *
 * The result is the whole stylesheet again, in the same order, so the cascade
 * between its own rules stays what it is in a modern engine:
 * - `color-mix()` becomes `var(--fynns-legacy-mix-*)`, computed per theme and
 *   platform from the token blocks;
 * - `:has(X)` becomes `[data-fynns-has~="id"]` with the specificity of `:has(X)`,
 *   set on elements by `src/legacy/hasRuntime.ts` from the returned manifest;
 * - `dvh`/`svh`/`lvh` become `vh` and `translate` becomes `transform`;
 * - the rules of an `@container` become plain rules that ask for
 *   `data-fynns-cq` on an ancestor, set by `src/legacy/containerRuntime.ts`
 *   where the engine has no container queries. Viewport queries would not do:
 *   a narrow card on a wide screen must still stack.
 * Anything it cannot rewrite is reported as an error, never skipped.
 */
import postcss from "postcss";

export const HAS_ATTRIBUTE = "data-fynns-has";
export const CONTAINER_ATTRIBUTE = "data-fynns-cq";

/* ------------------------------------------------------------------ text -- */

/** Index of the bracket that closes the one at `open`. */
function closing(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    const char = text[i];
    if (char === "\\") i += 1;
    else if (char === '"' || char === "'") i = text.indexOf(char, i + 1);
    else if (char === "(" || char === "[") depth += 1;
    else if (char === ")" || char === "]") {
      depth -= 1;
      if (depth === 0) return i;
    }
    if (i < 0) break;
  }
  throw new Error(`unbalanced brackets in "${text}"`);
}

/** Split on `separator` outside brackets and quotes. */
export function splitTopLevel(text, separator = ",") {
  const parts = [];
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === "\\") i += 1;
    else if (char === '"' || char === "'") i = text.indexOf(char, i + 1);
    else if (char === "(" || char === "[") i = closing(text, i);
    else if (char === separator) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((part) => part.trim());
}

const squash = (text) => text.replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").trim();

/** Stable short id of a string (FNV-1a). */
function hash(text) {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value.toString(36);
}

/* ------------------------------------------------------------- selectors -- */

/** `.a > .b .c` → compounds, each with the combinator in front of it. */
export function splitComplex(selector) {
  const text = selector.trim();
  const parts = [];
  let combinator = "";
  let start = 0;
  let i = 0;
  const push = (end) => {
    const compound = text.slice(start, end).trim();
    if (compound) parts.push({ combinator, compound });
  };
  while (i < text.length) {
    const char = text[i];
    if (char === "\\") i += 2;
    else if (char === '"' || char === "'") i = text.indexOf(char, i + 1) + 1;
    else if (char === "(" || char === "[") i = closing(text, i) + 1;
    else if (/[\s>+~]/.test(char)) {
      push(i);
      let next = "";
      while (i < text.length && /[\s>+~]/.test(text[i])) {
        if (text[i].trim()) next = text[i];
        i += 1;
      }
      combinator = next || " ";
      start = i;
    } else i += 1;
  }
  push(text.length);
  return parts;
}

/** `.a[b]:not(.c)` → `.a`, `[b]`, `:not(.c)`. */
export function splitCompound(compound) {
  const simples = [];
  let i = 0;
  const name = () => {
    while (i < compound.length) {
      if (compound[i] === "\\") i += 2;
      else if (/[\w-]/.test(compound[i]) || compound.charCodeAt(i) > 127) i += 1;
      else break;
    }
  };
  while (i < compound.length) {
    const start = i;
    const char = compound[i];
    if (char === "[") i = closing(compound, i) + 1;
    else if (char === ":") {
      i += compound[i + 1] === ":" ? 2 : 1;
      name();
      if (compound[i] === "(") i = closing(compound, i) + 1;
    } else if (char === "." || char === "#") {
      i += 1;
      name();
    } else if (char === "*") i += 1;
    else name();
    if (i === start) throw new Error(`cannot read selector "${compound}"`);
    simples.push(compound.slice(start, i));
  }
  return simples;
}

const functional = (simple) => {
  const open = simple.indexOf("(");
  if (!simple.startsWith(":") || open < 0) return null;
  return { name: simple.slice(1, open).toLowerCase(), argument: simple.slice(open + 1, -1) };
};

const stripCombinator = (relative) => relative.replace(/^\s*[>+~]\s*/, "");

const max = (values) =>
  values.reduce(
    (best, value) => {
      for (let i = 0; i < 3; i += 1) {
        if (value[i] !== best[i]) return value[i] > best[i] ? value : best;
      }
      return best;
    },
    [0, 0, 0],
  );

/** [ids, classes and pseudo-classes, types and pseudo-elements] */
export function specificity(selector) {
  const total = [0, 0, 0];
  for (const { compound } of splitComplex(stripCombinator(selector))) {
    for (const simple of splitCompound(compound)) {
      const call = functional(simple);
      if (call && ["is", "not", "has"].includes(call.name)) {
        max(splitTopLevel(call.argument).map(specificity)).forEach((v, i) => (total[i] += v));
      } else if (call?.name === "where") {
        continue;
      } else if (simple.startsWith("::") || /^:(before|after|first-line|first-letter)$/.test(simple)) {
        total[2] += 1;
      } else if (simple.startsWith("#")) total[0] += 1;
      else if (/^[.[:]/.test(simple)) {
        if (call && / of /.test(call.argument)) throw new Error(`cannot weigh "${simple}"`);
        total[1] += 1;
      } else if (simple !== "*") total[2] += 1;
    }
  }
  return total;
}

/** A selector that matches the marked element with the weight `:has()` had. */
export function hasMarker(id, [a, b, c]) {
  const attribute = `[${HAS_ATTRIBUTE}~="${id}"]`;
  return (
    (b === 0 ? `:where(${attribute})` : attribute.repeat(b)) +
    ":not(#\\#)".repeat(a) +
    ":not(fynns-x)".repeat(c)
  );
}

/** The classes, id and type of a compound: what a candidate element must have. */
function candidateScope(simples) {
  return simples.filter((simple) => /^[.#]|^[a-zA-Z]/.test(simple)).join("");
}

const HAS_CALL = /:has\(/;

/**
 * Replace every `:has()` in one complex selector. `register` returns the id for
 * an argument; `outer` is the candidate scope of an enclosing compound.
 */
function rewriteComplex(selector, register, outer) {
  const parts = splitComplex(selector);
  return parts
    .map(({ combinator, compound }) => {
      const simples = splitCompound(compound);
      const scope = candidateScope(simples) || (parts.length === 1 ? outer : "");
      const text = simples
        .map((simple) => {
          if (!HAS_CALL.test(simple)) return simple;
          const call = functional(simple);
          if (call.name === "has") {
            const argument = squash(call.argument);
            const weight = max(splitTopLevel(argument).map(specificity));
            return hasMarker(register(argument, scope || "*"), weight);
          }
          if (!["is", "not", "where"].includes(call.name)) {
            throw new Error(`:has() inside :${call.name}() in "${selector}"`);
          }
          const items = splitTopLevel(call.argument).map((item) =>
            rewriteComplex(item, register, scope),
          );
          return `:${call.name}(${items.join(", ")})`;
        })
        .join("");
      return `${combinator === " " ? " " : combinator ? ` ${combinator} ` : ""}${text}`;
    })
    .join("");
}

/**
 * `selector` as it applies inside `@container` query `id`: some ancestor of the
 * subject meets it, and no nearer container fails it. Adds no specificity.
 */
export function insideContainer(selector, id) {
  const met = `[${CONTAINER_ATTRIBUTE}~="${id}"]`;
  const failed = `[${CONTAINER_ATTRIBUTE}~="!${id}"]`;
  const condition = `:where(${met} *):not(:where(${met} ${failed} *))`;
  const parts = splitComplex(selector);
  return parts
    .map(({ combinator, compound }, index) => {
      let text = compound;
      if (index === parts.length - 1) {
        const simples = splitCompound(compound);
        const pseudo = simples.findIndex((simple) =>
          /^::|^:(before|after|first-line|first-letter)$/.test(simple),
        );
        simples.splice(pseudo < 0 ? simples.length : pseudo, 0, condition);
        text = simples.join("");
      }
      return `${combinator === " " ? " " : combinator ? ` ${combinator} ` : ""}${text}`;
    })
    .join("");
}

/** The query containers the sheet declares: compound selector → name (or ""). */
function containersOf(root, fail) {
  const containers = new Map();
  root.walkRules((rule) => {
    const set = {};
    for (const node of rule.nodes ?? []) {
      if (node.type === "decl" && /^container(-name|-type)?$/.test(node.prop)) set[node.prop] = squash(node.value);
    }
    const [short, shortType] = (set.container ?? "").split("/").map((part) => part.trim());
    const type = set["container-type"] ?? shortType;
    if (!type || type === "normal") return;
    const name = set["container-name"] ?? short ?? "";
    for (const selector of splitTopLevel(rule.selector).map((item) => item.trim())) {
      const simple = splitComplex(selector).length === 1 && !selector.includes("::");
      if (!simple || type !== "inline-size" || /\s/.test(name)) {
        fail(rule, "a query container must be one compound, inline-size, with at most one name");
      } else containers.set(selector, name === "none" ? "" : name);
    }
  });
  return containers;
}

/** `:has()` may not contain `:has()`; a modern engine drops the whole rule. */
function nestsHas(selector) {
  let from = 0;
  for (;;) {
    const at = selector.indexOf(":has(", from);
    if (at < 0) return false;
    const end = closing(selector, at + 4);
    if (HAS_CALL.test(selector.slice(at + 5, end))) return true;
    from = at + 5;
  }
}

function branchOf(relative) {
  const [, combinator = "", rest] = relative.match(/^([>+~])?\s*([\s\S]*)$/);
  const parts = splitComplex(rest);
  if ((combinator === "+" || combinator === "~") && parts.length > 1) {
    throw new Error(`:has(${relative}): a sibling argument must be a single compound`);
  }
  const first = splitCompound(parts[0].compound);
  const classes = first.find((simple) => simple.startsWith("."));
  return {
    combinator,
    // Where the runtime starts looking: a class is the cheapest way to find it.
    anchor: classes ?? parts[0].compound,
    selector: combinator ? `${combinator} ${rest}` : rest,
  };
}

/* ---------------------------------------------------------------- colour -- */

/** Channels 0–255, alpha 0–1. */
export function parseColor(input) {
  const text = input.trim().toLowerCase();
  if (text === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  if (text === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (text === "black") return { r: 0, g: 0, b: 0, a: 1 };
  const hex = text.match(/^#([0-9a-f]{3,8})$/)?.[1];
  if (hex && [3, 4, 6, 8].includes(hex.length)) {
    const full = hex.length < 6 ? [...hex].map((c) => c + c).join("") : hex;
    const [r, g, b, a = 255] = full.match(/../g).map((pair) => parseInt(pair, 16));
    return { r, g, b, a: a / 255 };
  }
  const rgb = text.match(/^rgba?\(([^)]*)\)$/)?.[1];
  if (rgb) {
    const values = rgb.split(/[\s,/]+/).filter(Boolean);
    const number = (value, scale) =>
      value.endsWith("%") ? (parseFloat(value) / 100) * scale : Number(value);
    const [r, g, b] = values.slice(0, 3).map((value) => number(value, 255));
    const a = values.length > 3 ? number(values[3], 1) : 1;
    if ([r, g, b, a].every(Number.isFinite)) return { r, g, b, a };
  }
  throw new Error(`unknown colour "${input}"`);
}

/** CSS Color 5 `color-mix(in srgb, …)`: premultiplied, percentages normalised. */
export function mixColors(first, firstPercent, second, secondPercent) {
  let p1 = firstPercent;
  let p2 = secondPercent;
  if (p1 === undefined && p2 === undefined) p1 = p2 = 50;
  else if (p1 === undefined) p1 = 100 - p2;
  else if (p2 === undefined) p2 = 100 - p1;
  const sum = p1 + p2;
  if (!(sum > 0)) throw new Error("color-mix percentages add up to nothing");
  const scale = sum < 100 ? sum / 100 : 1;
  p1 /= sum;
  p2 /= sum;
  const alpha = first.a * p1 + second.a * p2;
  const channel = (c) => (alpha === 0 ? 0 : (first[c] * first.a * p1 + second[c] * second.a * p2) / alpha);
  return { r: channel("r"), g: channel("g"), b: channel("b"), a: alpha * scale };
}

export function formatColor({ r, g, b, a }) {
  const channels = [r, g, b].map((value) => Math.round(value)).join(", ");
  return `rgba(${channels}, ${Math.round(a * 10000) / 10000})`;
}

/** `color-mix(…)` or a plain colour, with every `var()` already substituted. */
export function evaluateColor(text) {
  const value = text.trim();
  if (!value.startsWith("color-mix(")) return parseColor(value);
  const [space, ...items] = splitTopLevel(value.slice("color-mix(".length, -1));
  if (squash(space) !== "in srgb" || items.length !== 2) throw new Error(`cannot mix "${value}"`);
  const [first, second] = items.map((item) => {
    const tokens = splitTopLevel(squash(item), " ").filter(Boolean);
    const at = tokens.findIndex((token) => /^-?[\d.]+%$/.test(token));
    const percent = at < 0 ? undefined : parseFloat(tokens.splice(at, 1)[0]);
    if (tokens.length !== 1) throw new Error(`cannot read "${item}" in "${value}"`);
    return { color: evaluateColor(tokens[0]), percent };
  });
  return mixColors(first.color, first.percent, second.color, second.percent);
}

/* ---------------------------------------------------------------- tokens -- */

export const ENVIRONMENTS = ["dark", "light", "mobile-dark", "mobile-light"];

const THEME_SELECTORS = {
  ":root": "dark",
  ':root[data-fynns-theme="light"]': "light",
  ':root[data-fynns-platform="mobile"]': "mobile-dark",
  ':root[data-fynns-platform="mobile"][data-fynns-theme="light"]': "mobile-light",
};

const themeKey = (rule) =>
  rule.parent.type === "root" ? THEME_SELECTORS[rule.selector.trim()] : undefined;

/** Custom properties of the theme blocks, resolved the way the cascade does. */
export function environmentsFromCss(css) {
  const blocks = Object.fromEntries(ENVIRONMENTS.map((env) => [env, new Map()]));
  postcss.parse(css).walkRules((rule) => {
    const key = themeKey(rule);
    if (!key) return;
    rule.walkDecls(/^--/, (decl) => blocks[key].set(decl.prop, squash(decl.value)));
  });
  // `light` and `mobile` weigh the same and mobile comes later in the sheet.
  const layers = {
    dark: ["dark"],
    light: ["dark", "light"],
    "mobile-dark": ["dark", "mobile-dark"],
    "mobile-light": ["dark", "light", "mobile-dark", "mobile-light"],
  };
  return Object.fromEntries(
    ENVIRONMENTS.map((env) => [env, new Map(layers[env].flatMap((layer) => [...blocks[layer]]))]),
  );
}

/** Custom properties also set outside the theme blocks: they differ by element. */
function localProperties(root) {
  const definitions = new Map();
  root.walkDecls(/^--/, (decl) => {
    if (decl.parent.type === "rule" && themeKey(decl.parent)) return;
    const list = definitions.get(decl.prop) ?? [];
    list.push(decl);
    definitions.set(decl.prop, list);
  });
  return definitions;
}

/** Set from a component's `style`, so no rule in the stylesheet defines them. */
export function inlineProperties(environments) {
  const kinds = [...environments.dark.keys()]
    .map((name) => name.match(/^--fynns-code-(.+)$/)?.[1])
    .filter((kind) => kind && kind !== "bg")
    .map((kind) => (kind === "fg" ? "plain" : kind));
  // DiffBody.tsx: one ink per syntax kind, on the token span.
  return {
    "--fynns-diff-token-ink": kinds.map((kind) => ({
      selector: `.fynns-diff-token.fynns-code-${kind}`,
      value: `var(--fynns-code-${kind === "plain" ? "fg" : kind})`,
    })),
  };
}

/**
 * Replace `var()` by its value. `values` wins over the theme; an undefined name
 * takes its fallback.
 */
function substitute(text, tokens, values, seen = new Set()) {
  const at = text.indexOf("var(");
  if (at < 0) return text;
  const end = closing(text, at + 3);
  const [name, ...fallback] = splitTopLevel(text.slice(at + 4, end));
  const value = values.get(name) ?? tokens.get(name) ?? (fallback.length ? fallback.join(", ") : undefined);
  if (value === undefined) throw new Error(`${name} has no value`);
  if (seen.has(name)) throw new Error(`${name} refers to itself`);
  const inner = substitute(value, tokens, values, new Set([...seen, name]));
  return text.slice(0, at) + inner + substitute(text.slice(end + 1), tokens, values, seen);
}

const varNames = (text) => [...new Set([...text.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]))];

function colorMixCalls(value) {
  const calls = [];
  let from = 0;
  for (;;) {
    const at = value.indexOf("color-mix(", from);
    if (at < 0) return calls;
    const end = closing(value, at + "color-mix".length);
    calls.push({ start: at, end: end + 1, text: value.slice(at, end + 1) });
    from = end + 1;
  }
}

/* ----------------------------------------------------------------- build -- */

const VIEWPORT_UNIT = /(\d*\.?\d+)[dsl](v(?:h|w|min|max))\b/g;

const insideKeyframes = (node) =>
  node.parent?.type === "atrule" && /keyframes$/.test(node.parent.name);

function insideSupports(node, feature) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === "atrule" && parent.name === "supports" && parent.params.includes(feature)) {
      return true;
    }
  }
  return false;
}

/**
 * The selector of the sheet's last style rule: the runtime finds where the
 * library ends by it, so app rules that follow keep winning. Every engine must
 * keep that rule, or the search would miss it.
 */
function lastSelector(root, report) {
  let last;
  root.walkRules((rule) => {
    if (!insideKeyframes(rule)) last = rule;
  });
  if (!last) return "";
  if (HAS_CALL.test(last.selector) || last.selector.includes("::")) {
    report.errors.push(`${squash(last.selector)}: the stylesheet must end with a rule every engine keeps`);
  }
  return squash(last.selector);
}

/**
 * @param {{ css: string, tokens?: ReturnType<typeof environmentsFromCss>,
 *           inline?: Record<string, { selector: string, value: string }[]> }} input
 *   `css` is the whole stylesheet (theme first), `tokens` its theme values.
 */
export function buildLegacy({ css, tokens = environmentsFromCss(css), inline = inlineProperties(tokens) }) {
  const root = postcss.parse(css);
  const report = { errors: [], currentColor: [], omittedRules: [], translated: [], containers: [] };
  const fail = (node, message) =>
    report.errors.push(`${node.parent?.selector ? squash(node.parent.selector) : (node.selector ?? "")}: ${message}`);
  const locals = localProperties(root);
  const libraryEnd = lastSelector(root, report);
  const isLocal = (name) => locals.has(name) || Object.hasOwn(inline, name);

  /* --- :has() --------------------------------------------------------- */
  const entries = new Map();
  const register = (argument, scope) => {
    let entry = entries.get(argument);
    if (!entry) {
      const id = `h${hash(argument)}`;
      if ([...entries.values()].some((other) => other.id === id)) throw new Error(`id clash on ${id}`);
      entry = { id, argument, scopes: new Set(), branches: splitTopLevel(argument).map(branchOf) };
      entries.set(argument, entry);
    }
    entry.scopes.add(scope);
    return entry.id;
  };

  /* --- color-mix ------------------------------------------------------ */
  const globalMixes = new Map(); // id → expression without local properties
  const localMixes = new Map(); // id → { expression, names, fallbacks }
  const globalMix = (expression) => {
    const id = hash(squash(expression));
    globalMixes.set(id, squash(expression));
    return id;
  };
  const legacyVar = (id) => `--fynns-legacy-mix-${id}`;

  const replaceMix = (decl, call) => {
    let expression = squash(call);
    if (/currentcolor/i.test(expression)) {
      // Not computable ahead of time: the page's text colour stands in.
      report.currentColor.push(squash(decl.parent.selector ?? decl.prop));
      expression = expression.replace(/currentcolor/gi, "var(--fynns-color-text)");
    }
    const names = varNames(expression).filter(isLocal);
    if (names.length === 0) return `var(${legacyVar(globalMix(expression))})`;
    const id = hash(expression);
    // What the element shows where none of its ancestors sets the property.
    const fallbacks = new Map();
    for (const name of names) {
      const at = expression.indexOf(`var(${name},`);
      if (at >= 0) {
        const [, ...rest] = splitTopLevel(expression.slice(at + 4, closing(expression, at + 3)));
        fallbacks.set(name, rest.join(", "));
      } else if (inline[name]) {
        fallbacks.set(name, inline[name].find((site) => /code-plain\b/.test(site.selector))?.value);
      }
    }
    localMixes.set(id, { expression, names, fallbacks });
    if (fallbacks.size < names.length) return `var(${legacyVar(id)})`;
    return `var(${legacyVar(id)}, var(${legacyVar(globalMix(withValues(expression, fallbacks)))}))`;
  };

  /** `expression` with each of these properties replaced by the value given. */
  const withValues = (expression, values) => {
    let text = expression;
    for (const [name, value] of values) {
      const use = new RegExp(`var\\(\\s*${name}(?![\\w-])`);
      for (let found = use.exec(text); found; found = use.exec(text)) {
        const end = closing(text, found.index + 3);
        text = text.slice(0, found.index) + value + text.slice(end + 1);
      }
    }
    const left = varNames(text).filter(isLocal);
    if (left.length) throw new Error(`${left.join(", ")} is set through another local property`);
    return text;
  };

  // Values of local properties are read before any of them is rewritten.
  const original = new Map();
  for (const declarations of locals.values()) {
    for (const decl of declarations) original.set(decl, squash(decl.value));
  }

  root.walkComments((comment) => comment.remove());

  /* --- rules ----------------------------------------------------------- */
  root.walkRules((rule) => {
    if (insideKeyframes(rule)) return;
    if (/:(?:-webkit-any|-moz-any)\(/.test(rule.selector)) fail(rule, "vendor :any()");
    if (!HAS_CALL.test(rule.selector)) return;
    try {
      if (nestsHas(rule.selector)) {
        // Invalid in every engine, so it must not start applying on old ones.
        report.omittedRules.push(squash(rule.selector));
        rule.remove();
        return;
      }
      rule.selector = splitTopLevel(rule.selector)
        .map((selector) => rewriteComplex(selector, register, "*"))
        .join(",\n");
    } catch (error) {
      fail(rule, error.message);
    }
  });

  /* --- at-rules -------------------------------------------------------- */
  const containers = containersOf(root, fail);
  const queries = new Map(); // id → [id, container name, bound, length, unit]
  root.walkAtRules((atRule) => {
    if (atRule.name === "container") {
      const params = squash(atRule.params);
      const read = params.match(/^(?:(?!not\b)([\w-]+) )?\((max|min)-width: ?([\d.]+)(px|rem|em)\)$/);
      const name = read?.[1] ?? "";
      if (!read || (name && ![...containers.values()].includes(name))) {
        fail(atRule, `cannot rewrite "@container ${atRule.params}"`);
        return;
      }
      const id = `c${hash(params)}`;
      queries.set(id, [id, name, read[2], Number(read[3]), read[4]]);
      report.containers.push(params);
      atRule.walkRules((rule) => {
        if (insideKeyframes(rule)) return;
        rule.selector = splitTopLevel(rule.selector)
          .map((selector) => insideContainer(selector, id))
          .join(",\n");
      });
      atRule.replaceWith(atRule.nodes);
    } else if (["layer", "scope", "starting-style", "property"].includes(atRule.name)) {
      fail(atRule, `@${atRule.name} is not handled`);
    }
  });

  /* --- declarations ---------------------------------------------------- */
  root.walkDecls((decl) => {
    if (/^(rotate|scale)$/.test(decl.prop)) fail(decl, `${decl.prop}: use transform`);
    if (decl.prop === "translate" && decl.value !== "none") {
      const axes = splitTopLevel(squash(decl.value), " ").filter(Boolean);
      const clash = decl.parent.nodes.some((node) => node.prop === "transform");
      if (axes.length > 2 || clash) fail(decl, `cannot turn translate: ${decl.value} into transform`);
      else {
        report.translated.push(squash(decl.parent.selector));
        decl.prop = "transform";
        decl.value = `translate(${axes.join(", ")})`;
        // Only for an engine that has both (tests with `force`): move once.
        decl.cloneAfter({ prop: "translate", value: "none" });
      }
    }
    if (/\b(?:round|mod|rem)\(/.test(decl.value) && !insideSupports(decl, "round(")) {
      fail(decl, "round() outside @supports");
    }
    if (decl.value.includes("color-mix(")) {
      try {
        let value = decl.value;
        for (const call of colorMixCalls(value).reverse()) {
          value = value.slice(0, call.start) + replaceMix(decl, call.text) + value.slice(call.end);
        }
        decl.value = value;
      } catch (error) {
        fail(decl, error.message);
      }
    }
    decl.value = decl.value.replace(VIEWPORT_UNIT, "$1$2");
  });

  /* --- local properties inside mixes ----------------------------------- */
  const inlineRules = [];
  for (const [id, { expression, names, fallbacks }] of localMixes) {
    const sites = new Map(); // rule → Map(property → value)
    for (const name of names) {
      for (const decl of locals.get(name) ?? []) {
        const values = sites.get(decl.parent) ?? new Map();
        values.set(name, original.get(decl));
        sites.set(decl.parent, values);
      }
    }
    const inlineSites = names.flatMap((name) =>
      (inline[name] ?? []).map((site) => ({ ...site, name })),
    );
    const valueFor = (values) => {
      // A rule that sets one of two must set the other, or an ancestor's value
      // would be lost in the precomputed result.
      const missing = names.filter((name) => !values.has(name));
      if (missing.length) throw new Error(`${missing.join(", ")} is not set next to the others`);
      return `var(${legacyVar(globalMix(withValues(expression, values)))})`;
    };
    try {
      if (sites.size === 0 && inlineSites.length === 0 && fallbacks.size < names.length) {
        throw new Error(`no rule sets ${names.join(", ")} and it has no fallback`);
      }
      for (const [rule, values] of sites) {
        rule.append({ prop: legacyVar(id), value: valueFor(values) });
      }
      for (const { selector, value, name } of inlineSites) {
        const rule = postcss.rule({ selector });
        rule.append({ prop: legacyVar(id), value: valueFor(new Map([[name, value]])) });
        inlineRules.push(rule);
      }
    } catch (error) {
      report.errors.push(`${expression}: ${error.message}`);
    }
  }
  root.append(...inlineRules);

  /* --- theme blocks for the computed colours --------------------------- */
  const colors = new Map(); // id → { expression, values: env → rgba }
  for (const [id, expression] of globalMixes) {
    const values = {};
    try {
      for (const env of ENVIRONMENTS) {
        values[env] = formatColor(evaluateColor(substitute(expression, tokens[env], new Map())));
      }
      colors.set(id, { expression, values });
    } catch (error) {
      report.errors.push(`${expression}: ${error.message}`);
    }
  }

  const blocks = [];
  // A block restates only what it would not already inherit from those before it.
  const block = (selector, env, inherited) => {
    const lines = [...colors]
      .filter(([, { values }]) => inherited(values) !== values[env])
      .map(([id, { values }]) => `  ${legacyVar(id)}: ${values[env]};`);
    if (lines.length) blocks.push(`${selector} {\n${lines.join("\n")}\n}`);
  };
  block(":root", "dark", () => undefined);
  block(':root[data-fynns-theme="light"]', "light", (values) => values.dark);
  block(':root[data-fynns-platform="mobile"]', "mobile-dark", (values) => values.dark);
  block(':root[data-fynns-platform="mobile"][data-fynns-theme="light"]', "mobile-light", (values) =>
    values["mobile-dark"] !== values.dark ? values["mobile-dark"] : values.light,
  );

  const hasEntries = [...entries.values()].map(({ id, argument, scopes, branches }) => ({
    id,
    argument,
    // "*" holds every candidate: asking the others too would only repeat work.
    scopes: scopes.has("*") ? ["*"] : [...scopes].sort(),
    branches,
  }));
  // Attributes a mark can depend on: the runtime watches only these.
  const attributes = new Set(["class", "id", "disabled", "checked", "open", "type", "hidden"]);
  for (const { scopes, branches } of hasEntries) {
    for (const text of [...scopes, ...branches.map((branch) => branch.selector)]) {
      for (const [, name] of text.matchAll(/\[\s*([\w-]+)/g)) attributes.add(name);
    }
  }

  const body = root.toString().replace(/\n{3,}/g, "\n\n").trim();
  return {
    css: `${blocks.join("\n")}\n${body}\n`,
    hasEntries,
    hasAttributes: [...attributes].sort(),
    containers: [...containers],
    containerQueries: [...queries.values()],
    libraryEnd,
    mixes: [...colors].map(([id, entry]) => ({ id, ...entry })),
    localMixes: [...localMixes].map(([id, { expression, names }]) => ({ id, expression, names })),
    report,
  };
}
