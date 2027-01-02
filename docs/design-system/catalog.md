# Component catalog — Keep set

← back to [Design system index](../DESIGN_SYSTEM.md)

**Breaking surface:** only symbols demoed in sandbox Globals + Layouts + Preview
are public. Removed APIs and migration table:
[`llm/BREAKING_PURGE.md`](../../llm/BREAKING_PURGE.md). **Surface sync:**
`npm run check:wysiwyg` — every barrel value needs a demo (or companion);
Removed-table names must not be exported; never companion-park
`src/primitives/<Name>.tsx`. Import from `@fynns/ui`. Components emit `.fynns-*`
classes.

### Keep set (summary)

- **Actions:** Button, IconButton, SplitButton (M3 Expressive; no `danger` on
  SplitButton; sizes `sm`/`md`/`lg`; `ghost` on Button/IconButton), Fab,
  FabMenu / FabMenuItem
- **Fields:** Input, [TagInput](tag-input.md) (controlled chips + Enter/blur comma input), Textarea (default width 100%, autoGrow, soft
  `--fynns-layout-textarea-max-height` ≥ **0.5.103**; `spellCheck={false}`
  default), FieldHeader / FieldBlock, Select (**soft-deprecated ≥ 0.5.236** —
  anatomy + Pagination carve-out; prefer `DropdownMenu`), Autocomplete
  (body-region type-to-filter; chrome / global search stays `SearchBar`),
  OtpInput, NumberInput, SearchBar /
  SearchBarResult, Switch (dense track; `labelSide`), Checkbox, Radio, Chip /
  ChipSet (`assist`|`filter`|`input`|`suggestion` — never table-cell status),
  Slider, ToggleGroup, Tabs (M3 Primary underline)
- **Selection reference:** TextSelectionComposer wraps Textarea, CodeBlock or
  rendered text with an optional floating input + upward Send icon. Core owns
  selection capture, capsule chrome, floatingBox positioning and motion;
  consumers supply labels and `onSubmit({ prompt, selection: { text, start, end } })`.
  `reveal="hover"` (default) reveals after selecting and hovering the area;
  `reveal="selection"` reveals immediately. Keyboard/touch selection reveals in
  either mode; Tab enters the input, Enter sends (IME composition is respected),
  Shift+Tab / Escape return to the source. Hover does not steal focus; moving
  across the gap to the capsule keeps it open. Whitespace-only selections/prompts
  are ignored. Input focus preserves the captured reference; a new selection
  clears the draft. Source edits, outside click/focus and Escape dismiss it.
  Offsets are UTF-16 into the selected control's value, or the wrapper's
  `textContent` for rendered text; keep one logical source per wrapper. Async
  submission uses BusyRegion, prevents duplicate sends, closes on success and
  retains selection/draft with InlineAlert on rejection (`errorMessage`).
  Set `disabled` to turn the variant off. Override the theme token
  `--fynns-layout-selection-composer-width` for width. Live:
  `#text-selection-composer`. Import from `@fynns/ui`; do not rebuild selection
  geometry, send chrome or model calls inside the primitive.
- **Feedback:** SectionNotice (in-flow text, core disclosure and ghost actions;
  no arbitrary nested components; live `#section-notice`,
  [contract](section-notice.md)), WorkspaceNoticeStack (persistent actionable workspace overlays;
  core top/end stacking, ghost recovery/X, stable ids and enter/exit/reflow),
  Banner, InlineAlert (phrasing copy only — never nest List /
  FieldStack / CodeBlock inside), LoadingSkeleton / LinearProgress,
  CircularProgress (permanent archive / deprecated; strongly discouraged),
  BusyScrim `{ open, label, message?, value?, size?, indicator?, skeleton? }` /
  BusyRegion `{ busy, label, children?, message?, value?, size?, fill?,
  indicator?, skeleton? }` (content skeletons paint only bars over transparent
  backgrounds, including mounted-content refreshes; blocking skeleton backdrops
  are also transparent. Soft frosted blur + `--fynns-color-busy-region-mask`
  apply only to non-skeleton waits over mounted children; empty cold-start
  ≥ **0.5.191** has no content-sized mask island. No visible skeleton loading
  copy; explicit message / circular is permanently archived; real `value`
  uses one linear bar; `fill` for height-resolved cold-start), EmptyState,
  **Chat** family (see below), Snackbar (`snackbar()` + `<SnackbarHost />`),
  Tooltip, InfoHint (`icon` defaults to InfoIcon; completed/available result
  details use `icon={<CheckIcon aria-hidden />}` + meaningful `ariaLabel` /
  `content`; keep the stock hover/focus target, header `size="sm"`, no private
  tiny SVG/span triggers; live `#info-hint` / `#sandbox-status-hint`)

  Error feedback defaults to `snackbar`. Persistent actionable canvas errors use
  `WorkspaceNoticeStack`; plain persistent in-panel copy uses `InlineAlert`.
  InlineAlert is content-width and centers icon/text/close; pass `onDismiss`
  and localized `dismissAriaLabel` for its ghost X (16dp after the message).
  Never embed action Buttons or force full width. See
  [Workspace chrome and error feedback](workspace-chrome.md), live
  `#sandbox-inline-alert-dismiss`.

  Canvas workspace: one floating editing Toolbar, one top-bar ghost icon
  DropdownMenu for document commands, and `.fynns-workspace-panes` for a
  continuous canvas/EndAside row directly below TopAppBar. No second toolbar
  above the inspector. Live `#layouts-demo-canvas-workspace`.

  <a id="snackbar-action-variants"></a>
  **Snackbar action variants:** mount `<SnackbarHost />` once at the app root;
  call `snackbar(message, options)` from `@fynns/ui`. Core owns the surface,
  capsule button, close icon, positioning and motion. Live sandbox: `#snackbar`.

  | Parameter | Purpose / default |
  | --- | --- |
  | `message` | Feedback text (first argument) |
  | `severity` | `"default"` / omitted = original theme surface; `"info"`, `"success"`, `"warning"`, `"error"` = flat tones matching InlineAlert rendered on app-bg (12% semantic color, 88% app canvas) |
  | `icon` | Default variant has no icon; status variants have matching icons. `true` enables the default info icon, `false` / `null` hides icons, a ReactNode replaces one |
  | `action: { label, onClick, variant? }` | One labeled action; `variant: "tonal"` gives a filled capsule; omitted / `"ghost"` keeps the text action |
  | `dismissible` | Show / hide the trailing X; defaults to `true` for indefinite duration |
  | `dismissAriaLabel` | Localized accessible close label; defaults to `"Dismiss"` |
  | `duration` | `"short"` = 4s, `"long"` = 10s, `"indefinite"` = until action / dismissal / replacement; with action defaults to indefinite, otherwise short |

  ```tsx
  import { snackbar, SnackbarHost } from "@fynns/ui";

  // Mount <SnackbarHost /> once next to the app shell.
  snackbar("Draft saved"); // Original theme surface, no icon.
  snackbar("Draft saved", { icon: true }); // Optional info icon, same surface.
  snackbar("Request failed. Please try again.", {
    severity: "error", duration: "long", dismissible: true,
  });
  snackbar("Informational notice", { severity: "info", icon: false });

  // Capsule action + close X; stays visible until acted on or dismissed.
  snackbar("Draft saved", {
    action: { label: "View draft", onClick: openDraft, variant: "tonal" },
    dismissible: true,
    dismissAriaLabel: "Dismiss",
  });

  // Capsule action without X; automatically dismisses after 10 seconds.
  snackbar("Draft saved", {
    action: { label: "View draft", onClick: openDraft, variant: "tonal" },
    dismissible: false,
    duration: "long",
  });
  ```

  Clicking the action invokes `onClick`, then dismisses that snackbar. If the
  callback shows a new snackbar, the new one stays visible. With no X, prefer
  a finite duration; `indefinite` requires an action, `snackbar.dismiss(id)` or
  replacement to remove it. Consumers supply labels and callbacks; do not
  build another toast wrapper or override `.fynns-snackbar*` CSS.
  Status backgrounds use `--fynns-color-snackbar-*-surface`: the original
  InlineAlert's 12% semantic wash rendered on app-bg, stored as a flat opaque
  fill. Keep on-surface body text and semantic icons. No frosted glass,
  backdrop blur, see-through content, white pastel or theme-toast mixing.
  InlineAlert's semantic tones remain the reference. Error snackbar uses `role="alert"` /
  assertive announcements; other variants use status / polite. Transient
  request failures use this API; persistent failures with recovery controls
  remain InlineAlert. Reduced motion fades without translation.
  **Snackbar never participates in app layout.** Mount one root SnackbarHost;
  it portals a fixed overlay to `document.body`. Opening, replacing and
  dismissing feedback must leave shell, nav, FillColumn, thread, composer and
  preview geometry unchanged. Never reserve a footer row, spacer, dynamic
  padding or reduced shell height for a snackbar. Flat status fills stay
  uniform over text and controls; never shift the app or change InlineAlert.

  **Loading placement (hard):** [Sweep skeleton convention](loading.md).

  | Scene | Use | Do **not** |
  | --- | --- | --- |
  | Application startup / reopen | `AppLoadingScreen` with automatic configured icon → initials Avatar → core mark, opaque theme background and logo sweep | Whole-window text skeleton; translucent startup overlay; invented product logo; visible loading copy / ring |
  | Explicit in-app blocking content wait | `BusyScrim` with matching content layout; prefer sectional BusyRegion | Reuse as application startup; EmptyState + ring; revived BlockingLoadingOverlay |
  | Pane / Chat cold-start | `BusyRegion busy fill` as shell / FillColumn child, PageScroll → `.fynns-content-column`, or ChatThread.empty; thick text rows adapt to the resolved pane height with core-owned insets; omit `lines`, hide section FieldHint until ready; no frosted mask | Clear well padding; fixed six-row ceiling strip; content-sized unit-stack/Card around a pane wait; EmptyState as loading; FieldHint + busy in one well; broken PageScroll height chain |
  | Dialog/Card body load | `BusyRegion` (+ `fill` if height resolved); no pager siblings under empty overlay; drawer SearchBar **above** BusyRegion | Bare CircularProgress as body; wrap List+Select+Pagination so chrome flickers |
  | Refresh over existing | BusyRegion around List/table only | Unmount → EmptyState; consumer `surface-*` wash; wrap whole Card |
  | Known % / unknown wait | real `value` → linear bar / content wait → matching large skeleton, accessible-only label | Stack ring+bar; nest progress in `message` |
  | Button/icon slot | Existing `loading` ring is permanently archived / deprecated; prefer disabled + aria-busy action and content skeleton. Legacy calls keep **`runLoadingTask` / `useLoadingTask`** (≥ **0.5.177**) | Page-level CircularProgress in the slot; bare `setLoading(true)` with no timeout/abort clear path |
  | Multi-action footer | **At most one** `loading` in cluster | Twin `loading={busy}` indicators |
  | Card batch CTA + path List rows | Legacy only: **one** archived ring: batch → Card primary only; per-row → that IconButton only (≥ **0.5.265**) | Card `loading` **and** every row Refresh `loading` for the same run |
  | Section wait + chrome | BusyRegion only; header/foot `disabled` without `loading` | BusyRegion + chrome loading |
  | Zero-result catalog | `EmptyState` (`fill` if sole pane body) | EmptyState as loading; content-sized EmptyState as sole canvas child |
  | Hang / cancel guard | `runBusyTask` / `runLoadingTask` with `timeoutMs` and/or `signal` (+ `onError` for toast) | Forever BusyRegion/Scrim/`loading` when fetch never settles; empty catalog painted as BusyRegion |
  | Pane cold-start fail | Clear busy → `InlineAlert` + short FieldHint + end-align Retry (≥ **0.5.178**) | Permanent `fill`; EmptyState as load-fail shell; silent empty |
  | Confirm while loading | `ConfirmDialog` `onAbort` → `useLoadingTask().abort()` (≥ **0.5.177**) | `blockCloseWhileLoading` with no abort — Cancel/Esc trap forever |
  | Chat generate busy | Pair `ChatComposer` `busy` with `onStop` | `busy` without `onStop` (Send locked / Esc dead) |

  **Error surface pick (hard — consumer AppError maps here; core has no ErrorCode):**

  | Scene | Use | Do **not** |
  | --- | --- | --- |
  | Pane / Card recoverable fail | `InlineAlert` + short hint + end-align Retry | EmptyState as 500 shell; snackbar alone (vanishes) |
  | Persistent app announcement | `Banner` + actions / dismiss | InlineAlert in TopAppBar; snackbar |
  | Instant op result / light fail | `snackbar` (± one action) | Whole-page EmptyState; Banner |
  | Chat generate fail | `ChatMessage` `error` + `onRetry` | Duplicate the same line as InlineAlert |
  | Zero-result catalog | `EmptyState` | EmptyState as loading or as API-fail shell |
  | Field validation | `errorText` / FieldHint error | InlineAlert wrapping one Input |
  | Probe OK/Fail | `.fynns-list-item-status` ± InfoHint danger | Chip / InlineAlert inside List headline |
  | Machine `code` | Consumer `AppError { code, message, … }` → map to the row above | Put ErrorCode / AppError on core `snackbar` API |

  **paint-before-work:** `afterNextPaint` / `yieldToMain` /
  `runBusyTask(setBusy, task, options?)` / `useBusyTask()` /
  `runLoadingTask` / `useLoadingTask` (≥ **0.5.177**) — `flushSync` busy on →
  wait one paint → then run the async task so the skeleton can paint
  before work. Does **not** keep the sweep smooth through long sync / WASM compile
  on the main thread (use a Worker or `yieldToMain` slices for that). Prefer
  over `setBusy(true)` then immediately blocking work.
  **Hang guards (≥ 0.5.177):** pass `timeoutMs` and/or `signal` so timeout /
  abort **race** the task and clear busy even when the task ignores
  `ctx.signal`. `onError(err, { reason })` observes (`reject` | `timeout` |
  `abort`) before rethrow — map to snackbar / InlineAlert in the **consumer**
  (do **not** put AppError / ErrorCode on core snackbar). Concurrent runs:
  default `concurrency: "generation"` (stale `finally` must not clear a newer
  busy); `"refcount"` for nested; `"exclusive"` aborts the previous
  controller. Live `#busy-paint` / `#sandbox-busy-task-timeout` /
  `#sandbox-busy-task-abort` / `#sandbox-busy-task-generation` /
  `#sandbox-button-loading-task` / `#sandbox-confirm-loading-trap`.

  **Chat:** `Chat` / `ChatThread` / `ChatComposer` / `ChatScrollToBottom` /
  `ChatMessage` (`user`|`assistant`|`system`; prefer `markdown` /
  `ChatMarkdown` L2 GFM: paragraphs, AT, fenced→CodeBlock, lists, GFM task
  labels as plain items, inline marks — not full tables/raw HTML).
  `ChatMessage.streaming` sets `ChatMarkdown reveal` for the tail word fade;
  do not enable `reveal` on recorded history.

  - **Shell:** `Chat` full-height flex; soft min
    `min(var(--fynns-layout-chat-min-width), 100%)`. Parent must resolve height —
    Preview above Chat → wrap with **`FillColumn`** (`header` = Preview,
    `children` = Chat or pane-boot `BusyRegion` `fill`). Only `ChatThread`
    scrolls (`role="log"` + `fynns-scroll`); composer docks at root; scroll-to-
    bottom = 32dp elevated IconButton (not Fab); it stays visually above any
    overlay scrollbar crossing its footprint. `empty` prefers `EmptyState`;
    empty-thread starter prompts = app-owned full-width clickable
    **`Surface` `variant="soft"` `padded` `interactive`** rows inside
    `ChatThread.empty`
    (unit-stack under EmptyState; **outer** edges = `.fynns-chat-composer-shell`
    — stay inside `.fynns-chat-thread-inner` pad; **never** negative-margin
    breakout that flush-aligns with `form.fynns-chat-composer`; **inner** pad =
    equal `--fynns-layout-content-inset` all edges — never rem/`px` or mixed
    block/inline; wrap with text). App-owned rotate: **M3 Shared Axis Y** —
    incoming in-flow rises ~40% + fade (`--fynns-duration-slow` /
    `--fynns-ease-out`); outgoing absolute overlay exits up + fade
    (`--fynns-duration-base` / `--fynns-ease-emphasized`); reduced-motion =
    instant. `interactive` = Button-grammar state-layer hover/press. Do **not**
    use `Chip`/`ChipSet` or a dedicated starter primitive. Live `#chat` Empty.
  - **Active conversation menu:** place **`ChatSessionMenu`** directly inside
    `Chat`, before `ChatThread`. Core reserves a seat at the well's top-right
    (standalone: 16dp top / end; FillColumn + own TopAppBar: well edge aligned
    to the bar's end inset, with symmetric hover-circle clearance around its divider), outside the scrolling log, with one ghost
    `MoreHorizontalIcon`, localized `label` for Tooltip + aria-label, and an
    end-aligned portaled `DropdownMenu`. Pass `activeSessionId` (null disables
    the trigger) and `renderMenu(sessionId)` returning `DropdownMenuItem`,
    separators and `DropdownMenuSub` for nested choices such as Export chat
    as… → Markdown (.md) / JSON (.json). The consumer owns callbacks, formats,
    persistence and extra items; core owns appearance, floating positioning,
    keyboard navigation and dismissal. Changing session ID or disabling the
    menu closes the old menu tree. This targets the active conversation,
    separately from sidebar multi-selection. Do not add private positioning,
    trigger CSS or a second toolbar; keep Rename in the navigation item's
    context menu. Recipe: [CHAT_SESSION_MENU.md](../../llm/CHAT_SESSION_MENU.md).
    Live: `#layouts-demo-chat-product` / `#layouts-demo-chat-aside`.
  - **Session-history menus:** use **`ChatSessionsDrawer`** (a composed
    `NavigationDrawer` with scoped Ctrl / Cmd+A, Ctrl click, Shift range and
    Ctrl+Shift additive range selection). Full selection uses the same batch
    menu path as partial selection, including unrevealed rows. Pass
    `labels.deleteSelected` + `onDeleteSelected`, or `renderMenu(context)` for
    custom item / selection / area actions. Selection stays separate from the
    active conversation. General lists and grouped sidebars use
    **`SelectionArea`** + `scope.getItemProps` / `scope.menuTrigger`;
    drawer host bindings go through `bodyProps`. Contract and recipes:
    [`LIST_SELECTION.md`](../../llm/LIST_SELECTION.md). Live:
    `#sandbox-list-selection`. The drawer defaults to `standard` and also
    supports `modal`.
    Pass `{ id, label, disabled? }` sessions, controlled `activeSessionId`,
    localized `labels`, and `onNewChat` / `onSelect` / `onRename` / `onDelete` /
    `onDeleteAll` callbacks. Row right-click = Rename + danger Delete;
    blank scroll-body right-click = New chat + danger Delete all. Top More
    exposes Delete all; row More exposes the same row actions. Core owns
    mutually exclusive menus, Shift+F10 / Menu key, footer pinning, skeleton /
    empty / error states, and RevealMore (5 / 5; optional `reveal` window).
    Identity order is caller-owned; use `reveal.resetKey` only when the source
    changes, not on every poll. Right-click never selects a session. Consumers
    own rename / confirmation dialogs and persistence; do not duplicate menu
    state, DOM target lookup, coordinates, or row action CSS. Live:
    `#sandbox-chat-sessions-drawer` / `#layouts-demo-chat-sessions-drawer`.
  - **Product / session host (default for chat-like UIs):** compose
    **`ClippedNavShell`** (or drill-in with `navKey`; omit TopAppBar on
    new-chat landing) + session **`NavigationDrawer`**
    (`NavigationDrawerNewChat` ghost labeled New chat + optional More; empty
    list `EmptyState` sm; session Items **label-only by default** — leading
    `icon` opt-in only when the glyph carries meaning ≥ **0.5.298**; row
    trailing prefer More; footer account) + main
     **`FillColumn` → `Chat`**. For a narrow-screen session overlay, render
     `NavigationDrawer` `variant="modal"` and pass the same account row through
     `footer`; the session list remains in `children`. A content `Drawer`
     scrolls all of its children together and does not pin an appended account
     row. **New-chat landing:** greeting `EmptyState` + soft starters
     **centered above**; **`ChatComposer` inside `ChatThread.empty`**
    pinned to the column bottom with the same
    `--fynns-chat-composer-inset-block` as a docked Chat composer (collapse
    docked composer row). Active thread: composer under `ChatThread` inside
    Chat. Flat **destination** roots stay on `DestinationAppShell`. Do **not**
    put `ChatComposer` in FillColumn `footer` or use `PageScroll` as the chat
    main scroll. Live `#layouts-demo-chat-product` /
    `#sandbox-navdrawer-session-chrome` (clean) /
    `#sandbox-navdrawer-session-icon` (opt-in icon). Failure: CONSUMER_TREATY
    chat product / session host wrong tree /
    session history leading icon by default.
  - **Main vs aside:** **main** = column ceiling `--fynns-layout-chat-max-width`
    (**48rem**); user bubble **70%** of host (`radius-22`,
    `--fynns-color-chat-user-bubble`); composer **100%** of same host
    (`radius-3xl`, ~44dp collapsed). Thread pad =
    `--fynns-chat-thread-pad-inline` → `dialog-inset`; composer inset **aliases**
    the thread token so bubble end and shell end align. **Aside**
    (`.fynns-chat-host--fill` / EndAside): host 100%; user bubble ceiling
    **100%**; composer 100%.
  - **Composer:** controlled `<textarea>` (not ChatGPT ProseMirror); Enter
    sends, Shift+Enter newline, Esc stops while `busy`; **CJK IME:** Enter
    during composition must **not** send. Collapsed ≈ one row; expanded =
    full-width text above toolbar — **do not auto-collapse a non-empty draft**
    (narrow hosts can hit update-depth loops). Cap:
    `--fynns-chat-composer-max-height` (13rem). Layout authority:
    [`llm/CHAT_COMPOSER_LAYOUT.md`](../../llm/CHAT_COMPOSER_LAYOUT.md).
  - **Message append:** `ChatMessage` / `ChatReveal` rows paint at full opacity
    in their final position. The thread grows downward; there is no per-row
    fade, rise, scale or stagger (ChatGPT appends in place). Wrap keyed
    non-message results in `ChatReveal` (including blocks added inside an
    existing answer). Main and EndAside use the same behavior. Live
    `#layouts-demo-chat-product` / `#layouts-demo-chat-aside`. See
    [`CHAT_MOTION.md`](../../llm/CHAT_MOTION.md).
  - **Message lifecycle:** `streaming` = newly mounted markdown words fade in
    (opacity only) plus a small ink dot after the newest glyph only while answer
    text exists + `aria-busy`; `error`/`onRetry` = failed-generation footer;
    `thinking`/`ChatThinking` = single-block reasoning (Wave 1), with
    `variant="status"` / `"disclosure"`; structured `details` owns muted text
    and nested disclosures with circular elbows and nesting guides (live
    `#thinking-reference` / `#thinking-details`), with all actions
    and results outside. The structured root heading-to-first-row gap is
    14dp (`thinking-root-gap`); `thinking-group-top` defaults to zero so
    the first nested row does not receive a second top inset.
    `ChatThinkingStack` owns equal spacing
    for consecutive mixed rows. `ChatActivity` summaries and `ChatThinking`
    share a short label→chevron gap; intrinsic headers must not stretch with
    their bodies. Live `#chat-chevron`. Keep the
    disclosure mounted with completed text after streaming, while the answer
    grows, and through later status/error states. `streaming={false}` only
    auto-collapses its body; the header and chevron stay available. Do not
    gate the slot on the current step or clear its text at completion. The
    trigger keeps its intrinsic label width, independent of body/answer length.
    `ChatActivity`/
    Step = multi-step tool tree (Wave 2 — **minimal** ≥ **0.5.272**: default
    status **mark** + continuous rail, no default tool icons / file artifacts;
    step band **2rem** + gap `unit-stack-gap` ≥ **0.5.273**;
    **done** marks = Timeline accent ≥ **0.5.274**;
    pulse rail masked under mark ≥ **0.5.275**;
    pending wash opaque + rail ends at last mark ≥ **0.5.276**;
    optional `icon` / `ChatActivityArtifact` for rare dense hosts; label tense:
    **active** = *-ing*, **done** = past; header may summarize latest completed
    milestone while later step still streams). `citations`/`ChatCitations`/
    `ChatCitationChip` under assistant (Tooltip `side="bottom"`). Idle
    `actions`: IconButton + Tooltip for Copy / Regenerate + More menu.
    Body sibling stack gap **16dp** from core — bare strings promoted to
    `.fynns-chat-message-prose`; do **not** patch with consumer CSS. ARIA:
    [`llm/CHAT_ARIA_PARITY.md`](../../llm/CHAT_ARIA_PARITY.md). User edit UX (not in
    core yet): [`llm/CHAT_USER_EDIT_UX.md`](../../llm/CHAT_USER_EDIT_UX.md). Live
    `#activity` / `#thinking`. `ChatQuestion` = Card + concise radio choices +
    final Other/Input by default; `onSubmit` adds validated Continue, `readOnly`
    retains the answered card in place. All chat events append chronologically;
    split thinking stacks at intervening cards/prompts. Live `#chat-question`;
    [`CHAT_SEQUENCE.md`](../../llm/CHAT_SEQUENCE.md).
- **Overlay / sheets:** Dialog / DialogShell / ConfirmDialog / FullscreenDialog
  (M3 basic + large inset workspace + full-screen). `ConfirmDialog` = title +
  supporting + foot
  (no close). `Dialog` optional `showCloseButton` for dismissible forms —
  **form bodies** (`FieldStack` / `FieldBlock` / `Textarea` / `CodeBlock`)
  stretch to the `size` ceiling (prefer `size="lg"` / M3 560dp). Centered
  code/configuration workspaces may use `size="viewport"`: it retains scrim
  margins + `radius-3xl`, resolves to a tokenized viewport share, and stretches
  a direct CodeBlock through the body (`autoGrow={false}` for editable). Use
  FullscreenDialog when the workflow truly owns the viewport. Centered
  non-confirm head block-start = `--fynns-layout-content-inset` (**18dp**, ≥
  **0.5.280**) — title ink top equals body-end / trailing primary IconButton
  bottom clearance (no consumer head-pad patch). Dismissible
  preference rows: `showCloseButton` + full-width `ControlStack` /
  `ControlRow` + track-only `Switch` (`label=""` + `ariaLabel`) — CloseIcon
  **glyph** end aligns with Switch track end. FullscreenDialog:
  `content-inset` head; **flush-start** when first body child is a bordered
  well (`CodeBlock` / `Surface` / `.fynns-table-wrap`) — live
  `#fullscreen-flush`. Drawer (~400dp modal **content** sheet ≠ NavigationDrawer),
  BottomSheet, DropdownMenu (+ Item/CheckboxItem/Group/Separator; catalog
  IconButton strips → `iconOnly` ghost), ContextMenu / ContextMenuTrigger,
  CommandPalette (Spotlight / ⌘K; apps own accelerator; live `#command-palette`)
- **Dates / time:** DatePicker / DatePickerDialog / DateRangePicker /
  DateRangePickerDialog, TimePicker / TimePickerDialog (**no dial / clock-face
  variant — permanent skip**)
- **Chrome:** TopAppBar (edge-flush — no outer radius/card frame), BottomAppBar,
  StatusBar / StatusBarItem (~22dp IDE strip — live `#status-bar`), Toolbar,
  NavigationRail (+ Menu/Header/Item), NavigationBar / Item, NavigationDrawer
  (+ Headline/Group/Item + optional `footer` = Cursor-style account row +
  settings gear `sm` — **not** a destination Item; never wrap destinations in
  `.fynns-unit-stack`; SearchBar/tools ↔ destinations =
  `--fynns-navdrawer-search-gap` **8dp**; Item↔Item =
  `--fynns-navdrawer-section-gap` **4dp**; Item `renamable` + `onRename` ships
  the **core rename dialog** — double-click / `F2` opens it, `renameOpen` wires
  the item context menu to the same dialog), SkipLink, Breadcrumb, Pagination
  (`.fynns-pagination-bar` = single M3/MUI footer row — never wrap to two rows;
  rows-per-page Select is the **stock** Keep-set Select — 40dp shell +
  portaled `.fynns-select-menu` like `#select` (≥ **0.5.208**); siblings share
  the **40dp shell** band (≥ **0.5.197**); noun|Select|range gap **8dp** /
  start↔end **16dp** (≥ **0.5.202**); never invent a private absolute dock or
  restyle keep-set menu chrome; options = **digits only** + sibling
  `.fynns-table-meta` noun — never `Rows: N` / `Sessions: N` / `每页 N 行` in
  every option)
- **App shells:** **`DestinationAppShell`** (default greenfield — declarative
  `destinations[]` / `title` / optional `leadingExtra` / `trailing` /
  `navFooter` / `children` / optional `aside`). Destinations are **binary**:
  open labeled resizable drawer **or** fully `hidden` — **no** icon-only
  `NavigationRail` densify (`onNavCrowded` **closes**). Flat root destinations
  only — drill-in / dynamic drawer body → hand-compose `ClippedNavShell`
  (`#layouts-demo-drill-in`) and pass **`navKey`** + **`navDirection`**
  (root vs mode / catalog identity; `"back"` on mode exit) so the drawer
  body runs **Shared Axis X** (short slide + fade) while the docked track **width stays
  open** — do **not** hard-swap `nav` or close→reopen the track. An overlay drawer
  closes after navigation or Back via `onNavCrowded`; search, disclosure and
  menu triggers keep it open. Low-level **`ClippedNavShell`**: full-bleed
  TopAppBar + `nav | main`; `navMode` `drawer`|`rail`|`hidden` must match the
  `nav` slot (shell never auto-swaps). Drawer seam resizable (rAF live width;
  commit on pointerup). Crowding watches main-column overflow too; predict
  before open paint; must **not** fire while drawer/EndAside mid-drag or
  EndAside closing. Length reads without measure probes under MutationObserver
  ([`llm/PERF.md`](../../llm/PERF.md)). **`EndAside`:** width morph (≥ **0.5.86**
  track stays mounted — toggle `open` only); desktop leading-edge resize;
  main ≤32rem → end-edge overlay; ≤56.25rem → bottom sheet.
  `--fynns-layout-end-aside-sheet-height` defaults to `auto`; its
  `--fynns-layout-end-aside-sheet-max-height` ceiling defaults to
  `min(52dvh, 22rem)`. The sheet also has a 60dvh viewport ceiling via
  `--fynns-layout-end-aside-sheet-viewport-max-height`. Canvas consumers can
  set the preferred height and maximum on one shell instance; when an overlay
  covers a docked Chat, reserve the sheet's **measured visible height** in the
  main canvas and update it as Collapsible content opens or closes. Reserving
  the configured maximum strands the composer after the sheet shrinks. Live
  `#layouts-demo-shell`.
- **Content:** List / ListItem (selected = `secondary-container` +
  `radius-3xl`; host paints whole-row wash; sibling gap =
  `--fynns-list-item-gap` **4dp**; **no Divider between items**; `--with-end`
  overlay reveal for path catalogs; expandable trees = row `onClick` +
  decorative chevron + `detail` — keep mounted, do not `open ? … : null`;
  **your own decorative icon** in `trailing` needs a `displayName` ending in
  `Icon`, because production builds lose function names, or pass an `<svg>`
  drawn with `<path>`s — an unrecognized component counts as a row action and
  sits outside the row),
  Card / Collapsible (`chrome="card"`|`"plain"` — plain = nest-gap, **≠ flush**;
  head actions = interactive chrome only), Surface (untitled well;
  `outlined`|`filled`|`elevated`|`soft` — soft = surface-2, same paint as Banner
  default; `interactive` = M3 state-layer large-button hover/press ≥ **0.5.167**
  (inset focus ring ≥ **0.5.168**); `fill` only when parent height-resolved), Carousel, Divider, Table (host
  built-in `.fynns-table-wrap.fynns-scroll`; nowrap + max-content, with
  clipped plain-text cells capped and tipped by core; cell status =
  `.fynns-table-meta` never Chip), **`RevealMore` + `useRevealMore`** (long
  Card / PageScroll catalogs — Table default **10**/step **10** ≥ **0.5.144**;
  List pass **5**/step **5** via `REVEAL_MORE_LIST_DEFAULT_*` ≥ **0.5.145**;
  foot outside wrap / after List), [DiffView / DiffDialog](diff.md) (single-file
  unified comparison + multi-file review Dialog; text or patch input; legacy
  `lines` preserved), CodeBlock (titled `default`
  **requires** non-empty `label`; else `variant="plain"`; `label` ≠ `language`
  — always pass matching `language` / `codeLanguageFromPath`; editable
  autoGrow default on PageScroll; soft-wrap live highlight ≥ **0.5.52**;
  fill-host overflow gate uses shared min(ta,pre) slack (floor 8px)
  ≥ **0.5.299** so short scripts / textarea-only phantom delta stay
  non-scrollable (no edge fade / selection drift); caret scroll clamped
  to glyph-layer max;
  `readOnly` = single pre), Stepper, Dropzone, Avatar / AvatarGroup
- **Layout helpers:** ControlStack, ControlRow, ControlBlock `{ description?,
  errorText? }`, FieldHint, FieldBlock / FieldHeader, FieldStack,
  `.fynns-unit-stack` (sibling units only — children `flex-shrink: 0`), Grid
  (`equalCells`), FillColumn `{ header?, children, footer? }` (header =
  compact preview band — core ≥ **0.5.76** pads+caps on destination canvas;
  children = Chat / BusyRegion fill / PageScroll), PageScroll (pane-edge
  scroll + inner `.fynns-content-column`), SplitPane (in-content resize — not
  EndAside), Tree / TreeItem (`role=tree` — not nav destinations), Timeline /
  TimelineItem (flat + detail only — see
  [`.cursor/rules/timeline-catalog.mdc`](../../.cursor/rules/timeline-catalog.mdc)),
  `measureOverflow` / `overflowsBounds` / `measureContentOverflow` /
  `useOverflowBounds`

**`wrap` and `status` (narrow screens).** `Timeline wrap` / `List wrap`
(default off) replace ellipsis with wrapping rows; `TimelineItem status`
(`done` | `current` | `upcoming`) with `statusLabel` draws progress as shapes.
Without these props nothing changes. Rules:
[Mobile platform](mobile.md#long-text-in-timeline-and-list). Live `#timeline`,
`#list`, sandbox `?demo=mobile`.

**Phones (all opt-in).** `applyFynnsPlatform("mobile")` and
`applyFynnsTextSize` (read back with `getFynnsPlatform` / `getFynnsTextSize`),
`BottomSheet dragToDismiss`, `ImageViewer layout="fullscreen"`, and the
`@fynn7/ui-design-core/legacy` entry for Chromium 99 to 110. See
[Mobile platform](mobile.md).

Theme exports (`applyFynnsThemeMode`, tokens, scrollbar helpers) remain public.
`DialogFrame` (`src/primitives/DialogFrame.tsx`), `Spinner`, floating placement
(`src/primitives/floatingBox.tsx`), Status-tree open
(`src/primitives/statusTreeOpen.ts` / `useStatusTreeOpen.ts`), and ChatActivity
stream timing (`src/primitives/chatActivityPolicy.ts`) are **internal**. Domain
CSS lives
under `src/primitives/css/` (`chrome/`, `content/` and `chat/` hold one file per
component) — `primitives.css` only `@import`s (see CONTEXT.md
**Architecture seams**).
