import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IconButton } from "./IconButton";
import { TrashIcon } from "./icons";
import { List, ListItem } from "./List";

function dom(node: ReactElement): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(node);
  return host.firstElementChild as HTMLElement;
}

describe("List wrap", () => {
  it("renders the full text without overflow tooltips", () => {
    const list = dom(
      h(
        List,
        { wrap: true },
        h(ListItem, {
          overline: "PK-2049",
          headline: "Sample box",
          supportingText: "Waiting for pickup",
          trailingSupportingText: "Friday",
        }),
      ),
    );
    expect(list.getAttribute("data-wrap")).toBe("true");
    expect(list.querySelector(".fynns-overflow-tip, .fynns-tooltip-trigger")).toBeNull();
    expect(list.textContent).toBe("PK-2049Sample boxWaiting for pickupFriday");
    const row = list.querySelector(".fynns-list-item")!;
    expect(row.classList.contains("fynns-list-item--wrap")).toBe(true);
    expect(row.classList.contains("fynns-list-item--overline")).toBe(true);
    expect(list.querySelector(".fynns-list-item-trailing--meta")).toBeTruthy();
  });

  it("keeps row actions outside the row and nested lists unwrapped", () => {
    const list = dom(
      h(
        List,
        { wrap: true },
        h(
          ListItem,
          {
            headline: "Batch",
            trailing: h(IconButton, { "aria-label": "Remove" }, h(TrashIcon)),
            "aria-expanded": true,
            onClick: () => {},
          },
          h(List, null, h(ListItem, { headline: "Nested" })),
        ),
      ),
    );
    const li = list.querySelector("li")!;
    expect(li.classList.contains("fynns-list-item-host--wrap")).toBe(true);
    expect(li.querySelector(".fynns-list-item-trailing--end button")).toBeTruthy();
    const inner = list.querySelector(".fynns-list-item-detail ul")!;
    expect(inner.hasAttribute("data-wrap")).toBe(false);
    expect(inner.querySelector(".fynns-overflow-tip")).toBeTruthy();
    expect(inner.querySelector(".fynns-list-item--wrap")).toBeNull();
  });
});
