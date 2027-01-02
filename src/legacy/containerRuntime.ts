/**
 * The library's size container queries, answered by script wherever `legacy.css`
 * is installed (that sheet has no `@container`): every query container says in
 * `data-fynns-cq` which of the library's conditions it meets (`id`) and which it
 * does not (`!id`), and the sheet selects on that. A new container is answered
 * before it is first painted, a resized one a frame later.
 */

const ATTRIBUTE = "data-fynns-cq";

export type Container = readonly [
  selector: string,
  /** `""` for a container without a name. */
  name: string,
];

export type ContainerQuery = readonly [
  id: string,
  /** `""` asks whatever container is nearest. */
  name: string,
  bound: "max" | "min",
  length: number,
  unit: "px" | "rem" | "em",
];

/** The width a query sees: the content box. `null` while there is no box. */
function contentWidth(element: Element): number | null {
  if (element.getClientRects().length === 0) return null;
  const style = getComputedStyle(element);
  const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
  return element.clientWidth - padding;
}

const fontSize = (element: Element) => parseFloat(getComputedStyle(element).fontSize) || 16;

export function startContainerRuntime(
  containers: readonly Container[],
  queries: readonly ContainerQuery[],
  root: Document = document,
): () => void {
  const selector = containers.map(([container]) => container).join(",");
  if (!selector) return () => {};
  const tracked = new Map<Element, string>();

  const answer = (element: Element, name: string) => {
    const width = contentWidth(element);
    if (width === null) return;
    const value = queries
      .filter(([, asked]) => asked === "" || asked === name)
      .map(([id, , bound, length, unit]) => {
        const scale = unit === "px" ? 1 : fontSize(unit === "rem" ? root.documentElement : element);
        const limit = length * scale;
        return (bound === "max" ? width <= limit : width >= limit) ? id : `!${id}`;
      })
      .join(" ");
    if (element.getAttribute(ATTRIBUTE) !== value) element.setAttribute(ATTRIBUTE, value);
  };

  // Writing inside the resize callback would resize what it observes: the engine
  // reports that as an error. The next frame is soon enough for a resize.
  const resized = new Set<Element>();
  let frame = 0;
  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) resized.add(target);
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      for (const element of resized) {
        const name = tracked.get(element);
        if (name !== undefined) answer(element, name);
      }
      resized.clear();
    });
  });

  const scan = () => {
    for (const element of tracked.keys()) {
      if (element.isConnected && element.matches(selector)) continue;
      sizes.unobserve(element);
      tracked.delete(element);
      element.removeAttribute(ATTRIBUTE);
    }
    for (const element of root.querySelectorAll(selector)) {
      if (tracked.has(element)) continue;
      const found = containers.find(([container]) => element.matches(container));
      if (!found) continue;
      tracked.set(element, found[1]);
      sizes.observe(element);
      answer(element, found[1]);
    }
  };

  // Which elements are containers can hang on classes and on `:has()` marks.
  const attributes = [...selector.matchAll(/\[\s*([\w-]+)/g)].map(([, name]) => name);
  const changes = new MutationObserver(scan);
  changes.observe(root.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [...new Set(["class", ...attributes])],
  });
  scan();

  return () => {
    changes.disconnect();
    sizes.disconnect();
    cancelAnimationFrame(frame);
    for (const element of tracked.keys()) element.removeAttribute(ATTRIBUTE);
    tracked.clear();
  };
}
