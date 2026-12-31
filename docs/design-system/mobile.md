# Mobile platform and large text

← back to [Design system index](../DESIGN_SYSTEM.md)

Two switches on `<html>`, both off by default. With neither set, the library
looks and behaves as it did without them. Nothing is persisted: the app stores
the user's choice and applies it on start, before the first render (applying it
later makes the sizes visibly transition).

```ts
import { applyFynnsPlatform, applyFynnsTextSize } from "@fynns/ui";

applyFynnsPlatform("mobile"); // "default" removes the attribute
applyFynnsTextSize("large"); // "default" | "large" (112.5%) | "xlarge" (125%)
```

`getFynnsPlatform()` / `getFynnsTextSize()` read them back. Live demo: sandbox
`?demo=mobile` (query: `theme`, `size`, `platform`, `tab`, `lang`).

The `{ root }` option is only for the `<html>` of **another** document (an
iframe, a print window). The size switch changes the root font size and the
rules are written against `:root`, so on any other element it does nothing.

## Safe areas need `viewport-fit=cover`

`env(safe-area-inset-*)` is zero unless the host page asks for the full screen.
The library cannot set this for you:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

In mobile mode `--fynns-safe-area-{top,right,bottom,left}` follow those insets,
and the screen-edge surfaces use them: TopAppBar, NavigationBar, BottomAppBar,
BottomSheet, FullscreenDialog, centered Dialog, modal NavigationDrawer (the
sheet grows by the inset on its edge), EndAside as a bottom sheet (home
indicator), snackbar. A centred BottomSheet pads its sides only by what its
margin does not already cover. Use the same tokens for your own edge-flush
chrome.

- **Bars that are not on a screen edge** (a preview, a sample inside a card)
  still get the padding. Set the four tokens to `0px` on their wrapper.
- **Snackbar above a bottom bar:** the library cannot know what sits at the
  bottom of your screen. Set it on `<html>`:
  `--fynns-snackbar-offset-bottom: var(--fynns-navbar-height);`

## What `data-fynns-platform="mobile"` changes

- Touch targets of at least 44×44 for Button / IconButton (`size="sm"` is
  drawn at 44px, not only hit-tested), Tabs, ToggleGroup, drawer items, snackbar
  dismiss, BottomAppBar actions.
- NavigationBar: 24px icons, larger labels. Up to five destinations fit four
  CJK characters each at 360px and every text size; longer labels ellipsize.
- Tabs scroll sideways instead of squeezing, also next to another control, and
  keep the current tab in view unless the user has scrolled away from it. Tabs
  in TopAppBar `trailing` take at most half the screen.
- ToggleGroup segments are at least 44px wide; a group too long for its host
  scrolls sideways.
- Pagination wraps onto more lines instead of leaving the screen.
- ChatComposer fits a host narrower than its 20rem floor, and its action row
  wraps, so Send stays visible.
- SplitButton centers its main label; without the switch it sits a few pixels
  high.
- Light theme: darker muted text, accent and status colors. Count badges on
  NavigationBar / NavigationRail use the on-accent ink in both themes.
- Devices without hover (`hover: none`) do not keep hover paint after a tap on
  Button, IconButton, SplitButton, menu triggers, InfoHint, Tabs, ToggleGroup,
  NavigationBar, List or Timeline. Pressed and selected states stay.

### Not enlarged

These keep the size they have without the switch. Give them their own spacing on
touch screens, or offer a larger route to the same action:

- ChatComposer: its buttons, menus and toggles (44px controls overlap in one
  row on a 360px screen).
- DatePicker previous / next buttons and day cells, TimePicker.
- Autocomplete results, NumberInput steppers, `size="sm"` inputs.
- Slider thumbs, carousel dots.
- Chip, Switch, Checkbox, Tree rows, StatusBar.

## Large text

Tokens are in `rem`, so type, spacing and controls scale together, on top of
the user's system or browser setting. Check your own layouts at 360px wide with
`xlarge`: rows wrap, titles ellipsize, fixed pixel heights break.

## Long text in Timeline and List

Both ellipsize by default, which hides most of a title on a phone. Turn on
`wrap` per component; it needs neither switch.

```tsx
<Timeline wrap>
  <TimelineItem status="done" statusLabel="Done" headline="Picked up" trailingSupportingText="9 June" />
  <TimelineItem status="current" statusLabel="Now" headline="Out for delivery" />
  <TimelineItem status="upcoming" headline="Signed for" />
</Timeline>
<List wrap>…</List>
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

`status` works with or without `wrap`: `done` is a filled circle with a check,
`current` a ring with a dot (`aria-current="step"`), `upcoming` a hollow circle
with a dashed line into it. Give every item of a timeline a status, or none.

`statusLabel` is the visible, localized tag. Without it screen readers get the
**English** words `Done` / `Current` / `Upcoming`, so a UI in any other language
must pass `statusLabel`. On narrow screens, use it together with `wrap`: a
one-line row gives the headline priority, and the tag is ellipsized or, with a
long date, not drawn at all.

## Bottom sheets

`<BottomSheet dragToDismiss>` lets the handle and title area be dragged down to
close. It works with or without the platform switch. The body keeps scrolling
normally, so keep a visible close path (Escape, scrim, or an action) as well.

## Full-screen image viewer

`ImageViewer` is a dialog by default. `layout="fullscreen"` is the touch viewer
for documents and photos; it needs neither switch.

```tsx
<ImageViewer
  layout="fullscreen"
  images={pages}
  index={index}
  onIndexChange={setIndex}
  open={open}
  onOpenChange={setOpen}
  loadingLabel="Loading page" // screen readers only
/>
```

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
- Controls clear the safe areas in mobile mode (see above); captions scroll past
  30% of the screen height. Under 30rem wide, a caption that does not fit one
  line between the pager buttons gets its own row above them, and the bottom bar
  stays within 40% of the screen.
- **The system back button (or back gesture) does not close the viewer.** Push a
  history entry when you open it and close it on `popstate`, or use your
  platform's back handler.


## Old web views (Chromium 99 to 110)

Without help an old engine drops every rule that uses `:has()` and every value
that uses `color-mix()`. `@fynn7/ui-design-core/legacy` brings them back. It is
opt-in: the main entry does not import it, and a current engine installs and
downloads nothing.

```ts
import { installLegacySupport } from "@fynn7/ui-design-core/legacy";

await installLegacySupport(); // resolves once the styles are in place
createRoot(root).render(<App />);
```

Build for the oldest engine you ship to (Vite):

```ts
build: { target: "chrome99", cssTarget: "chrome99" }
```

The support feature-detects; it never reads the user agent. It returns
`{ active, uninstall() }`. The stylesheet is imported as `legacy.css?inline`, a
Vite feature: with another bundler, make that import yield the file as a string.

What it does:

- adds a copy of the library stylesheet, rewritten, right after the library's
  own rules (your later rules and token overrides still win);
- computes each `color-mix()` from the library's tokens, for dark, light and the
  mobile platform;
- marks the elements each `:has()` matches with `data-fynns-has`, before the
  next paint;
- turns `dvh` into `vh` and `translate` into `transform`;
- below Chromium 105, answers the library's `@container` queries itself: it
  measures each query container and marks it with `data-fynns-cq`;
- below Chromium 102, stops focus and clicks inside `inert` subtrees.

What stays different on an old engine:

- **A colour token you override** does not change the colours mixed from it.
- **Mixes of `currentColor`** (button press and hover layers, a few dividers and
  rings) use the page's text colour, so on a filled button the layer is lighter
  or darker than it should be.
- **Container queries** (below Chromium 105) follow a resize one frame late, and
  your own `@container` rules stay unsupported.
- **Measuring on first render** (below Chromium 105): the marks arrive after
  React's layout effects, so code that reads a size there sees the page without
  them. Watch the element with a `ResizeObserver` instead of measuring once.
- **`inert`** content is still read by screen readers.
- **Your own CSS** is not rewritten.
- Chromium below 99 is not supported.

`npm run check:compat` fails on CSS or JavaScript that would break this, and on
stale generated files (`npm run gen:legacy`). `npm run test:legacy` runs the
phone demo in a real old build named by `FYNNS_OLD_CHROMIUM` (or one each in
`FYNNS_LEGACY_CHROMIUM_99` and `_114`); with none set it fails.
