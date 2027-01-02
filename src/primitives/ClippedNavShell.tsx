import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { refreshOverlayScrollbars } from "../theme/overlayScrollbar";
import { isDevEnv } from "./devEnv";
import { readRemPx, readVarPx } from "./layoutMeasure";
import { isClippedNavDrawerOverlay, isNavigationDrawerActivation } from "./navigationDrawerActivation";
import type { FynnsNamed } from "./internal/elementTypeName";

export type ClippedNavShellNavMode = "drawer" | "rail" | "hidden";

export type ClippedNavShellProps = {
  /**
   * Destination column mode. Drives `data-nav` and the body grid track
   * (`--fynns-navdrawer-width` / `--fynns-navrail-width` / `0` when hidden).
   *
   * TopAppBar leading toggle should flip **open ↔ closed** only (`drawer`
   * ↔ `hidden`). Destination chrome is **binary**: labeled resizable drawer
   * or fully closed — do **not** densify to an icon-only `"rail"` as a
   * narrow/crowding intermediate. `"rail"` remains valid only when the app
   * intentionally mounts `NavigationRail` (phone greenfield), not as a
   * drawer densify step. `onNavCrowded` should **close** destinations
   * (`hidden`), not swap to rail.
   */
  navMode: ClippedNavShellNavMode;
  /**
   * Full-bleed top row — typically `TopAppBar` (leading = nav toggle,
   * title = brand, trailing = actions). Spans the window above the nav|main
   * grid. Pass `null` / omit content for new-chat landing without a bar
   * (body becomes the sole grid child and fills the shell).
   */
  topBar: ReactNode;
  /**
   * Destination chrome for the current `navMode` — usually
   * `NavigationDrawer variant="standard"` or `NavigationRail`. Omit / null when
   * `navMode` is `"hidden"`.
   */
  nav: ReactNode;
  /** Main column (canvas + optional `EndAside`). */
  children: ReactNode;
  className?: string;
  /**
   * When `navMode` is `"drawer"` and a full labeled drawer would starve
   * canvas + `EndAside` mins (or force EndAside overlay), call this so the
   * consumer can **close** destinations (`hidden`) — not densify to an
   * icon-only rail. Fired from `useLayoutEffect` using **target** drawer
   * width (not mid-transition layout).
   * Also requests closure after navigation / Back when the nav slot overlays
   * the canvas. Docked columns keep their current open state.
   */
  onNavCrowded?: () => void;
  /**
   * Controlled drawer column width in CSS pixels (`navMode="drawer"` only).
   * Written as a local `--fynns-navdrawer-width` on the shell root.
   */
  drawerWidth?: number;
  /** Uncontrolled initial width (px). Defaults to computed token width. */
  defaultDrawerWidth?: number;
  onDrawerWidthChange?: (widthPx: number) => void;
  /** Disable the drawer trailing-edge resize handle. Default `false`. */
  disableDrawerResize?: boolean;
  /**
   * Identity of the current `nav` body (root destinations vs mode / drill-in
   * catalog, search preview, …). When this changes while the destination
   * track is **open and docked**, the shell runs an **in-column Shared Axis X** swap
   * (short horizontal slide + staggered fade) — track **width stays open**.
   * Pass `navDirection="back"` when exiting a mode (TopAppBar ←). Omit
   * `navKey` to hard-swap with no motion. An overlay drawer requests closure
   * on Back instead of keeping the column open. Live: `#layouts-demo-drill-in`.
   */
  navKey?: string;
  /**
   * Direction for the `navKey` Shared Axis X swap. Default `"forward"`
   * (deeper / enter mode). Use `"back"` when returning to root destinations.
   */
  navDirection?: "forward" | "back";
};

function readFlyoutMs(el: Element | null): number {
  if (!el || typeof window === "undefined") return 320;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
  const raw = getComputedStyle(el).getPropertyValue("--fynns-duration-flyout").trim();
  if (!raw) return 320;
  if (raw.endsWith("ms")) return Math.max(0, Number.parseFloat(raw) || 320);
  if (raw.endsWith("s")) return Math.max(0, (Number.parseFloat(raw) || 0.32) * 1000);
  return 320;
}

/** Shared Axis X content swap — prefers `--fynns-duration-slow`, else 360ms. */
function readNavAxisMs(el: Element | null): number {
  if (!el || typeof window === "undefined") return 360;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
  const raw = getComputedStyle(el).getPropertyValue("--fynns-duration-slow").trim();
  if (!raw) return 360;
  if (raw.endsWith("ms")) return Math.max(0, Number.parseFloat(raw) || 360);
  if (raw.endsWith("s")) return Math.max(0, (Number.parseFloat(raw) || 0.36) * 1000);
  return 360;
}

export type ClippedNavShellNavDirection = "forward" | "back";

type NavAxisSwap = {
  direction: ClippedNavShellNavDirection;
  outgoing: ReactNode;
  toKey: string;
};

/** Nested workspaces own their inspectors; they must not crowd this shell. */
function shellOwnedElement(root: Element, selector: string): Element | null {
  const owner = root.closest(".fynns-clipped-nav-shell");
  return Array.from(root.querySelectorAll(selector)).find(
    element => element.closest(".fynns-clipped-nav-shell") === owner,
  ) ?? null;
}

/**
 * Whether a **target** labeled-drawer width would starve main / EndAside floors
 * (or force EndAside overlay) in `host` — ignores CSS transition mid-frames.
 * Use when opening destinations so apps can choose `rail` without painting a
 * full drawer first; `ClippedNavShell` also calls this from `useLayoutEffect`.
 *
 * @param host `.fynns-clipped-nav-shell` root (or any ancestor that carries the
 *   layout tokens and contains `.fynns-clipped-nav-shell-main`).
 * @param drawerWidthPx Target drawer column width; defaults to
 *   `--fynns-navdrawer-width` on `host`.
 */
export function wouldClippedNavDrawerCrowd(
  host: Element,
  drawerWidthPx?: number,
): boolean {
  const root =
    host instanceof Element && host.classList.contains("fynns-clipped-nav-shell")
      ? host
      : (host.querySelector(".fynns-clipped-nav-shell") ?? host);
  const drawerTarget =
    drawerWidthPx ?? (readVarPx(root, "--fynns-navdrawer-width") || 280);
  const mainMin = readVarPx(root, "--fynns-layout-main-min-width") || 160;
  const main = root.querySelector(".fynns-clipped-nav-shell-main");
  const aside = main && shellOwnedElement(
    main,
    ".fynns-end-aside-track:not([data-state='closing'])",
  );
  const asideMin = aside
    ? readVarPx(root, "--fynns-layout-end-aside-min-width") || 280
    : 0;
  const shellW = root.clientWidth;
  if (shellW <= 0) return false;
  if (drawerTarget + mainMin + asideMin > shellW + 1) return true;
  if (!aside) return false;
  const mainTrack = Math.max(0, shellW - drawerTarget);
  /* Matches `@container fynns-shell-main (max-width: 32rem)` overlay path. */
  const overlayAt = readRemPx(root, 32);
  if (mainTrack <= overlayAt + 1) return true;
  if (mainTrack > 0 && drawerTarget >= mainTrack) return true;
  return false;
}

/**
 * M3 clipped app shell: full-bleed top bar, then `nav | main` below (no
 * topbar×sidebar crosshair). Pair with `EndAside` inside `children` for a
 * supporting inspector pane. Destinations stay in the `nav` slot — this shell
 * only owns layout. Open/close **width-morphs** the destination track (same
 * idea as `EndAside`): keep two grid columns and animate the nav track to
 * `0px`; the shell holds the last `nav` node until the flyout duration ends so
 * consumers may pass `null` when `navMode="hidden"`. Pass `navKey` when the
 * drawer **body** identity changes (root ↔ drill-in / mode catalog) so the
 * column runs **Shared Axis X** (short slide + staggered fade) while **width
 * stays open** when docked — not close→swap→open. Use `navDirection="back"`
 * on mode exit; overlay navigation and Back request closure via `onNavCrowded`.
 * In `drawer` mode the nav|main seam is draggable (paints
 * `--fynns-navdrawer-width` live via rAF, commits on pointerup; clamped by
 * navdrawer min/max and remaining room for main / EndAside mins).
 * `onNavCrowded` uses target drawer width (see `wouldClippedNavDrawerCrowd`)
 * in `useLayoutEffect` so opening never paints a full drawer then snaps
 * closed; also skips while resizing or while an `EndAside` is closing.
 * Crowding → consumer **closes** destinations (`hidden`) — not densify to
 * icon-only rail.
 *
 * @example
 * ```tsx
 * <ClippedNavShell
 *   navMode={open ? "drawer" : "hidden"}
 *   navKey={level}
 *   navDirection={level === "root" ? "back" : "forward"}
 *   onNavCrowded={() => setOpen(false)}
 *   topBar={<TopAppBar leading={…} title="App" trailing={…} />}
 *   nav={open ? <NavigationDrawer>…</NavigationDrawer> : null}
 * >
 *   <main>…</main>
 * </ClippedNavShell>
 * ```
 */
export const ClippedNavShell = forwardRef<HTMLDivElement, ClippedNavShellProps>(
  function ClippedNavShell(
    {
      navMode,
      navKey,
      navDirection = "forward",
      topBar,
      nav,
      children,
      className,
      onNavCrowded,
      drawerWidth: drawerWidthProp,
      defaultDrawerWidth,
      onDrawerWidthChange,
      disableDrawerResize = false,
    },
    forwardedRef,
  ) {
  const rootRef = useRef<HTMLDivElement>(null);
  useImperativeHandle(forwardedRef, () => rootRef.current as HTMLDivElement);
  const onNavCrowdedRef = useRef(onNavCrowded);
  onNavCrowdedRef.current = onNavCrowded;
  const onDrawerWidthChangeRef = useRef(onDrawerWidthChange);
  onDrawerWidthChangeRef.current = onDrawerWidthChange;

  /**
   * Last destination node for the close morph. `phase` moves open → closing on
   * the same render as `navMode="hidden"` (React render-time adjust) so
   * consumers that pass `nav={null}` do not flash an empty slot before the
   * effect runs. After `--fynns-duration-flyout`, phase → closed and unmounts.
   */
  const lastNavRef = useRef(nav);
  const committedNavKeyRef = useRef(navKey);
  const navDirectionRef = useRef(navDirection);
  navDirectionRef.current = navDirection;
  const [axisSwap, setAxisSwap] = useState<NavAxisSwap | null>(null);
  const [axisPhase, setAxisPhase] = useState<"idle" | "prepare" | "run">("idle");
  const [phase, setPhase] = useState<"open" | "closing" | "closed">(
    navMode === "hidden" ? "closed" : "open",
  );

  /* Keep last open nav for close morph + Shared Axis outgoing. Skip while a
   * navKey change is pending so layout can still read the previous body. */
  if (
    nav != null &&
    axisSwap == null &&
    (navKey === undefined || committedNavKeyRef.current === navKey)
  ) {
    lastNavRef.current = nav;
  }

  if (navMode !== "hidden" && phase !== "open") {
    setPhase("open");
  } else if (navMode === "hidden" && phase === "open") {
    setPhase("closing");
  }

  /**
   * Drive Shared Axis off props in layout — not setState-during-render.
   * Render-time setAxisSwap fought parent re-renders / Strict and could leave
   * phase stuck on prepare/run with both drawers painted (Back ghost).
   */
  useLayoutEffect(() => {
    if (navKey === undefined) return;
    if (committedNavKeyRef.current === navKey && (!axisSwap || axisSwap.toKey === navKey)) return;

    if (navMode === "hidden" || phase !== "open") {
      committedNavKeyRef.current = navKey;
      setAxisSwap(null);
      setAxisPhase("idle");
      return;
    }

    if (
      navDirectionRef.current === "back" && rootRef.current &&
      isClippedNavDrawerOverlay(rootRef.current)
    ) {
      committedNavKeyRef.current = navKey;
      setAxisSwap(null);
      setAxisPhase("idle");
      onNavCrowdedRef.current?.();
      return;
    }

    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      committedNavKeyRef.current = navKey;
      setAxisSwap(null);
      setAxisPhase("idle");
      return;
    }

    /* Mid-morph retarget: snap to latest body (no second cross-fade). */
    if (axisSwap != null && axisSwap.toKey !== navKey) {
      committedNavKeyRef.current = navKey;
      if (nav != null) lastNavRef.current = nav;
      setAxisSwap(null);
      setAxisPhase("idle");
      return;
    }

    if (axisSwap != null) return;

    const outgoing = lastNavRef.current;
    setAxisSwap({
      direction: navDirectionRef.current,
      outgoing,
      toKey: navKey,
    });
    setAxisPhase("prepare");
  }, [navKey, navMode, phase, axisSwap, nav]);

  /* Prepare → run after a paint so `--in` start transform is committed.
   * Outgoing is hidden on bare `--out` (CSS) from the first prepare paint —
   * do not wait for `--out-run` or a visible prepare frame (brief dual flash). */
  useLayoutEffect(() => {
    if (axisPhase !== "prepare" || !axisSwap) return;
    let cancelled = false;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        if (cancelled) return;
        setAxisPhase((cur) => (cur === "prepare" ? "run" : cur));
      });
    });
    const failsafe = window.setTimeout(() => {
      if (cancelled) return;
      setAxisPhase((cur) => (cur === "prepare" ? "run" : cur));
    }, 48);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(failsafe);
    };
  }, [axisPhase, axisSwap]);

  useLayoutEffect(() => {
    if (!axisSwap) return;
    /* Outgoing hosts must drop portal rails as soon as `--out` exists
     * (before the prepare paint reaches the screen). */
    refreshOverlayScrollbars();
  }, [axisSwap, axisPhase]);

  useEffect(() => {
    if (axisPhase !== "run" || !axisSwap) return;
    const ms = readNavAxisMs(rootRef.current);
    const toKey = axisSwap.toKey;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      committedNavKeyRef.current = toKey;
      setAxisSwap(null);
      setAxisPhase("idle");
      refreshOverlayScrollbars();
    };
    /* Outgoing no longer transitions — finish when incoming opacity/transform
     * settles, with a hard cap so a stalled transition cannot leave two drawers. */
    const inLayer = rootRef.current?.querySelector(
      ".fynns-clipped-nav-shell-nav-axis-layer--in",
    );
    const onTransitionEnd = (event: Event) => {
      if (!(event instanceof TransitionEvent)) return;
      if (event.target !== inLayer) return;
      if (event.propertyName !== "opacity" && event.propertyName !== "transform") {
        return;
      }
      finish();
    };
    inLayer?.addEventListener("transitionend", onTransitionEnd);
    const timer = window.setTimeout(finish, Math.max(Math.min(ms + 80, 520), 120));
    return () => {
      inLayer?.removeEventListener("transitionend", onTransitionEnd);
      window.clearTimeout(timer);
    };
  }, [axisPhase, axisSwap]);

  const renderedNav =
    phase === "closed"
      ? null
      : navMode !== "hidden"
        ? nav
        : lastNavRef.current;

  const activeAxis = axisSwap;
  const axisRun = axisPhase === "run";
  const effectiveAxisPhase: "idle" | "prepare" | "run" =
    activeAxis != null ? (axisPhase === "idle" ? "prepare" : axisPhase) : "idle";

  const [uncontrolledWidth, setUncontrolledWidth] = useState<number | null>(
    defaultDrawerWidth ?? null,
  );
  const [dragging, setDragging] = useState(false);
  const controlled = drawerWidthProp !== undefined;
  const drawerWidthPx = controlled ? drawerWidthProp : uncontrolledWidth;

  useEffect(() => {
    if (phase !== "closing") return;
    const ms = readFlyoutMs(rootRef.current);
    const timer = window.setTimeout(() => setPhase("closed"), ms);
    return () => window.clearTimeout(timer);
  }, [phase]);

  /**
   * Dev-only: `navMode` only sizes the grid track — consumers must swap
   * NavigationDrawer ↔ NavigationRail themselves. A rail track hosting a
   * labeled drawer is the “squashed drawer” failure (narrow strip + scrollbar).
   * Warn once per mismatch stretch (do not depend on `nav` — inline JSX
   * identity churn would spam the console every parent render).
   */
  const squashedDrawerWarnedRef = useRef(false);
  const narrowDrawerWarnedRef = useRef(false);
  useEffect(() => {
    if (!isDevEnv()) return;
    if (navMode !== "rail" || phase === "closed") {
      squashedDrawerWarnedRef.current = false;
      return;
    }
    const root = rootRef.current;
    if (!root) return;
    const drawer = root.querySelector(
      ".fynns-clipped-nav-shell-nav .fynns-nav-drawer",
    );
    if (!drawer) {
      squashedDrawerWarnedRef.current = false;
      return;
    }
    if (squashedDrawerWarnedRef.current) return;
    squashedDrawerWarnedRef.current = true;
    console.warn(
      '[ClippedNavShell] navMode="rail" but nav still renders NavigationDrawer. ' +
        "Swap to NavigationRail / NavigationRailItem (see llm/CONSUMER_TREATY.md index: squashed drawer). " +
        "Leaving a labeled drawer in the rail track produces a squashed column and unexpected scrollbars.",
    );
  }, [navMode, phase]);

  useEffect(() => {
    if (!isDevEnv()) return;
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 56.25rem)");
    const warn = () => {
      if (!mq.matches || navMode !== "drawer" || phase === "closed") {
        narrowDrawerWarnedRef.current = false;
        return;
      }
      if (narrowDrawerWarnedRef.current) return;
      narrowDrawerWarnedRef.current = true;
      console.warn(
        '[ClippedNavShell] navMode="drawer" on viewport ≤56.25rem with a full ' +
          "labeled drawer is OK (side column — not a rem-capped stack). Prefer " +
          "keeping drawer or closing to hidden — do not densify to an icon-only " +
          "NavigationRail as an intermediate (DestinationAppShell closes on crowd).",
      );
    };
    warn();
    mq.addEventListener("change", warn);
    return () => mq.removeEventListener("change", warn);
  }, [navMode, phase]);

  const setDrawerWidthPx = useCallback(
    (next: number) => {
      const rounded = Math.round(next);
      if (!controlled) setUncontrolledWidth(rounded);
      onDrawerWidthChangeRef.current?.(rounded);
    },
    [controlled],
  );

  useLayoutEffect(() => {
    if (controlled || uncontrolledWidth != null || !rootRef.current) return;
    const w = readVarPx(rootRef.current, "--fynns-navdrawer-width");
    if (w > 0) setUncontrolledWidth(w);
  }, [controlled, uncontrolledWidth]);

  useLayoutEffect(() => {
    if (!onNavCrowdedRef.current || navMode !== "drawer") return;
    const root = rootRef.current;
    if (!root) return;
    const body = root.querySelector<HTMLElement>(
      ":scope > .fynns-clipped-nav-shell-body",
    );

    const isCrowded = () => {
      // Overlay drawers do not consume a main-column track; navigation dismisses them.
      if (isClippedNavDrawerOverlay(root)) return false;
      /* Always read the live CSS var — this effect intentionally omits
       * drawerWidthPx from deps (drag stutter); a closed-over state would
       * go stale after pointerup / external width changes. */
      const drawerTarget = readVarPx(root, "--fynns-navdrawer-width") || 280;
      /* Prefer target width over mid-flyout interpolated columns — otherwise
       * open expands to full drawer then densifies after settleTimer. */
      if (wouldClippedNavDrawerCrowd(root, drawerTarget)) return true;

      if (root.scrollWidth > root.clientWidth + 1) return true;
      if (body && body.scrollWidth > body.clientWidth + 1) return true;
      /* EndAside + canvas mins can overflow inside the main track while the
       * outer grid still fits (minmax(0,1fr) + min-width:0 on main). */
      const main = body?.querySelector(
        ":scope > .fynns-clipped-nav-shell-main",
      );
      if (main && main.scrollWidth > main.clientWidth + 1) return true;

      /*
       * Shrink-to-fit can hide overflow: the drawer track keeps its width while
       * main collapses below the soft floors (no scrollWidth growth). Detect
       * that starvation and close destinations (not densify to rail).
       */
      if (body && main) {
        const mainW = main.clientWidth;
        const mainMin = readVarPx(root, "--fynns-layout-main-min-width");
        const aside = shellOwnedElement(
          main,
          ".fynns-end-aside-track:not([data-state='closing'])",
        );
        const asideMin = aside
          ? readVarPx(root, "--fynns-layout-end-aside-min-width")
          : 0;
        const floor = mainMin + asideMin;
        if (floor > 0 && mainW + 1 < floor) return true;

        const navCol = body.querySelector(
          ":scope > .fynns-clipped-nav-shell-nav .fynns-nav-drawer, :scope > .fynns-clipped-nav-shell-nav .fynns-nav-rail",
        );
        const navW = navCol?.getBoundingClientRect().width ?? 0;
        if (aside && navW > 0 && mainW > 0 && navW >= mainW) return true;

        /* Overlay + still-open drawer (common under CSS zoom / nested squeeze):
         * close destinations so the canvas is not permanently covered. */
        if (
          aside &&
          navCol?.classList.contains("fynns-nav-drawer") &&
          getComputedStyle(aside).position === "absolute"
        ) {
          return true;
        }
      }
      return false;
    };

    const check = () => {
      /* Dragging rewrites the drawer track every frame — never crowd-close mid-drag.
       * Closing EndAside keeps content min-width while the pane morphs to 0,
       * which falsely trips scrollWidth/floor checks and closes the labeled
       * drawer when the user only meant to hide the inspector. */
      if (root.getAttribute("data-drawer-resizing") === "true") return;
      /* Shared Axis X stacks outgoing+incoming layers — never crowd-close
       * mid-swap (looks like close→swap→open if onNavCrowded fires). */
      if (root.getAttribute("data-nav-axis")) return;
      const main = body?.querySelector(
        ":scope > .fynns-clipped-nav-shell-main",
      );
      if (main?.querySelector(".fynns-end-aside-track[data-state='closing']")) return;
      /* EndAside live-drag paints width every frame — never crowd-close mid-drag. */
      if (main?.querySelector(".fynns-end-aside[data-resizing='true']")) return;
      if (isCrowded()) onNavCrowdedRef.current?.();
    };

    // Every pending frame is cancelled below: a late one would report a drawer
    // that is no longer open.
    let contentRaf = 0;
    check();
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(check);
      check();
    });
    const settleTimer = window.setTimeout(check, readFlyoutMs(root) + 48);

    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(check) : null;
    ro?.observe(root);
    if (body) {
      ro?.observe(body);
      for (const child of body.children) {
        ro?.observe(child);
      }
      const main = body.querySelector(":scope > .fynns-clipped-nav-shell-main");
      if (main) {
        for (const child of main.children) {
          ro?.observe(child);
        }
      }
    }

    const onTransitionEnd = (event: TransitionEvent) => {
      if (
        event.target === body ||
        (event.target instanceof Element &&
          event.target.classList.contains("fynns-end-aside"))
      ) {
        check();
      }
    };
    body?.addEventListener("transitionend", onTransitionEnd);
    window.addEventListener("resize", check);

    const mo =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(() => {
            const main = body?.querySelector(
              ":scope > .fynns-clipped-nav-shell-main",
            );
            if (main) {
              for (const child of main.children) ro?.observe(child);
            }
            contentRaf ||= requestAnimationFrame(() => {
              contentRaf = 0;
              check();
            });
          })
        : null;
    mo?.observe(root, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(contentRaf);
      window.clearTimeout(settleTimer);
      ro?.disconnect();
      mo?.disconnect();
      body?.removeEventListener("transitionend", onTransitionEnd);
      window.removeEventListener("resize", check);
    };
    /* Width changes are observed via ResizeObserver — do not rebind this
     * effect on every drag pixel (that was the stutter source). */
  }, [navMode]);

  const clampDrawerWidth = useCallback((raw: number) => {
    const root = rootRef.current;
    if (!root) return raw;
    const min = readVarPx(root, "--fynns-navdrawer-min-width") || 192;
    const tokenMax = readVarPx(root, "--fynns-navdrawer-max-width") || 448;
    const mainMin = readVarPx(root, "--fynns-layout-main-min-width") || 160;
    const main = root.querySelector(".fynns-clipped-nav-shell-main");
    const hasAside = !!(main && shellOwnedElement(main,
      ".fynns-end-aside-track:not([data-state='closing'])",
    ));
    const asideMin = hasAside
      ? readVarPx(root, "--fynns-layout-end-aside-min-width") || 280
      : 0;
    const roomMax = Math.max(min, root.clientWidth - mainMin - asideMin);
    const max = Math.min(tokenMax, roomMax);
    return Math.min(max, Math.max(min, raw));
  }, []);

  /** Paint drawer width without a React render (live drag feedback). */
  const paintDrawerWidth = useCallback((widthPx: number, handle?: HTMLElement) => {
    const root = rootRef.current;
    if (!root) return;
    const rounded = Math.round(widthPx);
    root.style.setProperty("--fynns-navdrawer-width", `${rounded}px`);
    if (handle) handle.setAttribute("aria-valuenow", String(rounded));
  }, []);

  const onResizePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const root = rootRef.current;
    if (!root) return;
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    setDragging(true);
    const originX = event.clientX;
    const startWidth =
      drawerWidthPx ?? (readVarPx(root, "--fynns-navdrawer-width") || 280);
    let latest = startWidth;
    let raf = 0;

    const onMove = (ev: PointerEvent) => {
      const rtl = getComputedStyle(root).direction === "rtl";
      const delta = rtl ? originX - ev.clientX : ev.clientX - originX;
      latest = clampDrawerWidth(startWidth + delta);
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        paintDrawerWidth(latest, handle);
        /* Controlled parents still need live updates; uncontrolled skips
         * setState until pointerup so the shell does not re-reconcile. */
        if (controlled) setDrawerWidthPx(latest);
      });
    };
    const onUp = (ev: PointerEvent) => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      paintDrawerWidth(latest, handle);
      setDrawerWidthPx(latest);
      handle.releasePointerCapture(ev.pointerId);
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      setDragging(false);
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
  };

  const onResizeKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 32 : 8;
    const rtl = rootRef.current
      ? getComputedStyle(rootRef.current).direction === "rtl"
      : false;
    let delta = 0;
    if (event.key === "ArrowLeft") delta = rtl ? step : -step;
    else if (event.key === "ArrowRight") delta = rtl ? -step : step;
    else return;
    event.preventDefault();
    const root = rootRef.current;
    const current =
      drawerWidthPx ??
      ((root ? readVarPx(root, "--fynns-navdrawer-width") : 0) || 280);
    setDrawerWidthPx(clampDrawerWidth(current + delta));
  };

  const showResize = navMode === "drawer" && !disableDrawerResize;
  /* While dragging, `paintDrawerWidth` owns the inline CSS var — omit React
   * `style` so a parent re-render cannot clobber live drag feedback. */
  const rootStyle: CSSProperties | undefined =
    !dragging && drawerWidthPx != null && navMode === "drawer"
      ? ({ ["--fynns-navdrawer-width" as string]: `${drawerWidthPx}px` } as CSSProperties)
      : undefined;

  const resizeBounds = (() => {
    const root = rootRef.current;
    if (!root || !showResize) return null;
    const min = readVarPx(root, "--fynns-navdrawer-min-width") || 192;
    const tokenMax = readVarPx(root, "--fynns-navdrawer-max-width") || 448;
    const mainMin = readVarPx(root, "--fynns-layout-main-min-width") || 160;
    const main = root.querySelector(".fynns-clipped-nav-shell-main");
    const hasAside = !!(main && shellOwnedElement(main,
      ".fynns-end-aside-track:not([data-state='closing'])",
    ));
    const asideMin = hasAside
      ? readVarPx(root, "--fynns-layout-end-aside-min-width") || 280
      : 0;
    const roomMax = Math.max(min, root.clientWidth - mainMin - asideMin);
    return { min, max: Math.min(tokenMax, roomMax) };
  })();

  return (
    <div
      ref={rootRef}
      className={["fynns-clipped-nav-shell", className ?? ""].filter(Boolean).join(" ")}
      data-nav={navMode}
      data-nav-axis={activeAxis ? activeAxis.direction : undefined}
      data-nav-axis-phase={activeAxis ? effectiveAxisPhase : undefined}
      data-drawer-resizing={dragging ? "true" : undefined}
      style={rootStyle}
    >
      {topBar}
      <div className="fynns-clipped-nav-shell-body">
        <div
          className="fynns-clipped-nav-shell-nav"
          data-state={navMode === "hidden" ? "closed" : "open"}
          aria-hidden={navMode === "hidden" || undefined}
          onClickCapture={(event) => {
            const root = rootRef.current;
            if (navMode !== "drawer" || !root || !isClippedNavDrawerOverlay(root) ||
                !isNavigationDrawerActivation(event.target, event.currentTarget)) return;
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            // Capture survives row stopPropagation; defer until the consumer action runs.
            queueMicrotask(() => {
              if (!event.nativeEvent.defaultPrevented && root.isConnected && root.getAttribute("data-nav") === "drawer") {
                onNavCrowdedRef.current?.();
              }
            });
          }}
          {...(navMode === "hidden" ? ({ inert: true } as { inert: boolean }) : {})}
        >
          {activeAxis && renderedNav != null ? (
            <div
              className="fynns-clipped-nav-shell-nav-axis"
              data-direction={activeAxis.direction}
              data-phase={effectiveAxisPhase}
            >
              <div
                className={[
                  "fynns-clipped-nav-shell-nav-axis-layer",
                  "fynns-clipped-nav-shell-nav-axis-layer--out",
                  /* Always mark run-hide while out is mounted (prepare + run).
                   * Bare `--out` CSS already hides; class keeps e2e / probes stable. */
                  "fynns-clipped-nav-shell-nav-axis-layer--out-run",
                ]
                  .filter(Boolean)
                  .join(" ")}
                aria-hidden
                {...({ inert: true } as { inert: boolean })}
              >
                {activeAxis.outgoing}
              </div>
              <div
                className={[
                  "fynns-clipped-nav-shell-nav-axis-layer",
                  "fynns-clipped-nav-shell-nav-axis-layer--in",
                  axisRun
                    ? "fynns-clipped-nav-shell-nav-axis-layer--in-run"
                    : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {renderedNav}
              </div>
            </div>
          ) : (
            renderedNav
          )}
        </div>
        <div className="fynns-clipped-nav-shell-main">{children}</div>
        {showResize ? (
          <div
            className="fynns-clipped-nav-shell-resize"
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize navigation drawer"
            aria-valuemin={
              resizeBounds != null ? Math.round(resizeBounds.min) : undefined
            }
            aria-valuemax={
              resizeBounds != null ? Math.round(resizeBounds.max) : undefined
            }
            aria-valuenow={
              drawerWidthPx != null ? Math.round(drawerWidthPx) : undefined
            }
            tabIndex={0}
            onPointerDown={onResizePointerDown}
            onKeyDown={onResizeKeyDown}
          />
        ) : null}
      </div>
    </div>
  );
  },
);

(ClippedNavShell as FynnsNamed).fynnsName = "ClippedNavShell";
