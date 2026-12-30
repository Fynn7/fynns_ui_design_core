import type { ReactNode, SVGProps } from "react";
import { ownIcon } from "./internal/elementTypeName";

/**
 * Minimal inline icon set so the core has zero icon-library dependency.
 * Consumers may pass their own icon nodes to components that accept them.
 */
export type IconProps = Omit<SVGProps<SVGSVGElement>, "ref"> & { size?: number };

/** Default glyph size in CSS pixels — matches `--fynns-size-icon` (16dp). */
export const ICON_SIZE = 16;

/** Global project/catalog home; always icon-only ghost chrome. */
export const HomeIcon = /* @__PURE__ */ ownIcon(function HomeIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
      <path d="M9 21v-8h6v8" />
    </svg>
  );
});

function svgProps({ size = ICON_SIZE, className, ...rest }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    ...rest,
    className: ["fynns-icon", className].filter(Boolean).join(" "),
  };
}

export const ChevronDownIcon = /* @__PURE__ */ ownIcon(function ChevronDownIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
});

export const ChevronUpIcon = /* @__PURE__ */ ownIcon(function ChevronUpIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="m18 15-6-6-6 6" />
    </svg>
  );
});

export const ChevronRightIcon = /* @__PURE__ */ ownIcon(function ChevronRightIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
});

export const ChevronLeftIcon = /* @__PURE__ */ ownIcon(function ChevronLeftIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
});

export const ArrowLeftIcon = /* @__PURE__ */ ownIcon(function ArrowLeftIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  );
});

/** Two-way transfer — hand a payload off to another surface and take it back. */
export const ArrowLeftRightIcon = /* @__PURE__ */ ownIcon(function ArrowLeftRightIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <line x1="8" y1="8" x2="16" y2="8" />
      <polyline points="13 5 16 8 13 11" />
      <line x1="16" y1="16" x2="8" y2="16" />
      <polyline points="11 13 8 16 11 19" />
    </svg>
  );
});

export const CloseIcon = /* @__PURE__ */ ownIcon(function CloseIcon(props: IconProps) {
  return (
    <svg {...svgProps({ strokeWidth: 2.5, ...props })}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
});

export const PersonIcon = /* @__PURE__ */ ownIcon(function PersonIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" />
    </svg>
  );
});

export const InfoIcon = /* @__PURE__ */ ownIcon(function InfoIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
});

export const SearchIcon = /* @__PURE__ */ ownIcon(function SearchIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
});

/** Scan / viewfinder — four corner brackets around a centre line (document recognition). */
export const ScanIcon = /* @__PURE__ */ ownIcon(function ScanIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M3 7V5a2 2 0 0 1 2-2h2" />
      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
      <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
      <line x1="7" y1="12" x2="17" y2="12" />
    </svg>
  );
});

export const AlertCircleIcon = /* @__PURE__ */ ownIcon(function AlertCircleIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
});

export const AlertTriangleIcon = /* @__PURE__ */ ownIcon(function AlertTriangleIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
});

export const CheckCircleIcon = /* @__PURE__ */ ownIcon(function CheckCircleIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <path d="m9 11 3 3L22 4" />
    </svg>
  );
});

export const CheckIcon = /* @__PURE__ */ ownIcon(function CheckIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
});

/** Empty checkbox square — deselect-all / unchecked state. */
export const SquareIcon = /* @__PURE__ */ ownIcon(function SquareIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
    </svg>
  );
});

/** Checked checkbox — select-all (not bare CheckIcon confirm). */
export const CheckSquareIcon = /* @__PURE__ */ ownIcon(function CheckSquareIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="m8 12 3 3 5-6" />
    </svg>
  );
});

export const PlusIcon = /* @__PURE__ */ ownIcon(function PlusIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
});

export const SaveIcon = /* @__PURE__ */ ownIcon(function SaveIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  );
});

export const TrashIcon = /* @__PURE__ */ ownIcon(function TrashIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </svg>
  );
});

export const PencilIcon = /* @__PURE__ */ ownIcon(function PencilIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
});

export const EyeIcon = /* @__PURE__ */ ownIcon(function EyeIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
});

export const EyeOffIcon = /* @__PURE__ */ ownIcon(function EyeOffIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
      <line x1="3" y1="3" x2="21" y2="21" />
    </svg>
  );
});

export const RefreshIcon = /* @__PURE__ */ ownIcon(function RefreshIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M3 21v-5h5" />
    </svg>
  );
});

/** Horizontal ellipsis — message “More” menus. */
export const MoreHorizontalIcon = /* @__PURE__ */ ownIcon(function MoreHorizontalIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
});

export const ArchiveIcon = /* @__PURE__ */ ownIcon(function ArchiveIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <rect x="3" y="3" width="18" height="5" rx="1" />
      <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8" />
      <line x1="10" y1="12" x2="14" y2="12" />
    </svg>
  );
});

/** Work / employment (briefcase). */
export const BriefcaseIcon = /* @__PURE__ */ ownIcon(function BriefcaseIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M3 12h18" />
    </svg>
  );
});

export const FileIcon = /* @__PURE__ */ ownIcon(function FileIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  );
});

/** Families used by `FileKindIcon` to give an attachment its own glyph. */
export type FileKind =
  | "file"
  | "text"
  | "code"
  | "document"
  | "sheet"
  | "slide"
  | "pdf"
  | "image"
  | "audio"
  | "video"
  | "archive";

/** Document silhouette shared by the page-like file kinds. */
const FILE_OUTLINE = (
  <>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
  </>
);

/**
 * File-type glyph so attachments read at a glance: plain text and code keep
 * line marks, PDFs and documents show a page, images, audio, video and
 * archives use their own silhouette. Pair it with the file name; the glyph is
 * decorative unless the caller adds a label.
 */
export const FileKindIcon = /* @__PURE__ */ ownIcon(function FileKindIcon({ kind = "file", ...props }: IconProps & { kind?: FileKind }) {
  const svg = (children: ReactNode) => <svg {...svgProps(props)}>{children}</svg>;
  switch (kind) {
    case "image":
      return svg(
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="m21 15-4.5-4.5L7 20" />
        </>,
      );
    case "video":
      return svg(
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m10 9 5 3-5 3z" />
        </>,
      );
    case "audio":
      return svg(
        <>
          <path d="M9 18V6l10-2v10" />
          <circle cx="6.5" cy="18" r="2.5" />
          <circle cx="16.5" cy="14" r="2.5" />
        </>,
      );
    case "archive":
      return svg(
        <>
          <rect x="3" y="4" width="18" height="5" rx="1" />
          <path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9" />
          <path d="M10 13h4" />
        </>,
      );
    case "sheet":
      return svg(
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 10h18M3 15h18M9 4v16" />
        </>,
      );
    case "slide":
      return svg(
        <>
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M12 16v4M8 20h8M8 13v-2M12 13V8M16 13v-3" />
        </>,
      );
    case "pdf":
      return svg(
        <>
          {FILE_OUTLINE}
          <path d="M9 20v-7h3a2 2 0 0 1 0 4H9" />
        </>,
      );
    case "text":
      return svg(
        <>
          {FILE_OUTLINE}
          <path d="M8 13h8M8 17h8M8 21h4" />
        </>,
      );
    case "code":
      return svg(
        <>
          {FILE_OUTLINE}
          <path d="m10 12-2 2 2 2M14 12l2 2-2 2" />
        </>,
      );
    case "document":
      return svg(
        <>
          {FILE_OUTLINE}
          <path d="M8 12h8M8 16h8M8 20h5" />
        </>,
      );
    default:
      return svg(FILE_OUTLINE);
  }
});

/** Tool / agent action glyph (ChatActivity done steps). */
export const WrenchIcon = /* @__PURE__ */ ownIcon(function WrenchIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  );
});

export const FolderOpenIcon = /* @__PURE__ */ ownIcon(function FolderOpenIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      {/* Shift down ~2 user units so stroke ink is centered in the 24 viewBox. */}
      <g transform="translate(0 2)">
        <path d="M6 14l1.5-3.5A2 2 0 0 1 9.3 9.3H20a1 1 0 0 1 .95 1.3l-1.6 5.4A2 2 0 0 1 17.4 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.7.9l.8 1.2a2 2 0 0 0 1.7.9H18a2 2 0 0 1 2 2v1" />
      </g>
    </svg>
  );
});

export const UndoIcon = /* @__PURE__ */ ownIcon(function UndoIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </svg>
  );
});

export const DownloadIcon = /* @__PURE__ */ ownIcon(function DownloadIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
});

export const UploadIcon = /* @__PURE__ */ ownIcon(function UploadIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
});

export const ClipboardIcon = /* @__PURE__ */ ownIcon(function ClipboardIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    </svg>
  );
});

/** Multi-select / bulk enter (checked lines — not Clipboard copy/paste). */
export const ListChecksIcon = /* @__PURE__ */ ownIcon(function ListChecksIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="m3 17 2 2 4-4" />
      <path d="m3 7 2 2 4-4" />
      <path d="M13 6h8" />
      <path d="M13 12h8" />
      <path d="M13 18h8" />
    </svg>
  );
});

export const BotIcon = /* @__PURE__ */ ownIcon(function BotIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <rect x="4" y="8" width="16" height="12" rx="2" />
      <path d="M12 5v3" />
      <circle cx="12" cy="4" r="1" />
      <path d="M2 14h2" />
      <path d="M20 14h2" />
      <path d="M9 13v2" />
      <path d="M15 13v2" />
    </svg>
  );
});

export const SparklesIcon = /* @__PURE__ */ ownIcon(function SparklesIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M9.94 14.06A2 2 0 0 0 8.5 12.62l-4.6-1.18a.5.5 0 0 1 0-.96l4.6-1.18A2 2 0 0 0 9.94 7.9l1.18-4.6a.5.5 0 0 1 .96 0l1.18 4.6a2 2 0 0 0 1.44 1.44l4.6 1.18a.5.5 0 0 1 0 .96l-4.6 1.18a2 2 0 0 0-1.44 1.44l-1.18 4.6a.5.5 0 0 1-.96 0z" />
      <path d="M19 3v4" />
      <path d="M21 5h-4" />
      <path d="M5 18v2" />
      <path d="M6 19H4" />
    </svg>
  );
});

/** Reasoning / thinking mode glyph (ChatComposerToggle recipe). */
export const BrainIcon = /* @__PURE__ */ ownIcon(function BrainIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M12 5a3 3 0 0 1 3 3c1.7 0 3 1.3 3 3 0 1-.5 1.9-1.2 2.5.7.6 1.2 1.5 1.2 2.5a3 3 0 0 1-3 3H9.5A3.5 3.5 0 0 1 6 15.5c0-1 .4-1.9 1.1-2.5A3 3 0 0 1 6 11c0-1.7 1.3-3 3-3a3 3 0 0 1 3-3Z" />
      <path d="M12 5v14" />
      <path d="M9 10h.01" />
      <path d="M15 10h.01" />
      <path d="M9.5 14h.01" />
      <path d="M14.5 14h.01" />
    </svg>
  );
});

export const PlugIcon = /* @__PURE__ */ ownIcon(function PlugIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M12 22v-5" />
      <path d="M9 8V2" />
      <path d="M15 8V2" />
      <path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z" />
    </svg>
  );
});

/** Remote / URL endpoint (MCP remote servers, etc.). */
export const GlobeIcon = /* @__PURE__ */ ownIcon(function GlobeIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  );
});

/** Expand-to-editor glyph (four corner arrows pointing out), e.g. a maximize / open-in-editor affordance. */
export const MaximizeIcon = /* @__PURE__ */ ownIcon(function MaximizeIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M16 3h3a2 2 0 0 1 2 2v3" />
      <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
      <path d="M3 16v3a2 2 0 0 0 2 2h3" />
    </svg>
  );
});

export const BarChartIcon = /* @__PURE__ */ ownIcon(function BarChartIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M3 3v18h18" />
      <path d="M8 17v-3" />
      <path d="M13 17V7" />
      <path d="M18 17v-6" />
    </svg>
  );
});

/** Stop glyph for ChatComposer primary (filled square in the 24 viewBox). */
export const StopSquareIcon = /* @__PURE__ */ ownIcon(function StopSquareIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <rect
        x="3"
        y="3"
        width="18"
        height="18"
        rx="2"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
});

export const ArrowUpIcon = /* @__PURE__ */ ownIcon(function ArrowUpIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M12 19V5" />
      <path d="m5 12 7-7 7 7" />
    </svg>
  );
});

export const MicIcon = /* @__PURE__ */ ownIcon(function MicIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v1a7 7 0 0 1-14 0v-1" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
});

/** Chat / conversation destination (nav), not voice input. */
export const MessageSquareIcon = /* @__PURE__ */ ownIcon(function MessageSquareIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
});

export const PanelLeftIcon = /* @__PURE__ */ ownIcon(function PanelLeftIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
    </svg>
  );
});

/** M3 navigation rail / drawer menu glyph (hamburger). */
export const MenuIcon = /* @__PURE__ */ ownIcon(function MenuIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="18" x2="20" y2="18" />
    </svg>
  );
});

/** 2×2 grid — “all apps / all components” destinations. */
export const LayoutGridIcon = /* @__PURE__ */ ownIcon(function LayoutGridIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <rect width="7" height="7" x="3" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="14" rx="1" />
      <rect width="7" height="7" x="3" y="14" rx="1" />
    </svg>
  );
});

export const PanelRightIcon = /* @__PURE__ */ ownIcon(function PanelRightIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M15 3v18" />
    </svg>
  );
});

/** Gear / settings affordance. */
export const SettingsIcon = /* @__PURE__ */ ownIcon(function SettingsIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09A1.65 1.65 0 0 0 15 4.6a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.36.5.95.82 1.51.82H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
});

/** Light / day theme affordance. */
export const SunIcon = /* @__PURE__ */ ownIcon(function SunIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
});

/** Dark / night theme affordance. */
export const MoonIcon = /* @__PURE__ */ ownIcon(function MoonIcon(props: IconProps) {
  return (
    <svg {...svgProps(props)}>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
});

