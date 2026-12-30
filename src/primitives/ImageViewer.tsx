import type { ReactNode } from "react";
import { useCallback, useContext, useEffect, useState } from "react";
import { Dialog } from "./Dialog";
import { IconButton } from "./IconButton";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";
import { DialogLayerContext, isTopDialogLayer } from "./internal/dialogStack";

export type ImageViewerImage = {
  src: string;
  alt: string;
  caption?: ReactNode;
};

export type ImageViewerProps = {
  /** Images in display order. */
  images: ImageViewerImage[];
  /** Controlled active index. Clamped to `images`. */
  index: number;
  onIndexChange: (index: number) => void;
  /** Controlled open state. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Optional dialog title; defaults to the position counter. */
  title?: ReactNode;
  closeAriaLabel?: string;
  previousAriaLabel?: string;
  nextAriaLabel?: string;
  emptyLabel?: ReactNode;
  className?: string;
};

const EDITABLE_SELECTOR =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]';

/**
 * Page-wide arrow keys, so paging works wherever focus sits. Rendered inside the
 * dialog because that is where the frame's own layer is known.
 */
function PagerKeys({ onMove }: { onMove: (delta: number) => void }) {
  const layer = useContext(DialogLayerContext);
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target instanceof Element && event.target.closest(EDITABLE_SELECTOR)) return;
      if (!layer || !isTopDialogLayer(layer)) return;
      event.preventDefault();
      onMove(event.key === "ArrowLeft" ? -1 : 1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [layer, onMove]);
  return null;
}

/**
 * Controlled image lightbox built on the core Dialog (`size="viewport"`).
 * Arrow keys and the pager buttons move between images; Esc closes via the
 * dialog frame. Arrow keys stay with editable fields, and with any dialog
 * opened on top. Focus stays inside the panel and the counter is announced.
 */
export function ImageViewer({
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
  className,
}: ImageViewerProps) {
  const total = images.length;
  const activeIndex = total === 0 ? 0 : Math.min(Math.max(index, 0), total - 1);
  const image = total > 0 ? images[activeIndex] : null;
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [activeIndex, open]);

  const move = useCallback(
    (delta: number) => {
      if (total === 0) return;
      const next = Math.min(Math.max(activeIndex + delta, 0), total - 1);
      if (next !== activeIndex) onIndexChange(next);
    },
    [activeIndex, onIndexChange, total],
  );

  const counter =
    total > 0
      ? `${activeIndex + 1} / ${total}`
      : typeof emptyLabel === "string"
        ? emptyLabel
        : null;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title ?? counter ?? emptyLabel}
      size="viewport"
      showCloseButton
      closeAriaLabel={closeAriaLabel}
      className={["fynns-image-viewer", className ?? ""].filter(Boolean).join(" ")}
    >
      <PagerKeys onMove={move} />
      {image ? (
        <div className="fynns-image-viewer-layout">
          <div className="fynns-image-viewer-stage">
            {broken ? (
              <div className="fynns-image-viewer-empty">{emptyLabel}</div>
            ) : (
              <img
                className="fynns-image-viewer-image"
                src={image.src}
                alt={image.alt}
                onError={() => setBroken(true)}
              />
            )}
          </div>
          <div className="fynns-image-viewer-bar">
            <IconButton
              variant="ghost"
              aria-label={previousAriaLabel}
              disabled={activeIndex === 0}
              onClick={() => move(-1)}
            >
              <ChevronLeftIcon aria-hidden />
            </IconButton>
            <div className="fynns-image-viewer-meta">
              <span className="fynns-image-viewer-counter">
                {activeIndex + 1} / {total}
              </span>
              {image.caption != null ? (
                <div className="fynns-image-viewer-caption">{image.caption}</div>
              ) : null}
            </div>
            <IconButton
              variant="ghost"
              aria-label={nextAriaLabel}
              disabled={activeIndex >= total - 1}
              onClick={() => move(1)}
            >
              <ChevronRightIcon aria-hidden />
            </IconButton>
          </div>
          <div className="fynns-sr-only" aria-live="polite">
            {activeIndex + 1} / {total}
          </div>
        </div>
      ) : (
        <div className="fynns-image-viewer-empty">{emptyLabel}</div>
      )}
    </Dialog>
  );
}
