import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Carousel, CarouselItem } from "./Carousel";
import { SearchBar } from "./SearchBar";

let root: Root;
let host: HTMLDivElement;
let mounted = false;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  mounted = true;
});

afterEach(() => {
  if (mounted) act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const render = (node: ReactNode) => act(() => root.render(node));
const unmount = () => {
  act(() => root.unmount());
  mounted = false;
};
const wait = (ms: number) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));

function carousel(onIndexChange: (index: number) => void) {
  return createElement(
    Carousel,
    { ariaLabel: "Parcels", defaultIndex: 1, onIndexChange, children: null },
    ...["one", "two"].map((name) => createElement(CarouselItem, { key: name, children: name })),
  );
}

it("does not report a carousel index after unmount", async () => {
  const onIndexChange = vi.fn();
  render(carousel(onIndexChange));
  await wait(100); // initial alignment stops ignoring scroll events
  const track = host.querySelector("[data-carousel-index]")!.parentElement!;
  act(() => void track.dispatchEvent(new Event("scroll")));
  unmount();
  await wait(50);
  expect(onIndexChange).not.toHaveBeenCalled();
});

function searchBar(onExpandedChange: (expanded: boolean) => void) {
  return createElement(SearchBar, {
    value: "",
    onChange: () => undefined,
    ariaLabel: "Search",
    expanded: true,
    onExpandedChange,
  });
}

it("collapses the search bar on blur, but not once it is gone", async () => {
  const onExpandedChange = vi.fn();
  render(searchBar(onExpandedChange));
  const input = host.querySelector("input")!;
  act(() => input.focus());
  onExpandedChange.mockClear();
  act(() => input.blur());
  await wait(50);
  expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith(false);

  act(() => input.focus());
  onExpandedChange.mockClear();
  act(() => input.blur());
  unmount();
  await wait(50);
  expect(onExpandedChange).not.toHaveBeenCalled();
});
