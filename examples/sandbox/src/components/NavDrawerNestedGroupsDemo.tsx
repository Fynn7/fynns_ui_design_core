import type { ReactNode } from "react";
import {
  FileIcon,
  FolderOpenIcon,
  NavigationDrawer,
  NavigationDrawerGroup,
  NavigationDrawerItem,
} from "@fynns/ui";
import { useLocale } from "../i18n";
import { SandboxHelp } from "./SandboxHelp";

const copy = {
  en: {
    nested: "Nested sample groups",
    deep: "Deeply nested sample groups",
    library: "Library",
    main: "Main shelf",
    side: "Side shelf",
    volume: "Volume",
    level: "Level",
    last: "Last entry",
    help: "Groups nest: every level steps its title and items in by `--fynns-navdrawer-group-indent` (16dp). When another step would leave the label less than `--fynns-navdrawer-group-label-min`, the row keeps its parent's indent instead (second drawer). Hover and selection pills stay full width.",
  },
  zh: {
    nested: "多级分组示例",
    deep: "层级很深的分组示例",
    library: "资料库",
    main: "主书架",
    side: "副书架",
    volume: "分册",
    level: "层级",
    last: "最后一项",
    help: "分组可以嵌套：每深一层，标题和条目都多缩进一个 `--fynns-navdrawer-group-indent`（16dp）。再缩进一层会让标题窄于 `--fynns-navdrawer-group-label-min` 时，这一行沿用父级的缩进（第二个抽屉）。悬停和选中的底色始终占满整行。",
  },
};

const DEEP_LEVELS = 9;

/** Tall enough for every row, so the samples add no scroll rail to the page. */
function Frame({ width, height, children }: { width: string; height: string; children: ReactNode }) {
  return (
    <div
      className="sandbox-globals-navdrawer"
      style={{
        display: "flex",
        width,
        maxWidth: "100%",
        height,
        border: "1px solid var(--fynns-color-border)",
        borderRadius: "var(--fynns-radius-md)",
        overflow: "hidden",
        background: "var(--fynns-color-app-bg)",
      }}
    >
      {children}
    </div>
  );
}

/** Nested NavigationDrawerGroup indentation, and its cap in a narrow sheet. */
export function NavDrawerNestedGroupsDemo() {
  const { locale } = useLocale();
  const c = copy[locale];

  let deep: ReactNode = (
    <NavigationDrawerItem icon={<FileIcon />} label={c.last} badge={3} />
  );
  for (let level = DEEP_LEVELS; level >= 1; level -= 1) {
    deep = (
      <NavigationDrawerGroup label={`${c.level} ${level}`} icon={<FolderOpenIcon />}>
        {deep}
      </NavigationDrawerGroup>
    );
  }

  return (
    <div id="sandbox-nav-drawer-nested-groups" className="fynns-unit-stack">
      <Frame width="fit-content" height="20rem">
        <NavigationDrawer variant="standard" ariaLabel={c.nested}>
          <NavigationDrawerGroup label={c.library}>
            <NavigationDrawerGroup label={c.main}>
              <NavigationDrawerItem label={`${c.volume} 1`} active />
              <NavigationDrawerItem label={`${c.volume} 2`} />
            </NavigationDrawerGroup>
            <NavigationDrawerGroup label={c.side}>
              <NavigationDrawerItem label={`${c.volume} 3`} />
            </NavigationDrawerGroup>
          </NavigationDrawerGroup>
        </NavigationDrawer>
      </Frame>
      <Frame width="17.5rem" height="30rem">
        <NavigationDrawer variant="standard" ariaLabel={c.deep}>
          {deep}
        </NavigationDrawer>
      </Frame>
      <SandboxHelp text={c.help} />
    </div>
  );
}
