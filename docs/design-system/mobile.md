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

## Safe areas need `viewport-fit=cover`

`env(safe-area-inset-*)` is zero unless the host page asks for the full screen.
The library cannot set this for you:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

In mobile mode `--fynns-safe-area-{top,right,bottom,left}` follow those insets,
and the screen-edge surfaces use them: TopAppBar, NavigationBar, BottomAppBar,
BottomSheet, FullscreenDialog, centered Dialog, snackbar. Use the same tokens
for your own edge-flush chrome.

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
- Tabs scroll sideways instead of squeezing, and keep the current tab in view.
- Light theme: darker muted text, accent and status colors.
- Devices without hover (`hover: none`) do not keep hover paint after a tap on
  Button, Tabs, ToggleGroup, NavigationBar, List or Timeline. Pressed and
  selected states stay.

Not enlarged: Chip, Switch, Checkbox, Tree rows, DatePicker / TimePicker cells.
Give those their own spacing on touch screens.

## Large text

Tokens are in `rem`, so type, spacing and controls scale together, on top of
the user's system or browser setting. Check your own layouts at 360px wide with
`xlarge`: rows wrap, titles ellipsize, fixed pixel heights break.

## Bottom sheets

`<BottomSheet dragToDismiss>` lets the handle and title area be dragged down to
close. It works with or without the platform switch. The body keeps scrolling
normally, so keep a visible close path (Escape, scrim, or an action) as well.
