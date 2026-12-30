import type { ReactNode } from "react";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { lockBodyScroll } from "./internal/bodyScrollLock";
import {
  DialogLayerContext,
  enterDialogLayer,
  isBelowDialogLayer,
  isTopDialogLayer,
  pushDialogLayer,
  trapsTab,
  type DialogLayer,
} from "./internal/dialogStack";
import { trapTab } from "./internal/focusable";

export type DialogVariant = "centered" | "drawer" | "sheet" | "fullscreen";

export type DrawerSide = "left" | "right";

/** Enter/exit animation phase for overlay surfaces. */
export type DialogDataState = "open" | "closing";

/** Keep in sync with `--fynns-duration-base` (dialog/drawer transitions). */
export const DIALOG_TRANSITION_MS = 240;

export type DialogFrameProps = {
  open: boolean;
  onClose: () => void;
  variant: DialogVariant;
  /** Drawer slide-in edge. Ignored for non-drawer variants. */
  side?: DrawerSide;
  /**
   * Modal frames lock body scroll, trap focus, and render a click-dismiss
   * scrim. Non-modal frames (e.g. a side drawer) leave the rest of the page
   * interactive: no scroll lock, no focus trap, and a click-through overlay.
   */
  modal?: boolean;
  /** 为 false 时 scrim 不响应点击（避免长任务误触遮罩）。 */
  scrimDismiss?: boolean;
  /**
   * Drives CSS enter/exit transitions via `data-state`. When omitted, the frame
   * manages its own presence lifecycle (mount → enter → exit → unmount).
   */
  dataState?: DialogDataState;
  panelClassName?: string;
  labelledBy?: string;
  ariaLabel?: string;
  children: ReactNode;
};

/**
 * Shared frame: portal + scrim + focus-trap + Esc + body scroll lock.
 * Open frames form a stack (`internal/dialogStack`): one Esc closes only the
 * topmost, and Esc already handled inside (`preventDefault`) closes none.
 * Low-level building block reused by FullscreenDialog, BottomSheet,
 * NavigationDrawer, and date/time dialogs. Not part of the public barrel.
 */
export function DialogFrame({
  open,
  onClose,
  variant,
  side = "right",
  modal = true,
  scrimDismiss = true,
  dataState: dataStateProp,
  panelClassName,
  labelledBy,
  ariaLabel,
  children,
}: DialogFrameProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const parentLayer = useContext(DialogLayerContext);
  const [layer] = useState<DialogLayer>(() => ({
    parent: parentLayer,
    modal,
    panel: null,
    returnFocus: null,
  }));
  const [rendered, setRendered] = useState(open);
  const [entered, setEntered] = useState(false);
  const managesPresence = dataStateProp === undefined;
  // Exit animations keep the panel mounted for DIALOG_TRANSITION_MS. Freeze
  // the last open children so a consumer that clears source data in the same
  // tick as open=false cannot flash an empty body inside the closing panel.
  const [exitChildren, setExitChildren] = useState<ReactNode>(children);

  useEffect(() => {
    if (!managesPresence || !open) return;
    setExitChildren(children);
  }, [children, open, managesPresence]);

  useEffect(() => {
    if (!managesPresence) return;
    if (open) {
      // Mount (or keep mounted) in the closed visual state first.
      setRendered(true);
      return;
    }
    setEntered(false);
    const timer = setTimeout(() => setRendered(false), DIALOG_TRANSITION_MS);
    return () => clearTimeout(timer);
  }, [open, managesPresence]);

  // Enter only after the closed frame has committed — otherwise React can paint
  // `rendered` + `entered` together and skip the sheet/drawer slide-in.
  useEffect(() => {
    if (!managesPresence || !open || !rendered) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [open, rendered, managesPresence]);

  const visible = managesPresence ? rendered : open;
  const resolvedDataState: DialogDataState | undefined = managesPresence
    ? entered
      ? "open"
      : "closing"
    : dataStateProp;

  // On the stack from `open`, not from the end of the enter animation, and off
  // it as soon as closing starts: the next Esc belongs to the frame below.
  const stacked = open && dataStateProp !== "closing";
  useEffect(() => {
    if (stacked) return pushDialogLayer(layer);
  }, [stacked, layer]);

  // Apart from the effects around it: an open frame that turns modal or
  // non-modal keeps its place in the stack, and focus stays where it is.
  useEffect(() => {
    layer.modal = modal;
  }, [modal, layer]);

  useEffect(() => {
    if (!visible || resolvedDataState !== "open" || !panelRef.current) return;
    return enterDialogLayer(layer, panelRef.current);
  }, [visible, resolvedDataState, layer]);

  useEffect(() => {
    if (visible && resolvedDataState === "open" && modal) return lockBodyScroll();
  }, [visible, resolvedDataState, modal]);

  const answerKey = useCallback(
    (event: Pick<globalThis.KeyboardEvent, "key" | "shiftKey" | "target" | "defaultPrevented" | "preventDefault">) => {
      // React events bubble along the component tree, so a frame also hears keys
      // from frames and menus nested in its children. Leave those to their owner.
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        if (!isTopDialogLayer(layer)) return;
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !modal || !panelRef.current) return;
      if (trapsTab(layer, event.target as Node)) trapTab(event, panelRef.current);
    },
    [layer, modal, onClose],
  );

  // The panel's own handler misses keys pressed outside it. Focus may live
  // elsewhere while a non-modal frame is open (e.g. the list behind a side
  // drawer), it falls back to <body> when a modal removes its focused control,
  // and a script may move it into a frame below. Any other target belongs to a
  // layer with its own keys, such as a menu or a loading scrim.
  useEffect(() => {
    if (!visible) return;
    const onWindowKeyDown = (event: globalThis.KeyboardEvent) => {
      const target = event.target as Node;
      if (modal && target !== document.body && !isBelowDialogLayer(layer, target)) return;
      answerKey(event);
    };
    window.addEventListener("keydown", onWindowKeyDown);
    return () => window.removeEventListener("keydown", onWindowKeyDown);
  }, [visible, modal, layer, answerKey]);

  if (!visible) return null;
  const content = managesPresence && !open && rendered ? exitChildren : children;

  const overlayVariantClass =
    variant === "drawer"
      ? "fynns-dialog-overlay--drawer"
      : variant === "sheet"
        ? "fynns-dialog-overlay--sheet"
        : variant === "fullscreen"
          ? "fynns-dialog-overlay--fullscreen"
          : "fynns-dialog-overlay--centered";
  const panelVariantClass =
    variant === "drawer"
      ? `fynns-dialog-panel--drawer fynns-dialog-panel--drawer-${side}`
      : variant === "sheet"
        ? "fynns-dialog-panel--sheet"
        : variant === "fullscreen"
          ? "fynns-dialog--fullscreen"
          : "fynns-dialog-panel--centered";

  return createPortal(
    <div
      className={[
        "fynns-dialog-overlay",
        overlayVariantClass,
        modal ? "" : "fynns-dialog-overlay--nonmodal",
      ]
        .filter(Boolean)
        .join(" ")}
      data-state={resolvedDataState}
    >
      {modal ? (
        <button
          type="button"
          className={["fynns-dialog-scrim", scrimDismiss ? "" : "fynns-dialog-scrim--inert"]
            .filter(Boolean)
            .join(" ")}
          aria-hidden="true"
          tabIndex={-1}
          onClick={scrimDismiss ? onClose : undefined}
        />
      ) : null}
      <div
        ref={panelRef}
        className={[
          "fynns-dialog-panel",
          panelVariantClass,
          panelClassName ?? "",
        ]
          .filter(Boolean)
          .join(" ")}
        role="dialog"
        aria-modal={modal}
        aria-labelledby={labelledBy}
        aria-label={ariaLabel}
        data-state={resolvedDataState}
        tabIndex={-1}
        onKeyDown={answerKey}
      >
        <DialogLayerContext.Provider value={layer}>{content}</DialogLayerContext.Provider>
      </div>
    </div>,
    document.body,
  );
}
