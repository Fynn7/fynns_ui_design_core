# Mobile platform and large text

← back to [Design system index](../DESIGN_SYSTEM.md)

For a web app that runs on phones, in a browser or a web view. Everything here
is opt-in: with none of it turned on, the library looks and behaves as it does
on a desktop. **No real phone was tested** (see [Limits](#limits)).

| You need | Use | Needs the mobile switch |
| --- | --- | --- |
| Safe areas, 44px targets, phone layout fixes | `applyFynnsPlatform("mobile")` | — |
| Larger text | `applyFynnsTextSize("large")` | no |
| Long titles shown in full | `wrap` on `Timeline` / `List` | no |
| Progress steps | `status` / `statusLabel` on `TimelineItem` | no |
| Drag a sheet down to close it | `dragToDismiss` on `BottomSheet` | no |
| Read a photo or a document page | `layout="fullscreen"` on `ImageViewer` | no |
| Android WebView or Chromium 99 to 110 | `@fynn7/ui-design-core/legacy` | no |

Live demo: sandbox `?demo=mobile` (query: `theme`, `size`, `platform`, `tab`,
`lang`; the demo turns the mobile switch on unless `platform=default`).

## Open it in a minute

Install the library first ([`llm/CONSUME.md`](../../llm/CONSUME.md)). Then:

1. **Platform** and 2. **text size**, before the first render:

```tsx
// src/main.tsx
import { createRoot } from "react-dom/client";
import { applyFynnsPlatform, applyFynnsTextSize } from "@fynns/ui";
import { installLegacySupport } from "@fynn7/ui-design-core/legacy";
import { App } from "./App";

applyFynnsPlatform("mobile");
applyFynnsTextSize("default"); // or the size your user chose
await installLegacySupport(); // step 4

createRoot(document.getElementById("root")!).render(<App />);
```

3. **Viewport**, in `index.html`. Without `viewport-fit=cover` every safe area
   is zero:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

4. **Old web views:** the `installLegacySupport()` call above, and a build for
   the oldest engine you ship to:

```ts
// vite.config.ts: add `build` to the config you already have
import { defineConfig } from "vite";

export default defineConfig({
  build: { target: "chrome99", cssTarget: "chrome99" },
});
```

Skip step 4 (the import, the call and the build setting) if every engine you
ship to is Chromium 111 or newer. Without that build target, Vite's default
rejects the top-level `await`, so keep or drop both together.

## Platform switch

`applyFynnsPlatform("mobile")` sets `data-fynns-platform="mobile"` on `<html>`;
`"default"` removes it. `getFynnsPlatform()` reads it back.

Nothing is persisted, here or for the text size: the app stores the user's
choice and applies it on start, before the first render. Applying it later makes
the sizes visibly transition.

The `{ root }` option is only for the `<html>` of **another** document (an
iframe, a print window). The rules are written against `:root`, so on any other
element it does nothing.

```ts
import { applyFynnsPlatform } from "@fynns/ui";

const frame = document.querySelector("iframe")!;
applyFynnsPlatform("mobile", { root: frame.contentDocument!.documentElement });
```

### What the switch changes

- Targets of at least 44×44 for Button, IconButton and menu triggers
  (`size="sm"` is drawn at 44px, not only hit-tested), Tabs, ToggleGroup,
  drawer items, snackbar dismiss and BottomAppBar actions. Inputs, the Select,
  Autocomplete and SearchBar fields, and menu rows are at least 44px high.
- NavigationBar: 24px icons, larger labels. Up to five destinations fit four
  CJK characters each at 360px and every text size; longer labels ellipsize.
- Tabs scroll sideways instead of squeezing, also next to another control, and
  keep the current tab in view unless the user has scrolled away from it. Tabs
  in TopAppBar `trailing` take at most half the screen.
- ToggleGroup segments are at least 44px wide and never narrower than their
  label; columns stay equal while they fit. A group too long for its host
  scrolls sideways and keeps the selected segment in view. In a `ControlRow`
  it scrolls inside the control column. A wrapper of your own that is a flex or
  grid item needs `min-width: 0`, or it widens with the group.
- Pagination wraps onto more lines instead of leaving the screen.
- ChatComposer fits a host narrower than its 20rem floor, and its action row
  wraps, so Send stays visible.
- SplitButton centers its main label; without the switch it sits a few pixels
  high.
- Dialogs: a centered Dialog keeps at least a 12px gutter and its foot wraps,
  FullscreenDialog has no panel border or rounded corners, and a half-height
  BottomSheet keeps a usable body at large text.
- Scrolling inside a dialog, sheet, drawer or menu does not carry on to the
  page behind it.
- Light theme: darker muted text, accent and status colors. Count badges on
  NavigationBar / NavigationRail use the on-accent ink in both themes.
- Devices without hover (`hover: none`) do not keep hover paint after a tap on
  Button, IconButton, SplitButton, menu triggers, InfoHint, Tabs, ToggleGroup,
  NavigationBar, List or Timeline. Pressed and selected states stay.

### Not enlarged

These stay under 44px. Give them their own spacing on touch screens, or offer a
larger route to the same action:

- ChatComposer: its buttons, menus and toggles (44px controls overlap in one
  row on a 360px screen).
- Chat transcript: thinking and activity disclosure rows, citation chips.
- DatePicker previous / next buttons and day cells; the AM / PM buttons of
  TimePicker (its hour and minute fields are large).
- Result rows of SearchBar, Autocomplete and Select; CommandPalette rows.
- NumberInput steppers, a `size="sm"` input with no button in it (with one it
  grows to the regular height), and OtpInput cells (narrower than 44px).
- Slider thumbs, carousel dots.
- Chip, Switch, Checkbox, Radio, Tree rows, StatusBar.
- Text-sized triggers: the expand / collapse toggle of expandable content, an
  InfoHint with a `label`.

## Large text

`applyFynnsTextSize` takes `"default"`, `"large"` (112.5%) or `"xlarge"`
(125%); `getFynnsTextSize()` reads it back. It needs no platform switch.

```ts
import { applyFynnsTextSize } from "@fynns/ui";

applyFynnsTextSize("xlarge");
```

It sets the root font size. Tokens are in `rem`, so type, spacing and controls
scale together, on top of the user's system or browser setting. Check your own
layouts at 360px wide with `xlarge`: rows wrap, titles ellipsize, fixed pixel
heights break.

## Safe areas

`env(safe-area-inset-*)` is zero unless the host page asks for the full screen
with `viewport-fit=cover` (step 3). The library cannot set this for you.

In mobile mode `--fynns-safe-area-{top,right,bottom,left}` follow those insets;
without the switch they are `0px`. These surfaces use them: TopAppBar,
NavigationBar, BottomAppBar, BottomSheet, FullscreenDialog, centered Dialog,
modal NavigationDrawer (the sheet grows by the inset on its edge), EndAside as a
bottom sheet (home indicator), snackbar, and the full-screen ImageViewer. A
centred BottomSheet pads its sides only by what its margin does not already
cover.

**Not** inset: the `Drawer` side sheet, NavigationRail and StatusBar. Use the
same tokens for those and for your own edge-flush chrome:

```css
.order-actions {
  padding-bottom: var(--fynns-safe-area-bottom);
}
```

**Bars that are not on a screen edge** (a preview, a sample inside a card) still
get the padding. Set the tokens to `0px` on their wrapper:

```css
.order-preview {
  --fynns-safe-area-top: 0px;
  --fynns-safe-area-right: 0px;
  --fynns-safe-area-bottom: 0px;
  --fynns-safe-area-left: 0px;
}
```

## Snackbar above a bottom bar

The library cannot know what sits at the bottom of your screen. In mobile mode
the snackbar is raised by `--fynns-snackbar-offset-bottom` (default `0px`). Set
it on `:root`, because the snackbar is portaled to `<body>`:

```css
:root {
  --fynns-snackbar-offset-bottom: var(--fynns-navbar-height);
}
```

## Long text in Timeline and List

Both ellipsize by default, which hides most of a title on a phone. Turn on
`wrap` per component; it needs neither switch.

```tsx
import { List, ListItem, Timeline, TimelineItem } from "@fynns/ui";

export function Parcel() {
  return (
    <>
      <Timeline wrap>
        <TimelineItem status="done" statusLabel="Done" headline="Picked up" trailingSupportingText="9 June" />
        <TimelineItem status="current" statusLabel="Now" headline="Out for delivery" />
        <TimelineItem status="upcoming" statusLabel="Next" headline="Signed for" />
      </Timeline>
      <List wrap>
        <ListItem headline="Delivery note for the second floor office" trailingSupportingText="9 June" />
      </List>
    </>
  );
}
```

- Nothing is ellipsized and no overflow tooltip is mounted. Long words break
  anywhere.
- **Timeline:** the date and `statusLabel` take their own line above the
  headline, the node centers on that first line, and `trailingMetaAlign` has no
  effect. Row actions stay at the top end; where they would leave the text under
  half the row, they go below it.
- **List:** the title column keeps at least half the row. Trailing text sits
  level with the first line; when it does not fit beside the title it goes under
  it, also with `trailingMetaAlign="start"`. How early depends on the row: a
  leading icon, avatar or checkbox and end actions all take width. A leading
  picture, decorative text or a badge at the end, a Select, and a labeled or
  menu button (with its chevron) are allowed a generous width, so beside them
  the text usually goes under on a phone. An end action that does not fit takes
  its own line. Side insets shrink (`--fynns-list-wrap-inset-inline`,
  `--fynns-list-wrap-pad-inline`).
- **Where a List title can still get less than half.** The row is sized from
  what it is given, not measured:
  - A leading picture is a native `img`, `video` or `canvas` without a numeric
    `width` of 40 or less. It is allowed 6rem even when narrower. A picture
    wider than that, or a 96px one in a row narrower than about 280px, takes
    more than half.
  - A picture your own component draws is not seen: it counts like an avatar,
    and a large one squeezes the title or ends up above it.
  - A Select, an input or a cluster with a labeled Button that is wider than
    12rem, such as a button beside a long Select, can leave about 42% even on a
    wide screen.
- On a 390px screen a Timeline headline gets 300px when the page gutter is
  `--fynns-space-lg` (16px); the default 24px content column leaves about 290px.

### Status of a step

`TimelineItem status` works with or without `wrap`: `done` is a filled circle
with a check, `current` a ring with a dot (`aria-current="step"`), `upcoming` a
hollow circle with a dashed line into it. Give every item of a timeline a
status, or none.

`statusLabel` is the visible, localized tag. Without it screen readers get the
**English** words `Done` / `Current` / `Upcoming`, so a UI in any other language
must pass `statusLabel`. On narrow screens, use it together with `wrap`: a
one-line row gives the headline priority, and the tag is ellipsized or, with a
long date, not drawn at all.

## Bottom sheets

`dragToDismiss` lets the handle and title area be dragged down to close. It
works with or without the platform switch. The body keeps scrolling normally, so
keep a visible close path (Escape, scrim, or an action) as well.

```tsx
import { useState } from "react";
import { BottomSheet, Button } from "@fynns/ui";

export function OrderSheet() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Order</Button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Order" showCloseButton dragToDismiss>
        Two parcels, one signature.
      </BottomSheet>
    </>
  );
}
```

## Full-screen image viewer

`ImageViewer` is a dialog by default. `layout="fullscreen"` is the touch viewer
for documents and photos; it needs neither switch.

```tsx
import { useState } from "react";
import { Button, ImageViewer, type ImageViewerImage } from "@fynns/ui";

export function Pages({ pages }: { pages: ImageViewerImage[] }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  return (
    <>
      <Button onClick={() => setOpen(true)}>View pages</Button>
      <ImageViewer
        layout="fullscreen"
        images={pages}
        index={index}
        onIndexChange={setIndex}
        open={open}
        onOpenChange={setOpen}
        loadingLabel="Loading page" // screen readers only
      />
    </>
  );
}
```

The other labels default to English; pass `closeAriaLabel`,
`previousAriaLabel`, `nextAriaLabel` and `emptyLabel` in a localized UI.

- The picture fills the screen (`object-fit: contain`): a portrait page is as
  wide as a phone.
- **Touch:** pinch around the fingers; double tap between the whole picture and
  2.5×; up to 5×, or one image pixel per CSS px when that is further. A finger
  pans a zoomed picture; unzoomed, a sideways swipe turns the page. A tap hides
  or shows the controls.
- **Mouse and keyboard:** wheel or trackpad pinch zooms at the pointer, drag
  pans or turns, double click zooms, `+` `-` `0` zoom, arrows pan when zoomed
  and turn pages when not, `Esc` closes.
- A zoom that ends under 1.1× goes back to the whole picture.
- No pinch inside the viewer zooms the page. If the page is **already** zoomed
  when the viewer is open, the viewer hands every gesture to the browser so the
  reader can pinch back out, and takes them again at scale 1.
- A page shows a placeholder until it loads and `emptyLabel` if it fails; coming
  back to a failed page requests it again. The two neighbouring pages are
  loaded ahead.
- `index` is yours: if `onIndexChange` is ignored the page springs back.
- At the first and last page the pager button on that side is
  `aria-disabled`, not `disabled`: it keeps the focus, so a held `Enter` stops
  there.
- Zoom needs the loaded picture, and resets when another picture is shown.
- Controls clear the safe areas in mobile mode; captions scroll past 30% of the
  screen height. Under 30rem wide, a caption that does not fit one line between
  the pager buttons gets its own row above them, and the bottom bar stays within
  40% of the screen.

## System back button

The library does not touch the history, so the system back button (or back
gesture) does **not** close a viewer, sheet or dialog: it leaves the page. Push
a history entry when you open one and close it on `popstate`, or use your
router's or host app's back handler.

```tsx
import { useEffect, useState } from "react";
import { BottomSheet, Button } from "@fynns/ui";

export function SheetWithBack() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onPop = () => setOpen(false);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const show = () => {
    history.pushState({ sheet: true }, "");
    setOpen(true);
  };
  const close = () => {
    if (!open) return;
    setOpen(false);
    history.back(); // drop the entry pushed by `show`
  };

  return (
    <>
      <Button onClick={show}>Order</Button>
      <BottomSheet open={open} onClose={close} title="Order" showCloseButton>
        Two parcels, one signature.
      </BottomSheet>
    </>
  );
}
```

## Old web views (Chromium 99 to 110)

Without help an old engine drops every rule that uses `:has()` and every value
that uses `color-mix()`. `@fynn7/ui-design-core/legacy` brings them back. It is
opt-in: the main entry does not import it, and a current engine installs and
downloads nothing. Import it by the **package name**, not the `@fynns/ui` alias.

```ts
import { installLegacySupport } from "@fynn7/ui-design-core/legacy";

await installLegacySupport(); // resolves once the styles are in place
```

Build for the oldest engine you ship to (Vite):

```ts
build: { target: "chrome99", cssTarget: "chrome99" }
```

**Server rendering:** install after hydration. Installed before it, the marks are
attributes React did not render, and its development build reports a hydration
mismatch (it leaves them in place and nothing breaks). Installing first is fine
if you accept that warning; it spares old engines the moment before the styles
arrive.

The support feature-detects; it never reads the user agent. It returns
`{ active, uninstall() }`. If its files cannot be loaded it warns and resolves
with `active: false`. `installLegacySupport({ force: true })` installs on a
current engine too, for tests. The stylesheet is imported as
`legacy.css?inline`, a Vite feature: with another bundler, make that import
yield the file as a string.

What it does:

- adds a copy of the library stylesheet, rewritten, right after the library's
  own rules (your later rules and token overrides still win);
- computes each `color-mix()` from the library's tokens, for dark, light and the
  mobile platform;
- marks the elements each `:has()` matches with `data-fynns-has`, before the
  next paint;
- turns `dvh` into `vh` and `translate` into `transform`;
- wherever it adds the stylesheet (also Chromium 105–110, which have container
  queries but no `color-mix()`), answers the library's `@container` queries
  itself: it measures each query container and marks it with `data-fynns-cq`;
- below Chromium 102, stops focus and clicks inside `inert` subtrees.

What stays different on an old engine:

- **A colour token you override** does not change the colours mixed from it.
- **Mixes of `currentColor`** (button press and hover layers, a few dividers and
  rings) use the page's text colour, so on a filled button the layer is lighter
  or darker than it should be.
- **The library's container queries** follow a resize one frame late wherever
  the stylesheet is added. Below Chromium 105 your own `@container` rules stay
  unsupported.
- **Measuring on first render** (wherever the stylesheet is added): the marks
  arrive after React's layout effects, so code that reads a size there sees the
  page without them. Watch the element with a `ResizeObserver` instead of
  measuring once.
- **`inert`** content is still read by screen readers.
- **Long pages cost time.** Each change to the document marks it again, and that
  grows with its size. Measured in desktop Chromium 99 at a sixth of the CPU
  speed: 4–7 ms on the phone demo's tabs, about 30 ms on a list of 305 rows
  (3,300 elements). Page or virtualise lists much longer than that.
- **Your own CSS** is not rewritten.
- Chromium below 99 is not supported.

In the library's own repository, `npm run check:compat` fails on CSS or
JavaScript that would break this, and on stale generated files
(`npm run gen:legacy`). `npm run test:legacy` runs the phone demo in a real old
build named by `FYNNS_OLD_CHROMIUM` (or one each in
`FYNNS_LEGACY_CHROMIUM_99` and `_114`); with none set it fails.

## Limits

- **No real phone was tested.** Touch, safe areas and the old engines were
  checked in desktop browsers, with emulated touch and overridden inset values.
  Check on the devices you ship to, including the on-screen keyboard, which
  nothing here handles.
- Old engines run: desktop Windows builds of Chromium 99.0.4844.0 and
  114.0.5735.0. Android WebView itself, and Chromium 132 and 144, were not run.
- The browser tests run Chromium only. Safari (iOS included) and Firefox were
  not tested.
- The system back button is yours to handle ([above](#system-back-button)).
- Several controls stay under 44px ([list](#not-enlarged)).
