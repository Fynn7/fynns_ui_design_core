import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { Dialog } from "./Dialog";
import { IconButton } from "./IconButton";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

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

/**
 * Controlled image lightbox built on the core Dialog (`size="viewport"`).
 * Arrow keys and the pager buttons move between images; Esc closes via the
 * dialog frame. Focus stays inside the panel and the counter is announced.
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

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        move(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        move(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, move]);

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
