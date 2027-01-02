/**
 * `:has()` for engines without it. Each distinct argument of the library's
 * `:has()` selectors has an id; this marks the elements it matches with
 * `data-fynns-has~="id"`, which `legacy.css` selects on. Marks are recomputed
 * in the MutationObserver callback, so before the next paint.
 */

const ATTRIBUTE = "data-fynns-has";

export type HasBranch = readonly [
  /** `""` (descendant), `">"`, `"+"` or `"~"`. */
  combinator: string,
  /** First compound of the argument: where the search starts. */
  anchor: string,
  /** The argument as written, combinator included. */
  selector: string,
];

export type HasEntry = {
  readonly id: string;
  /** Candidate elements: the classes of each compound the argument follows. */
  readonly scopes: readonly string[];
  readonly branches: readonly HasBranch[];
};

/** What can change a match without changing the document. */
const STATES = {
  focus: { pattern: /:focus/, events: ["focusin", "focusout", "keydown", "pointerdown"] },
  hover: { pattern: /:hover/, events: ["pointerover", "pointerout"] },
  active: {
    pattern: /:active/,
    events: ["pointerdown", "pointerup", "pointercancel", "keydown", "keyup"],
  },
  checked: { pattern: /:checked/, events: ["change", "input", "reset"] },
} as const;

type State = keyof typeof STATES;

/** `:active` applies after the handlers of the press have run. */
const ACTIVE_SETTLE_MS = 120;

export type HasRuntime = {
  /** Recompute every mark now. */
  flush(): void;
  /** Remove listeners and marks. */
  stop(): void;
};

export function startHasRuntime(
  entries: readonly HasEntry[],
  attributes: readonly string[],
  root: Document = document,
): HasRuntime {
  const marks: Element[][] = entries.map(() => []);
  const byState = new Map<State, number[]>();
  for (const [index, entry] of entries.entries()) {
    for (const state of Object.keys(STATES) as State[]) {
      if (entry.branches.some(([, , selector]) => STATES[state].pattern.test(selector))) {
        byState.set(state, [...(byState.get(state) ?? []), index]);
      }
    }
  }

  // Most lookups are one class. One pass over the document finds all of them
  // at once; it holds until a change is seen. (A live collection per class
  // walks the document again for each of them after every change.)
  const single = /^\.[\w-]+$/;
  const byClass = new Map<string, Element[]>();
  for (const { scopes, branches } of entries) {
    for (const selector of [...scopes, ...branches.map(([, anchor]) => anchor)]) {
      if (single.test(selector)) byClass.set(selector.slice(1), []);
    }
  }
  const all = root.getElementsByTagName("*");
  let indexed = false;
  const classIndex = () => {
    if (indexed) return byClass;
    for (const list of byClass.values()) list.length = 0;
    for (let i = 0; i < all.length; i += 1) {
      const names = all[i].classList;
      for (let j = 0; j < names.length; j += 1) byClass.get(names[j])?.push(all[i]);
    }
    indexed = true;
    return byClass;
  };
  let searched = new Map<string, NodeListOf<Element>>();
  const lookup = (selector: string): ArrayLike<Element> & Iterable<Element> => {
    if (single.test(selector)) return classIndex().get(selector.slice(1))!;
    let found = searched.get(selector);
    if (!found) searched.set(selector, (found = root.querySelectorAll(selector)));
    return found;
  };

  const matches = (element: Element, [combinator, , selector]: HasBranch): boolean => {
    if (combinator !== "+" && combinator !== "~") {
      return element.querySelector(`:scope ${selector}`) !== null;
    }
    const compound = selector.slice(1);
    for (let next = element.nextElementSibling; next; next = next.nextElementSibling) {
      if (next.matches(compound)) return true;
      if (combinator === "+") break;
    }
    return false;
  };

  /**
   * The argument as one compound, or `""`: then every element that relates to a
   * match of it that way is a subject, and nothing has to be searched for.
   */
  const lone = ([combinator, , selector]: HasBranch) => {
    const compound = selector.slice(combinator.length).trim();
    return /[\s>+~]/.test(compound.replace(/\([^()]*\)|\[[^\]]*\]/g, "")) ? "" : compound;
  };

  const evaluate = ({ scopes, branches }: HasEntry): Element[] => {
    const found = new Set<Element>();
    const every = scopes[0] === "*";
    const scope = scopes.join(",");
    for (const branch of branches) {
      const [combinator, anchor] = branch;
      const anchors = lookup(anchor);
      if (anchors.length === 0) continue;
      const compound = lone(branch);
      if (!every) {
        const candidates = scopes.map(lookup);
        const count = candidates.reduce((sum, list) => sum + list.length, 0);
        if (count === 0) continue;
        // Search from whichever side is less work: walking up is cheap when
        // there is nothing to search for on the way.
        if (count <= anchors.length * (compound ? 0.25 : combinator ? 1 : 4)) {
          for (const list of candidates) {
            for (const element of list) if (matches(element, branch)) found.add(element);
          }
          continue;
        }
      }
      const step =
        combinator === "" || combinator === ">"
          ? (element: Element) => element.parentElement
          : (element: Element) => element.previousElementSibling;
      // Where one walk has been, every further step has been taken too.
      const walked = new Set<Element>();
      for (const start of anchors) {
        if (compound && !start.matches(compound)) continue;
        for (let next = step(start); next && !walked.has(next); next = step(next)) {
          walked.add(next);
          if (!found.has(next) && (every || next.matches(scope)) && (compound || matches(next, branch))) {
            found.add(next);
          }
          if (combinator === ">" || combinator === "+") break;
        }
      }
    }
    return [...found];
  };

  const write = () => {
    const wanted = new Map<Element, string>();
    for (const [index, elements] of marks.entries()) {
      const { id } = entries[index];
      for (const element of elements) {
        const value = wanted.get(element);
        wanted.set(element, value ? `${value} ${id}` : id);
      }
    }
    for (const element of root.querySelectorAll(`[${ATTRIBUTE}]`)) {
      if (!wanted.has(element)) element.removeAttribute(ATTRIBUTE);
    }
    for (const [element, value] of wanted) {
      if (element.getAttribute(ATTRIBUTE) !== value) element.setAttribute(ATTRIBUTE, value);
    }
  };

  const run = (only?: Iterable<number>) => {
    // Changes not yet delivered to the observer would be lost: take all of them.
    const pending = observer.takeRecords().length > 0;
    if (pending) indexed = false;
    const all = only === undefined || pending;
    searched = new Map();
    for (const index of all ? entries.keys() : only) marks[index] = evaluate(entries[index]);
    write();
  };

  const observer = new MutationObserver((records) => {
    // Streaming text changes nothing unless a node turns empty or stops being so.
    const relevant = records.some(
      (record) =>
        record.type !== "characterData" || !record.oldValue || !(record.target as CharacterData).data,
    );
    if (!relevant) return;
    indexed = false;
    run();
  });

  const dirty = new Set<number>();
  const schedule = (state: State) => {
    const indices = byState.get(state);
    if (!indices) return;
    if (dirty.size === 0) {
      queueMicrotask(() => {
        const due = [...dirty];
        dirty.clear();
        if (!stopped) run(due);
      });
    }
    for (const index of indices) dirty.add(index);
  };

  let stopped = false;
  const listeners: [string, () => void][] = [];
  for (const state of byState.keys()) {
    const listener = () => {
      schedule(state);
      if (state === "active") window.setTimeout(() => schedule(state), ACTIVE_SETTLE_MS);
      // A form restores its values after the reset event.
      if (state === "checked") window.setTimeout(() => schedule(state));
    };
    for (const type of STATES[state].events) {
      root.addEventListener(type, listener, { capture: true, passive: true });
      listeners.push([type, listener]);
    }
  }

  // Setting `checked` from a script changes no attribute and fires no event.
  let restoreChecked = () => {};
  if (byState.has("checked")) {
    const prototype = HTMLInputElement.prototype;
    const original = Object.getOwnPropertyDescriptor(prototype, "checked");
    if (original?.set && original.configurable) {
      Object.defineProperty(prototype, "checked", {
        ...original,
        set(this: HTMLInputElement, value: boolean) {
          original.set!.call(this, value);
          schedule("checked");
        },
      });
      restoreChecked = () => Object.defineProperty(prototype, "checked", original);
    }
  }

  observer.observe(root.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    characterDataOldValue: true,
    attributes: true,
    attributeFilter: [...attributes],
  });
  run();

  return {
    flush: () => run(),
    stop() {
      stopped = true;
      observer.disconnect();
      for (const [type, listener] of listeners) root.removeEventListener(type, listener, true);
      restoreChecked();
      for (const element of root.querySelectorAll(`[${ATTRIBUTE}]`)) {
        element.removeAttribute(ATTRIBUTE);
      }
    },
  };
}
