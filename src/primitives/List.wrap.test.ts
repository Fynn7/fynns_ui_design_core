import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { DropdownMenu, DropdownMenuItem } from "./DropdownMenu";
import { IconButton } from "./IconButton";
import { ChevronRightIcon, MoreHorizontalIcon, TrashIcon } from "./icons";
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

  it("keeps trailing text under the title column, apart from row chrome", () => {
    const list = dom(
      h(
        List,
        { wrap: true },
        h(ListItem, {
          headline: "Sample box",
          trailingSupportingText: "Friday",
          trailing: h(ChevronRightIcon),
        }),
      ),
    );
    const main = list.querySelector(".fynns-list-item > .fynns-list-item-main")!;
    expect([...main.children].map((el) => el.textContent)).toEqual(["Sample box", "Friday"]);
    const chrome = list.querySelector(".fynns-list-item > .fynns-list-item-trailing")!;
    expect(chrome.querySelector("svg")).toBeTruthy();
    expect(chrome.textContent).toBe("");
  });

  it("leaves trailing text in the row when the end action is a button", () => {
    const list = dom(
      h(
        List,
        { wrap: true },
        h(ListItem, {
          headline: "Sample box",
          trailingSupportingText: "Friday",
          trailing: h(Button, null, "Book"),
        }),
      ),
    );
    expect(list.querySelector(".fynns-list-item-main")!.textContent).toBe("Sample boxFriday");
    expect(list.querySelector(".fynns-list-item-trailing--end")!.textContent).toBe("Book");
  });

  const hostClasses = (props: Record<string, unknown>) => {
    // Not `dom()`: React puts a preload `<link>` for a picture before the list.
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      h(List, { wrap: true }, h(ListItem, { headline: "a", ...props })),
    );
    return host.querySelector("li")!.classList;
  };

  it("allows more room for decorative trailing that is not an icon", () => {
    const wide = "fynns-list-item-host--wrap-chrome-wide";
    expect(hostClasses({ trailing: h("span", null, "Needs a signature") }).contains(wide)).toBe(true);
    expect(hostClasses({ trailing: "New" }).contains(wide)).toBe(true);
    expect(hostClasses({ trailing: h(ChevronRightIcon) }).contains(wide)).toBe(false);
    expect(hostClasses({ trailing: h("span", null, h(ChevronRightIcon)) }).contains(wide)).toBe(false);
    expect(hostClasses({ trailing: "" }).contains(wide)).toBe(false);
    expect(hostClasses({}).contains(wide)).toBe(false);
  });

  it("allows more room for a leading picture larger than an icon", () => {
    const wide = "fynns-list-item-host--wrap-lead-wide";
    const picture = (width?: number | string) => h("img", { src: "a.png", alt: "", width });
    for (const leading of [picture(96), picture("96"), picture(), h("span", null, picture(96))]) {
      expect(hostClasses({ leading }).contains(wide)).toBe(true);
    }
    for (const leading of [picture(40), picture("32"), h(TrashIcon), h(Avatar, { name: "North Depot" })]) {
      expect(hostClasses({ leading }).contains(wide)).toBe(false);
    }
  });

  it("treats a menu button with a chevron as a wide end action", () => {
    const wide = "fynns-list-item-host--wrap-wide";
    const menu = (props: Record<string, unknown>) =>
      h(
        DropdownMenu,
        { ariaLabel: "More", trigger: h(MoreHorizontalIcon), ...props },
        h(DropdownMenuItem, { onSelect: () => {} }, "Open"),
      );
    expect(hostClasses({ trailing: menu({}) }).contains(wide)).toBe(true);
    expect(hostClasses({ trailing: menu({ iconOnly: true }) }).contains(wide)).toBe(false);
  });

  it.each(["", false, true, null] as const)("treats %j as no trailing text", (blank) => {
    const list = dom(
      h(List, { wrap: true }, h(ListItem, { headline: "a", trailingSupportingText: blank })),
    );
    expect(list.querySelector(".fynns-list-item-trailing, .fynns-list-item-trailing-text")).toBeNull();
  });
});
