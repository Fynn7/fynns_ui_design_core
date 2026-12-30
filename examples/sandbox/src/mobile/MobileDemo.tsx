/**
 * Phone demo at `/?demo=mobile`: full viewport, no sandbox shell.
 *
 * Query: `theme=light|dark` (light), `size=default|large|xlarge`,
 * `platform=mobile|default` (mobile), `tab=status|list|files|overlays`,
 * `lang=zh|en` (zh).
 */
import { useLayoutEffect, useMemo, useState } from "react";
import {
  applyFynnsPlatform,
  applyFynnsTextSize,
  applyFynnsThemeMode,
  getFynnsPlatform,
  getFynnsTextSize,
  getFynnsThemeMode,
  ArchiveIcon,
  ArrowLeftIcon,
  BottomAppBar,
  BottomSheet,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  DropdownMenuItem,
  FileIcon,
  FullscreenDialog,
  IconButton,
  ImageViewer,
  LayoutGridIcon,
  List,
  ListChecksIcon,
  ListItem,
  MoreHorizontalIcon,
  NavigationBar,
  NavigationBarItem,
  NavigationDrawer,
  NavigationDrawerItem,
  PageScroll,
  Pagination,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  snackbar,
  SnackbarHost,
  SplitButton,
  StatusBadge,
  Tabs,
  Timeline,
  TimelineItem,
  ToggleGroup,
  Tooltip,
  TopAppBar,
  TrashIcon,
  type FynnsPlatform,
  type FynnsTextSize,
  type StatusBadgeTone,
  type TimelineItemStatus,
} from "@fynns/ui";
import { documentPages } from "./documents";
import { MOBILE_STRINGS, type MobileLang, type MobileStrings } from "./strings";
import "./mobile-demo.css";

const TABS = ["status", "list", "files", "overlays"] as const;
type DemoTab = (typeof TABS)[number];

type DemoParams = {
  theme: "light" | "dark";
  size: FynnsTextSize;
  platform: FynnsPlatform;
  tab: DemoTab;
  lang: MobileLang;
};

function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function readParams(search: string): DemoParams {
  const query = new URLSearchParams(search);
  return {
    theme: pick(query.get("theme"), ["light", "dark"], "light"),
    size: pick(query.get("size"), ["default", "large", "xlarge"], "default"),
    platform: pick(query.get("platform"), ["mobile", "default"], "mobile"),
    tab: pick(query.get("tab"), TABS, "status"),
    lang: pick(query.get("lang"), ["zh", "en"], "zh"),
  };
}

/** Apply the switches to `<html>` and the viewport meta; undo on unmount. */
function useDemoRoot({ theme, size, platform, lang }: DemoParams) {
  useLayoutEffect(() => {
    const html = document.documentElement;
    const previous = {
      theme: getFynnsThemeMode(),
      platform: getFynnsPlatform(),
      size: getFynnsTextSize(),
      lang: html.lang,
    };
    const viewport = document.querySelector('meta[name="viewport"]');
    const content = viewport?.getAttribute("content") ?? "";

    applyFynnsThemeMode(theme, { persist: false });
    applyFynnsPlatform(platform);
    applyFynnsTextSize(size);
    html.lang = lang === "zh" ? "zh-CN" : "en";
    // Safe-area insets read as zero without this.
    viewport?.setAttribute("content", `${content}, viewport-fit=cover`);
    // The snackbar sits above the bottom bar.
    html.style.setProperty("--fynns-snackbar-offset-bottom", "var(--fynns-navbar-height)");

    return () => {
      applyFynnsThemeMode(previous.theme, { persist: false });
      applyFynnsPlatform(previous.platform);
      applyFynnsTextSize(previous.size);
      html.lang = previous.lang;
      viewport?.setAttribute("content", content);
      html.style.removeProperty("--fynns-snackbar-offset-bottom");
    };
  }, [theme, size, platform, lang]);
}

function StatusTab({ t }: { t: MobileStrings }) {
  const [view, setView] = useState<"active" | "done">("active");
  const done = view === "done";
  return (
    <>
      <ToggleGroup
        fullWidth
        ariaLabel={t.statusFilterAria}
        value={view}
        onChange={setView}
        options={[
          { value: "active", label: t.statusActive },
          { value: "done", label: t.statusDone },
        ]}
      />
      <Card title={t.cardTitle}>
        <div className="sandbox-mobile-row">
          <StatusBadge tone={done ? "success" : "warning"}>
            {done ? t.badgeDone : t.badgeTransit}
          </StatusBadge>
        </div>
        <p className="sandbox-mobile-text">{done ? t.cardDone : t.cardActive}</p>
        <div className="sandbox-mobile-row">
          {t.badgeSamples.map((badge) => (
            <StatusBadge key={badge.label} tone={badge.tone as StatusBadgeTone}>
              {badge.label}
            </StatusBadge>
          ))}
        </div>
      </Card>
      <Timeline wrap aria-label={t.timelineAria}>
        {t.timeline.map((step, index) => {
          const status: TimelineItemStatus =
            done || index < 4 ? "done" : index === 4 ? "current" : "upcoming";
          // The long leg opens to show the rail running past a detail block.
          const notes = index === 2;
          return (
            <TimelineItem
              key={step.title}
              status={status}
              statusLabel={
                status === "done" ? t.stepDone : status === "current" ? t.stepCurrent : t.stepNext
              }
              headline={step.title}
              supportingText={step.detail}
              trailingSupportingText={step.date}
              trailing={
                status === "current" ? (
                  <Tooltip content={t.stepActions}>
                    <IconButton aria-label={t.stepActions} onClick={() => snackbar(t.stepActions)}>
                      <MoreHorizontalIcon />
                    </IconButton>
                  </Tooltip>
                ) : undefined
              }
              defaultExpanded={notes}
              detail={
                notes ? (
                  <ul className="fynns-timeline-bullets">
                    {t.timelineNotes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                ) : undefined
              }
              onClick={notes ? undefined : () => snackbar(t.opened(step.title))}
            />
          );
        })}
      </Timeline>
    </>
  );
}

function ListTab({ t }: { t: MobileStrings }) {
  const [selected, setSelected] = useState(0);
  return (
    <List wrap aria-label={t.listAria}>
      {t.list.map((row, index) => (
        <ListItem
          key={row.title}
          headline={row.title}
          supportingText={row.detail}
          trailingSupportingText={row.meta}
          trailing={
            index === 2 ? (
              <Button size="sm" variant="tonal" onClick={() => snackbar(t.rowButton)}>
                {t.rowButton}
              </Button>
            ) : index === t.list.length - 1 ? (
              <Tooltip content={t.rowAction}>
                <IconButton aria-label={t.rowAction} onClick={() => snackbar(t.rowAction)}>
                  <ArchiveIcon />
                </IconButton>
              </Tooltip>
            ) : undefined
          }
          selected={selected === index}
          onClick={() => setSelected(index)}
        />
      ))}
    </List>
  );
}

function FilesTab({ t, lang }: { t: MobileStrings; lang: MobileLang }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const pages = useMemo(() => documentPages(lang), [lang]);
  return (
    <>
      <List wrap aria-label={t.filesAria}>
        {t.files.map((file, i) => (
          <ListItem
            key={file.name}
            leading={<FileIcon aria-hidden />}
            headline={file.name}
            supportingText={file.detail}
            onClick={() => {
              setIndex(i);
              setOpen(true);
            }}
          />
        ))}
      </List>
      <ImageViewer
        layout="fullscreen"
        open={open}
        onOpenChange={setOpen}
        index={index}
        onIndexChange={setIndex}
        images={t.files.map((file, i) => ({ src: pages[i], alt: file.name, caption: t.fileCaptions[i] }))}
        closeAriaLabel={t.viewer.close}
        previousAriaLabel={t.viewer.previous}
        nextAriaLabel={t.viewer.next}
        loadingLabel={t.viewer.loading}
        emptyLabel={t.viewer.failed}
      />
    </>
  );
}

type SheetKind = "content" | "actions" | "half" | "full";

function OverlaysTab({ t }: { t: MobileStrings }) {
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [region, setRegion] = useState("0");
  const [drawer, setDrawer] = useState(false);
  const [page, setPage] = useState(5);
  const closeSheet = () => setSheet(null);

  const sheets: { kind: SheetKind; label: string }[] = [
    { kind: "content", label: t.openSheet },
    { kind: "actions", label: t.openSheetActions },
    { kind: "half", label: t.openSheetHalf },
    { kind: "full", label: t.openSheetFull },
  ];

  return (
    <>
      <h2 className="sandbox-mobile-heading">{t.sheetsHeading}</h2>
      <div className="sandbox-mobile-row">
        {sheets.map(({ kind, label }) => (
          <Button key={kind} size="sm" variant="tonal" onClick={() => setSheet(kind)}>
            {label}
          </Button>
        ))}
      </div>
      {sheets.map(({ kind }) => (
        <BottomSheet
          key={kind}
          open={sheet === kind}
          onClose={closeSheet}
          dragToDismiss
          size={kind === "half" || kind === "full" ? kind : "content"}
          title={t.sheetTitle}
          description={t.sheetDescription}
          actions={
            kind === "content" ? undefined : (
              <>
                <Button size="sm" onClick={closeSheet}>
                  {t.confirm}
                </Button>
                <Button size="sm" variant="ghost" onClick={closeSheet}>
                  {t.cancel}
                </Button>
              </>
            )
          }
        >
          <List aria-label={t.sheetTitle}>
            {t.sheetRows.slice(0, kind === "content" || kind === "actions" ? 3 : 8).map((row) => (
              <ListItem key={row} headline={row} onClick={closeSheet} />
            ))}
          </List>
        </BottomSheet>
      ))}

      <h2 className="sandbox-mobile-heading">{t.dialogsHeading}</h2>
      <div className="sandbox-mobile-row">
        <Button size="sm" variant="tonal" onClick={() => setFullscreen(true)}>
          {t.openFullscreen}
        </Button>
        <Button size="sm" variant="tonal" onClick={() => setDialog(true)}>
          {t.openDialog}
        </Button>
        <Button size="sm" variant="danger" onClick={() => setConfirm(true)}>
          {t.openConfirm}
        </Button>
        <Button size="sm" variant="tonal" onClick={() => setDrawer(true)}>
          {t.openDrawer}
        </Button>
        <Button
          size="sm"
          variant="default"
          onClick={() =>
            snackbar(t.snackbarText, {
              action: { label: t.snackbarAction, onClick: () => undefined },
              dismissAriaLabel: t.dismiss,
              dismissible: true,
            })
          }
        >
          {t.openSnackbar}
        </Button>
      </div>

      <FullscreenDialog
        open={fullscreen}
        onOpenChange={setFullscreen}
        title={t.fullscreenTitle}
        closeAriaLabel={t.close}
        actions={
          <Button size="sm" onClick={() => setFullscreen(false)}>
            {t.save}
          </Button>
        }
      >
        {t.fullscreenParagraphs.map((paragraph) => (
          <p key={paragraph} className="sandbox-mobile-text">
            {paragraph}
          </p>
        ))}
      </FullscreenDialog>
      <Dialog
        open={dialog}
        onOpenChange={setDialog}
        title={t.dialogTitle}
        size="sm"
        feet={
          <>
            <Button size="sm" variant="ghost" onClick={() => setDialog(false)}>
              {t.dialogKeep}
            </Button>
            <Button size="sm" onClick={() => setDialog(false)}>
              {t.dialogChange}
            </Button>
          </>
        }
      >
        <p className="sandbox-mobile-text">{t.dialogBody}</p>
      </Dialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t.confirmTitle}
        description={t.confirmBody}
        confirmLabel={t.confirmAction}
        cancelLabel={t.confirmBack}
        danger
        onConfirm={() => setConfirm(false)}
      />

      <NavigationDrawer
        open={drawer}
        onClose={() => setDrawer(false)}
        headline={t.drawerTitle}
      >
        {t.drawerItems.map((label, i) => (
          <NavigationDrawerItem
            key={label}
            label={label}
            active={i === 0}
            badge={i === 1 ? 3 : undefined}
            onClick={() => setDrawer(false)}
          />
        ))}
      </NavigationDrawer>

      <h2 className="sandbox-mobile-heading">{t.actionsHeading}</h2>
      <div className="sandbox-mobile-row">
        <SplitButton
          label={t.splitLabel}
          menuAriaLabel={t.splitMenuAria}
          onMainClick={() => snackbar(t.splitLabel)}
        >
          {t.splitItems.map((item) => (
            <DropdownMenuItem key={item} onClick={() => snackbar(item)}>
              {item}
            </DropdownMenuItem>
          ))}
        </SplitButton>
      </div>
      <Pagination page={page} pageCount={20} onPageChange={setPage} />

      <h2 className="sandbox-mobile-heading">{t.barsHeading}</h2>
      <div className="sandbox-mobile-frame">
        <Tabs
          ariaLabel={t.tabsAria}
          tabs={t.regions.map((label, i) => ({ id: String(i), label }))}
          activeId={region}
          onChange={setRegion}
        />
        <p className="sandbox-mobile-text">{t.regionBody(t.regions[Number(region)])}</p>
        <TopAppBar
          title={t.barTitle}
          leading={
            <Tooltip content={t.back}>
              <IconButton aria-label={t.back}>
                <ArrowLeftIcon />
              </IconButton>
            </Tooltip>
          }
          trailing={
            <>
              <Tooltip content={t.search}>
                <IconButton aria-label={t.search}>
                  <SearchIcon />
                </IconButton>
              </Tooltip>
              <Tooltip content={t.more}>
                <IconButton aria-label={t.more}>
                  <MoreHorizontalIcon />
                </IconButton>
              </Tooltip>
            </>
          }
        />
        <NavigationBar aria-label={t.sampleNavAria}>
          {t.sampleNav.map((label, i) => (
            <NavigationBarItem
              key={label}
              icon={i === 0 ? <ListChecksIcon /> : <ArchiveIcon />}
              label={label}
              badge={i === 0 ? 3 : undefined}
              active={i === 0}
            />
          ))}
        </NavigationBar>
        <BottomAppBar
          aria-label={t.bottomBarAria}
          actions={
            <>
              <Tooltip content={t.archive}>
                <IconButton aria-label={t.archive}>
                  <ArchiveIcon />
                </IconButton>
              </Tooltip>
              <Tooltip content={t.remove}>
                <IconButton aria-label={t.remove}>
                  <TrashIcon />
                </IconButton>
              </Tooltip>
            </>
          }
          floatingActionButton={
            <Tooltip content={t.add}>
              <IconButton variant="primary" aria-label={t.add}>
                <PlusIcon />
              </IconButton>
            </Tooltip>
          }
        />
      </div>
    </>
  );
}

export function MobileDemo() {
  const [params] = useState(() => readParams(window.location.search));
  const [tab, setTab] = useState<DemoTab>(params.tab);
  const t = MOBILE_STRINGS[params.lang];
  useDemoRoot(params);

  const items = [
    { id: "status" as const, icon: <RefreshIcon /> },
    { id: "list" as const, icon: <ListChecksIcon /> },
    { id: "files" as const, icon: <FileIcon /> },
    { id: "overlays" as const, icon: <LayoutGridIcon /> },
  ];

  return (
    <div className="sandbox-mobile">
      <TopAppBar
        title={t.appTitle[tab]}
        trailing={
          <Tooltip content={t.refresh} side="bottom">
            <IconButton aria-label={t.refresh} onClick={() => snackbar(t.refreshed)}>
              <RefreshIcon />
            </IconButton>
          </Tooltip>
        }
      />
      {/* One scroll host per tab, so each page opens at its top. */}
      <PageScroll key={tab}>
        {tab === "status" ? <StatusTab t={t} /> : null}
        {tab === "list" ? <ListTab t={t} /> : null}
        {tab === "files" ? <FilesTab t={t} lang={params.lang} /> : null}
        {tab === "overlays" ? <OverlaysTab t={t} /> : null}
      </PageScroll>
      <NavigationBar aria-label={t.navAria}>
        {items.map((item) => (
          <NavigationBarItem
            key={item.id}
            icon={item.icon}
            label={t.tabs[item.id]}
            active={tab === item.id}
            onClick={() => setTab(item.id)}
          />
        ))}
      </NavigationBar>
      <SnackbarHost />
    </div>
  );
}
