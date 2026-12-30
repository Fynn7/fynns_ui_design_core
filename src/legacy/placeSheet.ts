/**
 * Puts the rewritten sheet right after the library's own rules, so it overrides
 * those and nothing that came after them: the app's later rules and token
 * overrides keep winning, as they do on a modern engine. A bundle often holds
 * library and app styles in one sheet, so the rules go into it one by one.
 */

/** Top-level rules of a stylesheet's text. */
export function splitRules(css: string): string[] {
  const rules: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < css.length; i += 1) {
    const char = css[i];
    if (char === "\\") i += 1;
    else if (char === '"' || char === "'") {
      for (i += 1; i < css.length && css[i] !== char; i += 1) if (css[i] === "\\") i += 1;
    } else if (char === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      i = end < 0 ? css.length : end + 1;
    } else if (char === "{") depth += 1;
    else if ((char === "}" && --depth === 0) || (char === ";" && depth === 0)) {
      rules.push(css.slice(start, i + 1).trim());
      start = i + 1;
    }
  }
  return rules;
}

/** Bundlers and engines differ in spacing only. */
const compact = (selector: string) => selector.replace(/\s+/g, "");

/** Whether this is, or holds, the library's last rule (`end` is compact). */
const isLibraryEnd = (rule: CSSRule, end: string): boolean => {
  const { selectorText } = rule as CSSStyleRule;
  if (selectorText !== undefined) return compact(selectorText) === end;
  const { cssRules } = rule as CSSGroupingRule;
  return cssRules !== undefined && Array.from(cssRules).some((inner) => isLibraryEnd(inner, end));
};

function insertAfterLibrary(rules: string[], end: string, root: Document, own?: CSSStyleSheet | null) {
  for (const sheet of Array.from(root.styleSheets).reverse()) {
    if (sheet === own) continue;
    let existing: CSSRuleList;
    try {
      existing = sheet.cssRules;
    } catch {
      continue; // Another origin.
    }
    for (let index = existing.length - 1; index >= 0; index -= 1) {
      if (!isLibraryEnd(existing[index], end)) continue;
      const inserted = new Set<CSSRule>();
      let at = index + 1;
      for (const rule of rules) {
        try {
          sheet.insertRule(rule, at);
          inserted.add(sheet.cssRules[at]);
          at += 1;
        } catch {
          // A selector this engine does not know, which it would drop anyway.
        }
      }
      return () => {
        for (let i = sheet.cssRules.length - 1; i >= 0; i -= 1) {
          if (inserted.has(sheet.cssRules[i])) sheet.deleteRule(i);
        }
      };
    }
  }
  return null;
}

/** `libraryEnd`: the selector of the library's last rule. Returns what removes it again. */
export function placeSheet(css: string, libraryEnd: string, root: Document = document): () => void {
  const rules = splitRules(css);
  const end = compact(libraryEnd);
  let remove = insertAfterLibrary(rules, end, root);
  if (remove) return remove;

  // The library styles are not there (yet): a sheet of its own, moved in when they arrive.
  const style = root.createElement("style");
  style.setAttribute("data-fynns-legacy", "");
  style.textContent = css;
  root.head.append(style);
  const retry = () => {
    remove = insertAfterLibrary(rules, end, root, style.sheet);
    if (!remove) return;
    stop();
    style.remove();
  };
  const observer = new MutationObserver(retry);
  const stop = () => {
    observer.disconnect();
    root.head.removeEventListener("load", retry, true);
  };
  observer.observe(root.head, { childList: true });
  root.head.addEventListener("load", retry, true);
  return () => {
    stop();
    style.remove();
    remove?.();
  };
}
