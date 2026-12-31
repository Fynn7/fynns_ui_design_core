/**
 * `@fynn7/ui-design-core/legacy` — opt-in support for old web views (Chromium 99
 * to 110). The main entry does not import it.
 *
 * ```ts
 * import { installLegacySupport } from "@fynn7/ui-design-core/legacy";
 * await installLegacySupport(); // before the first render
 * ```
 *
 * A modern engine gets `{ active: false }` at once and downloads nothing more.
 */
// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- consumers compile this file too
/// <reference path="./css-inline.d.ts" />

export type LegacySupport = {
  /** Whether anything was installed. */
  readonly active: boolean;
  /** Remove the styles, marks and listeners again. */
  uninstall(): void;
};

export type InstallLegacySupportOptions = {
  /** Install even where the engine needs none of it (tests). */
  force?: boolean;
};

const INACTIVE: LegacySupport = { active: false, uninstall() {} };

let installed: Promise<LegacySupport> | undefined;

/** Feature tests only: the user agent says nothing reliable about web views. */
const needsStyles = () =>
  !CSS.supports("selector(:has(a))") ||
  !CSS.supports("color", "color-mix(in srgb, red, blue)") ||
  !CSS.supports("height", "1dvh") ||
  !CSS.supports("container-type", "inline-size");

/**
 * Resolves once the styles are in place, so render after it. Calling it again
 * returns the same installation. If the extra files cannot be loaded it warns
 * and resolves as inactive instead of blocking the app.
 */
export function installLegacySupport({
  force = false,
}: InstallLegacySupportOptions = {}): Promise<LegacySupport> {
  if (installed) return installed;
  if (typeof window === "undefined" || typeof CSS === "undefined") return Promise.resolve(INACTIVE);
  const css = force || needsStyles();
  const inert = force || !("inert" in HTMLElement.prototype);
  if (!css && !inert) return Promise.resolve(INACTIVE);
  // With the styles, since Chromium 105–110 need those but answer queries themselves.
  const containers = force || !CSS.supports("container-type", "inline-size");
  installed = import("./install").then(
    ({ install }) => {
      const undo = install({ css, inert, containers });
      return {
        active: true,
        uninstall() {
          undo();
          installed = undefined;
        },
      };
    },
    (error: unknown) => {
      console.warn("[fynns/ui] legacy support could not be loaded", error);
      installed = undefined;
      return INACTIVE;
    },
  );
  return installed;
}
