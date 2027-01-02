/**
 * `ImageViewer layout="fullscreen"`: edge to edge, pinch / double-tap / wheel
 * zoom, swipe paging, controls that a tap hides. Not exported on its own.
 */
import type { FocusEvent, ReactNode } from "react";
import { useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { DialogFrame } from "./DialogFrame";
import { IconButton } from "./IconButton";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from "./icons";
import type { ImageViewerImage, ImageViewerProps } from "./ImageViewer";
import { DialogLayerContext, isTopDialogLayer } from "./internal/dialogStack";
import { isBlank } from "./internal/isBlank";
import { join } from "./internal/join";
import { clamp } from "./internal/number";
import { createViewerGestures, isPageZoomed, type ViewerGestures } from "./internal/viewerGestures";
import { isViewerKey } from "./internal/viewerKeys";
import { LoadingSkeleton } from "./LoadingSkeleton";

/** One press of `+` or `-`. */
const KEY_ZOOM = 1.5;

function Slide({
  image,
  offset,
  loadingLabel,
  emptyLabel,
}: {
  image: ImageViewerImage;
  /** Pages away from the current one: -1, 0 or 1. */
  offset: number;
  loadingLabel: string;
  emptyLabel: ReactNode;
}) {
  const active = offset === 0;
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [wasActive, setWasActive] = useState(active);
  // A picture that failed is requested again when the reader comes back to it.
  if (wasActive !== active) {
    setWasActive(active);
    if (active && status === "error") setStatus("loading");
  }
  // A cached picture is complete before any event: no placeholder flash.
  const checkComplete = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth > 0) setStatus("loaded");
  }, []);

  return (
    <div
      className="fynns-image-viewer-full-slide"
      data-offset={offset}
      data-status={status}
      data-viewer-active={active ? "" : undefined}
      aria-hidden={active ? undefined : true}
      style={offset ? { left: `calc(${offset * 100}% + ${offset} * var(--fynns-space-lg))` } : undefined}
    >
      {status !== "error" ? (
        <div className="fynns-image-viewer-full-media" data-viewer-media>
          <img
            ref={checkComplete}
            className="fynns-image-viewer-full-image"
            src={image.src}
            alt={image.alt}
            draggable={false}
            onLoad={() => setStatus("loaded")}
            onError={() => setStatus("error")}
          />
        </div>
      ) : null}
      {status !== "loaded" ? (
        <div className="fynns-image-viewer-full-status">
          {status === "loading" ? (
            <LoadingSkeleton
              variant="block"
              fill
              label={loadingLabel}
              aria-hidden={active ? undefined : true}
            />
          ) : (
            <div className="fynns-image-viewer-empty">{emptyLabel}</div>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** Below this many `rem` a caption may get its own row above the pager. */
const NARROW_REM = 30;

/**
 * Whether, on a narrow screen, the caption on one line has no room between the
 * pager buttons. The answer does not depend on the row it is in now.
 */
function captionNeedsRow(caption: HTMLElement): boolean {
  const card = caption.parentElement;
  const bar = card?.parentElement;
  const pagers = bar?.querySelectorAll<HTMLElement>(".fynns-image-viewer-full-action");
  if (!card || !bar || !pagers?.length) return false;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  if (bar.clientWidth >= NARROW_REM * rem) return false;
  const style = getComputedStyle(bar);
  const gap = parseFloat(style.columnGap) || 0;
  let room =
    bar.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
  for (const pager of pagers) room -= pager.offsetWidth + gap;
  const width = caption.style.width;
  caption.style.width = "max-content";
  const line = caption.offsetWidth + card.offsetWidth - card.clientWidth;
  caption.style.width = width;
  return line > room;
}

function isFocusVisible(element: Element): boolean {
  try {
    return element.matches(":focus-visible");
  } catch {
    return true;
  }
}

type ViewerProps = Required<
  Pick<
    ImageViewerProps,
    | "images"
    | "onIndexChange"
    | "closeAriaLabel"
    | "previousAriaLabel"
    | "nextAriaLabel"
    | "emptyLabel"
    | "loadingLabel"
  >
> & {
  activeIndex: number;
  onClose: () => void;
  title: ReactNode;
  titleId: string;
};

/** The frame's content, so its state starts fresh with every opening. */
function Viewer({
  images,
  activeIndex,
  onIndexChange,
  onClose,
  title,
  titleId,
  closeAriaLabel,
  previousAriaLabel,
  nextAriaLabel,
  emptyLabel,
  loadingLabel,
}: ViewerProps) {
  const total = images.length;
  const image = total > 0 ? images[activeIndex] : null;
  // `""` draws no card either.
  const hasCaption = image != null && !isBlank(image.caption);
  const layer = useContext(DialogLayerContext);
  const gestures = useRef<ViewerGestures | null>(null);
  const [chromeHidden, setChromeHidden] = useState(false);
  const [captionScrolls, setCaptionScrolls] = useState(false);
  const [captionRow, setCaptionRow] = useState(false);
  const [pageZoomed, setPageZoomed] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  /** What last had focus in here: a page turn can take it away. */
  const focused = useRef<Element | null>(null);

  // Read by the stage listeners, which outlive a render.
  const latest = useRef({ activeIndex, total, onIndexChange });
  useLayoutEffect(() => {
    latest.current = { activeIndex, total, onIndexChange };
  });

  const move = useCallback((delta: number) => {
    const { activeIndex: from, total: count, onIndexChange: change } = latest.current;
    const next = clamp(from + delta, 0, count - 1);
    if (count > 0 && next !== from) change(next);
  }, []);

  const attachStage = useCallback(
    (stage: HTMLDivElement | null) => {
      if (!stage) return;
      const controller = createViewerGestures(stage, {
        isActive: () => layer != null && isTopDialogLayer(layer),
        canGo: (delta) => {
          const next = latest.current.activeIndex + delta;
          return next >= 0 && next < latest.current.total;
        },
        go: move,
        onTap: () => setChromeHidden((hidden) => !hidden),
      });
      gestures.current = controller;
      return () => {
        controller.destroy();
        gestures.current = null;
      };
    },
    [layer, move],
  );

  // Another picture: unzoom, and slide it in when it is a neighbour.
  const viewKey = `${activeIndex}\n${image?.src ?? ""}`;
  const shown = useRef({ key: viewKey, index: activeIndex, total });
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = { key: viewKey, index: activeIndex, total };
    if (before.key === viewKey) return;
    // An edited list is not a turned page.
    gestures.current?.show(before.total === total ? activeIndex - before.index : 0);
  }, [viewKey, activeIndex, total]);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (!isViewerKey(event, layer)) return;
      const stage = gestures.current;
      const { key } = event;
      if (key === "+" || key === "=") stage?.zoomBy(KEY_ZOOM);
      else if (key === "-" || key === "_") stage?.zoomBy(1 / KEY_ZOOM);
      else if (key === "0") stage?.reset();
      else if (event.shiftKey) return;
      else if (key === "ArrowLeft" || key === "ArrowRight") {
        const step = key === "ArrowLeft" ? -1 : 1;
        if (!stage?.pan(step, 0)) move(step);
      } else if (key === "ArrowUp" || key === "ArrowDown") {
        // In a long caption these scroll the text.
        const target = event.target;
        if (target instanceof Element && target.closest(".fynns-image-viewer-full-caption")) return;
        if (!stage?.pan(0, key === "ArrowUp" ? -1 : 1)) return;
      } else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [layer, move]);

  const watchCaption = useCallback((caption: HTMLDivElement | null) => {
    if (!caption) return;
    const measure = () => {
      setCaptionRow(captionNeedsRow(caption));
      setCaptionScrolls(caption.scrollHeight > caption.clientHeight + 1);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(caption);
    const bar = caption.parentElement?.parentElement;
    if (bar) observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  // Zoomed by the browser before we opened: the gestures are its until it is out.
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const zoomed = isPageZoomed();
      setPageZoomed(zoomed);
      // Taps are the browser's too, so none could bring the bars back.
      if (zoomed) setChromeHidden(false);
    };
    update();
    viewport.addEventListener("resize", update);
    return () => viewport.removeEventListener("resize", update);
  }, []);

  const attachRoot = useCallback((root: HTMLDivElement | null) => {
    rootRef.current = root;
    if (!root) return;
    // A trackpad pinch over the bars or the caption would zoom the whole page.
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey && !isPageZoomed()) event.preventDefault();
    };
    root.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      root.removeEventListener("wheel", onWheel);
      rootRef.current = null;
    };
  }, []);

  // A page turn can remove or disable what has focus (a link in the caption):
  // keep the focus in the viewer.
  useLayoutEffect(() => {
    const last = focused.current;
    const root = rootRef.current;
    if (!last || !root || layer == null || !isTopDialogLayer(layer)) return;
    const now = document.activeElement;
    const nowhere = now == null || now === document.body;
    const disabled = last.matches(":disabled") && (now === last || nowhere);
    if (!disabled && !(nowhere && !last.isConnected)) return;
    root.closest<HTMLElement>('[role="dialog"]')?.focus();
  });

  const counter = total > 0 ? `${activeIndex + 1} / ${total}` : null;

  return (
    <div
      ref={attachRoot}
      className="fynns-image-viewer-full"
      data-chrome={chromeHidden ? "hidden" : "shown"}
      data-page-zoomed={pageZoomed ? "" : undefined}
      onFocus={(event: FocusEvent) => {
        focused.current = event.target;
        // A keyboard user must see what has focus.
        if (isFocusVisible(event.target)) setChromeHidden(false);
      }}
    >
      <div className="fynns-image-viewer-full-top">
        <IconButton
          variant="elevated"
          className="fynns-image-viewer-full-action"
          aria-label={closeAriaLabel}
          onClick={onClose}
        >
          <CloseIcon />
        </IconButton>
        <div className="fynns-image-viewer-full-heading">
          <div className="fynns-image-viewer-full-label">
            <h2 id={titleId} className={title != null ? "fynns-image-viewer-full-title" : "fynns-sr-only"}>
              {title ?? counter ?? emptyLabel}
            </h2>
            {/* Read as the frame's name and by the live region already. */}
            {counter ? (
              <span className="fynns-image-viewer-counter" aria-hidden="true">
                {counter}
              </span>
            ) : null}
          </div>
        </div>
      </div>
      {image ? (
        <div className="fynns-image-viewer-full-stage" ref={attachStage}>
          <div className="fynns-image-viewer-full-track" data-viewer-track>
            {[-1, 0, 1].map((offset) => {
              const at = activeIndex + offset;
              const slide = images[at];
              return slide ? (
                <Slide
                  key={`${at}\n${slide.src}`}
                  image={slide}
                  offset={offset}
                  loadingLabel={loadingLabel}
                  emptyLabel={emptyLabel}
                />
              ) : null;
            })}
          </div>
        </div>
      ) : (
        <div className="fynns-image-viewer-full-status">
          <div className="fynns-image-viewer-empty">{emptyLabel}</div>
        </div>
      )}
      {image && (total > 1 || hasCaption) ? (
        <div
          className="fynns-image-viewer-full-bottom"
          data-caption-row={captionRow && hasCaption ? "own" : undefined}
        >
          {/* At an end a pager is `aria-disabled`, not `disabled`, which would
              send its focus, and a held Enter with it, somewhere else. */}
          {total > 1 ? (
            <IconButton
              variant="elevated"
              className="fynns-image-viewer-full-action fynns-image-viewer-full-prev"
              aria-label={previousAriaLabel}
              aria-disabled={activeIndex === 0 || undefined}
              onClick={() => move(-1)}
            >
              <ChevronLeftIcon aria-hidden />
            </IconButton>
          ) : null}
          {hasCaption ? (
            <div key={activeIndex} className="fynns-image-viewer-full-card">
              <div
                ref={watchCaption}
                className="fynns-image-viewer-caption fynns-image-viewer-full-caption fynns-scroll"
                data-fynns-scroll-rail={chromeHidden ? "off" : undefined}
                tabIndex={captionScrolls ? 0 : undefined}
              >
                {image.caption}
              </div>
            </div>
          ) : null}
          {total > 1 ? (
            <IconButton
              variant="elevated"
              className="fynns-image-viewer-full-action fynns-image-viewer-full-next"
              aria-label={nextAriaLabel}
              aria-disabled={activeIndex >= total - 1 || undefined}
              onClick={() => move(1)}
            >
              <ChevronRightIcon aria-hidden />
            </IconButton>
          ) : null}
        </div>
      ) : null}
      {counter ? (
        <div className="fynns-sr-only" aria-live="polite">
          {counter}
        </div>
      ) : null}
    </div>
  );
}

export function ImageViewerFullscreen({
  images,
  index,
  onIndexChange,
  open,
  onOpenChange,
  title,
  closeAriaLabel = "Close",
  previousAriaLabel = "Previous image",
  nextAriaLabel = "Next image",
  emptyLabel = "No image",
  loadingLabel = "Loading image",
  className,
}: ImageViewerProps) {
  const titleId = useId();
  const activeIndex = images.length === 0 ? 0 : clamp(index, 0, images.length - 1);
  const close = () => onOpenChange(false);

  // Reopening during the exit animation must not keep the old zoom and chrome.
  const [wasOpen, setWasOpen] = useState(open);
  const [opening, setOpening] = useState(0);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setOpening((count) => count + 1);
  }

  return (
    <DialogFrame
      open={open}
      onClose={close}
      variant="fullscreen"
      panelClassName={join("fynns-image-viewer", "fynns-image-viewer--fullscreen", className)}
      labelledBy={titleId}
    >
      <Viewer
        key={opening}
        images={images}
        activeIndex={activeIndex}
        onIndexChange={onIndexChange}
        onClose={close}
        title={title}
        titleId={titleId}
        closeAriaLabel={closeAriaLabel}
        previousAriaLabel={previousAriaLabel}
        nextAriaLabel={nextAriaLabel}
        emptyLabel={emptyLabel}
        loadingLabel={loadingLabel}
      />
    </DialogFrame>
  );
}
