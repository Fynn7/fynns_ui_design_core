import type { MessageKey } from "../i18n";

/**
 * Layout templates page demos — greenfield chrome / DestinationAppShell.
 * Hash anchors: `#layouts-demo-${id}`.
 */
export type LayoutsDemoEntry = {
  id: string;
  label: string;
  keywords: string[];
};

export function layoutsDemoElementId(id: string): string {
  return `layouts-demo-${id}`;
}

export const LAYOUTS_LEAD_KEY: MessageKey = "layouts.lead";

export const LAYOUTS_DEMOS: readonly LayoutsDemoEntry[] = [
  {
    id: "settings-dialog",
    label: "Settings dialog",
    keywords: ["settings", "preferences", "general", "advanced", "设置", "常规", "高级"],
  },
  {
    id: "chat-session-menu",
    label: "Chat session menu alignment",
    keywords: ["chat", "session", "menu", "alignment", "会话", "菜单", "对齐"],
  },
  {
    id: "canvas-workspace",
    label: "Canvas workspace",
    keywords: ["canvas", "floating", "docked", "toolbar", "menu", "inspector", "save", "retry", "画布", "浮层", "工具条", "菜单", "侧栏", "保存", "重试"],
  },
  {
    id: "workspace-chrome",
    label: "Workspace chrome",
    keywords: ["home", "new", "rename", "inspector", "InlineAlert", "snackbar", "工作区", "重命名", "错误提示"],
  },
  {
    id: "nav-drawer-rename",
    label: "Double-click rename",
    keywords: ["rename", "double click", "F2", "重命名", "双击", "导航抽屉"],
  },
  {
    id: "nav-drawer-nested-groups",
    label: "Nested drawer groups",
    keywords: ["NavigationDrawerGroup", "indent", "nested", "缩进", "多级", "折叠", "导航抽屉"],
  },
  {
    id: "shell",
    label: "DestinationAppShell",
    keywords: [
      "壳",
      "shell",
      "clipped",
      "destination",
      "appshell",
      "layout shell",
      "默认模板",
    ],
  },
  {
    id: "drill-in",
    label: "Drill-in nav",
    keywords: [
      "navKey",
      "close swap open",
      "钻入",
      "drill",
      "drill-in",
      "morph",
      "sidebar mode",
      "master detail",
      "hub-split",
      "catalog",
      "mode exit",
      "leadingExtra",
    ],
  },
  {
    id: "chat-product",
    label: "Chat product host",
    keywords: [
      "chat",
      "会话",
      "新会话",
      "new chat",
      "session",
      "NavigationDrawerNewChat",
      "FillColumn",
      "composer",
      "starters",
      "chat product",
      "产品壳",
    ],
  },
  {
    id: "chat-sessions-drawer",
    label: "ChatSessionsDrawer",
    keywords: ["session", "会话", "sidebar", "右键菜单", "context menu", "rename", "delete"],
  },
  {
    id: "list-selection",
    label: "SelectionArea",
    keywords: ["selection", "多选", "全选", "Ctrl+A", "Ctrl+Shift", "range", "context menu"],
  },
  {
    id: "chat-aside",
    label: "Chat aside host",
    keywords: [
      "chat",
      "aside",
      "EndAside",
      "侧栏",
      "inspector chat",
      "chat-host--fill",
      "new chat",
      "starters",
      "composer",
    ],
  },
  {
    id: "fill-column",
    label: "FillColumn",
    keywords: [
      "填满",
      "fill",
      "fillcolumn",
      "fill column",
      "chat dock",
      "composer",
      "纵向",
    ],
  },
  {
    id: "top-app-bar",
    label: "TopAppBar",
    keywords: ["顶栏", "appbar", "topbar", "top app bar"],
  },
  {
    id: "navigation-drawer",
    label: "NavigationDrawer",
    keywords: ["导航抽屉", "drawer", "navdrawer"],
  },
  {
    id: "navigation-rail",
    label: "NavigationRail",
    keywords: ["导航轨", "rail", "navrail", "mobile", "narrow"],
  },
  {
    id: "navigation-bar",
    label: "NavigationBar",
    keywords: ["底部导航", "navbar", "navigation bar", "mobile"],
  },
  {
    id: "bottom-app-bar",
    label: "BottomAppBar",
    keywords: ["底栏", "bottom app bar", "bottomappbar"],
  },
  {
    id: "status-bar",
    label: "StatusBar",
    keywords: [
      "状态栏",
      "status",
      "statusbar",
      "ide",
      "vscode",
      "cursor",
      "诊断",
      "encoding",
    ],
  },
  {
    id: "toolbar",
    label: "Toolbar",
    keywords: ["工具栏", "toolbar"],
  },
  {
    id: "search-bar",
    label: "SearchBar",
    keywords: ["搜索栏", "searchbar", "search bar"],
  },
] as const;
