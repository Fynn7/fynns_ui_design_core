#!/usr/bin/env node
/**
 * Zero-token day-to-day consume helper.
 *
 * Ensures a sibling checkout of this public repo at
 * `<consumer-git-root>/../fynns_ui_design_core`, then can `npm install`
 * `@fynn7/ui-design-core@file:…` into a consumer package.
 *
 * With `--update`, an existing clean sibling is fetched and fast-forwarded to
 * `origin/<ref>` so consumers that already cloned an old tip pick up new barrel
 * exports before Vite starts (avoids browser "does not provide an export named …").
 *
 * GitHub Packages auth (NODE_AUTH_TOKEN) is NOT required. Anyone who clones a
 * consumer should clone/link this sibling over HTTPS and install — no PAT.
 *
 * Usage (from a core checkout, or after sibling already exists):
 *   node scripts/ensure-sibling-ui-core.mjs --target <consumer-pkg-or-root>
 *   node scripts/ensure-sibling-ui-core.mjs --target ../my-app/apps/web --install
 *   node scripts/ensure-sibling-ui-core.mjs --target ../my-app/apps/web --update
 *
 * Env:
 *   FYNNS_UI_SKIP_SIBLING_SYNC=1 — skip --update
 *   FYNNS_UI_STRICT_SIBLING_SYNC=1 — hard-fail on dirty/ahead/diverged (default: soft-skip + notice)
 *   FYNNS_UI_CORE_REF — clone/update branch (default: dev)
 *
 * Consumer apps typically wrap this into setup / predev. Reference:
 * cv_generator/scripts/ensure-node.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { prepareConsumer } from "./consumer-recovery.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CORE_ROOT = path.resolve(__dirname, "..");
const PKG_NAME = "@fynn7/ui-design-core";
const SIBLING_DIRNAME = "fynns_ui_design_core";
const CANONICAL_GIT_URL = "https://github.com/Fynn7/fynns_ui_design_core.git";
const DEFAULT_REF = process.env.FYNNS_UI_CORE_REF || "dev";

/** Keep @fynn7 off GitHub Packages so empty user/project tokens cannot E401. */
const SAFE_NPMRC =
  "# Zero-token sibling consume: do not point @fynn7 at npm.pkg.github.com.\n" +
  "# (User-level .npmrc with empty NODE_AUTH_TOKEN would otherwise break install.)\n" +
  "@fynn7:registry=https://registry.npmjs.org\n" +
  "# Optional Packages publish/bump only — needs NODE_AUTH_TOKEN / GITHUB_TOKEN:\n" +
  "# @fynn7:registry=https://npm.pkg.github.com\n" +
  "# //npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}\n";

function usage() {
  return `Usage: node scripts/ensure-sibling-ui-core.mjs --target <dir> [options]

Ensure sibling ../${SIBLING_DIRNAME} next to the consumer git root (public HTTPS
clone — no NODE_AUTH_TOKEN). Optionally file:-link ${PKG_NAME} into the package.

Options:
  --target <dir>         Consumer package dir or path inside the consumer repo
  --ref <branch>         Clone/update ref (default: ${DEFAULT_REF} or FYNNS_UI_CORE_REF)
  --update               Sync sibling, automatically restore app dependencies/cache,
                         migrate supported legacy JSX, then verify consumer readiness
  --min-version <semver> Fail if sibling package.json version is still below this
  --install              npm install ${PKG_NAME}@file:<sibling> into --target package
  --npmrc                Write zero-token .npmrc beside the package (safe @fynn7 scope)
  --json                 JSON summary on stdout
  -h, --help

Env:
  FYNNS_UI_SKIP_SIBLING_SYNC=1  Skip --update
  FYNNS_UI_STRICT_SIBLING_SYNC=1  Hard-fail dirty/ahead/diverged (default soft-skip + notice)
`;
}

function parseArgs(argv) {
  const out = {
    target: process.cwd(),
    ref: DEFAULT_REF,
    update: false,
    minVersion: null,
    install: false,
    npmrc: false,
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v == null) throw new Error(`Missing value after ${a}`);
      return v;
    };
    if (a === "-h" || a === "--help") out.help = true;
    else if (a === "--target") out.target = next();
    else if (a === "--ref") out.ref = next();
    else if (a === "--update") out.update = true;
    else if (a === "--min-version") out.minVersion = next();
    else if (a === "--install") out.install = true;
    else if (a === "--npmrc") out.npmrc = true;
    else if (a === "--json") out.json = true;
    else throw new Error(`Unknown argument: ${a}\n${usage()}`);
  }
  return out;
}

function run(cmd, args, cwd, { allowFail = false, quiet = false } = {}) {
  const r = spawnSync(cmd, args, {
    cwd,
    encoding: "utf8",
    shell: process.platform === "win32" && cmd === "npm",
    windowsHide: true,
  });
  if (!allowFail && (r.status ?? 1) !== 0) {
    const msg = (r.stderr || r.stdout || "").trim() || `${cmd} ${args.join(" ")} failed`;
    throw new Error(msg);
  }
  if (!quiet && r.stdout) process.stdout.write(r.stdout.endsWith("\n") ? r.stdout : `${r.stdout}\n`);
  if (!quiet && r.stderr) process.stderr.write(r.stderr.endsWith("\n") ? r.stderr : `${r.stderr}\n`);
  return r;
}

function findGitRoot(start) {
  let dir = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(dir, ".git"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return path.resolve(start);
    dir = parent;
  }
}

function findPkgRoot(start) {
  let dir = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(dir, "package.json"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return path.resolve(start);
    dir = parent;
  }
}

function siblingDir(gitRoot) {
  return path.resolve(gitRoot, "..", SIBLING_DIRNAME);
}

function siblingReady(dir) {
  return fs.existsSync(path.join(dir, "package.json"));
}

function readJson(filePath) {
  try {
    const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function parseSemver(v) {
  const m = String(v || "")
    .trim()
    .replace(/^v/, "")
    .match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function versionAtLeast(version, minimum) {
  const left = parseSemver(version);
  const right = parseSemver(minimum);
  if (!left || !right) return false;
  for (let i = 0; i < 3; i++) {
    if (left[i] > right[i]) return true;
    if (left[i] < right[i]) return false;
  }
  return true;
}

function readSiblingVersion(dir) {
  return readJson(path.join(dir, "package.json"))?.version ?? null;
}

function resolveMinVersion(pkgRoot, cliMin) {
  if (cliMin) return String(cliMin).trim() || null;
  const pkg = readJson(path.join(pkgRoot, "package.json"));
  const fromMeta = pkg?.fynnsUi?.minVersion;
  if (fromMeta) return String(fromMeta).trim() || null;
  return null;
}

function resolveCloneUrlCandidates(gitRoot) {
  const urls = [CANONICAL_GIT_URL];
  try {
    const r = run("git", ["remote", "get-url", "origin"], gitRoot, {
      allowFail: true,
      quiet: true,
    });
    const origin = String(r.stdout ?? "").trim();
    if (origin && /github\.com/.test(origin)) {
      const rewritten = origin.replace(/[^/:]+(\.git)?$/, `${SIBLING_DIRNAME}$1`);
      if (
        rewritten &&
        rewritten.replace(/\.git$/i, "") !== CANONICAL_GIT_URL.replace(/\.git$/i, "")
      ) {
        urls.push(rewritten);
      }
    }
  } catch {
    /* keep canonical only */
  }
  return urls;
}

/**
 * True when there are no *tracked* content changes vs HEAD.
 * Untracked files (.tmp-*, local notes) must NOT block auto-sync — they used to
 * make every core checkout with verify artifacts soft-skip forever.
 *
 * Use `git diff` (content) — not `diff-index` (stat cache). On Windows with
 * core.autocrlf, editors / GitHub Desktop often leave files "modified" with
 * identical blobs ("No content changes found"); diff-index soft-skips forever.
 */
function isGitWorkTreeClean(dir) {
  run("git", ["update-index", "--refresh", "-q"], dir, { allowFail: true, quiet: true });
  const r = run("git", ["diff", "--quiet", "HEAD", "--"], dir, {
    allowFail: true,
    quiet: true,
  });
  return (r.status ?? 1) === 0;
}

function listTrackedDirtyPaths(dir, limit = 8) {
  run("git", ["update-index", "--refresh", "-q"], dir, { allowFail: true, quiet: true });
  const r = run("git", ["diff", "--name-only", "HEAD", "--"], dir, {
    allowFail: true,
    quiet: true,
  });
  const names = String(r.stdout ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (names.length <= limit) return names;
  return [...names.slice(0, limit), `… +${names.length - limit} more`];
}

function gitRevParse(dir, rev) {
  const r = run("git", ["rev-parse", rev], dir, { allowFail: true, quiet: true });
  if ((r.status ?? 1) !== 0) return null;
  return String(r.stdout ?? "").trim() || null;
}

function gitRevListCount(dir, range) {
  const r = run("git", ["rev-list", "--count", range], dir, { allowFail: true, quiet: true });
  if ((r.status ?? 1) !== 0) return null;
  const n = Number.parseInt(String(r.stdout ?? "").trim(), 10);
  return Number.isFinite(n) ? n : null;
}

function readVersionAtRev(dir, rev) {
  const r = run("git", ["show", `${rev}:package.json`], dir, { allowFail: true, quiet: true });
  if ((r.status ?? 1) !== 0) return null;
  try {
    return JSON.parse(String(r.stdout ?? "").replace(/^\uFEFF/, ""))?.version ?? null;
  } catch {
    return null;
  }
}

/**
 * Decide what --update should do after `merge --ff-only` fails on a clean tree.
 *
 * - pure ahead (origin is ancestor of HEAD): never discard — soft-skip
 * - diverged / shallow / behind: reset when remote package.json semver is
 *   **>=** local (equal versions used to soft-skip forever → consumer dead loop)
 * - local semver strictly newer on a non-ff tip: soft-skip (do not downgrade)
 */
function decideSiblingSyncAction({ ahead, behind, localVer, remoteVer }) {
  const pureAhead = ahead != null && ahead > 0 && behind === 0;
  if (pureAhead) {
    return { action: "skip", reason: "ahead" };
  }
  const remoteSameOrNewer = Boolean(
    localVer && remoteVer && versionAtLeast(remoteVer, localVer),
  );
  if (remoteSameOrNewer) {
    return { action: "reset", reason: "remote-same-or-newer" };
  }
  return { action: "skip", reason: "diverged" };
}

/**
 * Fast-forward a clean sibling to origin/<ref>.
 * Prefers `git merge --ff-only`. Falls back to `git reset --hard` when FF is
 * impossible and remote package.json semver is **>=** local (stale shallow /
 * diverged consumer checkouts). Pure ahead tips still soft-skip.
 *
 * Dirty / pure-ahead / local-newer diverged tips: **soft-skip** with a loud
 * notice (dev continues; export gate still runs). Set
 * FYNNS_UI_STRICT_SIBLING_SYNC=1 to hard-fail instead.
 */
function printSyncSkipNotice({ reason, dir, detail, ref = DEFAULT_REF }) {
  const zh =
    reason === "dirty"
      ? "已跳过自动同步 sibling UI core（sibling 有已跟踪的未提交改动 — 不是消费仓）"
      : reason === "ahead"
        ? "已跳过自动同步 sibling UI core（本地 tip 超前远端，拒绝丢弃）"
        : reason === "diverged"
          ? "已跳过自动同步 sibling UI core（本地 semver 新于远端，拒绝降级）"
          : reason === "env"
            ? "已跳过自动同步 sibling UI core（FYNNS_UI_SKIP_SIBLING_SYNC=1）"
            : "已跳过自动同步 sibling UI core";
  const en =
    reason === "dirty"
      ? "Skipped auto-sync: sibling has tracked uncommitted changes (not the consumer repo)."
      : reason === "ahead"
        ? "Skipped auto-sync: local tip is ahead of origin (refusing to discard)."
        : reason === "diverged"
          ? "Skipped auto-sync: local semver is newer than origin (refusing to downgrade)."
          : reason === "env"
            ? "Skipped auto-sync: FYNNS_UI_SKIP_SIBLING_SYNC=1."
            : "Skipped auto-sync.";
  const lines = [
    "",
    "┌─ @fynn7/ui-design-core sibling sync ───────────────────────────────",
    `│  ${zh}`,
    `│  ${en}`,
    `│  path: ${dir}`,
  ];
  if (detail) lines.push(`│  detail: ${detail}`);
  if (reason === "ahead" || reason === "diverged") {
    lines.push(
      `│  若这些本地提交不需要（同事机常见）:`,
      `│    git -C "${dir}" fetch origin ${ref} && git -C "${dir}" reset --hard FETCH_HEAD`,
      `│  If those local commits are disposable (typical on consumer machines):`,
      `│    git -C "${dir}" fetch origin ${ref} && git -C "${dir}" reset --hard FETCH_HEAD`,
    );
  } else {
    lines.push(
      "│  Dev continues — export check still runs. Next clean `npm run dev`",
      "│  will auto-sync. Or: commit/stash/discard in that repo.",
      "│  下次清理后会自动同步。",
    );
  }
  lines.push(
    "│  强制跳过提示: FYNNS_UI_SKIP_SIBLING_SYNC=1",
    "│  CI 硬失败: FYNNS_UI_STRICT_SIBLING_SYNC=1",
    "└──────────────────────────────────────────────────────────────────",
    "",
  );
  console.warn(lines.join("\n"));
}

function isStrictSiblingSync() {
  return process.env.FYNNS_UI_STRICT_SIBLING_SYNC === "1";
}

function softOrThrow(dir, reason, message, log, detail, ref) {
  if (isStrictSiblingSync()) {
    throw new Error(message);
  }
  printSyncSkipNotice({ reason, dir, detail, ref });
  log.push({ step: "update", status: "skipped", reason, path: dir, detail: detail || null });
  return { skipped: true, soft: true, reason };
}

function updateSiblingCheckout(dir, ref, log) {
  if (process.env.FYNNS_UI_SKIP_SIBLING_SYNC === "1") {
    log.push({ step: "update", status: "skipped", reason: "FYNNS_UI_SKIP_SIBLING_SYNC=1", path: dir });
    printSyncSkipNotice({
      reason: "env",
      dir,
      detail: "FYNNS_UI_SKIP_SIBLING_SYNC=1",
      ref,
    });
    return { skipped: true };
  }
  if (!fs.existsSync(path.join(dir, ".git"))) {
    throw new Error(
      `${dir} is not a git checkout — cannot --update. Clone ${SIBLING_DIRNAME} or move it aside.`,
    );
  }
  if (!isGitWorkTreeClean(dir)) {
    const dirtyPaths = listTrackedDirtyPaths(dir);
    return softOrThrow(
      dir,
      "dirty",
      `${dir} has tracked local changes; cannot auto-update sibling UI core.\n` +
        `This is the sibling UI core checkout — committing the consumer does not clear it.\n` +
        `Commit/stash/discard there, or set FYNNS_UI_SKIP_SIBLING_SYNC=1.\n` +
        `Strict hard-fail: FYNNS_UI_STRICT_SIBLING_SYNC=1`,
      log,
      dirtyPaths.length ? dirtyPaths.join(", ") : null,
      ref,
    );
  }
  log.push({ step: "update", status: "start", path: dir, ref });
  // Prefer a normal fetch so ff-only can see ancestry; fall back to shallow.
  const deepFetch = run("git", ["fetch", "origin", ref], dir, { allowFail: true, quiet: true });
  if ((deepFetch.status ?? 1) !== 0) {
    run("git", ["fetch", "--depth", "1", "origin", ref], dir);
  }

  const head = gitRevParse(dir, "HEAD");
  const tip = gitRevParse(dir, "FETCH_HEAD");
  if (!head || !tip) {
    throw new Error(`${dir}: could not resolve HEAD/FETCH_HEAD after fetch of origin/${ref}`);
  }
  if (head === tip) {
    log.push({ step: "update", status: "ok", path: dir, ref, detail: "already at FETCH_HEAD" });
    return { skipped: false };
  }

  const ff = run("git", ["merge", "--ff-only", "FETCH_HEAD"], dir, { allowFail: true, quiet: true });
  if ((ff.status ?? 1) === 0) {
    log.push({ step: "update", status: "ok", path: dir, ref, detail: "ff-only merge" });
    return { skipped: false };
  }

  const ahead = gitRevListCount(dir, "FETCH_HEAD..HEAD");
  const behind = gitRevListCount(dir, "HEAD..FETCH_HEAD");
  const localVer = readSiblingVersion(dir);
  const remoteVer = readVersionAtRev(dir, "FETCH_HEAD");
  const decision = decideSiblingSyncAction({ ahead, behind, localVer, remoteVer });
  const countDetail = `ahead=${ahead ?? "?"} behind=${behind ?? "?"} local=${localVer ?? "?"} remote=${remoteVer ?? "?"}`;

  if (decision.action === "skip" && decision.reason === "ahead") {
    return softOrThrow(
      dir,
      "ahead",
      `${dir} has ${ahead} local commit(s) not on origin/${ref}; refusing to discard them.\n` +
        `If disposable: git -C "${dir}" reset --hard FETCH_HEAD\n` +
        `Or set FYNNS_UI_SKIP_SIBLING_SYNC=1. Strict: FYNNS_UI_STRICT_SIBLING_SYNC=1`,
      log,
      countDetail,
      ref,
    );
  }

  if (decision.action === "reset") {
    run("git", ["reset", "--hard", "FETCH_HEAD"], dir);
    log.push({
      step: "update",
      status: "ok",
      path: dir,
      ref,
      detail: `reset --hard (remote ${remoteVer} >= local ${localVer}; ${countDetail})`,
    });
    return { skipped: false };
  }

  return softOrThrow(
    dir,
    "diverged",
    `${dir} cannot fast-forward to origin/${ref} (local semver newer than remote).\n` +
      `If disposable: git -C "${dir}" reset --hard FETCH_HEAD\n` +
      `Strict hard-fail: FYNNS_UI_STRICT_SIBLING_SYNC=1`,
    log,
    countDetail,
    ref,
  );
}

function ensureSiblingCheckout(gitRoot, ref, log) {
  const dir = siblingDir(gitRoot);
  if (siblingReady(dir)) {
    log.push({ step: "sibling", status: "ok", path: dir });
    return dir;
  }
  if (fs.existsSync(dir) && !siblingReady(dir)) {
    throw new Error(
      `${dir} exists but has no package.json — move it aside and retry.`,
    );
  }
  const urls = resolveCloneUrlCandidates(gitRoot);
  let lastErr = "";
  for (const url of urls) {
    log.push({ step: "clone", status: "start", url, ref, path: dir });
    try {
      run("git", ["clone", "--branch", ref, "--depth", "1", url, dir], gitRoot);
      if (siblingReady(dir)) {
        log.push({ step: "clone", status: "ok", path: dir, url });
        return dir;
      }
      lastErr = `Clone finished but ${dir}/package.json missing`;
    } catch (err) {
      lastErr = String(err?.message || err);
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  }
  throw new Error(lastErr || `Failed to clone ${SIBLING_DIRNAME}`);
}

function assertMinVersion(dir, minVersion, log) {
  if (!minVersion) return;
  const version = readSiblingVersion(dir);
  if (!version || !versionAtLeast(version, minVersion)) {
    throw new Error(
      `${PKG_NAME}@${version ?? "unknown"} in ${dir} is older than required ${minVersion}.\n` +
        `Run with --update (clean worktree) or: git -C "${dir}" pull`,
    );
  }
  log.push({ step: "min-version", status: "ok", version, minVersion });
}

function patchSafeSiblingNpmrc(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .filter((line) => {
      const t = line.trim();
      if (!t) return true;
      if (/^@fynn7:registry=/i.test(t)) return false;
      if (/^\/\/npm\.pkg\.github\.com\/:_authToken=/i.test(t)) return false;
      return true;
    });
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  const body = lines.join("\n").trimEnd();
  const scope = "@fynn7:registry=https://registry.npmjs.org";
  const hint =
    "# Zero-token sibling: @fynn7 off GitHub Packages (empty NODE_AUTH_TOKEN would E401).";
  const next = body ? `${body}\n${hint}\n${scope}\n` : SAFE_NPMRC;
  return next.endsWith("\n") ? next : `${next}\n`;
}

function isActiveNpmrcLine(line) {
  const t = String(line || "").trim();
  return Boolean(t) && !t.startsWith("#");
}

/** True only for uncommented @fynn7 → GitHub Packages registry lines. */
function npmrcHasActivePackagesRegistry(text) {
  return String(text || "")
    .split(/\r?\n/)
    .some((line) => isActiveNpmrcLine(line) && /^@fynn7:registry=.*npm\.pkg\.github\.com/i.test(line.trim()));
}

/** True only for uncommented empty-token auth lines (comments in SAFE_NPMRC must not match). */
function npmrcHasActiveEmptyAuth(text) {
  return String(text || "")
    .split(/\r?\n/)
    .some(
      (line) =>
        isActiveNpmrcLine(line) &&
        /^\/\/npm\.pkg\.github\.com\/:_authToken=\$\{NODE_AUTH_TOKEN\}/i.test(line.trim()),
    );
}

function writeSafeNpmrc(pkgRoot, dryWrite, log) {
  const npmrcPath = path.join(pkgRoot, ".npmrc");
  const current = fs.existsSync(npmrcPath) ? fs.readFileSync(npmrcPath, "utf8") : "";
  const alreadySafe =
    /@fynn7:registry=https:\/\/registry\.npmjs\.org/i.test(current) &&
    !npmrcHasActivePackagesRegistry(current) &&
    !npmrcHasActiveEmptyAuth(current);
  if (alreadySafe) {
    log.push({ step: "npmrc", status: "ok", file: npmrcPath });
    return;
  }
  const next = current.trim() ? patchSafeSiblingNpmrc(current) : SAFE_NPMRC;
  if (next === current) {
    log.push({ step: "npmrc", status: "ok", file: npmrcPath, detail: "unchanged" });
    return;
  }
  if (!dryWrite) fs.writeFileSync(npmrcPath, next, "utf8");
  log.push({ step: "npmrc", status: "patched", file: npmrcPath });
}

function installFromSibling(pkgRoot, sibling, log) {
  const fileUrl = pathToFileURL(path.resolve(sibling)).href;
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  log.push({ step: "install", status: "start", spec: fileUrl });
  run(npm, ["install", `${PKG_NAME}@${fileUrl}`, "--save"], pkgRoot);
  log.push({ step: "install", status: "ok", detail: `${PKG_NAME}@file:${sibling}` });
}

/** Repair only missing/broken links explicitly declared as this sibling file dependency. */
function ensureConsumerLink(pkgRoot, sibling, log = []) {
  const pkg = JSON.parse(fs.readFileSync(path.join(pkgRoot, "package.json"), "utf8").replace(/^\uFEFF/, ""));
  const spec = pkg.dependencies?.[PKG_NAME] ?? pkg.devDependencies?.[PKG_NAME];
  if (typeof spec !== "string" || !spec.startsWith("file:")) return;
  const declared = spec.startsWith("file://")
    ? fileURLToPath(spec) : path.resolve(pkgRoot, spec.slice(5));
  if (fs.realpathSync(declared) !== fs.realpathSync(sibling)) {
    throw new Error(`${PKG_NAME} file dependency points to ${declared}, not ${sibling}; refusing to rewrite it.`);
  }
  const link = path.join(pkgRoot, "node_modules", "@fynn7", "ui-design-core");
  const entry = path.join(link, "src", "index.ts");
  if (!fs.existsSync(path.join(sibling, "src", "index.ts"))) {
    throw new Error(`Sibling barrel missing: ${sibling}/src/index.ts`);
  }
  // Two starts at once: Windows makes a junction as an empty folder first, so
  // what the other process is creating may not be a link yet. Give it a moment.
  const linked = () => fs.existsSync(entry) && fs.realpathSync(link) === fs.realpathSync(sibling);
  const unfinished = () => {
    try { return fs.readdirSync(link).length === 0; } catch { return true; } // Busy while it turns into a link.
  };
  const linkedSoon = () => {
    for (let waited = 0; waited < 2000 && !linked(); waited += 25) {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
    }
    return linked();
  };
  let stat;
  try { stat = fs.lstatSync(link); } catch (err) { if (err.code !== "ENOENT") throw err; }
  if (stat) {
    if (!stat.isSymbolicLink()) {
      if (fs.existsSync(entry)) return; // npm --install-links copies are consumer-owned.
      if ((unfinished() && linkedSoon()) || linked()) return;
      throw new Error(`Incomplete installed ${PKG_NAME} directory at ${link}; run npm install --ignore-scripts to repair it.`);
    }
    if (linked()) return;
    // unlink removes the junction itself, never recursively deletes its target.
    fs.unlinkSync(link);
  }
  fs.mkdirSync(path.dirname(link), { recursive: true });
  try {
    fs.symlinkSync(path.resolve(sibling), link, process.platform === "win32" ? "junction" : "dir");
  } catch (err) {
    if (err.code !== "EEXIST" || !linkedSoon()) throw err;
  }
  log.push({ step: "consumer-link", status: "repaired", path: link, target: sibling });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(`${usage()}\n`);
    process.exit(0);
  }
  const log = [];
  const pkgRoot = findPkgRoot(opts.target);
  const gitRoot = findGitRoot(pkgRoot);
  const minVersion = resolveMinVersion(pkgRoot, opts.minVersion);
  try {
    const sibling = ensureSiblingCheckout(gitRoot, opts.ref, log);
    let updateResult = null;
    if (opts.update) {
      updateResult = updateSiblingCheckout(sibling, opts.ref, log);
    }
    assertMinVersion(sibling, minVersion, log);
    if (opts.npmrc || opts.install) writeSafeNpmrc(pkgRoot, false, log);
    if (opts.install) installFromSibling(pkgRoot, sibling, log);
    let consumer = null;
    if (opts.update) {
      try { ensureConsumerLink(pkgRoot, sibling, log); }
      catch (error) {
        // Preserve ensureConsumerLink's strict/read-only ownership contract.
        // Startup recovery can quarantine an incomplete physical installation
        // and reinstall from the already validated dependency declaration.
        if (!String(error.message).startsWith("Incomplete installed")) throw error;
      }
      consumer = await prepareConsumer(pkgRoot, { json: opts.json });
      log.push({ step: "consumer-recovery", ...consumer });
      if (!consumer.ok) throw new Error(consumer.error);
    }
    const updateSkipped = Boolean(updateResult?.skipped);
    const summary = {
      ok: true,
      mode: "sibling-file",
      pkgRoot,
      gitRoot,
      sibling: path.resolve(sibling),
      version: readSiblingVersion(sibling),
      minVersion,
      tokenRequired: false,
      coreRoot: CORE_ROOT,
      updateSkipped,
      consumer,
      log,
    };
    if (opts.json) process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
    else {
      const updateTag = !opts.update ? "" : updateSkipped ? " (update skipped)" : " (updated)";
      console.log(
        `[fynns-ui] sibling ready (zero-token): ${summary.sibling}` +
          (summary.version ? `@${summary.version}` : "") +
          (opts.install ? ` → linked into ${pkgRoot}` : "") +
          updateTag,
      );
    }
  } catch (err) {
    const summary = { ok: false, error: String(err?.message || err), log };
    if (opts.json) process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
    else console.error(`[fynns-ui] ${summary.error}`);
    process.exit(1);
  }
}

const isDirectRun = (() => {
  if (!process.argv[1]) return false;
  try {
    return (
      fs.realpathSync(process.argv[1]).toLowerCase() ===
      fs.realpathSync(fileURLToPath(import.meta.url)).toLowerCase()
    );
  } catch {
    return false;
  }
})();

if (isDirectRun) await main();

export {
  ensureConsumerLink,
  PKG_NAME,
  SIBLING_DIRNAME,
  assertMinVersion,
  decideSiblingSyncAction,
  findGitRoot,
  findPkgRoot,
  isGitWorkTreeClean,
  listTrackedDirtyPaths,
  npmrcHasActiveEmptyAuth,
  npmrcHasActivePackagesRegistry,
  parseSemver,
  readSiblingVersion,
  resolveMinVersion,
  siblingDir,
  siblingReady,
  updateSiblingCheckout,
  versionAtLeast,
};
