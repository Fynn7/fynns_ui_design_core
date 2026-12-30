/**
 * @fynns/ui-design-core -- barrel entry.
 *
 * Public surface = symbols demoed in sandbox GlobalsPage + Preview canvases
 * (plus theme infrastructure). See llm/BREAKING_PURGE.md.
 */
import "./theme/theme.css";
import "./primitives/primitives.css";
export * from "./primitives/SectionNotice";
export * from "./primitives/ArchivedChatsSettingsDialog";
export * from "./primitives/ChatSessionsDrawer";
export * from "./primitives/ChatSessionMenu";
export * from "./primitives/SelectionArea";
export * from "./primitives/useListSelection";
import { ensureOverlayScrollbars } from "./theme/overlayScrollbar";

ensureOverlayScrollbars();

/* Theme (tokens + helpers) */
export * from "./theme/tokens";
export * from "./theme/motionTokens";
export * from "./theme/scrollbar";
export * from "./theme/themeMode";
export * from "./theme/platformMode";
export { ensureOverlayScrollbars } from "./theme/overlayScrollbar";

/* Icons — full library from `src/primitives/icons.tsx` (not a curated subset). */
export {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArchiveIcon,
  ArrowLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpIcon,
  BarChartIcon,
  BotIcon,
  BrainIcon,
  BriefcaseIcon,
  CheckCircleIcon,
  CheckIcon,
  CheckSquareIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  ClipboardIcon,
  CloseIcon,
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  FileIcon,
  FileKindIcon,
  FolderOpenIcon,
  GlobeIcon,
  HomeIcon,
  ICON_SIZE,
  InfoIcon,
  LayoutGridIcon,
  ListChecksIcon,
  MaximizeIcon,
  MenuIcon,
  MessageSquareIcon,
  MicIcon,
  MoonIcon,
  MoreHorizontalIcon,
  PanelLeftIcon,
  PanelRightIcon,
  PencilIcon,
  PersonIcon,
  PlusIcon,
  PlugIcon,
  RefreshIcon,
  SaveIcon,
  ScanIcon,
  SearchIcon,
  SettingsIcon,
  SparklesIcon,
  SquareIcon,
  StopSquareIcon,
  SunIcon,
  TrashIcon,
  UndoIcon,
  UploadIcon,
  WrenchIcon,
} from "./primitives/icons";
export type { FileKind, IconProps } from "./primitives/icons";

/* Primitives — named keep-list only */
export { LoadingSkeleton } from "./primitives/LoadingSkeleton";
export type { LoadingSkeletonProps } from "./primitives/LoadingSkeleton";
export { Button } from "./primitives/Button";
export type { ButtonProps, ButtonSize, ButtonVariant } from "./primitives/Button";
export { SplitButton } from "./primitives/SplitButton";
export type {
  SplitButtonProps,
  SplitButtonSize,
  SplitButtonVariant,
} from "./primitives/SplitButton";
export { IconButton } from "./primitives/IconButton";
export { Input } from "./primitives/Input";
export { TagInput } from "./primitives/TagInput";
export type { TagInputProps } from "./primitives/TagInput";
export type { InputProps, InputSize, InputVariant } from "./primitives/Input";
export { SearchBar, SearchBarResult } from "./primitives/SearchBar";
export type {
  SearchBarProps,
  SearchBarResultProps,
} from "./primitives/SearchBar";
export { Banner } from "./primitives/Banner";
export type { BannerProps, BannerVariant } from "./primitives/Banner";
export { Breadcrumb } from "./primitives/Breadcrumb";
export type { BreadcrumbItemData, BreadcrumbProps } from "./primitives/Breadcrumb";
export { Pagination } from "./primitives/Pagination";
export type { PaginationProps } from "./primitives/Pagination";
export { List, ListItem } from "./primitives/List";
export type { ListItemProps, ListProps, ListTrailingMetaAlign } from "./primitives/List";
export {
  DatePicker,
  DatePickerDialog,
  DateRangePicker,
  DateRangePickerDialog,
  formatDateValue,
  parseDateValue,
} from "./primitives/DatePicker";
export type {
  DatePickerDialogProps,
  DatePickerProps,
  DateRangePickerDialogProps,
  DateRangePickerProps,
  DateRangeValue,
  DateValue,
} from "./primitives/DatePicker";
export {
  TimePicker,
  TimePickerDialog,
  formatTimeValue,
  parseTimeValue,
} from "./primitives/TimePicker";
export type {
  TimePickerDialogProps,
  TimePickerProps,
  TimeValue,
} from "./primitives/TimePicker";
export { Carousel, CarouselItem } from "./primitives/Carousel";
export type {
  CarouselItemProps,
  CarouselProps,
  CarouselVariant,
} from "./primitives/Carousel";
export { Select } from "./primitives/Select";
export type { SelectOption, SelectProps } from "./primitives/Select";
export { Autocomplete } from "./primitives/Autocomplete";
export type {
  AutocompleteOption,
  AutocompleteProps,
} from "./primitives/Autocomplete";
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuRemovableItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
} from "./primitives/DropdownMenu";
export type {
  DropdownMenuCheckboxItemProps,
  DropdownMenuGroupProps,
  DropdownMenuItemProps,
  DropdownMenuRemovableItemProps,
  DropdownMenuProps,
  DropdownMenuSeparatorProps,
  DropdownMenuSubProps,
} from "./primitives/DropdownMenu";
export { ContextMenu, ContextMenuTrigger } from "./primitives/ContextMenu";
export type {
  ContextMenuProps,
  ContextMenuTriggerProps,
} from "./primitives/ContextMenu";
export { Tooltip } from "./primitives/Tooltip";
export type { TooltipProps } from "./primitives/Tooltip";
export { OverflowTip, overflowTipText } from "./primitives/OverflowTip";
export type {
  OverflowTipAxis,
  OverflowTipProps,
} from "./primitives/OverflowTip";
export { InfoHint } from "./primitives/InfoHint";
export type { InfoHintProps, InfoHintTone } from "./primitives/InfoHint";
export { snackbar, SnackbarHost } from "./primitives/Snackbar";
export { WorkspaceNoticeStack } from "./primitives/WorkspaceNoticeStack";
export type { WorkspaceNotice, WorkspaceNoticeAction, WorkspaceNoticeStackProps } from "./primitives/WorkspaceNoticeStack";
export type {
  SnackbarAction,
  SnackbarDuration,
  SnackbarHostProps,
  SnackbarOptions,
  SnackbarSeverity,
} from "./primitives/Snackbar";
export { FullscreenDialog, Dialog, DialogShell, ConfirmDialog } from "./primitives/Dialog";
export type {
  FullscreenDialogProps,
  DialogProps,
  DialogShellProps,
  ConfirmDialogProps,
  DialogVariant,
  DrawerSide,
} from "./primitives/Dialog";
export { Drawer } from "./primitives/Drawer";
export type { DrawerProps } from "./primitives/Drawer";
export { BottomSheet } from "./primitives/BottomSheet";
export type { BottomSheetProps, BottomSheetSize } from "./primitives/BottomSheet";
export { Textarea } from "./primitives/Textarea";
export { TextSelectionComposer } from "./primitives/TextSelectionComposer";
export type {
  TextSelectionComposerProps,
  TextSelectionComposerSelection,
  TextSelectionComposerSubmit,
} from "./primitives/TextSelectionComposer";
export type {
  TextareaProps,
  TextareaSize,
  TextareaVariant,
} from "./primitives/Textarea";
export { Tabs } from "./primitives/Tabs";
export type { TabsProps, TabItem, TabsSize } from "./primitives/Tabs";
export { InlineAlert } from "./primitives/InlineAlert";
export type {
  InlineAlertProps,
  InlineAlertSeverity,
} from "./primitives/InlineAlert";
export { Switch } from "./primitives/Switch";
export type { SwitchProps } from "./primitives/Switch";
export { Checkbox } from "./primitives/Checkbox";
export type { CheckboxProps } from "./primitives/Checkbox";
export { Radio } from "./primitives/Radio";
export type { RadioProps } from "./primitives/Radio";
export { Chip, ChipSet } from "./primitives/Chip";
export type { ChipProps, ChipSetProps, ChipVariant } from "./primitives/Chip";
export { ControlRow } from "./primitives/ControlRow";
export type { ControlRowProps } from "./primitives/ControlRow";
export { ControlStack } from "./primitives/ControlStack";
export type { ControlStackProps, ControlStackControlsAlign } from "./primitives/ControlStack";
export { ControlBlock } from "./primitives/ControlBlock";
export type { ControlBlockProps } from "./primitives/ControlBlock";
export { FieldHint } from "./primitives/FieldHint";
export type { FieldHintProps } from "./primitives/FieldHint";
export { FieldStack } from "./primitives/FieldStack";
export type { FieldStackProps } from "./primitives/FieldStack";
export { Grid } from "./primitives/Grid";
export type { GridProps } from "./primitives/Grid";
export { FillColumn } from "./primitives/FillColumn";
export type { FillColumnProps } from "./primitives/FillColumn";
export { PageScroll } from "./primitives/PageScroll";
export type { PageScrollProps } from "./primitives/PageScroll";
export { SplitPane } from "./primitives/SplitPane";
export type {
  SplitPaneOrientation,
  SplitPaneProps,
} from "./primitives/SplitPane";
export { Tree, TreeItem } from "./primitives/Tree";
export type { TreeItemProps, TreeProps } from "./primitives/Tree";
export { Timeline, TimelineItem } from "./primitives/Timeline";
export type {
  TimelineItemProps,
  TimelineItemStatus,
  TimelineProps,
  TimelineTrailingMetaAlign,
} from "./primitives/Timeline";
export { ToggleGroup } from "./primitives/ToggleGroup";
export type { ToggleGroupOption, ToggleGroupProps } from "./primitives/ToggleGroup";
export { Collapsible } from "./primitives/Collapsible";
export type { CollapsibleProps, CollapsibleChrome } from "./primitives/Collapsible";
export { Slider } from "./primitives/Slider";
export type { SliderProps } from "./primitives/Slider";
export { Card } from "./primitives/Card";
export type { CardProps } from "./primitives/Card";
export { Surface } from "./primitives/Surface";
export type { SurfaceProps, SurfaceVariant } from "./primitives/Surface";
export { FieldBlock, FieldHeader } from "./primitives/FieldHeader";
export type {
  FieldBlockProps,
  FieldHeaderProps,
} from "./primitives/FieldHeader";
export { LinearProgress, CircularProgress } from "./primitives/Progress";
export type {
  CircularProgressProps,
  LinearProgressProps,
} from "./primitives/Progress";
export { BusyScrim, BusyRegion } from "./primitives/Busy";
export { AppLoadingScreen } from "./primitives/AppLoadingScreen";
export type { AppLoadingScreenProps } from "./primitives/AppLoadingScreen";
export type {
  BusyScrimProps,
  BusyRegionProps,
  BusyIndicator,
} from "./primitives/Busy";
export {
  afterNextPaint,
  yieldToMain,
  runBusyTask,
  runLoadingTask,
  useBusyTask,
  useLoadingTask,
} from "./scheduling/busyTask";
export type {
  BusyTaskConcurrency,
  BusyTaskContext,
  BusyTaskFailReason,
  RunBusyTaskOptions,
  UseBusyTaskResult,
  UseLoadingTaskResult,
} from "./scheduling/busyTask";
export { Avatar, initialsFromName } from "./primitives/Avatar";
export type { AvatarProps, AvatarSize } from "./primitives/Avatar";
export { AvatarGroup } from "./primitives/AvatarGroup";
export type { AvatarGroupProps } from "./primitives/AvatarGroup";
export { Fab } from "./primitives/Fab";
export type { FabProps, FabSize, FabVariant } from "./primitives/Fab";
export { FabMenu, FabMenuItem } from "./primitives/FabMenu";
export type { FabMenuItemProps, FabMenuProps } from "./primitives/FabMenu";
export { TopAppBar } from "./primitives/TopAppBar";
export type { TopAppBarProps } from "./primitives/TopAppBar";
export { ClippedNavShell, wouldClippedNavDrawerCrowd } from "./primitives/ClippedNavShell";
export type {
  ClippedNavShellNavMode,
  ClippedNavShellNavDirection,
  ClippedNavShellProps,
} from "./primitives/ClippedNavShell";
export { DestinationAppShell } from "./primitives/DestinationAppShell";
export type {
  DestinationAppShellDestination,
  DestinationAppShellProps,
} from "./primitives/DestinationAppShell";
export { EndAside } from "./primitives/EndAside";
export type { EndAsideProps } from "./primitives/EndAside";
export { BottomAppBar } from "./primitives/BottomAppBar";
export type { BottomAppBarProps } from "./primitives/BottomAppBar";
export { StatusBar, StatusBarItem } from "./primitives/StatusBar";
export type {
  StatusBarItemProps,
  StatusBarProps,
} from "./primitives/StatusBar";
export { Toolbar } from "./primitives/Toolbar";
export type { ToolbarProps } from "./primitives/Toolbar";
export {
  NavigationRail,
  NavigationRailHeader,
  NavigationRailItem,
  NavigationRailMenu,
} from "./primitives/NavigationRail";
export type {
  NavigationRailHeaderProps,
  NavigationRailItemProps,
  NavigationRailMenuProps,
  NavigationRailProps,
} from "./primitives/NavigationRail";
export { NavigationBar, NavigationBarItem } from "./primitives/NavigationBar";
export type {
  NavigationBarItemProps,
  NavigationBarProps,
} from "./primitives/NavigationBar";
export {
  NavigationDrawer,
  NavigationDrawerGroup,
  NavigationDrawerHeadline,
  NavigationDrawerItem,
  NavigationDrawerNewChat,
} from "./primitives/NavigationDrawer";
export type {
  NavigationDrawerGroupProps,
  NavigationDrawerHeadlineProps,
  NavigationDrawerItemProps,
  NavigationDrawerNewChatProps,
  NavigationDrawerProps,
  NavigationDrawerRenameLabels,
} from "./primitives/NavigationDrawer";
export { Divider } from "./primitives/Divider";
export type { DividerProps } from "./primitives/Divider";
export { OtpInput } from "./primitives/OtpInput";
export type { OtpInputProps } from "./primitives/OtpInput";
export { NumberInput } from "./primitives/NumberInput";
export type {
  NumberInputProps,
  NumberInputSize,
  NumberInputVariant,
} from "./primitives/NumberInput";
export { CommandPalette } from "./primitives/CommandPalette";
export type {
  CommandPaletteItem,
  CommandPaletteProps,
} from "./primitives/CommandPalette";
export { EmptyState } from "./primitives/EmptyState";
export type { EmptyStateProps } from "./primitives/EmptyState";
export {
  Chat,
  ChatComposer,
  ChatScrollToBottom,
  ChatThread,
} from "./primitives/Chat";
export type {
  ChatComposerProps,
  ChatProps,
  ChatScrollToBottomProps,
  ChatThreadProps,
} from "./primitives/Chat";
export type { ChatComposerTodoItem, ChatComposerTodoListProps } from "./primitives/ChatComposerTodoList";
export { ChatComposerToggle } from "./primitives/ChatComposerToggle";
export type { ChatComposerToggleProps } from "./primitives/ChatComposerToggle";
export { ChatMessage } from "./primitives/ChatMessage";
export { ChatReveal } from "./primitives/ChatReveal";
export type { ChatRevealProps } from "./primitives/ChatReveal";
export { useChatSequencer } from "./primitives/useChatSequencer";
export type {
  ChatSequencerOptions,
  ChatSequencerResult,
  ChatSequencerSeed,
} from "./primitives/useChatSequencer";
export type {
  ChatMessageProps,
  ChatMessageRole,
} from "./primitives/ChatMessage";
export { ChatMarkdown } from "./primitives/ChatMarkdown";
export type { ChatMarkdownProps } from "./primitives/ChatMarkdown";
export {
  ChatCitationChip,
  ChatCitations,
} from "./primitives/ChatCitation";
export type {
  ChatCitation,
  ChatCitationChipProps,
  ChatCitationsProps,
} from "./primitives/ChatCitation";
export {
  ChatThinking,
  ChatThinkingStack,
} from "./primitives/ChatThinking";
export type {
  ChatThinkingText,
  ChatThinkingArtifact,
  ChatThinkingDetail,
  ChatThinkingProps,
  ChatThinkingStackProps,
} from "./primitives/ChatThinking";
export { ChatQuestion } from "./primitives/ChatQuestion";
export type { ChatQuestionProps, ChatQuestionOption, ChatQuestionAnswer } from "./primitives/ChatQuestion";
export {
  ChatActivity,
  ChatActivityArtifact,
  ChatActivityStep,
} from "./primitives/ChatActivity";
export type {
  ChatActivityArtifactProps,
  ChatActivityProps,
  ChatActivityStepProps,
  ChatActivityStepStatus,
} from "./primitives/ChatActivity";
export { SkipLink } from "./primitives/SkipLink";
export type { SkipLinkProps } from "./primitives/SkipLink";
export { Stepper } from "./primitives/Stepper";
export type { StepperProps, StepperStep } from "./primitives/Stepper";
export { Dropzone } from "./primitives/Dropzone";
export type { DropzoneProps } from "./primitives/Dropzone";
export {
  measureContentOverflow,
  measureOverflow,
  overflowsBounds,
  OVERFLOW_EPSILON,
} from "./layout/overflowBounds";
export { clampChartPointerTooltipBox } from "./layout/clampChartPointerTooltipBox";
export type { ChartPointerTooltipClampOptions } from "./layout/clampChartPointerTooltipBox";
export type {
  BoundsOverflow,
  MeasureOverflowOptions,
  OverflowContainer,
  OverflowDelta,
  OverflowEdges,
} from "./layout/overflowBounds";
export { useOverflowBounds } from "./layout/useOverflowBounds";
export type { UseOverflowBoundsOptions } from "./layout/useOverflowBounds";
export {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "./primitives/Table";
export type {
  TableBodyProps,
  TableCaptionProps,
  TableCellProps,
  TableHeadProps,
  TableHeaderCellProps,
  TableProps,
  TableRowProps,
} from "./primitives/Table";
export { StatusBadge } from "./primitives/StatusBadge";
export type {
  StatusBadgeProps,
  StatusBadgeTone,
} from "./primitives/StatusBadge";
export { StatTile } from "./primitives/StatTile";
export type { StatTileProps, StatTileTone } from "./primitives/StatTile";
export { ImageViewer } from "./primitives/ImageViewer";
export type {
  ImageViewerImage,
  ImageViewerProps,
} from "./primitives/ImageViewer";
export { LineChart } from "./primitives/LineChart";
export type {
  LineChartPoint,
  LineChartProps,
  LineChartReferenceLine,
  LineChartSeries,
  LineChartTooltipEntry,
  LineChartTooltipState,
} from "./primitives/LineChart";
export { RevealMore } from "./primitives/RevealMore";
export { ExpandToggle } from "./primitives/ExpandToggle";
export type { ExpandToggleProps } from "./primitives/ExpandToggle";
export type { RevealMoreProps } from "./primitives/RevealMore";
export {
  REVEAL_MORE_DEFAULT_INITIAL,
  REVEAL_MORE_DEFAULT_STEP,
  REVEAL_MORE_LIST_DEFAULT_INITIAL,
  REVEAL_MORE_LIST_DEFAULT_STEP,
  useRevealMore,
} from "./primitives/useRevealMore";
export type {
  UseRevealMoreOptions,
  UseRevealMoreResult,
} from "./primitives/useRevealMore";
export { CodeBlock } from "./primitives/CodeBlock";
export type {
  CodeBlockProps,
  CodeBlockVariant,
  CodeBlockReadonlyProps,
  CodeBlockLabeledProps,
  CodeBlockPlainProps,
  CodeBlockEditableProps,
} from "./primitives/CodeBlock";
export { DiffView } from "./primitives/DiffView";
export type {
  DiffLineKind,
  DiffViewLine,
  DiffViewProps,
  DiffSource,
  DiffFile,
  DiffLabels,
} from "./primitives/DiffView";
export { DiffDialog } from "./primitives/DiffDialog";
export type { DiffDialogProps } from "./primitives/DiffDialog";
export {
  highlightCode,
  highlightWithProfile,
  isHighlightableLanguage,
  normalizeLanguage,
  registerHighlightLanguage,
  unregisterHighlightLanguage,
  getRegisteredHighlightLanguage,
  codeLanguageFromPath,
} from "./primitives/codeHighlight";
export type {
  CodeLanguageId,
  CodeSegment,
  CodeTokenKind,
  SimpleHighlightProfile,
} from "./primitives/codeHighlight";

export { ExpandableContent } from "./primitives/ExpandableContent";
export type { ExpandableContentProps } from "./primitives/ExpandableContent";
export { ExpandableText } from "./primitives/ExpandableText";
export type { ExpandableTextProps } from "./primitives/ExpandableText";
export { ExpandableCodeBlock } from "./primitives/ExpandableCodeBlock";
export type { ExpandableCodeBlockProps } from "./primitives/ExpandableCodeBlock";
