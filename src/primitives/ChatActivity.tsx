import {
  Children,
  isValidElement,
  type AnimationEvent,
  type HTMLAttributes,
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { ChevronRightIcon, FileIcon, ICON_SIZE } from "./icons";
import { OverflowTip, overflowTipText } from "./OverflowTip";
import { DURATION_TOKENS } from "../theme/motionTokens";
import {
  anyPriorIndex,
  initialStepMotion,
  predictStepSettle,
  type ChatActivityStepStatus,
} from "./chatActivityPolicy";
import { useStatusTreeOpen } from "./useStatusTreeOpen";
import { join } from "./internal/join";
import { prefersReducedMotion } from "./internal/motion";

export type { ChatActivityStepStatus };

/** Fallback when `--fynns-chatmessage-activity-enter|complete` cannot resolve. */
const ACTIVITY_MOTION_FALLBACK_MS = Number.parseFloat(DURATION_TOKENS.activity);

export type ChatActivityProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "children" | "title"
> & {
  /**
   * Collapsible header — current stage summary. Consumer-owned copy.
   * Often past tense for the latest **completed** milestone even while
   * `streaming` (e.g. “Updated plan with details”); keep progressive for
   * the first in-flight stage if preferred (e.g. “Gathering context…”).
   * Step rows still follow AGENTS.md **Label tense** (`active` = *-ing*,
   * `done` = past).
   */
  label: ReactNode;
  /** Step rows (`ChatActivityStep`). */
  children?: ReactNode;
  /**
   * While true: header shimmer, `aria-busy`, and (uncontrolled) force-open
   * unless the user pinned the tree closed. Trigger stays enabled so the
   * tree can collapse mid-run. A new streaming cycle clears the pin.
   */
  streaming?: boolean;
  /** Controlled open. Omit for uncontrolled. */
  open?: boolean;
  /** @default true when `streaming`, else true (tree is useful open by default). */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export type ChatActivityStepProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "children"
> & {
  /** @default "done" */
  status?: ChatActivityStepStatus;
  /**
   * Leading glyph (`any` ReactNode — consumers may still pass a tool icon).
   * Omit → minimal status **mark** (dot) for every status — no default
   * wrench / file glyphs (hard ≥ **0.5.272**). Pass `null` for an empty
   * node (rail still connects). Node box is `--fynns-size-icon`; SVG
   * descendants are sized to that token. Prefer omit + label only; keep
   * `ChatActivityArtifact` for rare file chips — sandbox `#activity`
   * teaches the minimal tree (no icons, no artifacts).
   */
  icon?: ReactNode | null;
  /**
   * Short step title (one line preferred). Consumer-owned: `active` →
   * progressive (*Calling the function…*, *Executing …*); `done` → past
   * (*Ran the script*, *Loaded the dataset*). Swap the string when
   * `status` flips — AGENTS.md **Label tense**.
   */
  label: ReactNode;
  /**
   * Optional supporting copy under the title (active / narrative steps).
   * When present, the title becomes a disclosure trigger; copy starts open
   * and can be collapsed independently from the surrounding activity tree.
   * The last non-empty copy is retained when this step reaches `done`, so
   * completion does not remove the disclosure or its context.
   */
  description?: ReactNode;
  /** Optional trailing artifact chip (`ChatActivityArtifact` or custom node). */
  artifact?: ReactNode;
};

export type ChatActivityArtifactProps = Omit<
  HTMLAttributes<HTMLElement>,
  "children"
> & {
  children: ReactNode;
  /** Leading glyph inside the capsule. @default FileIcon */
  icon?: ReactNode;
  /** When set, renders an anchor (caller owns navigation). */
  href?: string;
};

type ChatActivityStreamValue = {
  streaming: boolean;
  /** Increments each time `streaming` goes false → true so done steps replay the min-busy hold. */
  cycle: number;
  index: number;
  isLast: boolean;
  /**
   * True on the first paint where an earlier sibling is a newly mounted
   * instant-done row (will hold then complete). Later steps stay queued
   * until that settle finishes so complete + enter never overlap.
   */
  priorWillHold: boolean;
  /**
   * True on the first paint where an earlier sibling is flipping
   * `active` → `done` (complete one-shot, no hold).
   */
  priorWillComplete: boolean;
  /** True while any earlier sibling is still in the min-busy hold or complete. */
  priorHolding: boolean;
  reportHold: (index: number, holding: boolean) => void;
};

const ChatActivityStream = createContext<ChatActivityStreamValue>({
  streaming: false,
  cycle: 0,
  index: 0,
  isLast: false,
  priorWillHold: false,
  priorWillComplete: false,
  priorHolding: false,
  reportHold: () => {},
});

/**
 * One distinct key per child. Steps are compared with the previous paint by key,
 * so a repeated consumer key would mix up two steps' statuses.
 */
function childStepKeys(children: ReactNode[]): string[] {
  const used = new Map<string, number>();
  return children.map((child, index) => {
    const key = isValidElement(child) && child.key != null ? String(child.key) : String(index);
    const repeat = used.get(key) ?? 0;
    used.set(key, repeat + 1);
    return repeat === 0 ? key : `${key}\u0002${repeat}`;
  });
}

function childStepStatus(child: ReactNode): ChatActivityStepStatus | undefined {
  if (!isValidElement(child)) return undefined;
  return (child.props as ChatActivityStepProps).status ?? "done";
}

function readTokenMs(
  el: Element | null,
  prop: string,
  fallback: number,
): number {
  if (!el || typeof window === "undefined") return fallback;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
  const style = getComputedStyle(el);
  let raw = style.getPropertyValue(prop).trim();
  const nested = raw.match(/^var\((--[^),]+)/);
  if (nested) raw = style.getPropertyValue(nested[1]).trim();
  if (!raw) return fallback;
  if (raw.endsWith("ms")) return Math.max(0, Number.parseFloat(raw) || fallback);
  if (raw.endsWith("s")) {
    return Math.max(0, (Number.parseFloat(raw) || fallback / 1000) * 1000);
  }
  return fallback;
}

/**
 * File / output capsule beside a done tool step (Cursor-style plan.md chip).
 * Micro chrome — may use `radius-sm` (not Chat panel `radius-22` floor).
 */
export function ChatActivityArtifact({
  children,
  icon,
  href,
  className,
  ...rest
}: ChatActivityArtifactProps) {
  const artifactTip = overflowTipText(children);
  const body = (
    <>
      <span className="fynns-chat-activity-artifact-icon" aria-hidden>
        {icon ?? <FileIcon size={ICON_SIZE} />}
      </span>
      <span className="fynns-chat-activity-artifact-label">
        {artifactTip != null ? (
          <OverflowTip content={artifactTip}>{children}</OverflowTip>
        ) : (
          children
        )}
      </span>
    </>
  );
  const classes = join("fynns-chat-activity-artifact", className);
  if (href != null) {
    return (
      <a {...rest} href={href} className={classes}>
        {body}
      </a>
    );
  }
  return (
    <span {...rest} className={classes}>
      {body}
    </span>
  );
}

/**
 * One row in a `ChatActivity` tree — tool call, narrative beat, or pending.
 * Icon | headline share a dedicated `step-row` band (form-style floor +
 * measured max height across open steps) so glyph, label, and artifact
 * vertically center together. Description sits under that band, indented
 * to the copy column, with a title disclosure that starts open. New
 * streaming rows snap `.fynns-expand` `0fr`/`1fr`
 * (no height transition) and fade the **whole step** (opacity only —
 * no translateY). Animating `0fr`→`1fr` inside `overflow: hidden`
 * clip-wipes the tree top-to-bottom and reads as a bounce. Node + rail
 * stay in the layout box. Hold keeps the artifact in layout
 * (`visibility: hidden`) so the row does not jump when the capsule
 * appears. Hold → done (and active → done) plays a complete one-shot on
 * the glyph + artifact.
 */
export function ChatActivityStep({
  status = "done",
  icon,
  label,
  description,
  artifact,
  className,
  onAnimationEnd,
  ...rest
}: ChatActivityStepProps) {
  const stream = useContext(ChatActivityStream);
  const descriptionId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const retainedDescriptionRef = useRef<{
    cycle: number;
    value: ReactNode | undefined;
  }>({
    cycle: stream.cycle,
    value: description != null && description !== "" ? description : undefined,
  });
  const seenActiveRef = useRef(status === "active");
  const prevStatusRef = useRef(status);
  const cycleSeenRef = useRef(stream.cycle);
  const streamingRef = useRef(stream.streaming);
  streamingRef.current = stream.streaming;
  const completeTimerRef = useRef<number | null>(null);
  const initialMotion = initialStepMotion({
    streaming: stream.streaming,
    status,
    priorWillHold: stream.priorWillHold,
    priorWillComplete: stream.priorWillComplete,
    prefersReducedMotion: prefersReducedMotion(),
  });
  const [holding, setHolding] = useState(initialMotion.holding);
  const [completing, setCompleting] = useState(false);
  const [queued, setQueued] = useState(initialMotion.queued);
  const [entering, setEntering] = useState(initialMotion.entering);
  const [expandOpen, setExpandOpen] = useState(initialMotion.expandOpen);
  const [descriptionOpen, setDescriptionOpen] = useState(true);
  const enterPlayedRef = useRef(false);
  const enteringRef = useRef(false);
  enteringRef.current = entering;
  const pendingCompleteRef = useRef(false);

  // A queued step counts as busy so that a batch opens one row at a time: when
  // the first settles, only the second may leave the queue.
  const busy =
    queued || holding || completing || (entering && status === "done");
  const priorBusy =
    stream.priorHolding || stream.priorWillHold || stream.priorWillComplete;
  const waitForPrior = stream.streaming && priorBusy;

  // Refs and setters only, so both keep one identity for the step's lifetime
  // and never re-run the status effect below.
  const clearCompleteTimer = useCallback(() => {
    if (completeTimerRef.current == null) return;
    window.clearTimeout(completeTimerRef.current);
    completeTimerRef.current = null;
  }, []);

  const { index: streamIndex, reportHold } = stream;
  const streamIndexRef = useRef(streamIndex);
  streamIndexRef.current = streamIndex;

  const beginComplete = useCallback(() => {
    setHolding(false);
    seenActiveRef.current = true;
    const ms = readTokenMs(
      rootRef.current,
      "--fynns-chatmessage-activity-complete",
      ACTIVITY_MOTION_FALLBACK_MS,
    );
    if (ms <= 0) {
      setCompleting(false);
      return;
    }
    setCompleting(true);
    // Report with the decision, not one render later through `busy`: whatever
    // else re-renders the tree in between would let the next step out early.
    reportHold(streamIndexRef.current, true);
    clearCompleteTimer();
    completeTimerRef.current = window.setTimeout(() => {
      completeTimerRef.current = null;
      setCompleting(false);
    }, ms);
  }, [clearCompleteTimer, reportHold]);

  useEffect(() => {
    reportHold(streamIndex, busy);
    return () => reportHold(streamIndex, false);
  }, [busy, streamIndex, reportHold]);

  useEffect(() => clearCompleteTimer, [clearCompleteTimer]);

  useLayoutEffect(() => {
    if (waitForPrior) {
      enterPlayedRef.current = false;
      setEntering(false);
      setExpandOpen(false);
      if (!queued) setQueued(true);
      return;
    }
    if (queued) {
      setQueued(false);
      setExpandOpen(true);
      if (
        !enterPlayedRef.current &&
        stream.streaming &&
        !prefersReducedMotion()
      ) {
        enterPlayedRef.current = true;
        setEntering(true);
      } else {
        enterPlayedRef.current = true;
      }
      return;
    }
    if (!expandOpen) {
      setExpandOpen(true);
      if (
        stream.streaming &&
        !enterPlayedRef.current &&
        !prefersReducedMotion()
      ) {
        enterPlayedRef.current = true;
        setEntering(true);
        return;
      }
    }
    if (!enterPlayedRef.current) enterPlayedRef.current = true;
  }, [queued, expandOpen, stream.streaming, waitForPrior]);

  useEffect(() => {
    if (stream.cycle !== cycleSeenRef.current) {
      cycleSeenRef.current = stream.cycle;
      seenActiveRef.current = status === "active";
      prevStatusRef.current = status;
      clearCompleteTimer();
      setCompleting(false);
    }
    const prevStatus = prevStatusRef.current;
    prevStatusRef.current = status;

    if (queued) {
      return;
    }
    if (status === "active") {
      seenActiveRef.current = true;
      setHolding(false);
      setCompleting(false);
      clearCompleteTimer();
      return;
    }
    if (status !== "done") {
      setHolding(false);
      setCompleting(false);
      clearCompleteTimer();
      return;
    }
    if (seenActiveRef.current) {
      if (prevStatus === "active" && streamingRef.current) {
        if (enteringRef.current) {
          pendingCompleteRef.current = true;
          const enterMs = readTokenMs(
            rootRef.current,
            "--fynns-chatmessage-activity-enter",
            ACTIVITY_MOTION_FALLBACK_MS,
          );
          if (enterMs <= 0) {
            pendingCompleteRef.current = false;
            setEntering(false);
            beginComplete();
            return () => clearCompleteTimer();
          }
          const id = window.setTimeout(() => {
            if (!pendingCompleteRef.current) return;
            pendingCompleteRef.current = false;
            setEntering(false);
            enteringRef.current = false;
            beginComplete();
          }, enterMs);
          return () => window.clearTimeout(id);
        }
        beginComplete();
        return () => clearCompleteTimer();
      }
      setHolding(false);
      return;
    }
    if (!streamingRef.current) {
      setHolding(false);
      return;
    }
    const holdMs = readTokenMs(
      rootRef.current,
      "--fynns-chatmessage-activity-step-min-busy",
      1200,
    );
    if (holdMs <= 0) {
      beginComplete();
      return () => clearCompleteTimer();
    }
    setHolding(true);
    reportHold(streamIndexRef.current, true);
    const id = window.setTimeout(() => {
      beginComplete();
    }, holdMs);
    return () => {
      window.clearTimeout(id);
      clearCompleteTimer();
    };
  }, [stream.cycle, status, queued, beginComplete, clearCompleteTimer, reportHold]);

  const visualStatus: ChatActivityStepStatus = holding ? "active" : status;
  const currentDescription =
    description != null && description !== "" ? description : undefined;
  if (retainedDescriptionRef.current.cycle !== stream.cycle) {
    retainedDescriptionRef.current = {
      cycle: stream.cycle,
      value: currentDescription,
    };
  } else if (currentDescription !== undefined) {
    retainedDescriptionRef.current.value = currentDescription;
  }
  const displayedDescription =
    currentDescription ??
    (status === "done" ? retainedDescriptionRef.current.value : undefined);
  const hasDescription = displayedDescription !== undefined;
  const labelNode = (
    <span className="fynns-chat-activity-step-label">
      {overflowTipText(label) != null ? (
        <OverflowTip content={String(label)}>{label}</OverflowTip>
      ) : (
        label
      )}
    </span>
  );
  const leading =
    icon === null ? null : icon !== undefined ? (
      icon
    ) : (
      <span className="fynns-chat-activity-mark" aria-hidden />
    );

  const onStepAnimationEnd = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      const name = event.animationName;
      if (
        name.includes("activity-step-enter")
      ) {
        setEntering(false);
        enteringRef.current = false;
        if (pendingCompleteRef.current) {
          pendingCompleteRef.current = false;
          beginComplete();
        }
      }
    }
    onAnimationEnd?.(event);
  };

  return (
    <div
      className="fynns-expand fynns-chat-activity-step-shell"
      data-state={expandOpen ? "open" : "closed"}
      data-queued={queued ? "true" : undefined}
      aria-hidden={expandOpen ? undefined : true}
    >
      <div className="fynns-expand-inner">
        <div
          {...rest}
          ref={rootRef}
          className={join(
            "fynns-chat-activity-step",
            `fynns-chat-activity-step--${visualStatus}`,
            holding && "fynns-chat-activity-step--hold",
            completing && "fynns-chat-activity-step--complete",
            queued && "fynns-chat-activity-step--queued",
            entering && "fynns-chat-activity-step--enter",
            className,
          )}
          data-status={visualStatus}
          data-hold={holding ? "true" : undefined}
          data-complete={completing ? "true" : undefined}
          data-queued={queued ? "true" : undefined}
          onAnimationEnd={onStepAnimationEnd}
        >
          <div className="fynns-chat-activity-step-row">
            <span className="fynns-chat-activity-node" aria-hidden>
              {leading}
            </span>
            <div className="fynns-chat-activity-headline">
              {hasDescription ? (
                <button
                  type="button"
                  className="fynns-chat-activity-desc-trigger"
                  aria-expanded={descriptionOpen}
                  aria-controls={descriptionId}
                  onClick={() => setDescriptionOpen((current) => !current)}
                >
                  {labelNode}
                  <ChevronRightIcon
                    className="fynns-chat-activity-desc-chevron"
                    size={ICON_SIZE}
                    aria-hidden
                  />
                </button>
              ) : (
                labelNode
              )}
              {artifact}
            </div>
          </div>
          {hasDescription ? (
            <div
              className="fynns-expand fynns-chat-activity-desc-expand"
              data-state={descriptionOpen ? "open" : "closed"}
              aria-hidden={!descriptionOpen}
            >
              <div className="fynns-expand-inner">
                <div
                  id={descriptionId}
                  className="fynns-chat-activity-desc"
                  inert={descriptionOpen ? undefined : true}
                >
                  {displayedDescription}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * Wave 2 multi-step agent / tool-call chain (Cursor-style status tree).
 * Collapsible header + vertical rail + step rows. Compose via
 * `ChatMessage.thinking` (alone or above `ChatThinking`) — UI chrome only.
 * Header is intrinsic: tool-count labels and Thinking/Thought share the same
 * short label→chevron gap, independent of output width or expanded state.
 * Keep labels concise; do not stretch header/label with consumer CSS.
 *
 * Open policy (uncontrolled): force open while `streaming` unless the user
 * pinned closed; trigger stays enabled so the tree can collapse mid-run.
 * A new streaming cycle clears the pin. Completed trees stay at last open
 * (`defaultOpen` true) — no post-stream auto-collapse.
 *
 * Instant-complete `done` steps still visualize while `streaming`: the
 * active mark holds for `--fynns-chatmessage-activity-step-min-busy`
 * (aliases `presentation-hint`) then the done glyph / artifact play a
 * complete one-shot (`--fynns-chatmessage-activity-complete`, aliases
 * `duration-activity`).
 * `active` → `done` on the same row skips the hold and plays complete
 * (waits if that row is still entering).
 * Artifact stays in layout, `visibility: hidden` during hold.
 * The hold + complete finish even if `streaming` flips off mid-pulse;
 * steps that already painted as `active` skip the hold.
 * `prefers-reduced-motion` skips hold / enter / complete. Static (not
 * streaming) trees show the final glyph immediately.
 * Complete then enter: a later step (including a stable-key tail) stays
 * queued (`0fr`) until earlier instant-done holds *and* complete
 * one-shots finish, then snaps open (`.fynns-expand`, no height
 * transition) while the whole step fades over
 * `--fynns-chatmessage-activity-enter` (aliases `duration-activity`). Node /
 * rail / label do not translate. Already-visible rows stay still unless
 * a prior sibling starts playing — then they snap closed and wait.
 * Callers growing the tree must pass a stable `key` per logical step.
 *
 * Keep `ChatThinking` for single-block reasoning; do not overload it into a
 * timeline. This is the dedicated chain anatomy.
 *
 * @example
 * ```tsx
 * <ChatMessage role="assistant" thinking={
 *   <ChatActivity label="Updated plan with details" streaming={busy}>
 *     <ChatActivityStep status="done" label="Updated memory file" />
 *     <ChatActivityStep
 *       status="active"
 *       label="Updating the plan"
 *       description="Refining the outline…"
 *     />
 *   </ChatActivity>
 * }>
 *   Answer…
 * </ChatMessage>
 * ```
 */
export function ChatActivity({
  label,
  children,
  streaming = false,
  open,
  defaultOpen = true,
  onOpenChange,
  className,
  ...rest
}: ChatActivityProps) {
  const bodyId = useId();
  const stepsRef = useRef<HTMLDivElement>(null);
  const {
    open: isOpen,
    setOpen,
    streamCycle,
  } = useStatusTreeOpen({
    mode: "activity",
    streaming,
    open,
    defaultOpen,
    onOpenChange,
  });
  const [holds, setHolds] = useState<ReadonlySet<number>>(() => new Set());
  const [, releasePrediction] = useReducer((count: number) => count + 1, 0);
  const prevKeysRef = useRef<Set<string>>(new Set());
  const prevStatusByKeyRef = useRef<Map<string, ChatActivityStepStatus>>(
    new Map(),
  );

  const reportHold = useCallback((index: number, holding: boolean) => {
    setHolds((prev) => {
      const has = prev.has(index);
      if (has === holding) return prev;
      const next = new Set(prev);
      if (holding) next.add(index);
      else next.delete(index);
      return next;
    });
  }, []);

  const childList = Children.toArray(children);
  const childKeys = childStepKeys(childList);
  const { holdIndices: predictedHold, completeIndices: predictedComplete } =
    streaming && !prefersReducedMotion()
      ? predictStepSettle({
          keys: childKeys,
          statuses: childList.map(
            (child) => childStepStatus(child) ?? "done",
          ),
          prevKeys: prevKeysRef.current,
          prevStatusByKey: prevStatusByKeyRef.current,
        })
      : {
          holdIndices: new Set<number>(),
          completeIndices: new Set<number>(),
        };

  // Record every commit, not only when the key list changes: `predictStepSettle`
  // compares with the *previous paint*. A step that went active → done under an
  // unchanged key list would otherwise read as "just completed" forever and
  // leave the next step queued (invisible) with nothing left to release it.
  useLayoutEffect(() => {
    prevKeysRef.current = new Set(childKeys);
    const next = new Map<string, ChatActivityStepStatus>();
    childList.forEach((child, index) => {
      next.set(childKeys[index], childStepStatus(child) ?? "done");
    });
    prevStatusByKeyRef.current = next;
  });

  // A prediction covers the one render before steps report for themselves (their
  // effects run before this one). Render again without it, so that a step which
  // turned out not to settle cannot keep later ones queued.
  const predicted = predictedHold.size + predictedComplete.size > 0;
  useEffect(() => {
    if (predicted) releasePrediction();
  });

  /** Step identity as one string — re-observes rows when the list changes. */
  const childKeySignature = childKeys.join("\u0001");

  /*
   * Form-like list rhythm: natural height per open step-row → take max →
   * apply as min-height on every open row (Grid `equalCells` / choice-stack
   * floor). Attribute-only paint on our steps root — ClippedNavShell MO is
   * childList-only, so no observer thrash. `data-equal-measuring` drops the
   * measured min so natural heights win (same as Grid equalCells).
   */
  useLayoutEffect(() => {
    const root = stepsRef.current;
    if (!root || !isOpen) return;

    let measuring = false;
    let lastH = 0;
    const applied = root.style
      .getPropertyValue("--fynns-chat-activity-step-row-height")
      .trim();
    if (applied.endsWith("px")) {
      lastH = Number.parseInt(applied, 10) || 0;
    }

    const measure = () => {
      if (measuring) return;
      measuring = true;
      root.dataset.equalMeasuring = "true";
      let maxH = 0;
      for (const shell of root.querySelectorAll(
        ":scope > .fynns-chat-activity-step-shell",
      )) {
        if ((shell as HTMLElement).dataset.state !== "open") continue;
        const row = shell.querySelector(
          ":scope .fynns-chat-activity-step-row",
        ) as HTMLElement | null;
        if (!row) continue;
        maxH = Math.max(maxH, Math.ceil(row.getBoundingClientRect().height));
      }
      delete root.dataset.equalMeasuring;
      measuring = false;
      if (maxH <= 0 || maxH === lastH) return;
      lastH = maxH;
      root.style.setProperty(
        "--fynns-chat-activity-step-row-height",
        `${maxH}px`,
      );
    };

    measure();
    const ro = new ResizeObserver(() => {
      measure();
    });
    ro.observe(root);
    for (const row of root.querySelectorAll(".fynns-chat-activity-step-row")) {
      ro.observe(row);
    }
    return () => {
      ro.disconnect();
      root.style.removeProperty("--fynns-chat-activity-step-row-height");
      delete root.dataset.equalMeasuring;
    };
  }, [isOpen, childKeySignature, streaming]);

  const labelKey =
    typeof label === "string" || typeof label === "number"
      ? String(label)
      : undefined;
  const labelTip = overflowTipText(label);
  const labelClass = join(
    "fynns-chat-activity-label",
    streaming && "fynns-chat-activity-label--streaming",
    "fynns-chat-activity-label--swap",
  );
  const labelNode =
    labelTip != null ? (
      <OverflowTip
        key={labelKey}
        content={labelTip}
        className={labelClass}
      >
        {label}
      </OverflowTip>
    ) : (
      <span key={labelKey} className={labelClass}>
        {label}
      </span>
    );

  return (
    <div
      {...rest}
      className={join(
        "fynns-chat-activity",
        isOpen && "fynns-chat-activity--open",
        streaming && "fynns-chat-activity--streaming",
        className,
      )}
      data-streaming={streaming ? "true" : undefined}
      data-state={isOpen ? "open" : "closed"}
      aria-busy={streaming || undefined}
    >
      <button
        type="button"
        className="fynns-chat-activity-trigger"
        aria-expanded={isOpen}
        aria-controls={bodyId}
        onClick={() => setOpen(!isOpen)}
      >
        {labelNode}
        <ChevronRightIcon
          className="fynns-chat-activity-chevron"
          size={ICON_SIZE}
          aria-hidden
        />
      </button>
      <div
        className="fynns-expand"
        data-state={isOpen ? "open" : "closed"}
        aria-hidden={!isOpen}
      >
        <div className="fynns-expand-inner">
          <div
            ref={stepsRef}
            id={bodyId}
            className="fynns-chat-activity-steps"
            inert={isOpen ? undefined : true}
          >
            {childList.map((child, index, list) => {
              const last = index === list.length - 1;
              return (
                <ChatActivityStream.Provider
                  key={childKeys[index]}
                  value={{
                    streaming,
                    cycle: streamCycle,
                    index,
                    isLast: last,
                    priorWillHold:
                      streaming && anyPriorIndex(predictedHold, index),
                    priorWillComplete:
                      streaming && anyPriorIndex(predictedComplete, index),
                    priorHolding: anyPriorIndex(holds, index),
                    reportHold,
                  }}
                >
                  {child}
                </ChatActivityStream.Provider>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
