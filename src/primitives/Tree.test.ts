import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Tree, TreeItem } from "./Tree";

function folderWithLeaf(icons?: boolean): string {
  const glyph = createElement("svg", { "data-glyph": "" });
  return renderToStaticMarkup(
    createElement(
      Tree,
      { label: "Files", ...(icons === undefined ? {} : { icons }) },
      createElement(
        TreeItem,
        { id: "dir", label: "dir", icon: glyph, defaultExpanded: true },
        createElement(TreeItem, { id: "dir/a", label: "a", icon: glyph }),
      ),
    ),
  );
}

function doc(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

describe("Tree icon variant", () => {
  it("defaults to text-only rows and ignores TreeItem icon", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const d = doc(folderWithLeaf());
    expect(d.querySelector(".fynns-tree")?.classList.contains("fynns-tree--icons")).toBe(false);
    expect(d.querySelectorAll(".fynns-tree-item-icon")).toHaveLength(0);
    warn.mockRestore();
  });

  it("renders every row's icon with `icons`", () => {
    const d = doc(folderWithLeaf(true));
    expect(d.querySelector(".fynns-tree")?.classList.contains("fynns-tree--icons")).toBe(true);
    expect(d.querySelectorAll(".fynns-tree-item-icon")).toHaveLength(2);
  });
});

describe("Tree indent geometry", () => {
  it("leaves carry no chevron spacer, so a child starts on its parent's content column", () => {
    const d = doc(folderWithLeaf(true));
    const [branch, leaf] = Array.from(d.querySelectorAll<HTMLElement>('[role="treeitem"]'));
    expect(branch!.querySelector(".fynns-tree-item-chevron")).not.toBeNull();
    expect(leaf!.querySelector(".fynns-tree-item-chevron")).toBeNull();
    // depth 1 = exactly one indent step (= chevron slot) past the parent row.
    expect(branch!.style.paddingInlineStart).toContain("* 0");
    expect(leaf!.style.paddingInlineStart).toContain("* 1");
  });
});
