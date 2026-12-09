import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { assertUnlinkedPath, parseFrontmatter, sameNativePath } from "./lib.mjs";
import { inspectVaultBaseline } from "./scaffold.mjs";
import { boundRepositoryState, privateSafe, readBindings, verifyRoot } from "./scaffold-paths.mjs";
import { checkVault } from "./wiki-check.mjs";

const localNote = "_meta/local.md";
const tools = ["codex", "claude", "agy", "grok", "hermes", "gemini", "opencode",
  "openspec", "gh", "git", "node", "python"];
const multiplexers = ["hc", "herdr", "orca", "tmux", "zellij", "wezterm"];
const reviewerClients = ["claude", "codex", "grok", "pi", "hermes", "opencode", "kilo", "agy"];
const timeout = 3000;
const limit = 1024 * 1024;
const controls = /[\x00-\x1f\x7f]/;
const token = /^(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-|AIza|AKIA|eyJ)/i;
const attempt = (observe, fallback = null) => {
  try { return observe(); } catch { return fallback; }
};

function probeContext(options) {
  const { platform = process.platform, arch = process.arch, env = process.env,
    home = os.homedir(), filesystem = fs, command = spawnSync } = options;
  const windows = platform === "win32";
  const paths = windows ? path.win32 : path.posix;
  const get = (name) => env[name] ?? (windows ? Object.entries(env)
    .find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1] : undefined);
  const childEnv = Object.fromEntries(["PATH", "SystemRoot", "WINDIR"].flatMap((key) =>
    get(key) ? [[key, get(key)]] : []));
  Object.assign(childEnv, { NO_COLOR: "1", CI: "1", DO_NOT_TRACK: "1", DISABLE_TELEMETRY: "1",
    DISABLE_AUTOUPDATER: "1", GIT_NO_LAZY_FETCH: "1", GIT_ALLOW_PROTOCOL: "", GIT_OPTIONAL_LOCKS: "0",
    PYTHON_MANAGER_AUTOMATIC_INSTALL: "false" });
  const run = (file, args, { cwd, git = false } = {}) => attempt(() => command(file, args, {
    cwd, env: git ? { ...childEnv, HOME: home, ...(windows ? { USERPROFILE: home } : {}) } : childEnv,
    shell: false, windowsHide: true, timeout, maxBuffer: 16 * 1024, encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }), {});
  const absolute = (value) => typeof value === "string" && !controls.test(value) &&
    (windows ? /^[a-z]:[\\/]/i.test(value) : paths.isAbsolute(value));
  return { platform, arch, windows, paths, home, filesystem, get, run, absolute };
}

function shellName({ get, paths, windows }) {
  const shell = windows ? get("SHELL") ?? get("ComSpec") : get("SHELL");
  const name = paths.basename(shell ?? "").replace(/\.exe$/i, "").toLowerCase();
  return /^(?:bash|zsh|fish|sh|dash|ksh|tcsh|csh|nu|pwsh|powershell|cmd|ash|elvish|xonsh)$/.test(name) ? name : null;
}

function executable(name, { get, absolute, paths, windows, filesystem }) {
  const suffixes = windows ? [".exe", ".com", ".cmd", ".bat", ".ps1"] : [""];
  for (const raw of (get("PATH") ?? "").split(paths.delimiter)) {
    const dir = raw.replace(/^"(.*)"$/, "$1");
    // Windows Store aliases can launch an installer. Inventory real executables and shims.
    if (!absolute(dir) || (windows && /[\\/]WindowsApps(?:[\\/]|$)/i.test(dir))) continue;
    for (const suffix of suffixes) {
      const file = paths.join(dir, name + suffix);
      if (attempt(() => {
        if (!filesystem.statSync(file).isFile()) return false;
        if (!windows) filesystem.accessSync(file, fs.constants.X_OK);
        return true;
      }, false)) return file;
    }
  }
  return null;
}

function toolRecord(command, context) {
  const file = executable(command, context);
  const canRun = file && (!context.windows || /\.(?:exe|com)$/i.test(file));
  const result = canRun ? context.run(file, [command === "tmux" ? "-V" : "--version"]) : {};
  const output = result.stdout?.trim();
  // Return one numeric version, never banners, stderr, build metadata or arbitrary output.
  const version = result.status === 0 && !result.error ?
    output?.match(/^(?:[\w][\w -]{0,40}[ \t])?v?(\d{1,8}\.\d{1,8}(?:\.\d{1,8})?[a-z]?)(?=$|[\s.+(-])/i)?.[1] ?? null : null;
  return { status: file ? "found" : "missing", command, path: file, version };
}

function multiplexerRecord(name, context) {
  const entry = toolRecord(name, context);
  const socket = context.get("TMUX")?.split(",")[0];
  const canObserve = name === "tmux" && !context.windows && entry.path && context.absolute(socket) &&
    attempt(() => context.filesystem.lstatSync(socket).isSocket(), false);
  const reachable = canObserve ? context.run(entry.path, ["-N", "-S", socket, "list-sessions", "-F", "#{session_id}"]).status === 0 : null;
  return { ...entry, reachable };
}

function sshAgent({ get, absolute, windows, filesystem }) {
  const socket = get("SSH_AUTH_SOCK");
  const isSocket = absolute(socket) && attempt(() => filesystem.lstatSync(socket).isSocket(), false);
  const hasPipe = windows && attempt(() => filesystem.readdirSync("\\\\.\\pipe\\")
    .some((name) => name.toLowerCase() === "openssh-ssh-agent"), false);
  const transport = hasPipe ? "windows-openssh-pipe" : isSocket ? "ssh-auth-sock" : null;
  return { agentAvailable: transport !== null, transport };
}

function privateLeaf(file, context) {
  if (!context.absolute(file)) return null;
  const { filesystem, paths } = context;
  assertUnlinkedPath(paths.dirname(file), paths, filesystem.lstatSync);
  return filesystem.lstatSync(file, { throwIfNoEntry: false });
}

function privateFile(file, context) {
  const { filesystem } = context;
  const observed = privateLeaf(file, context);
  if (!observed) return { present: false, bytes: null };
  return { present: true, bytes: attempt(() => {
    if (!observed.isFile() || observed.size > limit) return null;
    const fd = filesystem.openSync(file, fs.constants.O_RDONLY |
      (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0));
    try {
      const current = filesystem.fstatSync(fd);
      if (!current.isFile() || current.ino !== observed.ino || current.dev !== observed.dev ||
          current.size > limit) return null;
      const bytes = Buffer.alloc(current.size + 1);
      const length = filesystem.readSync(fd, bytes);
      const after = privateLeaf(file, context);
      return length === current.size && after?.isFile() && after.ino === current.ino && after.dev === current.dev ?
        bytes.subarray(0, length).toString("utf8") : null;
    } finally { filesystem.closeSync(fd); }
  }) };
}

function inspectLocal(root, context, git, verifyPrivate) {
  const file = root ? context.paths.join(root, ...localNote.split("/")) : null;
  const gitignored = git(["check-ignore", "--quiet", "--", localNote]).status === 0;
  const tracked = git(["ls-files", "--stage", "--", localNote]);
  const untracked = tracked.status === 0 && tracked.stdout === "";
  const info = file ? attempt(() => privateLeaf(file, context)) : null;
  const safe = gitignored && untracked && attempt(() => {
    verifyPrivate(root);
    return !info || info.isFile();
  }, false);
  const present = Boolean(info);
  const state = { present, gitignored, untracked, safe, frontmatterFormat: present ? "invalid" : "none",
    projectCount: 0, bodyState: present ? "stub" : "missing" };
  const bytes = safe && present ? attempt(() => privateFile(file, context).bytes) : null;
  const projects = bytes === null ? null : attempt(() => readBindings(bytes));
  if (projects) {
    const normalized = bytes.replace(/\r\n/g, "\n");
    state.frontmatterFormat = normalized.startsWith("---\nprojects: [") ? "canonical-json" : "block-yaml";
    state.projectCount = projects.length;
    const body = normalized.replace(/^---\n[\s\S]*?\n---(?:\n|$)/, "").trim();
    state.bodyState = !body || body === "# Private bindings" ? "stub" : "populated";
  }
  return { state, projects: projects ?? [] };
}

function standaloneRoots(project, { paths, windows, get, absolute, home }) {
  const profile = get("USERPROFILE") ?? home;
  const join = (...parts) => paths.join(...parts);
  const namespace = (base, ...suffix) => absolute(base) ? join(base, "openspec-delivery", project, ...suffix) : null;
  const defaultRoot = (xdg, fallback, ...suffix) => absolute(get(xdg)) ? namespace(get(xdg)) : namespace(fallback, ...suffix);
  const local = get("LOCALAPPDATA") ?? join(profile, "AppData", "Local");
  const configRoot = defaultRoot("XDG_CONFIG_HOME", windows ?
    get("APPDATA") ?? join(profile, "AppData", "Roaming") : join(home, ".config"));
  const recordsRoot = windows ? defaultRoot("XDG_STATE_HOME", local, "state") :
    defaultRoot("XDG_STATE_HOME", join(home, ".local", "state"));
  const cache = windows ? defaultRoot("XDG_CACHE_HOME", local, "cache") : defaultRoot("XDG_CACHE_HOME", join(home, ".cache"));
  return { configRoot, recordsRoot, worktreesRoot: cache ? join(cache, "worktrees") : null };
}

function hostSummary(configRoot, context) {
  const file = configRoot ? context.paths.join(configRoot, "host.json") : null;
  const observed = file ? attempt(() => privateFile(file, context)) : null;
  const data = observed?.bytes ? attempt(() => JSON.parse(observed.bytes)) : null;
  const schemaVersion = Number.isSafeInteger(data?.schemaVersion) && data.schemaVersion > 0 ? data.schemaVersion : null;
  const reviewerClient = reviewerClients.includes(data?.reviewer?.client) ? data.reviewer.client : null;
  const model = data?.reviewer?.model;
  const reviewerModel = reviewerClient && typeof model === "string" &&
    /^[a-z0-9][a-z0-9_.:/@+-]{0,127}$/i.test(model) && !model.includes("://") &&
    !model.split("/").some((part) => part === ".." || token.test(part)) ? model : null;
  const publicFields = { schemaVersion, reviewerClient, reviewerModel };
  const configurationSha256 = schemaVersion ?
    createHash("sha256").update(JSON.stringify(publicFields)).digest("hex") : null;
  return { present: Boolean(observed?.present), path: file, ...publicFields, configurationSha256 };
}

function reciprocalPointer(root, binding, context, { verifyPrivate, repositoryState }) {
  const { project_key, project_path, repository, repository_root, repository_host } = binding;
  if (!context.absolute(repository_root) ||
      attempt(() => repositoryState(repository_root, repository, repository_host)) !== "verified") return "checkout-unverified";
  return attempt(() => {
    verifyPrivate(repository_root);
    const { bytes } = privateFile(context.paths.join(repository_root, ...localNote.split("/")), context);
    if (bytes === null) return "pending";
    const { data } = parseFrontmatter(bytes);
    return data.project_key === project_key && data.project_path === project_path && data.repository === repository &&
      context.absolute(data.vault_root) && sameNativePath(data.vault_root, root, context.paths) ? "verified" : "mismatch";
  }, "pending");
}

function vaultObservation(root, context, hooks) {
  const { vaultRoot = verifyRoot, baseline = inspectVaultBaseline, wikiCheck = checkVault, verifyPrivate = privateSafe } = hooks;
  // Invalid roots remain reportable, with all vault-local inspection disabled.
  const canonical = context.absolute(root) ? attempt(() => vaultRoot(root)) : null;
  const gitFile = canonical && executable("git", context);
  const git = (args) => gitFile ? context.run(gitFile, ["-C", canonical, ...args], { git: true, cwd: canonical }) : {};
  const local = inspectLocal(canonical, context, git, verifyPrivate);
  const provenance = canonical ? attempt(() => baseline(canonical)) : null;
  const checks = canonical ? attempt(() => wikiCheck(canonical)) : null;
  const hooksValue = git(["config", "--get", "core.hooksPath"]).stdout?.trim();
  const hooksPath = hooksValue && !controls.test(hooksValue) && !hooksValue.includes("://") ? hooksValue : null;
  const vault = { root: canonical ?? root, scaffolded: Boolean(provenance?.runtimeVerified),
    baselineStatus: provenance?.status ?? "unverified", baselineVersion: provenance?.recorded?.skill_version ?? null,
    baselineRevision: provenance?.recorded?.baseline_revision ?? null, hooksPath };
  const baselineRecorded = vault.baselineStatus === "recorded";
  const hooksConfigured = hooksPath === ".githooks";
  const wikiCheckOk = Boolean(checks && checks.length === 0 && (!local.state.present ||
    (local.state.safe && local.state.frontmatterFormat !== "invalid")));
  const pendingActions = [];
  if (!vault.scaffolded) pendingActions.push("Preview wiki init or reconcile runtime ownership.");
  if (!baselineRecorded) pendingActions.push("Check baseline provenance with doctor.");
  if (!hooksConfigured) pendingActions.push("Review the vault's core.hooksPath with doctor.");
  if (!wikiCheckOk) pendingActions.push("Resolve findings from wiki-check --strict and recheck private bindings.");
  if (local.state.bodyState !== "populated") pendingActions.push("Review a private onboarding note with the operator.");
  return { vault, local, verification: { wikiCheckOk, hooksConfigured, baselineRecorded, pendingActions } };
}

export function envProbe(root, hooks = {}) {
  const context = probeContext(hooks);
  const { vault, local, verification } = vaultObservation(root, context, hooks);
  const inventory = Object.fromEntries(tools.map((name) => [name, toolRecord(name, context)]));
  if (inventory.python.status === "missing") {
    const alternate = toolRecord(context.windows ? "py" : "python3", context);
    if (alternate.status === "found") inventory.python = alternate;
  }
  const { verifyPrivate = privateSafe, repositoryState = boundRepositoryState } = hooks;
  const entries = [{ project_key: "wiki", repository: null, repository_root: vault.root }, ...local.projects];
  const projects = entries.map((binding, index) => {
    const { project_key, repository, repository_root } = binding;
    const roots = standaloneRoots(project_key, context);
    const reciprocalPointerStatus = index === 0 ? "not-applicable" :
      reciprocalPointer(vault.root, binding, context, { verifyPrivate, repositoryState });
    if (index && reciprocalPointerStatus !== "verified") {
      verification.pendingActions.push(`Verify the reciprocal private pointer for ${project_key}.`);
    }
    return { project_key, repository, repository_root, reciprocalPointerStatus, ...roots,
      hostConfig: hostSummary(roots.configRoot, context), worktreePolicy: null };
  });
  return { schemaVersion: 1, platform: { os: context.platform, arch: context.arch, shell: shellName(context) },
    vault, tools: inventory, multiplexers: {
      ...Object.fromEntries(multiplexers.map((name) => [name, multiplexerRecord(name, context)])), workspaces: null,
    }, ssh: sshAgent(context), projects, localConfig: local.state, verification };
}

export function renderOverview({ vault, localConfig, projects, tools, multiplexers, ssh, platform, verification }) {
  const display = (value) => JSON.stringify(String(value ?? "unavailable")).slice(1, -1);
  const inventory = (rows) => Object.entries(rows).filter(([, entry]) => entry !== null)
    .map(([name, entry]) => entry.status === "missing" ? `${name} (missing)` :
      `${name}${entry.version ? " " + entry.version : ""}${entry.reachable === true ? " (reachable)" : ""}`);
  const { workspaces } = multiplexers;
  return [
    "# Configuration Overview Report",
    "## Vault & Git",
    `- Vault: ${display(vault.root)}. Scaffolded: ${vault.scaffolded ? "yes" : "unverified"}.`,
    `- Baseline: ${display(vault.baselineStatus)}${vault.baselineVersion ? ` (${display(vault.baselineVersion)}, ${display(vault.baselineRevision)})` : ""}.`,
    `- core.hooksPath: ${display(vault.hooksPath ?? "unset")}.`,
    "## Registered Projects",
    ...projects.map((entry) => `- ${entry.project_key}: ${display(entry.repository ?? "vault")} at ${display(entry.repository_root)}. Reciprocal pointer: ${entry.reciprocalPointerStatus}.`),
    "## Local Environment & _meta/local.md",
    `- ${platform.os}/${platform.arch}, shell: ${platform.shell ?? "unknown"}, SSH agent: ${ssh.transport ?? "unavailable"}.`,
    `- Private note: ${localConfig.bodyState}, ${localConfig.frontmatterFormat}, ${localConfig.safe ? "ignored and untracked" : "safety unverified"}.`,
    `- CLIs: ${inventory(tools).join(", ")}.`,
    `- Multiplexers: ${inventory(multiplexers).join(", ")}.`,
    ...projects.flatMap(({ project_key, configRoot, recordsRoot, worktreesRoot, hostConfig }) => [
      `- ${project_key} standalone defaults: config ${display(configRoot)}, records ${display(recordsRoot)}, worktrees ${display(worktreesRoot)}.`,
      `  host.json: ${hostConfig.schemaVersion ? `schema ${hostConfig.schemaVersion}, reviewer ${display(hostConfig.reviewerClient)}, model ${display(hostConfig.reviewerModel)}, summary SHA-256 ${hostConfig.configurationSha256}` : hostConfig.present ? "unverifiable" : "absent"}.`,
    ]),
    "## Workspace & Multiplexer Setup",
    workspaces === null ? "- Optional — not configured." : "- Workspace configuration reported in JSON.",
    "## Verification & Next Steps",
    `- Strict wiki check: ${verification.wikiCheckOk ? "passed" : "needs attention"}.`,
    ...verification.pendingActions.map((action) => `- [ ] ${action}`),
  ].join("\n");
}

export function initOverview(root, options = {}) {
  const { vault, local, verification } = vaultObservation(root, probeContext(options), options);
  return [
    "Configuration Overview Report",
    `- Vault scaffold: ${vault.scaffolded ? "verified" : "unverified"}. Baseline: ${vault.baselineStatus}. Hooks: ${verification.hooksConfigured ? "configured" : "review with doctor"}.`,
    `- Private bindings: ${local.state.projectCount} registered project(s). Strict wiki check: ${verification.wikiCheckOk ? "passed" : "needs attention"}.`,
    "- Run env-probe --report for the full overview or env-probe --json for the local inventory.",
  ].join("\n");
}
