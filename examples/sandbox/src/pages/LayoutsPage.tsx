import {
  AlertCircleIcon,
  ArchiveIcon,
  ArrowLeftIcon,
  BarChartIcon,
  BottomAppBar,
  Button,
  Card,
  Collapsible,
  Checkbox,
  FieldHint,
  CloseIcon,
  CheckSquareIcon,
  SquareIcon,
  Chat,
  ChatActivity,
  ChatActivityStep,
  ChatComposer,
  ChatMessage,
  ChatThread,
  DestinationAppShell,
  EmptyState,
  Fab,
  FieldBlock,
  FieldStack,
  FileIcon,
  FillColumn,
  FolderOpenIcon,
  IconButton,
  InfoHint,
  InlineAlert,
  LayoutGridIcon,
  MenuIcon,
  NavigationRail,
  NavigationRailHeader,
  NavigationRailItem,
  NavigationRailMenu,
  NavigationBar,
  NavigationBarItem,
  NavigationDrawer,
  NavigationDrawerGroup,
  NavigationDrawerHeadline,
  NavigationDrawerItem,
  NavigationDrawerNewChat,
  PencilIcon,
  PlusIcon,
  RefreshIcon,
  SaveIcon,
  SearchIcon,
  SearchBar,
  SearchBarResult,
  SettingsIcon,
  SparklesIcon,
  StatusBar,
  StatusBarItem,
  Surface,
  Switch,
  Textarea,
  ControlRow,
  List,
  ListItem,
  PageScroll,
  ToggleGroup,
  TopAppBar,
  Toolbar,
  Tooltip,
  TrashIcon,
  UndoIcon,
  UploadIcon,
  ClipboardIcon,
  ListChecksIcon,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuSeparator,
  MoreHorizontalIcon,
  snackbar,
} from "@fynns/ui";
import { useState, type ReactNode } from "react";
import { useLocale, type MessageKey } from "../i18n";
import { SandboxHelp } from "../components/SandboxHelp";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { NavDrawerFooterAccount } from "../components/NavDrawerFooterAccount";
import { NavDrawerNestedGroupsDemo } from "../components/NavDrawerNestedGroupsDemo";
import { NavDrawerRenameDemo } from "../components/NavDrawerRenameDemo";
import { ChatEmptySurfaceStarters } from "../components/ChatEmptySurfaceStarters";
import { ChatProductLayoutsDemo } from "../components/ChatProductLayoutsDemo";
import { ChatSessionsDrawerDemo } from "../components/ChatSessionsDrawerDemo";
import { ListSelectionDemo } from "../components/ListSelectionDemo";
import { ChatAsideLayoutsDemo } from "../components/ChatAsideLayoutsDemo";
import { ActionSpacingDemo, DrawerTitleSpacingDemo } from "../components/ChromeSpacingDemo";
import { TokenList } from "../components/TokenList";
import { layoutsDemoElementId } from "../catalog/layoutsCatalog";
import { DrillInLayoutsDemo } from "./DrillInLayoutsDemo";
import { WorkspaceChromeDemo } from "../components/WorkspaceChromeDemo";
import { CanvasWorkspaceDemo } from "../components/CanvasWorkspaceDemo";
import { SettingsDialogDemo } from "../components/SettingsDialogDemo";

type RailId = "home" | "search" | "charts" | "all";

const BULK_DEMO_KEYS = ["bulk-a", "bulk-b", "bulk-c", "bulk-d"] as const;
type BulkDemoKey = (typeof BULK_DEMO_KEYS)[number];

const BULK_DEMO_LABELS: Record<BulkDemoKey, MessageKey> = {
  "bulk-a": "globals.navDrawerBulkEntryA",
  "bulk-b": "globals.navDrawerBulkEntryB",
  "bulk-c": "globals.navDrawerBulkEntryC",
  "bulk-d": "globals.navDrawerBulkEntryD",
};

const RAIL_PANE_BODY: Record<RailId, MessageKey> = {
  home: "globals.navRailPaneHome",
  search: "globals.navRailPaneSearch",
  charts: "globals.navRailPaneCharts",
  all: "globals.navRailPaneAll",
};

/** Anchor for hash jumps (`#layouts-demo-${id}`). */
function LayoutsDemo({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div
      id={layoutsDemoElementId(id)}
      data-sandbox-demo={id}
      className="sandbox-globals-demo"
      tabIndex={-1}
    >
      {children}
    </div>
  );
}

/**
 * Chrome / app-shell demos — greenfield default is DestinationAppShell.
 * Hash anchors: `#layouts-demo-${id}`.
 */
export function LayoutsPage() {
  const { t } = useLocale();
  const [appBarScrolled, setAppBarScrolled] = useState(false);
  const [railId, setRailId] = useState<RailId>("home");
  const [railLabelVisibility, setRailLabelVisibility] = useState<
    "labeled" | "selected" | "unlabeled"
  >("labeled");
  const [barId, setBarId] = useState<"home" | "search" | "charts" | "all">("home");
  const [barLabelVisibility, setBarLabelVisibility] = useState<
    "labeled" | "selected" | "unlabeled"
  >("labeled");
  const [drawerId, setDrawerId] = useState<
    "inbox" | "sent" | "drafts" | "shared" | "archive" | "assist"
  >("inbox");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSearchQuery, setDrawerSearchQuery] = useState("");
  const [modeDrawerSort, setModeDrawerSort] = useState<"alphabet" | "updated">("alphabet");
  const [modeDrawerHideBuiltin, setModeDrawerHideBuiltin] = useState(false);
  const [modeDrawerSideFilter, setModeDrawerSideFilter] = useState<
    "all" | "alpha" | "beta"
  >("all");
  const [modeDrawerEntry, setModeDrawerEntry] = useState<"alpha" | "beta" | "gamma">(
    "alpha",
  );
  const [modeDrawerCatalogFail, setModeDrawerCatalogFail] = useState(false);
  const [bulkDemoSelectMode, setBulkDemoSelectMode] = useState(true);
  const [bulkDemoChecked, setBulkDemoChecked] = useState<Record<BulkDemoKey, boolean>>({
    "bulk-a": true,
    "bulk-b": true,
    "bulk-c": true,
    "bulk-d": true,
  });
  const bulkDemoAllSelected = BULK_DEMO_KEYS.every((key) => bulkDemoChecked[key]);
  const [shellNavOpen, setShellNavOpen] = useState(true);
  const [shellAsideOpen, setShellAsideOpen] = useState(false);
  const [shellDest, setShellDest] = useState<"home" | "search" | "long">("home");
  const [shellSettingsOpen, setShellSettingsOpen] = useState(false);
  const [navSearchQuery, setNavSearchQuery] = useState("");
  const [navSearchExpanded, setNavSearchExpanded] = useState(false);
  const [fillColumnDraft, setFillColumnDraft] = useState("");
  const [fillColumnNotice, setFillColumnNotice] = useState(true);
  const [fillColumnPreviewDraft, setFillColumnPreviewDraft] = useState("");
  const [shellFooterShowAccountLabel, setShellFooterShowAccountLabel] =
    useState(true);
  const [shellFooterLongAccountLabel, setShellFooterLongAccountLabel] =
    useState(false);

  return (
    <div className="sandbox-globals sandbox-layouts">
      <div className="sandbox-globals-content">
        <p className="sandbox-globals-lead">{t("layouts.lead")}</p>

        <div className="sandbox-globals-section-body">
          <LayoutsDemo id="settings-dialog"><SettingsDialogDemo /></LayoutsDemo>
          <LayoutsDemo id="canvas-workspace"><CanvasWorkspaceDemo /></LayoutsDemo>
          <LayoutsDemo id="workspace-chrome"><WorkspaceChromeDemo /></LayoutsDemo>
          <LayoutsDemo id="nav-drawer-rename"><NavDrawerRenameDemo /></LayoutsDemo>
          <LayoutsDemo id="nav-drawer-nested-groups"><NavDrawerNestedGroupsDemo /></LayoutsDemo>
          <LayoutsDemo id="shell">
            <div className="sandbox-globals-row sandbox-globals-row--stack">
              <Switch
                labelSide="end"
                label={t("globals.shellNavMode")}
                checked={shellNavOpen}
                onCheckedChange={setShellNavOpen}
              />
              <Switch
                labelSide="end"
                label={t("globals.shellAsideOpen")}
                checked={shellAsideOpen}
                onCheckedChange={setShellAsideOpen}
              />
              <Switch
                labelSide="end"
                label={t("nav.footerShowAccountLabel")}
                checked={shellFooterShowAccountLabel}
                onCheckedChange={setShellFooterShowAccountLabel}
              />
              <Switch
                labelSide="end"
                label={t("nav.footerShowLongAccountLabel")}
                checked={shellFooterLongAccountLabel}
                disabled={!shellFooterShowAccountLabel}
                onCheckedChange={setShellFooterLongAccountLabel}
              />
            </div>
            <div className="sandbox-globals-clipped-shell">
              <DestinationAppShell
                title={t("globals.shellTitle")}
                navAriaLabel={t("globals.shellNavAria")}
                expandNavLabel={t("nav.expand")}
                collapseNavLabel={t("nav.collapse")}
                asideToggleLabel={t("globals.shellToggleAside")}
                navOpen={shellNavOpen}
                onNavOpenChange={setShellNavOpen}
                asideOpen={shellAsideOpen}
                onAsideOpenChange={setShellAsideOpen}
                activeId={shellSettingsOpen ? "" : shellDest}
                onActiveIdChange={(id) => {
                  setShellSettingsOpen(false);
                  setShellDest(id as "home" | "search" | "long");
                }}
                leadingExtra={
                  <Tooltip content={t("globals.appBarBack")}>
                    <IconButton aria-label={t("globals.appBarBack")}>
                      <ArrowLeftIcon />
                    </IconButton>
                  </Tooltip>
                }
                trailing={
                  <>
                    <InfoHint
                      ariaLabel={t("globals.shellPageHintAria")}
                      content={t("globals.shellPageHint")}
                    />
                    <Tooltip content={t("globals.appBarSearch")}>
                      <IconButton aria-label={t("globals.appBarSearch")}>
                        <SearchIcon />
                      </IconButton>
                    </Tooltip>
                  </>
                }
                navFooter={
                  <NavDrawerFooterAccount
                    showLabel={shellFooterShowAccountLabel}
                    accountLabel={
                      shellFooterLongAccountLabel
                        ? t("nav.footerAccountLabelLong")
                        : t("nav.footerAccountLabel")
                    }
                    settingsLabel={t("globals.appBarSettings")}
                    settingsTip={t("globals.appBarSettings")}
                    onSettingsClick={() => setShellSettingsOpen(true)}
                  />
                }
                destinations={[
                  {
                    id: "home",
                    icon: <FolderOpenIcon />,
                    label: t("globals.navRailHome"),
                  },
                  {
                    id: "search",
                    icon: <SearchIcon />,
                    label: t("globals.navRailSearch"),
                  },
                  {
                    id: "long",
                    icon: <ArchiveIcon />,
                    label: t("globals.shellNavLongLabel"),
                  },
                ]}
                aside={
                  <PageScroll>
                    <Card title={t("layouts.shellAsideCardTitle")}>
                      <ControlRow label="">
                        <div className="fynns-control-cluster">
                          <Button size="sm" variant="primary">
                            {t("layouts.shellAsideActionGenerate")}
                          </Button>
                          <Tooltip content={t("layouts.shellAsideActionSaveTip")}>
                            <IconButton
                              size="sm"
                              aria-label={t("layouts.shellAsideActionSaveTip")}
                              onClick={() =>
                                snackbar(t("layouts.shellAsideActionSaveToast"))
                              }
                            >
                              <SaveIcon />
                            </IconButton>
                          </Tooltip>
                          <Tooltip content={t("layouts.shellAsideExportMenu")}>
                            <DropdownMenu
                              iconOnly
                              size="sm"
                              trigger={<UploadIcon />}
                              ariaLabel={t("layouts.shellAsideExportMenu")}
                            >
                              <DropdownMenuItem
                                onClick={() =>
                                  snackbar(t("layouts.shellAsideActionExportAToast"))
                                }
                              >
                                {t("layouts.shellAsideActionExportA")}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  snackbar(t("layouts.shellAsideActionExportBToast"))
                                }
                              >
                                {t("layouts.shellAsideActionExportB")}
                              </DropdownMenuItem>
                            </DropdownMenu>
                          </Tooltip>
                        </div>
                      </ControlRow>
                      <p className="sandbox-globals-navrail-pane-body">
                        {t("layouts.shellAsideActionHint")}
                      </p>
                    </Card>
                    <Card title={t("layouts.shellAsideScrollCardTitle")}>
                      <FieldStack>
                        <FieldBlock label={t("layouts.shellAsideScrollField1")}>
                          <Surface variant="filled" padded>
                            <p className="sandbox-globals-navrail-pane-body">
                              {t("layouts.shellAsideScrollBody")}
                            </p>
                          </Surface>
                        </FieldBlock>
                        <FieldBlock label={t("layouts.shellAsideScrollField2")}>
                          <Surface variant="filled" padded>
                            <p className="sandbox-globals-navrail-pane-body">
                              {t("layouts.shellAsideScrollBody")}
                            </p>
                          </Surface>
                        </FieldBlock>
                        <FieldBlock label={t("layouts.shellAsideScrollField3")}>
                          <Surface variant="filled" padded>
                            <p className="sandbox-globals-navrail-pane-body">
                              {t("layouts.shellAsideScrollBody")}
                            </p>
                          </Surface>
                        </FieldBlock>
                      </FieldStack>
                    </Card>
                  </PageScroll>
                }
              >
                <PageScroll>
                  {shellSettingsOpen ? (
                    <Card title={t("layouts.shellSettingsTitle")}>
                      <FieldStack>
                        <FieldBlock
                          label={t("layouts.shellSettingsLanguage")}
                          description={t("layouts.shellSettingsLanguageHint")}
                        >
                          <LanguageSwitcher />
                        </FieldBlock>
                        <FieldBlock
                          label={t("layouts.shellSettingsDensity")}
                          description={t("layouts.shellSettingsDensityHint")}
                        >
                          <Switch
                            label=""
                            ariaLabel={t("layouts.shellSettingsDensity")}
                            checked={shellFooterShowAccountLabel}
                            onCheckedChange={setShellFooterShowAccountLabel}
                          />
                        </FieldBlock>
                      </FieldStack>
                    </Card>
                  ) : (
                    <>
                      <ControlRow label={t("layouts.shellCatalogCount")}>
                        <div className="fynns-control-cluster">
                          <Tooltip content={t("layouts.shellCatalogPaste")}>
                            <IconButton
                              variant="ghost"
                              aria-label={t("layouts.shellCatalogPaste")}
                            >
                              <ClipboardIcon />
                            </IconButton>
                          </Tooltip>
                          <Tooltip content={t("layouts.shellCatalogAdd")}>
                            <IconButton
                              variant="ghost"
                              aria-label={t("layouts.shellCatalogAdd")}
                            >
                              <PlusIcon />
                            </IconButton>
                          </Tooltip>
                        </div>
                      </ControlRow>
                      <List aria-label={t("layouts.shellCatalogListAria")}>
                        <ListItem
                          leading={<FolderOpenIcon />}
                          headline={t("layouts.shellCatalogItem1")}
                          supportingText={t("layouts.shellCatalogItem1Path")}
                        />
                        <ListItem
                          leading={<FileIcon />}
                          headline={t("layouts.shellCatalogItem2")}
                          supportingText={t("layouts.shellCatalogItem2Path")}
                        />
                      </List>
                    </>
                  )}
                </PageScroll>
              </DestinationAppShell>
            </div>
            <SandboxHelp text={t("globals.shellHelp")} />
          </LayoutsDemo>

          <LayoutsDemo id="drill-in">
            <DrillInLayoutsDemo />
          </LayoutsDemo>

          <LayoutsDemo id="chat-product">
            <ChatProductLayoutsDemo />
          </LayoutsDemo>

          <LayoutsDemo id="chat-session-menu">
            <ChatProductLayoutsDemo withTopBar />
          </LayoutsDemo>

          <LayoutsDemo id="chat-sessions-drawer">
            <ChatSessionsDrawerDemo />
          </LayoutsDemo>

          <LayoutsDemo id="list-selection">
            <ListSelectionDemo />
          </LayoutsDemo>

          <LayoutsDemo id="chat-aside">
            <ChatAsideLayoutsDemo />
          </LayoutsDemo>

          <LayoutsDemo id="fill-column">
            <ControlRow label={t("layouts.fillColumnNoticeToggle")}>
              <Switch label={null} ariaLabel={t("layouts.fillColumnNoticeToggle")}
                checked={fillColumnNotice} onCheckedChange={setFillColumnNotice} />
              <Button size="sm" onClick={() => snackbar(t("globals.snackbarRequestError"), {
                severity: "error", duration: "long", dismissible: true,
                dismissAriaLabel: t("globals.snackbarDismiss"),
              })}>
                <AlertCircleIcon aria-hidden />
                {t("layouts.fillColumnRequestError")}
              </Button>
            </ControlRow>
            <div className="sandbox-fill-column-stage">
              <FillColumn>
                {fillColumnNotice ? <InlineAlert severity="warning" message={t("layouts.fillColumnNotice")} /> : null}
                <Chat label={t("layouts.fillColumnLabel")}>
                  <ChatThread
                    empty={
                      <div className="fynns-unit-stack sandbox-chat-empty">
                        <EmptyState
                          title={t("layouts.fillColumnEmptyTitle")}
                          description={t("layouts.fillColumnEmptyBody")}
                        />
                        <ChatEmptySurfaceStarters
                          ariaLabel={t("globals.chatStarterAria")}
                          items={[
                            {
                              id: "summarize",
                              label: t("globals.chatStarter1Label"),
                              prompt: t("globals.chatStarter1Prompt"),
                            },
                            {
                              id: "outline",
                              label: t("globals.chatStarter2Label"),
                              prompt: t("globals.chatStarter2Prompt"),
                            },
                            {
                              id: "rewrite",
                              label: t("globals.chatStarter3Label"),
                              prompt: t("globals.chatStarter3Prompt"),
                            },
                          ]}
                          onSelect={(prompt) => {
                            snackbar(
                              t("globals.chatStarterSent", { prompt }),
                              {
                                dismissAriaLabel: t("globals.snackbarDismiss"),
                              },
                            );
                          }}
                        />
                      </div>
                    }
                  >
                    <ChatMessage role="user">
                      {t("layouts.fillColumnUser1")}
                    </ChatMessage>
                    <ChatMessage role="assistant">
                      {t("layouts.fillColumnAssistant1")}
                    </ChatMessage>
                    <ChatMessage role="user">
                      {t("layouts.fillColumnUser2")}
                    </ChatMessage>
                    <ChatMessage role="assistant">
                      {t("layouts.fillColumnAssistant2")}
                    </ChatMessage>
                  </ChatThread>
                  <ChatComposer
                    value={fillColumnDraft}
                    onChange={setFillColumnDraft}
                    ariaLabel={t("layouts.fillColumnComposerAria")}
                    placeholder={t("layouts.fillColumnComposerPlaceholder")}
                    sendLabel={t("layouts.fillColumnSend")}
                    onSubmit={() => setFillColumnDraft("")}
                  />
                </Chat>
              </FillColumn>
            </div>
            <SandboxHelp text={t("layouts.fillColumnHelp")} />
            <div
              className="sandbox-destination-canvas-stage fynns-destination-app-shell-canvas"
            >
              <FillColumn
                header={
                  <Card title={t("layouts.fillColumnPreviewTitle")} chrome="plain">
                    <p className="sandbox-globals-navrail-pane-body">
                      {t("layouts.fillColumnPreviewBody")}
                    </p>
                    <Surface variant="filled" padded>
                      <p className="sandbox-globals-navrail-pane-body">
                        {t("layouts.fillColumnPreviewSample")}
                      </p>
                    </Surface>
                    <p className="sandbox-globals-navrail-pane-body">
                      {t("layouts.fillColumnPreviewNote")}
                    </p>
                  </Card>
                }
              >
                <Chat label={t("layouts.fillColumnPreviewChatLabel")}>
                  <ChatThread
                    empty={
                      <div className="fynns-unit-stack sandbox-chat-empty">
                        <EmptyState
                          title={t("layouts.fillColumnEmptyTitle")}
                          description={t("layouts.fillColumnEmptyBody")}
                        />
                        <ChatEmptySurfaceStarters
                          ariaLabel={t("globals.chatStarterAria")}
                          items={[
                            {
                              id: "summarize",
                              label: t("globals.chatStarter1Label"),
                              prompt: t("globals.chatStarter1Prompt"),
                            },
                            {
                              id: "outline",
                              label: t("globals.chatStarter2Label"),
                              prompt: t("globals.chatStarter2Prompt"),
                            },
                          ]}
                          onSelect={(prompt) => {
                            snackbar(
                              t("globals.chatStarterSent", { prompt }),
                              {
                                dismissAriaLabel: t("globals.snackbarDismiss"),
                              },
                            );
                          }}
                        />
                      </div>
                    }
                  >
                    <ChatMessage role="user">
                      {t("layouts.fillColumnUser1")}
                    </ChatMessage>
                    <ChatMessage role="assistant">
                      {t("layouts.fillColumnAssistant1")}
                    </ChatMessage>
                  </ChatThread>
                  <ChatComposer
                    value={fillColumnPreviewDraft}
                    onChange={setFillColumnPreviewDraft}
                    ariaLabel={t("layouts.fillColumnComposerAria")}
                    placeholder={t("layouts.fillColumnComposerPlaceholder")}
                    sendLabel={t("layouts.fillColumnSend")}
                    onSubmit={() => setFillColumnPreviewDraft("")}
                  />
                </Chat>
              </FillColumn>
            </div>
            <SandboxHelp text={t("layouts.fillColumnPreviewHelp")} />
            <div
              id="sandbox-fill-column-guide"
              className="sandbox-destination-canvas-stage fynns-destination-app-shell-canvas"
            >
              <FillColumn
                header={
                  <Surface variant="soft" padded>
                    <div className="fynns-unit-stack">
                      <FieldHint>{t("layouts.fillColumnGuideTitle")}</FieldHint>
                      <div>{t("layouts.fillColumnGuideBody")}</div>
                      <FieldStack>
                        <Checkbox
                          label={t("layouts.fillColumnGuideEvidence")}
                          checked
                          onCheckedChange={() => {}}
                        />
                        <FieldBlock label={t("layouts.fillColumnGuideDetails")}>
                          <Textarea
                            rows={4}
                            placeholder={t("layouts.fillColumnGuideDetailsPh")}
                            value=""
                            onChange={() => {}}
                          />
                        </FieldBlock>
                        <div className="fynns-control-cluster--end-align fynns-control-cluster">
                          <Button variant="primary">
                            {t("layouts.fillColumnGuideSubmit")}
                          </Button>
                        </div>
                      </FieldStack>
                    </div>
                  </Surface>
                }
              >
                <Chat label={t("layouts.fillColumnPreviewChatLabel")}>
                  <ChatThread>
                    <ChatMessage
                      role="assistant"
                      thinking={
                        <ChatActivity
                          label={t("layouts.fillColumnGuideActivity")}
                          defaultOpen
                        >
                          <ChatActivityStep
                            status="done"
                            label={t("layouts.fillColumnGuideStepDone")}
                          />
                          <ChatActivityStep
                            status="active"
                            label={t("layouts.fillColumnGuideStepActive")}
                          />
                          <ChatActivityStep
                            status="pending"
                            label={t("layouts.fillColumnGuideStepPending")}
                          />
                        </ChatActivity>
                      }
                    >
                      {t("layouts.fillColumnGuideAssistant")}
                    </ChatMessage>
                  </ChatThread>
                  <ChatComposer
                    value={fillColumnPreviewDraft}
                    onChange={setFillColumnPreviewDraft}
                    ariaLabel={t("layouts.fillColumnComposerAria")}
                    placeholder={t("layouts.fillColumnComposerPlaceholder")}
                    sendLabel={t("layouts.fillColumnSend")}
                    onSubmit={() => setFillColumnPreviewDraft("")}
                  />
                </Chat>
              </FillColumn>
            </div>
            <SandboxHelp text={t("layouts.fillColumnGuideHelp")} />
          </LayoutsDemo>

          <LayoutsDemo id="top-app-bar">
            <div className="sandbox-globals-appbar">
              <TopAppBar
                title={t("globals.appBarTitle")}
                scrolled={appBarScrolled}
                leading={
                  <Tooltip content={t("globals.appBarBack")}>
                    <IconButton aria-label={t("globals.appBarBack")}>
                      <ArrowLeftIcon />
                    </IconButton>
                  </Tooltip>
                }
                trailing={
                  <>
                    <Tooltip content={t("globals.appBarSearch")}>
                      <IconButton aria-label={t("globals.appBarSearch")}>
                        <SearchIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip content={t("globals.appBarSettings")}>
                      <IconButton aria-label={t("globals.appBarSettings")}>
                        <SettingsIcon />
                      </IconButton>
                    </Tooltip>
                  </>
                }
              />
            </div>
            <Switch
              labelSide="end"
              label={t("globals.appBarScrolled")}
              checked={appBarScrolled}
              onCheckedChange={setAppBarScrolled}
            />
            <div className="sandbox-globals-appbar">
              <TopAppBar
                size="md"
                title={t("globals.appBarMdTitle")}
                scrolled={appBarScrolled}
              />
            </div>
            <div className="sandbox-globals-appbar">
              <TopAppBar
                size="lg"
                title={t("globals.appBarLgTitle")}
                scrolled={appBarScrolled}
              />
            </div>
            <SandboxHelp text={t("globals.appBarHelp")} />
            <SandboxHelp text={t("globals.appBarSizeHelp")} />
          </LayoutsDemo>

          <LayoutsDemo id="navigation-drawer">
            <DrawerTitleSpacingDemo />
            <div
              className="sandbox-globals-row"
              style={{ alignItems: "stretch", flexWrap: "wrap" }}
            >
            <div
              className="sandbox-globals-navdrawer"
              style={{
                display: "flex",
                width: "fit-content",
                maxWidth: "100%",
                height: "22rem",
                border: "1px solid var(--fynns-color-border)",
                borderRadius: "var(--fynns-radius-md)",
                overflow: "hidden",
                background: "var(--fynns-color-app-bg)",
              }}
            >
              <NavigationDrawer
                variant="standard"
                ariaLabel={t("globals.navDrawerAria")}
                headline={t("globals.navDrawerHeadline")}
              >
                <div className="sandbox-navdrawer-tools">
                  <SearchBar
                    density="destination"
                    value={drawerSearchQuery}
                    onChange={setDrawerSearchQuery}
                    ariaLabel={t("globals.navDrawerSearchAria")}
                    placeholder={t("globals.navDrawerSearchPlaceholder")}
                    clearAriaLabel={t("globals.searchBarClear")}
                  />
                  <div
                    className="fynns-control-cluster"
                    aria-label={t("globals.navDrawerToolsAria")}
                  >
                    <Tooltip content={t("globals.navDrawerToolBulk")}>
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={t("globals.navDrawerToolBulk")}
                      >
                        <ListChecksIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip content={t("globals.navDrawerToolArchive")}>
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={t("globals.navDrawerToolArchive")}
                      >
                        <ArchiveIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip content={t("globals.navDrawerToolRestore")}>
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={t("globals.navDrawerToolRestore")}
                      >
                        <UndoIcon />
                      </IconButton>
                    </Tooltip>
                  </div>
                </div>
                <NavigationDrawerItem
                  icon={<FolderOpenIcon />}
                  label={t("globals.navDrawerInbox")}
                  active={drawerId === "inbox"}
                  badge={24}
                  onClick={() => setDrawerId("inbox")}
                />
                <NavigationDrawerItem
                  icon={<UploadIcon />}
                  label={t("globals.navDrawerSent")}
                  active={drawerId === "sent"}
                  onClick={() => setDrawerId("sent")}
                />
                <NavigationDrawerHeadline>
                  {t("globals.navDrawerSection")}
                </NavigationDrawerHeadline>
                <NavigationDrawerItem
                  icon={<FileIcon />}
                  label={t("globals.navDrawerDrafts")}
                  active={drawerId === "drafts"}
                  badge
                  onClick={() => setDrawerId("drafts")}
                />
                <NavigationDrawerGroup
                  label={t("globals.navDrawerGroupRepos")}
                  icon={<FolderOpenIcon />}
                  defaultOpen
                >
                  <NavigationDrawerItem
                    icon={<ArchiveIcon />}
                    label={t("globals.navDrawerGroupArchive")}
                    active={drawerId === "archive"}
                    badge={3}
                    onClick={() => setDrawerId("archive")}
                  />
                  <NavigationDrawerItem
                    icon={<FileIcon />}
                    label={t("globals.navDrawerGroupShared")}
                    active={drawerId === "shared"}
                    onClick={() => setDrawerId("shared")}
                  />
                </NavigationDrawerGroup>
                <NavigationDrawerGroup
                  label={t("globals.navDrawerGroupAssist")}
                  icon={<SparklesIcon />}
                  defaultOpen={false}
                >
                  <NavigationDrawerItem
                    icon={<SparklesIcon />}
                    label={t("globals.navDrawerGroupAssistItem")}
                    active={drawerId === "assist"}
                    onClick={() => setDrawerId("assist")}
                  />
                </NavigationDrawerGroup>
              </NavigationDrawer>
            </div>
            <div
              className="sandbox-globals-navdrawer"
              style={{
                display: "flex",
                width: "fit-content",
                maxWidth: "100%",
                height: "22rem",
                border: "1px solid var(--fynns-color-border)",
                borderRadius: "var(--fynns-radius-md)",
                overflow: "hidden",
                background: "var(--fynns-color-app-bg)",
              }}
            >
              <NavigationDrawer
                variant="standard"
                ariaLabel={t("globals.navDrawerModeAria")}
              >
                <div
                  className="fynns-control-cluster fynns-control-cluster--toolbar-end"
                  aria-label={t("globals.navDrawerModeToolsAria")}
                >
                  <Tooltip content={t("globals.navDrawerModeSortTip")}>
                    <DropdownMenu
                      iconOnly
                      ariaLabel={t("globals.navDrawerModeSortTip")}
                      align="end"
                      trigger={<BarChartIcon size={16} />}
                    >
                      <DropdownMenuCheckboxItem
                        checked={modeDrawerSort === "alphabet"}
                        closeOnSelect
                        onCheckedChange={(checked) => {
                          if (checked) setModeDrawerSort("alphabet");
                        }}
                      >
                        {t("globals.navDrawerModeSortAlpha")}
                      </DropdownMenuCheckboxItem>
                      <DropdownMenuCheckboxItem
                        checked={modeDrawerSort === "updated"}
                        closeOnSelect
                        onCheckedChange={(checked) => {
                          if (checked) setModeDrawerSort("updated");
                        }}
                      >
                        {t("globals.navDrawerModeSortUpdated")}
                      </DropdownMenuCheckboxItem>
                    </DropdownMenu>
                  </Tooltip>
                  <Tooltip content={t("globals.navDrawerModeRefreshTip")}>
                    <IconButton
                      size="sm"
                      variant="ghost"
                      aria-label={t("globals.navDrawerModeRefreshTip")}
                      onClick={() => setModeDrawerCatalogFail(false)}
                    >
                      <RefreshIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip content={t("globals.navDrawerToolBulk")}>
                    <IconButton
                      size="sm"
                      variant="ghost"
                      aria-label={t("globals.navDrawerToolBulk")}
                    >
                      <ListChecksIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip content={t("globals.navDrawerModeNewTip")}>
                    <IconButton
                      size="sm"
                      variant="primary"
                      aria-label={t("globals.navDrawerModeNewTip")}
                    >
                      <PlusIcon />
                    </IconButton>
                  </Tooltip>
                </div>
                <ControlRow label={t("globals.navDrawerModeHideBuiltin")}>
                  <div className="fynns-control-cluster">
                    <InfoHint
                      size="sm"
                      content={t("globals.navDrawerModeHideBuiltinHint")}
                      ariaLabel={t("globals.navDrawerModeHideBuiltinHintAria")}
                    />
                    <Switch
                      label=""
                      ariaLabel={t("globals.navDrawerModeHideBuiltinAria")}
                      checked={modeDrawerHideBuiltin}
                      onCheckedChange={setModeDrawerHideBuiltin}
                    />
                  </div>
                </ControlRow>
                <ToggleGroup
                  size="compact"
                  fullWidth
                  showCheck={false}
                  ariaLabel={t("globals.navDrawerModeSideFilterAria")}
                  value={modeDrawerSideFilter}
                  onChange={setModeDrawerSideFilter}
                  options={[
                    {
                      value: "all",
                      label: t("globals.navDrawerModeSideAll"),
                    },
                    {
                      value: "alpha",
                      label: "A",
                      ariaLabel: t("globals.navDrawerModeSideAlphaTip"),
                    },
                    {
                      value: "beta",
                      label: "B",
                      ariaLabel: t("globals.navDrawerModeSideBetaTip"),
                    },
                  ]}
                />
                {modeDrawerCatalogFail ? (
                  <div id="sandbox-navdrawer-mode-catalog-fail">
                    <div className="fynns-unit-stack">
                      <InlineAlert
                        severity="error"
                        message={t("globals.navDrawerModeCatalogFailAlert")}
                      />
                      <div className="fynns-control-cluster fynns-control-cluster--end-align">
                        <InfoHint
                          size="sm"
                          tone="danger"
                          content={t("globals.navDrawerModeCatalogFailDetail")}
                          ariaLabel={t("globals.navDrawerModeCatalogFailDetailAria")}
                        />
                        <Button
                          variant="tonal"
                          size="sm"
                          type="button"
                          onClick={() => setModeDrawerCatalogFail(false)}
                        >
                          {t("globals.navDrawerModeCatalogFailRetry")}
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* More-only — delete lives in the menu (danger). */}
                    <NavigationDrawerItem
                      icon={<FileIcon />}
                      label={t("globals.navDrawerModeEntryAlpha")}
                      active={modeDrawerEntry === "alpha"}
                      onClick={() => setModeDrawerEntry("alpha")}
                      trailing={
                        <DropdownMenu
                          trigger={<MoreHorizontalIcon />}
                          ariaLabel={t("globals.navDrawerModeEntryMore")}
                          align="end"
                          iconOnly
                          size="sm"
                          variant="ghost"
                        >
                          <DropdownMenuItem
                            icon={<TrashIcon />}
                            tone="danger"
                            onClick={(event) => {
                              event.stopPropagation();
                            }}
                          >
                            {t("globals.navDrawerModeEntryDelete")}
                          </DropdownMenuItem>
                        </DropdownMenu>
                      }
                    />
                    {/* Rename shortcut + More — complex menu (icons, separator, danger). */}
                    <NavigationDrawerItem
                      icon={<FileIcon />}
                      label={t("globals.navDrawerModeEntryBeta")}
                      active={modeDrawerEntry === "beta"}
                      onClick={() => setModeDrawerEntry("beta")}
                      trailing={
                        <>
                          <Tooltip content={t("globals.navDrawerModeEntryRename")}>
                            <IconButton
                              size="sm"
                              variant="ghost"
                              aria-label={t("globals.navDrawerModeEntryRename")}
                              onClick={(event) => {
                                event.stopPropagation();
                              }}
                            >
                              <PencilIcon />
                            </IconButton>
                          </Tooltip>
                          <DropdownMenu
                            trigger={<MoreHorizontalIcon />}
                            ariaLabel={t("globals.navDrawerModeEntryMore")}
                            align="end"
                            iconOnly
                            size="sm"
                            variant="ghost"
                          >
                            <DropdownMenuItem
                              icon={<UploadIcon />}
                              onClick={(event) => {
                                event.stopPropagation();
                              }}
                            >
                              {t("globals.navDrawerModeEntryShare")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              icon={<PencilIcon />}
                              onClick={(event) => {
                                event.stopPropagation();
                              }}
                            >
                              {t("globals.navDrawerModeEntryRename")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              icon={<SettingsIcon />}
                              onClick={(event) => {
                                event.stopPropagation();
                              }}
                            >
                              {t("globals.navDrawerModeEntrySettings")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              icon={<FolderOpenIcon />}
                              onClick={(event) => {
                                event.stopPropagation();
                              }}
                            >
                              {t("globals.navDrawerModeEntryHome")}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              icon={<ArchiveIcon />}
                              onClick={(event) => {
                                event.stopPropagation();
                              }}
                            >
                              {t("globals.navDrawerModeEntryPinMenu")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              icon={<TrashIcon />}
                              tone="danger"
                              onClick={(event) => {
                                event.stopPropagation();
                              }}
                            >
                              {t("globals.navDrawerModeEntryDelete")}
                            </DropdownMenuItem>
                          </DropdownMenu>
                        </>
                      }
                    />
                    {/* Three disks — Pin + Rename + More (reserve + slow fade). */}
                    <NavigationDrawerItem
                      icon={<FileIcon />}
                      label={t("globals.navDrawerModeEntryGamma")}
                      active={modeDrawerEntry === "gamma"}
                      onClick={() => setModeDrawerEntry("gamma")}
                      trailing={
                        <>
                          <Tooltip content={t("globals.navDrawerModeEntryPin")}>
                            <IconButton
                              size="sm"
                              variant="ghost"
                              aria-label={t("globals.navDrawerModeEntryPin")}
                              onClick={(event) => {
                                event.stopPropagation();
                              }}
                            >
                              <ArchiveIcon />
                            </IconButton>
                          </Tooltip>
                          <Tooltip content={t("globals.navDrawerModeEntryRename")}>
                            <IconButton
                              size="sm"
                              variant="ghost"
                              aria-label={t("globals.navDrawerModeEntryRename")}
                              onClick={(event) => {
                                event.stopPropagation();
                              }}
                            >
                              <PencilIcon />
                            </IconButton>
                          </Tooltip>
                          <DropdownMenu
                            trigger={<MoreHorizontalIcon />}
                            ariaLabel={t("globals.navDrawerModeEntryMore")}
                            align="end"
                            iconOnly
                            size="sm"
                            variant="ghost"
                          >
                            <DropdownMenuItem
                              icon={<SettingsIcon />}
                              onClick={(event) => {
                                event.stopPropagation();
                              }}
                            >
                              {t("globals.navDrawerModeEntrySettings")}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              icon={<TrashIcon />}
                              tone="danger"
                              onClick={(event) => {
                                event.stopPropagation();
                              }}
                            >
                              {t("globals.navDrawerModeEntryDelete")}
                            </DropdownMenuItem>
                          </DropdownMenu>
                        </>
                      }
                    />
                  </>
                )}
              </NavigationDrawer>
            </div>
            <SandboxHelp text={t("globals.navDrawerModeTrailingHelp")} />
            <div
              id="sandbox-navdrawer-session-chrome"
              className="sandbox-globals-navdrawer"
              style={{
                display: "flex",
                width: "fit-content",
                maxWidth: "100%",
                height: "14rem",
                border: "1px solid var(--fynns-color-border)",
                borderRadius: "var(--fynns-radius-md)",
                overflow: "hidden",
                background: "var(--fynns-color-app-bg)",
              }}
            >
              <NavigationDrawer
                variant="standard"
                ariaLabel={t("globals.navDrawerSessionAria")}
              >
                <NavigationDrawerNewChat
                  label={t("globals.navDrawerSessionNew")}
                  trailing={
                    <DropdownMenu
                      trigger={<MoreHorizontalIcon />}
                      ariaLabel={t("globals.navDrawerSessionMore")}
                      align="end"
                      iconOnly
                      size="sm"
                      variant="ghost"
                    >
                      <DropdownMenuItem icon={<TrashIcon />} tone="danger">
                        {t("globals.navDrawerSessionDeleteAll")}
                      </DropdownMenuItem>
                    </DropdownMenu>
                  }
                />
                <NavigationDrawerItem
                  label={t("globals.navDrawerSessionEntry")}
                  active
                  trailing={
                    <DropdownMenu
                      trigger={<MoreHorizontalIcon />}
                      ariaLabel={t("globals.navDrawerModeEntryMore")}
                      align="end"
                      iconOnly
                      size="sm"
                      variant="ghost"
                    >
                      <DropdownMenuItem icon={<TrashIcon />} tone="danger">
                        {t("globals.navDrawerModeEntryDelete")}
                      </DropdownMenuItem>
                    </DropdownMenu>
                  }
                />
                <NavigationDrawerItem
                  label={`${t("globals.navDrawerSessionEntry")} 2`}
                  running
                  runningLabel={t("layouts.sessionsDrawerRunningState")}
                />
              </NavigationDrawer>
            </div>
            <SandboxHelp text={t("globals.navDrawerSessionToolbarHelp")} />
            <div
              id="sandbox-navdrawer-session-icon"
              className="sandbox-globals-navdrawer"
              style={{
                display: "flex",
                width: "fit-content",
                maxWidth: "100%",
                height: "14rem",
                border: "1px solid var(--fynns-color-border)",
                borderRadius: "var(--fynns-radius-md)",
                overflow: "hidden",
                background: "var(--fynns-color-app-bg)",
              }}
            >
              <NavigationDrawer
                variant="standard"
                ariaLabel={t("globals.navDrawerSessionIconAria")}
              >
                <NavigationDrawerNewChat
                  label={t("globals.navDrawerSessionNew")}
                  trailing={
                    <DropdownMenu
                      trigger={<MoreHorizontalIcon />}
                      ariaLabel={t("globals.navDrawerSessionMore")}
                      align="end"
                      iconOnly
                      size="sm"
                      variant="ghost"
                    >
                      <DropdownMenuItem icon={<TrashIcon />} tone="danger">
                        {t("globals.navDrawerSessionDeleteAll")}
                      </DropdownMenuItem>
                    </DropdownMenu>
                  }
                />
                <NavigationDrawerItem
                  icon={<FileIcon />}
                  label={t("globals.navDrawerSessionEntry")}
                  active
                  trailing={
                    <DropdownMenu
                      trigger={<MoreHorizontalIcon />}
                      ariaLabel={t("globals.navDrawerModeEntryMore")}
                      align="end"
                      iconOnly
                      size="sm"
                      variant="ghost"
                    >
                      <DropdownMenuItem icon={<TrashIcon />} tone="danger">
                        {t("globals.navDrawerModeEntryDelete")}
                      </DropdownMenuItem>
                    </DropdownMenu>
                  }
                />
              </NavigationDrawer>
            </div>
            <SandboxHelp text={t("globals.navDrawerSessionIconHelp")} />
            <div
              className="sandbox-globals-navdrawer"
              style={{
                display: "flex",
                width: "fit-content",
                maxWidth: "100%",
                height: "22rem",
                border: "1px solid var(--fynns-color-border)",
                borderRadius: "var(--fynns-radius-md)",
                overflow: "hidden",
                background: "var(--fynns-color-app-bg)",
              }}
            >
              <NavigationDrawer
                variant="standard"
                ariaLabel={t("globals.navDrawerBulkAria")}
              >
                <div className="sandbox-navdrawer-tools">
                  <div
                    className="fynns-control-cluster fynns-control-cluster--toolbar-end"
                    aria-label={t("globals.navDrawerBulkToolsAria")}
                  >
                    <Tooltip content={t("globals.navDrawerBulkExit")}>
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={t("globals.navDrawerBulkExit")}
                        onClick={() => setBulkDemoSelectMode(false)}
                      >
                        <CloseIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip
                      content={
                        bulkDemoAllSelected
                          ? t("globals.navDrawerBulkDeselectAll")
                          : t("globals.navDrawerBulkSelectAll")
                      }
                    >
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={
                          bulkDemoAllSelected
                            ? t("globals.navDrawerBulkDeselectAll")
                            : t("globals.navDrawerBulkSelectAll")
                        }
                        onClick={() => {
                          const next = !bulkDemoAllSelected;
                          setBulkDemoChecked(
                            Object.fromEntries(
                              BULK_DEMO_KEYS.map((key) => [key, next]),
                            ) as Record<BulkDemoKey, boolean>,
                          );
                        }}
                      >
                        {bulkDemoAllSelected ? <SquareIcon /> : <CheckSquareIcon />}
                      </IconButton>
                    </Tooltip>
                    <Tooltip content={t("globals.navDrawerToolArchive")}>
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={t("globals.navDrawerToolArchive")}
                      >
                        <ArchiveIcon />
                      </IconButton>
                    </Tooltip>
                  </div>
                </div>
                <NavigationDrawerHeadline>
                  {t("globals.navDrawerBulkGroup")}
                </NavigationDrawerHeadline>
                {bulkDemoSelectMode ? (
                  BULK_DEMO_KEYS.map((key) => (
                    <NavigationDrawerItem
                      key={key}
                      label={t(BULK_DEMO_LABELS[key])}
                      active={false}
                      icon={
                        <span
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => e.stopPropagation()}
                        >
                          <Checkbox
                            label={
                              <span className="fynns-sr-only">
                                {bulkDemoChecked[key]
                                  ? t("globals.navDrawerBulkUncheck")
                                  : t("globals.navDrawerBulkCheck")}
                              </span>
                            }
                            checked={bulkDemoChecked[key]}
                            onCheckedChange={() => {
                              setBulkDemoChecked((prev) => ({
                                ...prev,
                                [key]: !prev[key],
                              }));
                            }}
                          />
                        </span>
                      }
                      onClick={() => {
                        setBulkDemoChecked((prev) => ({
                          ...prev,
                          [key]: !prev[key],
                        }));
                      }}
                    />
                  ))
                ) : (
                  <>
                    <NavigationDrawerItem
                      icon={<FileIcon />}
                      label={t("globals.navDrawerBulkEntryA")}
                      active
                    />
                    <NavigationDrawerItem
                      icon={<FileIcon />}
                      label={t("globals.navDrawerBulkEntryB")}
                    />
                  </>
                )}
              </NavigationDrawer>
            </div>
            <div
              className="sandbox-globals-navdrawer"
              style={{
                display: "flex",
                width: "fit-content",
                maxWidth: "100%",
                height: "22rem",
                border: "1px solid var(--fynns-color-border)",
                borderRadius: "var(--fynns-radius-md)",
                overflow: "hidden",
                background: "var(--fynns-color-app-bg)",
              }}
            >
              <NavigationDrawer
                variant="standard"
                ariaLabel={t("globals.navDrawerInspectorAria")}
              >
                <div id="sandbox-navdrawer-card-collapsible-stack">
                  <Card title={t("globals.navDrawerInspectorCardTitle")}>
                    <FieldHint>{t("globals.navDrawerInspectorCardHint")}</FieldHint>
                    <div className="fynns-unit-stack">
                      <Collapsible
                        title={t("globals.navDrawerInspectorCollapsibleA")}
                        defaultOpen={false}
                      >
                        <FieldHint>
                          {t("globals.navDrawerInspectorCollapsibleBody")}
                        </FieldHint>
                      </Collapsible>
                      <Collapsible
                        title={t("globals.navDrawerInspectorCollapsibleB")}
                        defaultOpen={false}
                      >
                        <FieldHint>
                          {t("globals.navDrawerInspectorCollapsibleBody")}
                        </FieldHint>
                      </Collapsible>
                    </div>
                  </Card>
                </div>
              </NavigationDrawer>
            </div>
            </div>
            <SandboxHelp text={t("globals.navDrawerModeToolsHelp")} />
            <SandboxHelp text={t("globals.navDrawerModeCatalogFailHelp")} />
            <SandboxHelp text={t("globals.navDrawerInspectorCardHelp")} />
            <SandboxHelp text={t("globals.navDrawerBulkSoftHelp")} />
            <div className="sandbox-globals-row" style={{ alignItems: "center" }}>
              {!bulkDemoSelectMode ? (
                <Button size="sm" onClick={() => setBulkDemoSelectMode(true)}>
                  {t("globals.navDrawerBulkShowDemo")}
                </Button>
              ) : null}
              <Button
                size="sm"
                variant={modeDrawerCatalogFail ? "ghost" : "tonal"}
                onClick={() => setModeDrawerCatalogFail(true)}
              >
                {t("globals.navDrawerModeCatalogFailShow")}
              </Button>
              <Button size="sm" onClick={() => setDrawerOpen(true)}>
                {t("globals.navDrawerOpen")}
              </Button>
            </div>
            <NavigationDrawer
              open={drawerOpen}
              onClose={() => setDrawerOpen(false)}
              ariaLabel={t("globals.navDrawerModalAria")}
              headline={t("globals.navDrawerHeadline")}
            >
              <NavigationDrawerItem
                icon={<FolderOpenIcon />}
                label={t("globals.navDrawerInbox")}
                active={drawerId === "inbox"}
                badge={24}
                onClick={() => {
                  setDrawerId("inbox");
                  setDrawerOpen(false);
                }}
              />
              <NavigationDrawerItem
                icon={<UploadIcon />}
                label={t("globals.navDrawerSent")}
                active={drawerId === "sent"}
                onClick={() => {
                  setDrawerId("sent");
                  setDrawerOpen(false);
                }}
              />
              <NavigationDrawerItem
                icon={<FileIcon />}
                label={t("globals.navDrawerGroupShared")}
                active={drawerId === "shared"}
                onClick={() => {
                  setDrawerId("shared");
                  setDrawerOpen(false);
                }}
              />
            </NavigationDrawer>
            <SandboxHelp text={t("globals.navDrawerHelp")} />
            <TokenList group="navdrawer" title={t("globals.tokenListNavdrawer")} />
          </LayoutsDemo>

          <LayoutsDemo id="navigation-rail">
            <ToggleGroup
              size="compact"
              showCheck={false}
              ariaLabel={t("globals.navLabelVisibilityAria")}
              value={railLabelVisibility}
              onChange={setRailLabelVisibility}
              options={[
                { value: "labeled", label: t("globals.navLabelLabeled") },
                { value: "selected", label: t("globals.navLabelSelected") },
                { value: "unlabeled", label: t("globals.navLabelUnlabeled") },
              ]}
            />
            <div className="sandbox-globals-navrail">
              <NavigationRail
                aria-label={t("globals.navRailAria")}
                labelVisibility={railLabelVisibility}
              >
                <NavigationRailMenu>
                  <Tooltip content={t("globals.navRailMenu")} side="right">
                    <IconButton aria-label={t("globals.navRailMenu")}>
                      <MenuIcon />
                    </IconButton>
                  </Tooltip>
                </NavigationRailMenu>
                <NavigationRailHeader>
                  <Tooltip content={t("globals.fabTip")} side="right">
                    <Fab size="sm" aria-label={t("globals.fabTip")}>
                      <PlusIcon />
                    </Fab>
                  </Tooltip>
                </NavigationRailHeader>
                <NavigationRailItem
                  icon={<FolderOpenIcon />}
                  label={t("globals.navRailHome")}
                  active={railId === "home"}
                  onClick={() => setRailId("home")}
                />
                <NavigationRailItem
                  icon={<SearchIcon />}
                  label={t("globals.navRailSearch")}
                  active={railId === "search"}
                  badge={3}
                  onClick={() => setRailId("search")}
                />
                <NavigationRailItem
                  icon={<BarChartIcon />}
                  label={t("globals.navRailCharts")}
                  active={railId === "charts"}
                  badge
                  onClick={() => setRailId("charts")}
                />
                <NavigationRailItem
                  icon={<LayoutGridIcon />}
                  label={t("globals.navRailAll")}
                  active={railId === "all"}
                  onClick={() => setRailId("all")}
                />
              </NavigationRail>
              <div className="sandbox-globals-navrail-pane">
                <p className="sandbox-globals-navrail-pane-body">
                  {t(RAIL_PANE_BODY[railId])}
                </p>
              </div>
            </div>
            <SandboxHelp text={t("globals.navRailHelp")} />
            <SandboxHelp text={t("globals.navRailLabelHelp")} />
          </LayoutsDemo>

          <LayoutsDemo id="navigation-bar">
            <ToggleGroup
              size="compact"
              showCheck={false}
              ariaLabel={t("globals.navLabelVisibilityAria")}
              value={barLabelVisibility}
              onChange={setBarLabelVisibility}
              options={[
                { value: "labeled", label: t("globals.navLabelLabeled") },
                { value: "selected", label: t("globals.navLabelSelected") },
                { value: "unlabeled", label: t("globals.navLabelUnlabeled") },
              ]}
            />
            <div className="sandbox-globals-navbar">
              <NavigationBar
                aria-label={t("globals.navBarAria")}
                labelVisibility={barLabelVisibility}
              >
                <NavigationBarItem
                  icon={<FolderOpenIcon />}
                  label={t("globals.navRailHome")}
                  active={barId === "home"}
                  onClick={() => setBarId("home")}
                />
                <NavigationBarItem
                  icon={<SearchIcon />}
                  label={t("globals.navRailSearch")}
                  active={barId === "search"}
                  badge={3}
                  onClick={() => setBarId("search")}
                />
                <NavigationBarItem
                  icon={<BarChartIcon />}
                  label={t("globals.navRailCharts")}
                  active={barId === "charts"}
                  badge
                  onClick={() => setBarId("charts")}
                />
                <NavigationBarItem
                  icon={<LayoutGridIcon />}
                  label={t("globals.navRailAll")}
                  active={barId === "all"}
                  onClick={() => setBarId("all")}
                />
              </NavigationBar>
            </div>
            <SandboxHelp text={t("globals.navBarHelp")} />
            <SandboxHelp text={t("globals.navBarLabelHelp")} />
            <div className="sandbox-globals-row">
              <Button size="sm" variant="tonal" onClick={() => window.location.assign("?demo=mobile")}>
                {t("globals.navBarPhoneDemo")}
              </Button>
            </div>
          </LayoutsDemo>

          <LayoutsDemo id="bottom-app-bar">
            <div className="sandbox-globals-bottom-app-bar">
              <BottomAppBar
                aria-label={t("globals.bottomAppBarAria")}
                actions={
                  <>
                    <Tooltip content={t("globals.bottomAppBarSearch")}>
                      <IconButton aria-label={t("globals.bottomAppBarSearch")}>
                        <SearchIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip content={t("globals.bottomAppBarArchive")}>
                      <IconButton aria-label={t("globals.bottomAppBarArchive")}>
                        <ArchiveIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip content={t("globals.bottomAppBarDelete")}>
                      <IconButton aria-label={t("globals.bottomAppBarDelete")}>
                        <TrashIcon />
                      </IconButton>
                    </Tooltip>
                  </>
                }
                floatingActionButton={
                  <Tooltip content={t("globals.fabTip")}>
                    <IconButton variant="primary" aria-label={t("globals.fabTip")}>
                      <PlusIcon />
                    </IconButton>
                  </Tooltip>
                }
              />
            </div>
            <SandboxHelp text={t("globals.bottomAppBarHelp")} />
          </LayoutsDemo>

          <LayoutsDemo id="status-bar">
            <div className="sandbox-globals-status-bar sandbox-status-workbench">
              <div className="sandbox-status-workbench-body">
                <Surface padded className="sandbox-status-workbench-canvas">
                  <FileIcon aria-hidden />
                  <span>{t("globals.statusBarWorkspace")}</span>
                </Surface>
                <Surface padded className="sandbox-status-workbench-aside">
                  <span>{t("globals.statusBarInspector")}</span>
                  <span>{t("globals.statusBarEncoding")}</span>
                </Surface>
              </div>
              <StatusBar
                aria-label={t("globals.statusBarAria")}
                leading={
                  <>
                    <StatusBarItem>{t("globals.statusBarBranch")}</StatusBarItem>
                    <StatusBarItem
                      onClick={() =>
                        snackbar(t("globals.statusBarProblemsToast"), {
                          duration: "short",
                          dismissAriaLabel: t("globals.snackbarDismiss"),
                        })
                      }
                    >
                      {t("globals.statusBarProblems")}
                    </StatusBarItem>
                    <StatusBarItem>
                      {t("globals.statusBarWorkspace")}
                    </StatusBarItem>
                  </>
                }
                trailing={
                  <>
                    <StatusBarItem>
                      {t("globals.statusBarEncoding")}
                    </StatusBarItem>
                    <StatusBarItem>
                      {t("globals.statusBarCursor")}
                    </StatusBarItem>
                  </>
                }
              />
            </div>
            <SandboxHelp text={t("globals.statusBarHelp")} />
          </LayoutsDemo>

          <LayoutsDemo id="toolbar">
            <ActionSpacingDemo />
            <div className="sandbox-globals-toolbar">
              <div className="fynns-docked-tools-inset">
                <Toolbar
                  variant="docked"
                  aria-label={t("globals.toolbarDockedAria")}
                  floatingActionButton={
                    <Tooltip content={t("globals.fabTip")}>
                      <Fab size="sm" aria-label={t("globals.fabTip")}>
                        <PlusIcon />
                      </Fab>
                    </Tooltip>
                  }
                >
                  <Tooltip content={t("globals.toolbarUndo")}>
                    <IconButton aria-label={t("globals.toolbarUndo")}>
                      <UndoIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip content={t("globals.toolbarEdit")}>
                    <IconButton aria-label={t("globals.toolbarEdit")}>
                      <PencilIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip content={t("globals.toolbarSave")}>
                    <IconButton aria-label={t("globals.toolbarSave")}>
                      <SaveIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip content={t("globals.bottomAppBarDelete")}>
                    <IconButton aria-label={t("globals.bottomAppBarDelete")}>
                      <TrashIcon />
                    </IconButton>
                  </Tooltip>
                </Toolbar>
              </div>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "var(--fynns-space-md)",
                  alignItems: "flex-end",
                }}
              >
                <Toolbar
                  variant="floating"
                  aria-label={t("globals.toolbarFloatingAria")}
                  floatingActionButton={
                    <Tooltip content={t("globals.fabTip")}>
                      <Fab size="sm" aria-label={t("globals.fabTip")}>
                        <PlusIcon />
                      </Fab>
                    </Tooltip>
                  }
                >
                  <Tooltip content={t("globals.toolbarUndo")}>
                    <IconButton aria-label={t("globals.toolbarUndo")}>
                      <UndoIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip content={t("globals.toolbarEdit")}>
                    <IconButton aria-label={t("globals.toolbarEdit")}>
                      <PencilIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip content={t("globals.toolbarSave")}>
                    <IconButton aria-label={t("globals.toolbarSave")}>
                      <SaveIcon />
                    </IconButton>
                  </Tooltip>
                </Toolbar>
                <Toolbar
                  variant="floating"
                  color="vibrant"
                  orientation="vertical"
                  aria-label={t("globals.toolbarVibrantAria")}
                >
                  <Tooltip content={t("globals.toolbarUndo")} side="right">
                    <IconButton aria-label={t("globals.toolbarUndo")}>
                      <UndoIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip content={t("globals.toolbarEdit")} side="right">
                    <IconButton aria-label={t("globals.toolbarEdit")}>
                      <PencilIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip content={t("globals.toolbarSave")} side="right">
                    <IconButton aria-label={t("globals.toolbarSave")}>
                      <SaveIcon />
                    </IconButton>
                  </Tooltip>
                </Toolbar>
              </div>
            </div>
            <SandboxHelp text={t("globals.toolbarHelp")} />
          </LayoutsDemo>

          <LayoutsDemo id="search-bar">
            <div className="sandbox-globals-search-bar">
              <SearchBar
                value={navSearchQuery}
                onChange={setNavSearchQuery}
                ariaLabel={t("globals.searchBarAria")}
                placeholder={t("globals.searchBarPlaceholder")}
                clearAriaLabel={t("globals.searchBarClear")}
                expanded={navSearchExpanded}
                onExpandedChange={setNavSearchExpanded}
                onSearch={() => setNavSearchExpanded(false)}
              >
                {(
                  [
                    t("globals.searchBarResultLibs"),
                    t("globals.searchBarResultDocs"),
                    t("globals.searchBarResultSettings"),
                  ] as const
                )
                  .filter((label) =>
                    navSearchQuery.trim()
                      ? label
                          .toLowerCase()
                          .includes(navSearchQuery.trim().toLowerCase())
                      : true,
                  )
                  .map((label) => (
                    <SearchBarResult
                      key={label}
                      onClick={() => {
                        setNavSearchQuery(label);
                        setNavSearchExpanded(false);
                      }}
                    >
                      {label}
                    </SearchBarResult>
                  ))}
              </SearchBar>
            </div>
            <SandboxHelp text={t("globals.searchBarHelp")} />
          </LayoutsDemo>
        
        </div>
      </div>
    </div>
  );
}
