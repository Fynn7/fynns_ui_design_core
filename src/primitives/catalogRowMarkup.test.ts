/**
 * Markup of `Timeline` / `List` without `wrap` or `status`. The snapshots were
 * written before those props existed: they must not change.
 */
import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { ChevronRightIcon, TrashIcon } from "./icons";
import { List, ListItem } from "./List";
import { Timeline, TimelineItem } from "./Timeline";

/** One tag per line, so a failing snapshot points at the element. */
const markup = (node: ReactElement) => renderToStaticMarkup(node).replace(/></g, ">\n<");

const noop = () => {};
const remove = h(IconButton, { "aria-label": "Remove" }, h(TrashIcon));

describe("default markup", () => {
  it("Timeline", () => {
    expect(
      markup(
        h(
          Timeline,
          { "aria-label": "Route", trailingMetaAlign: "start" },
          h(TimelineItem, {
            headline: "Picked up",
            supportingText: "East branch",
            trailingSupportingText: "9 Jun",
            onClick: noop,
          }),
          h(TimelineItem, {
            headline: "Sorting centre",
            leading: h(TrashIcon),
            trailing: remove,
          }),
          h(TimelineItem, {
            headline: "Depot",
            trailing: h(ChevronRightIcon),
            trailingSupportingText: "12 Jun",
            disabled: true,
            onClick: noop,
          }),
          h(TimelineItem, { headline: "Out for delivery", defaultExpanded: true }, "Courier: Sam"),
        ),
      ),
    ).toMatchInlineSnapshot(`
      "<ol aria-label="Route" data-trailing-meta-align="start" class="fynns-timeline">
      <li class="fynns-timeline-item-host fynns-timeline-item-host--interactive">
      <button type="button" class="fynns-timeline-item fynns-timeline-item--2 fynns-timeline-item--interactive">
      <span class="fynns-timeline-node" aria-hidden="true">
      <span class="fynns-timeline-node-disc">
      </span>
      </span>
      <span class="fynns-timeline-item-content">
      <span class="fynns-timeline-item-copy">
      <span class="fynns-timeline-item-headline">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Picked up</span>
      </span>
      </span>
      <span class="fynns-timeline-item-supporting">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">East branch</span>
      </span>
      </span>
      </span>
      </span>
      <span class="fynns-timeline-item-trailing">
      <span class="fynns-timeline-item-trailing-text">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">9 Jun</span>
      </span>
      </span>
      </span>
      </button>
      </li>
      <li class="fynns-timeline-item-host fynns-timeline-item-host--with-end">
      <div class="fynns-timeline-item">
      <span class="fynns-timeline-node" aria-hidden="true">
      <span class="fynns-timeline-node-glyph">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="fynns-icon">
      <polyline points="3 6 5 6 21 6">
      </polyline>
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2">
      </path>
      <line x1="10" y1="11" x2="10" y2="17">
      </line>
      <line x1="14" y1="11" x2="14" y2="17">
      </line>
      </svg>
      </span>
      </span>
      <span class="fynns-timeline-item-content">
      <span class="fynns-timeline-item-copy">
      <span class="fynns-timeline-item-headline">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Sorting centre</span>
      </span>
      </span>
      </span>
      </span>
      </div>
      <span class="fynns-timeline-item-trailing fynns-timeline-item-trailing--end">
      <button aria-label="Remove" type="button" class="fynns-btn fynns-btn--ghost fynns-btn--icon">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="fynns-icon">
      <polyline points="3 6 5 6 21 6">
      </polyline>
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2">
      </path>
      <line x1="10" y1="11" x2="10" y2="17">
      </line>
      <line x1="14" y1="11" x2="14" y2="17">
      </line>
      </svg>
      </button>
      </span>
      </li>
      <li class="fynns-timeline-item-host">
      <button type="button" class="fynns-timeline-item fynns-timeline-item--interactive fynns-timeline-item--disabled" disabled="">
      <span class="fynns-timeline-node" aria-hidden="true">
      <span class="fynns-timeline-node-disc">
      </span>
      </span>
      <span class="fynns-timeline-item-content">
      <span class="fynns-timeline-item-copy">
      <span class="fynns-timeline-item-headline">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Depot</span>
      </span>
      </span>
      </span>
      </span>
      <span class="fynns-timeline-item-trailing">
      <span class="fynns-timeline-item-trailing-text">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">12 Jun</span>
      </span>
      </span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="fynns-icon">
      <path d="m9 18 6-6-6-6">
      </path>
      </svg>
      </span>
      </button>
      </li>
      <li class="fynns-timeline-item-host fynns-timeline-item-host--interactive fynns-timeline-item-host--with-detail fynns-timeline-item-host--expanded">
      <div class="fynns-timeline-item-row fynns-timeline-item-row--interactive">
      <button type="button" class="fynns-timeline-item fynns-timeline-item--interactive fynns-timeline-item--expanded" aria-expanded="true" aria-controls="_R_4_">
      <span class="fynns-timeline-node" aria-hidden="true">
      <span class="fynns-timeline-node-disc">
      </span>
      </span>
      <span class="fynns-timeline-item-content">
      <span class="fynns-timeline-item-chevron fynns-timeline-item-chevron--open" aria-hidden="true">
      <svg viewBox="0 0 16 16" width="16" height="16" fill="none">
      <path d="M6 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      </path>
      </svg>
      </span>
      <span class="fynns-timeline-item-copy">
      <span class="fynns-timeline-item-headline">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Out for delivery</span>
      </span>
      </span>
      </span>
      </span>
      </button>
      </div>
      <div id="_R_4_" class="fynns-timeline-item-detail">Courier: Sam</div>
      </li>
      </ol>"
    `);
  });

  it("List", () => {
    expect(
      markup(
        h(
          List,
          { "aria-label": "Parcels" },
          h(ListItem, { headline: "Office supplies" }),
          h(ListItem, {
            overline: "PK-2048",
            headline: "Sample box",
            supportingText: "Waiting for pickup",
            leading: h(TrashIcon),
            trailingSupportingText: "Tomorrow",
            selected: true,
            onClick: noop,
          }),
          h(ListItem, {
            headline: "Spare parts",
            supportingText: "Out for delivery",
            trailingSupportingText: "Today",
            trailing: remove,
            onClick: noop,
          }),
          h(ListItem, {
            headline: "Exchange return",
            trailingSupportingText: "Unmapped",
            trailing: h(Button, null, "Assign"),
          }),
          h(
            ListItem,
            { headline: "Batch", "aria-expanded": true, onClick: noop, trailing: h(ChevronRightIcon) },
            h(List, null, h(ListItem, { headline: "Nested", supportingText: "Child row" })),
          ),
        ),
      ),
    ).toMatchInlineSnapshot(`
      "<ul aria-label="Parcels" class="fynns-list">
      <li class="fynns-list-item-host">
      <div class="fynns-list-item fynns-list-item--1">
      <span class="fynns-list-item-content">
      <span class="fynns-list-item-headline">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Office supplies</span>
      </span>
      </span>
      </span>
      </div>
      </li>
      <li class="fynns-list-item-host fynns-list-item-host--interactive fynns-list-item-host--selected">
      <button type="button" class="fynns-list-item fynns-list-item--3 fynns-list-item--selected fynns-list-item--interactive" aria-current="true">
      <span class="fynns-list-item-leading">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="fynns-icon">
      <polyline points="3 6 5 6 21 6">
      </polyline>
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2">
      </path>
      <line x1="10" y1="11" x2="10" y2="17">
      </line>
      <line x1="14" y1="11" x2="14" y2="17">
      </line>
      </svg>
      </span>
      <span class="fynns-list-item-content">
      <span class="fynns-list-item-overline">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">PK-2048</span>
      </span>
      </span>
      <span class="fynns-list-item-headline">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Sample box</span>
      </span>
      </span>
      <span class="fynns-list-item-supporting">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Waiting for pickup</span>
      </span>
      </span>
      </span>
      <span class="fynns-list-item-trailing">
      <span class="fynns-list-item-trailing-text">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Tomorrow</span>
      </span>
      </span>
      </span>
      </button>
      </li>
      <li class="fynns-list-item-host fynns-list-item-host--interactive fynns-list-item-host--with-end">
      <button type="button" class="fynns-list-item fynns-list-item--2 fynns-list-item--interactive">
      <span class="fynns-list-item-content">
      <span class="fynns-list-item-headline">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Spare parts</span>
      </span>
      </span>
      <span class="fynns-list-item-supporting">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Out for delivery</span>
      </span>
      </span>
      </span>
      <span class="fynns-list-item-trailing">
      <span class="fynns-list-item-trailing-text">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Today</span>
      </span>
      </span>
      </span>
      </button>
      <span class="fynns-list-item-trailing fynns-list-item-trailing--end">
      <button aria-label="Remove" type="button" class="fynns-btn fynns-btn--ghost fynns-btn--icon">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="fynns-icon">
      <polyline points="3 6 5 6 21 6">
      </polyline>
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2">
      </path>
      <line x1="10" y1="11" x2="10" y2="17">
      </line>
      <line x1="14" y1="11" x2="14" y2="17">
      </line>
      </svg>
      </button>
      </span>
      </li>
      <li class="fynns-list-item-host fynns-list-item-host--with-end">
      <div class="fynns-list-item fynns-list-item--1">
      <span class="fynns-list-item-content">
      <span class="fynns-list-item-headline">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Exchange return</span>
      </span>
      </span>
      </span>
      <span class="fynns-list-item-trailing">
      <span class="fynns-list-item-trailing-text">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Unmapped</span>
      </span>
      </span>
      </span>
      </div>
      <span class="fynns-list-item-trailing fynns-list-item-trailing--end">
      <button type="button" class="fynns-btn fynns-btn--primary">
      <span class="fynns-btn-label">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Assign</span>
      </span>
      </span>
      </button>
      </span>
      </li>
      <li class="fynns-list-item-host fynns-list-item-host--interactive fynns-list-item-host--with-detail fynns-list-item-host--disclosure">
      <div class="fynns-list-item-row fynns-list-item-row--interactive">
      <button type="button" class="fynns-list-item fynns-list-item--1 fynns-list-item--interactive" aria-expanded="true">
      <span class="fynns-list-item-content">
      <span class="fynns-list-item-headline">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Batch</span>
      </span>
      </span>
      </span>
      <span class="fynns-list-item-trailing">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="fynns-icon">
      <path d="m9 18 6-6-6-6">
      </path>
      </svg>
      </span>
      </button>
      </div>
      <div class="fynns-expand" data-state="open" aria-hidden="false">
      <div class="fynns-expand-inner">
      <div class="fynns-list-item-detail">
      <ul class="fynns-list">
      <li class="fynns-list-item-host">
      <div class="fynns-list-item fynns-list-item--2">
      <span class="fynns-list-item-content">
      <span class="fynns-list-item-headline">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Nested</span>
      </span>
      </span>
      <span class="fynns-list-item-supporting">
      <span class="fynns-tooltip-trigger fynns-overflow-tip">
      <span class="fynns-overflow-tip-label" data-overflowing="false">Child row</span>
      </span>
      </span>
      </span>
      </div>
      </li>
      </ul>
      </div>
      </div>
      </div>
      </li>
      </ul>"
    `);
  });
});
