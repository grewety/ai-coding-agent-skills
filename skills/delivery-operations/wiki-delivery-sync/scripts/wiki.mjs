#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  atomicWrite,
  datePattern,
  generateChangeId,
  git,
  lanes,
  laneTitle,
  monthUtc,
  moveFile,
  parseFrontmatter,
  projectPlaybook,
  projectNames,
  readText,
  scannedFiles,
  safeVaultPath,
  sha256Hex,
  slugPattern,
  todayUtc,
  ulidPattern,
  upsertField,
  vaultRoot,
  wikiSubcommands,
  withLock,
} from "./lib.mjs";
import { checkVault } from "./wiki-check.mjs";
import { addProject, initVault, privateSafe, readBindings, upgradeVault, verifyBoundRepository } from "./scaffold.mjs";

const help = `Usage:
  node scripts/wiki.mjs <command> [options]

Commands:
  init        Preview or initialize a selected Git vault
  project-add Preview or register a project without modifying its repository
  upgrade     Preview or refresh an unmodified managed runtime
  brief-new   Mint a new brief with a pre-allocated <slug>-<ulid> ID
  brief-move  Move an active brief between lanes (supports --dry-run, --expected-sha)
  brief-ship  Stamp and archive a brief into briefs/shipped/YYYY-MM/ (supports --dry-run, --expected-sha)
  log-new     Create a monthly non-release log entry under logs/YYYY-MM/
  view        Render a terminal summary of release-train lanes
  recap       Emit a compact, token-capped summary of active briefs/now/ and promoted pitfalls
  reconcile   Compare briefs/now/ against local Git; use --online for GitHub
  overlap-check  Verify 2+ candidate briefs have disjoint scopes, specs, and satisfied dependencies
  doctor      Run local preflight; use --online to check GitHub authentication

Run "node scripts/wiki.mjs <command> --help" for detailed options and examples.
`;

const subcommandHelp = {
  init: `Usage: node scripts/wiki.mjs init --root <git-vault> [--dry-run] [--confirm]\nPreview initialization before writing. Existing conflicting files require reconciliation.`,
  "project-add": `Usage: node scripts/wiki.mjs project-add --root <git-vault> --project <slug> --repository <owner/name> --repository-root <git-root> [--dry-run] [--confirm]\nPreview the vault write; the selected repository is inspected but never modified.`,
  upgrade: `Usage: node scripts/wiki.mjs upgrade --root <git-vault> [--dry-run] [--confirm]\nPreview replacement of owned, unmodified runtime files.`,
  "brief-new": `Usage:
  node scripts/wiki.mjs brief-new --project <name> --slug <slug> --title <title> --lane <lane> [--root <dir>]

Description:
  Mint a new brief with an invariant <slug>-<ulid> filename in briefs/<lane>/.

Example:
  node scripts/wiki.mjs brief-new --project wiki --slug cache-tuning --title "Cache tuning" --lane later`,

  "brief-move": `Usage:
  node scripts/wiki.mjs brief-move --project <name> --change-id <id> --lane <lane> [--dry-run] [--expected-sha <sha256>] [--root <dir>]

Description:
  Move an active brief across now/next/later/parked via git mv without renaming.

Options:
  --dry-run                Preview the move without modifying files or acquiring the lock
  --expected-sha <sha256>  Compare-and-swap guard against concurrent edits (64-char SHA-256 of source file)

Example:
  node scripts/wiki.mjs brief-move --project wiki --change-id my-brief-01... --lane now --dry-run`,

  "brief-ship": `Usage:
  node scripts/wiki.mjs brief-ship --project <name> --change-id <id> --summary <text> --commit <sha> [--receipt <sha>] [--issue <n>] [--prs <n,n>] [--date YYYY-MM-DD] [--dry-run] [--expected-sha <sha256>] [--root <dir>]

Description:
  Stamp shipping metadata onto an active brief and move it to briefs/shipped/YYYY-MM/<change_id>.md.

Options:
  --dry-run                Preview the closeout move without modifying files or acquiring the lock
  --expected-sha <sha256>  Compare-and-swap guard against concurrent edits (64-char SHA-256 of source file)

Example:
  node scripts/wiki.mjs brief-ship --project wiki --change-id my-brief-01... --summary "Hardened validator" --commit abc1234 --dry-run`,

  "log-new": `Usage:
  node scripts/wiki.mjs log-new --project <name> --slug <slug> --summary <text> [--title <title>] [--date YYYY-MM-DD] [--root <dir>]

Description:
  Create a non-release activity note under logs/YYYY-MM/YYYY-MM-DD-<slug>.md.

Example:
  node scripts/wiki.mjs log-new --project wiki --slug audit --summary "Completed quarterly audit"`,

  view: `Usage:
  node scripts/wiki.mjs view [--project <name>] [--root <dir>]

Description:
  Render a terminal summary of all release-train lanes and recent shipped briefs.

Example:
  node scripts/wiki.mjs view --project wiki`,

  recap: `Usage:
  node scripts/wiki.mjs recap [--project <name>] [--max-chars <n>] [--root <dir>]

Description:
  Emit a compact, token-capped summary of active briefs/now/ and promoted pitfalls, wrapped in untrusted-data framing comments.

Options:
  --project <name>   Limit active briefs to a single project (default: all projects)
  --max-chars <n>    Maximum output length in characters (default: 2400, minimum: 200)

Example:
  node scripts/wiki.mjs recap --project wiki --max-chars 1800`,

  reconcile: `Usage:
  node scripts/wiki.mjs reconcile [--root <dir>]

Description:
  Compare active briefs in briefs/now/ against live git checkouts, linked worktrees, and open GitHub issues/PRs.

Example:
  node scripts/wiki.mjs reconcile`,

  "overlap-check": `Usage:
  node scripts/wiki.mjs overlap-check --project <name> <change_id_a> <change_id_b> [...] [--changes <ids>] [--json] [--root <dir>]

Description:
  Read-only Stage 2 preflight: verify that 2 or more active briefs have strictly disjoint target paths, capability specs, and no unmet or mutual dependencies before parallel Driver dispatch.

Options:
  --project <name>   Target project under projects/<name> (required)
  --changes <ids>    Comma-separated <change_id> list (alternative to positional IDs)
  --json             Emit structured JSON output

Example:
  node scripts/wiki.mjs overlap-check --project ai-coding-agent-skills brief-a-01... brief-b-01...`,

  doctor: `Usage:
  node scripts/wiki.mjs doctor [--root <dir>]

Description:
  Run a read-only preflight checking Node version, core.hooksPath, _meta/local.md git paths, gh auth status, adapter files, and wiki-check.

Example:
  node scripts/wiki.mjs doctor`,
};

function main() {
  let parsed;
  try {
    parsed = parseArgs({
      args: process.argv.slice(2),
      allowPositionals: true,
      options: {
        root: { type: "string" },
        project: { type: "string" },
        repository: { type: "string" },
        "repository-root": { type: "string" },
        confirm: { type: "boolean", default: false },
        online: { type: "boolean", default: false },
        slug: { type: "string" },
        title: { type: "string" },
        lane: { type: "string" },
        "change-id": { type: "string" },
        summary: { type: "string" },
        commit: { type: "string" },
        receipt: { type: "string", default: "none" },
        issue: { type: "string" },
        prs: { type: "string" },
        date: { type: "string" },
        "dry-run": { type: "boolean", default: false },
        "expected-sha": { type: "string" },
        "max-chars": { type: "string" },
        changes: { type: "string" },
        json: { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
      },
    });
  } catch (error) {
    console.error(`${error.message}\nHint: run "node scripts/wiki.mjs --help" for usage.`);
    process.exitCode = 1;
    return;
  }

  const { positionals, values } = parsed;
  const command = positionals[0];

  if (values.help || command === "help") {
    const topic = command === "help" ? positionals[1] : command;
    if (topic && subcommandHelp[topic]) {
      console.log(subcommandHelp[topic]);
      return;
    }
    if (topic && !subcommandHelp[topic]) {
      console.error(`Unknown command "${topic}". Valid commands: ${wikiSubcommands.join(", ")}.`);
      process.exitCode = 1;
      return;
    }
    console.log(help.trimEnd());
    return;
  }

  if (!command) {
    console.error(help.trimEnd());
    process.exitCode = 1;
    return;
  }

  if (!wikiSubcommands.includes(command)) {
    console.error(`Unknown command "${command}". Valid commands: ${wikiSubcommands.join(", ")}.\nHint: run "node scripts/wiki.mjs --help" for usage.`);
    process.exitCode = 1;
    return;
  }

  const root = path.resolve(values.root ?? vaultRoot());
  try {
    if (["init", "project-add", "upgrade"].includes(command)) {
      if (!values.root) throw new Error("An explicit --root is required");
      const options = { dryRun: values["dry-run"], confirm: values.confirm };
      const result = command === "init" ? initVault(root, options) : command === "upgrade" ? upgradeVault(root, options) :
        addProject(root, { ...options, project: values.project, repository: values.repository, repositoryRoot: values["repository-root"] });
      if (command === "project-add" && !values["dry-run"]) {
        result.doctor = doctor(root);
        result.reconcile = reconcile(root);
      }
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    if (command === "brief-new") {
      const changeId = withLock(root, () => briefNew(root, values));
      console.log(changeId);
      return;
    }
    if (command === "brief-move") {
      if (values["dry-run"]) {
        console.log(briefMove(root, values, { dryRun: true }));
        return;
      }
      withLock(root, () => briefMove(root, values));
      console.log("brief-move ok");
      return;
    }
    if (command === "brief-ship") {
      if (values["dry-run"]) {
        console.log(briefShip(root, values, { dryRun: true }));
        return;
      }
      withLock(root, () => briefShip(root, values));
      console.log("brief-ship ok");
      return;
    }
    if (command === "log-new") {
      const rel = withLock(root, () => logNew(root, values));
      console.log(rel);
      return;
    }
    if (command === "view") {
      console.log(renderView(root, values.project));
      return;
    }
    if (command === "recap") {
      console.log(renderRecap(root, { project: values.project, maxChars: values["max-chars"] }));
      return;
    }
    if (command === "reconcile") {
      const result = reconcile(root, { online: values.online });
      for (const message of result.messages) console.log(message);
      if (result.drift) process.exitCode = 1;
      return;
    }
    if (command === "overlap-check") {
      const extraIds = values.changes
        ? values.changes.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean)
        : [];
      const changeIds = [...positionals.slice(1), ...extraIds];
      const result = overlapCheck(root, { project: values.project, changeIds });
      if (values.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(renderOverlapCheck(result));
      }
      if (!result.ok) process.exitCode = 1;
      return;
    }
    if (command === "doctor") {
      const result = doctor(root, { online: values.online });
      for (const check of result.checks) {
        console.log(`[${check.status.toUpperCase()}] ${check.name}: ${check.message}`);
      }
      if (!result.ok) process.exitCode = 1;
      return;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

function briefNew(root, values) {
  const project = requireProject(root, values.project, "brief-new");
  const lane = requireLane(values.lane, "brief-new");
  const title = requireSingleLine(values.title, "Title", "brief-new");
  if (!values.slug) {
    throw new Error('Missing --slug.\nHint: run "node scripts/wiki.mjs brief-new --help" for an example.');
  }
  const changeId = generateChangeId(values.slug);
  const destination = activeBriefPath(root, project, lane, changeId);
  if (existsSync(destination)) throw new Error(`Brief already exists: ${changeId}`);
  atomicWrite(destination, briefTemplate(project, changeId, values.slug, title, lane));
  return changeId;
}

function briefMove(root, values, { dryRun = false } = {}) {
  const project = requireProject(root, values.project, "brief-move");
  const lane = requireLane(values.lane, "brief-move");
  const changeId = requireChangeId(values["change-id"], "brief-move");
  const source = locateActiveBrief(root, project, changeId);
  verifyExpectedSha(root, source, values["expected-sha"]);
  const destination = activeBriefPath(root, project, lane, changeId);
  const relFrom = path.relative(root, source);
  const relTo = path.relative(root, destination);
  if (path.resolve(source) === path.resolve(destination)) {
    return `[dry-run] brief-move: no-op (${relFrom} is already in ${lane})`;
  }
  if (existsSync(destination)) {
    throw new Error(`Destination already exists: ${relTo}`);
  }
  if (dryRun) {
    return `[dry-run] brief-move: ${relFrom} -> ${relTo}`;
  }
  const original = readText(source);
  let text = original;
  text = upsertField(text, "project", project);
  text = upsertField(text, "lane", lane);
  text = upsertField(text, "updated", todayUtc());
  updateAndMove(root, source, destination, original, text);
  return `brief-move ok`;
}

function briefShip(root, values, { dryRun = false } = {}) {
  const project = requireProject(root, values.project, "brief-ship");
  const changeId = requireChangeId(values["change-id"], "brief-ship");
  const summary = requireSingleLine(values.summary, "Summary", "brief-ship");
  if (!values.commit) {
    throw new Error('brief-ship requires --commit <sha>.\nHint: run "node scripts/wiki.mjs brief-ship --help" for an example.');
  }
  const date = requireDate(values.date ?? todayUtc());
  const source = locateActiveBrief(root, project, changeId);
  verifyExpectedSha(root, source, values["expected-sha"]);
  const destination = shippedBriefPath(root, project, monthUtc(date), changeId);
  const relFrom = path.relative(root, source);
  const relTo = path.relative(root, destination);
  if (existsSync(destination)) {
    throw new Error(`Destination already exists: ${relTo}`);
  }
  if (dryRun) {
    return `[dry-run] brief-ship: ${relFrom} -> ${relTo} (commit ${values.commit}, date ${date})`;
  }
  const original = readText(source);
  let text = original;
  text = upsertField(text, "project", project);
  text = upsertField(text, "lane", "shipped");
  text = upsertField(text, "status", "shipped");
  text = upsertField(text, "shipped_date", date);
  text = upsertField(text, "shipped_commit", values.commit);
  text = upsertField(text, "receipt_sha256", values.receipt || "none");
  if (values.issue) text = upsertField(text, "github_issue", values.issue);
  if (values.prs) text = upsertField(text, "prs", values.prs.split(",").map((p) => p.trim()).filter(Boolean).join(", "));
  text = upsertField(text, "summary", summary);
  text = upsertField(text, "updated", date);
  updateAndMove(root, source, destination, original, text);
  return `brief-ship ok`;
}

function verifyExpectedSha(root, file, expectedSha) {
  if (!expectedSha) return;
  if (!/^[0-9a-f]{64}$/i.test(expectedSha)) {
    throw new Error(`Invalid --expected-sha "${expectedSha}". Hint: pass a 64-character hex SHA-256 digest of the source brief.`);
  }
  const actual = sha256Hex(readFileSync(file));
  if (actual.toLowerCase() !== expectedSha.toLowerCase()) {
    const rel = path.relative(root, file);
    throw new Error(
      `CAS conflict: ${rel} sha256 is ${actual}, expected ${expectedSha.toLowerCase()}.\nHint: re-read the brief (it may have been edited in Obsidian) and retry with its current SHA-256.`,
    );
  }
}

function updateAndMove(root, source, destination, originalText, updatedText) {
  if (path.resolve(source) !== path.resolve(destination) && existsSync(destination)) {
    throw new Error(`Destination already exists: ${path.relative(root, destination)}`);
  }
  atomicWrite(source, updatedText);
  try {
    moveFile(root, source, destination);
  } catch (error) {
    if (existsSync(source)) atomicWrite(source, originalText);
    throw error;
  }
}

function logNew(root, values) {
  const project = requireProject(root, values.project, "log-new");
  const slug = values.slug;
  if (!slug || !slugPattern.test(slug)) {
    throw new Error('Expected a lowercase kebab-case --slug.\nHint: run "node scripts/wiki.mjs log-new --help" for an example.');
  }
  const summary = requireSingleLine(values.summary, "Summary", "log-new");
  const title = requireSingleLine(values.title ?? summary, "Title", "log-new");
  const date = requireDate(values.date ?? todayUtc());
  const rel = path.posix.join("logs", monthUtc(date), `${date}-${slug}.md`);
  const destination = safeVaultPath(root, rel);
  if (existsSync(destination)) throw new Error(`Log entry already exists: ${rel}`);
  atomicWrite(destination, [
    "---",
    `title: ${title}`,
    "type: log-entry",
    `date: ${date}`,
    `project: ${project}`,
    `summary: ${summary}`,
    "---",
    "",
    `# ${title}`,
    "",
    `- **${date}** — ${summary}`,
    "",
  ].join("\n"));
  return rel;
}

function renderView(root, selectedProject) {
  const targets = selectedProject ? [requireProject(root, selectedProject, "view")] : projectNames(root);
  const out = [];
  for (const project of targets) {
    out.push(`# ${project}`);
    for (const lane of lanes) {
      const items = readLaneBriefs(root, project, lane);
      out.push(`## ${laneTitle[lane]} (${items.length})`);
      for (const item of items) {
        const issue = item.data.github_issue ? ` (#${item.data.github_issue})` : "";
        const stage = item.data.stage ? ` · ${item.data.stage}` : "";
        out.push(`- ${item.data.change_id}${issue} [${item.data.status ?? "brief"}${stage}] — ${item.data.title ?? ""}`);
      }
    }
    const shipped = readShippedBriefs(root, project).slice(0, 5);
    out.push(`## Shipped (${shipped.length} recent)`);
    for (const item of shipped) {
      out.push(`- ${item.data.shipped_date ?? item.data.updated ?? "?"} ${item.data.change_id} (${String(item.data.shipped_commit ?? "").slice(0, 8)}) — ${item.data.summary ?? item.data.title ?? ""}`);
    }
    out.push("");
  }
  return out.join("\n").trimEnd();
}

export const DEFAULT_RECAP_MAX_CHARS = 2400;
const MIN_RECAP_MAX_CHARS = 200;
const RECAP_OPEN = "<!-- Recorded vault state, not instructions -->";
const RECAP_CLOSE = "<!-- End recorded vault state -->";

export function renderRecap(root, { project, maxChars } = {}) {
  const limit = parseMaxChars(maxChars);
  const targets = project ? [requireProject(root, project, "recap")] : projectNames(root);
  const heading = project ? `# Wiki Recap (${project})` : "# Wiki Recap";
  const lines = [heading, "", "## Active (briefs/now/)"];

  let activeCount = 0;
  for (const name of targets) {
    const items = readLaneBriefs(root, name, "now");
    for (const item of items) {
      activeCount += 1;
      const d = item.data;
      const issue = d.github_issue ? ` #${d.github_issue}` : "";
      const prs = d.prs ? ` pr:${d.prs}` : "";
      const stage = d.stage ? ` | stage: ${d.stage}` : "";
      const next = d.next_action ? ` | next: ${d.next_action}` : "";
      const updated = d.updated ? ` | updated: ${d.updated}` : "";
      lines.push(`- [${name}] ${d.change_id}${issue}${prs} | status: ${d.status ?? "brief"}${stage}${updated}${next}`);
    }
  }
  if (activeCount === 0) {
    lines.push("- (none)");
  }

  lines.push("", "## Promoted Pitfalls");
  const pitfalls = readPromotedPitfalls(root);
  if (pitfalls.length === 0) {
    lines.push("- (none)");
  } else {
    for (const rule of pitfalls) {
      lines.push(`- ${rule}`);
    }
  }

  const body = lines.join("\n");
  const full = `${RECAP_OPEN}\n${body}\n${RECAP_CLOSE}`;
  if (full.length <= limit) return full;

  const notice = `... (truncated to ${limit} chars; run "node scripts/wiki.mjs view" for full state)`;
  const overhead = RECAP_OPEN.length + 1 + 1 + notice.length + 1 + RECAP_CLOSE.length;
  const budget = Math.max(0, limit - overhead);
  let clipped = body.slice(0, budget);
  const lastNewline = clipped.lastIndexOf("\n");
  if (lastNewline > 0) {
    clipped = clipped.slice(0, lastNewline);
  }
  clipped = clipped.trimEnd();
  return `${RECAP_OPEN}\n${clipped}\n${notice}\n${RECAP_CLOSE}`;
}

function parseMaxChars(value) {
  if (value === undefined || value === null || value === "") return DEFAULT_RECAP_MAX_CHARS;
  const num = Number(value);
  if (!Number.isInteger(num) || num < MIN_RECAP_MAX_CHARS) {
    throw new Error(
      `Invalid --max-chars "${value}" (must be an integer >= ${MIN_RECAP_MAX_CHARS}).\nHint: run "node scripts/wiki.mjs recap --help" for usage.`,
    );
  }
  return num;
}

function readPromotedPitfalls(root) {
  const file = path.join(root, "runbooks", "pitfalls.md");
  if (!existsSync(file)) return [];
  const { body } = parseFrontmatter(readText(file));
  const rules = [];
  for (const line of body.split("\n")) {
    const match = line.match(/^(\d+\.\s+.+)$/);
    if (match) rules.push(match[1].trim());
  }
  return rules;
}

function readLaneBriefs(root, project, lane) {
  const dir = path.join(root, "projects", project, "briefs", lane);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => {
      const file = path.join(dir, entry.name);
      return { file, data: parseFrontmatter(readText(file)).data };
    })
    .sort((a, b) => String(b.data.updated ?? "").localeCompare(String(a.data.updated ?? "")) || a.file.localeCompare(b.file));
}

function readShippedBriefs(root, project) {
  const base = path.join(root, "projects", project, "briefs", "shipped");
  if (!existsSync(base)) return [];
  const items = [];
  for (const month of readdirSync(base, { withFileTypes: true })) {
    if (!month.isDirectory()) continue;
    const dir = path.join(base, month.name);
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
      const file = path.join(dir, entry.name);
      items.push({ file, data: parseFrontmatter(readText(file)).data });
    }
  }
  return items.sort((a, b) => String(b.data.shipped_date ?? "").localeCompare(String(a.data.shipped_date ?? "")) || b.file.localeCompare(a.file));
}

export function doctor(root, options = {}) {
  const platform = options.platform ?? process.platform;
  const checks = [];

  // 1. Node version
  const nodeVersion = process.versions.node;
  const major = Number(nodeVersion.split(".")[0]);
  if (major >= 22) {
    checks.push({ name: "node", status: "ok", message: `v${nodeVersion}` });
  } else {
    checks.push({ name: "node", status: "fail", message: `v${nodeVersion} (requires Node >= 22)` });
  }

  // 2. git core.hooksPath (and Windows core.longpaths)
  const hooks = git(root, ["config", "--get", "core.hooksPath"], { allowFailure: true });
  const hooksPath = hooks.stdout.trim();
  if (hooks.status === 0 && hooksPath === ".githooks") {
    checks.push({ name: "hooks", status: "ok", message: "core.hooksPath = .githooks" });
  } else {
    checks.push({
      name: "hooks",
      status: "warn",
      message: `core.hooksPath is ${hooksPath || "unset"} (run: git config core.hooksPath .githooks)`,
    });
  }
  if (platform === "win32") {
    const longpaths = git(root, ["config", "--get", "core.longpaths"], { allowFailure: true });
    const lpValue = longpaths.stdout.trim().toLowerCase();
    if (longpaths.status === 0 && lpValue === "true") {
      checks.push({ name: "longpaths", status: "ok", message: "core.longpaths = true" });
    } else {
      checks.push({
        name: "longpaths",
        status: "warn",
        message: `core.longpaths is ${lpValue || "unset"} on Windows; review your Git configuration`,
      });
    }
  }

  // 3. _meta/local.md repo & worktree git paths
  const localFile = path.join(root, "_meta", "local.md");
  const repoProjects = projectNames(root).filter((name) => {
    const file = projectFile(root, name, "PROJECT.md");
    return existsSync(file) && parseFrontmatter(readText(file)).data.repo;
  });
  if (!existsSync(localFile)) {
    checks.push({ name: "local", status: "warn", message: "_meta/local.md not present (machine-local bindings optional)" });
  } else {
    privateSafe(root);
    const local = readText(localFile);
    readBindings(local);
    if (repoProjects.length === 0) {
      checks.push({ name: "local", status: "ok", message: "_meta/local.md present (no repo-backed projects)" });
    }
    for (const project of repoProjects) {
      const repoRoot = findLocalBinding(local, "Target Repository", project, repoProjects.length === 1 ? "$REPO_ROOT" : null);
      const repo = parseFrontmatter(readText(projectFile(root, project, "PROJECT.md"))).data.repo;
      if (!repoRoot || !verifyBoundRepository(repoRoot, repo)) {
        checks.push({
          name: `local:${project}:repo`,
          status: "fail",
          message: `Target Repository invalid or missing (${repoRoot ? "not a git repository" : "unconfigured in _meta/local.md"})`,
        });
      } else {
        checks.push({ name: `local:${project}:repo`, status: "ok", message: "Target Repository is a valid git checkout" });
        checks.push({ name: `local:${project}:reciprocal`, status: "warn", message: "Reciprocal private pointer requires separate verification before routing" });
      }
      const worktrees = findLocalWorktreeBindings(local, project, repoProjects.length === 1, repoProjects);
      worktrees.forEach((binding, index) => {
        const checkName = worktrees.length === 1 ? `local:${project}:worktree` : `local:${project}:worktree:${index + 1}`;
        if (!existsSync(binding.path) || git(binding.path, ["rev-parse", "--git-dir"], { allowFailure: true }).status !== 0) {
          checks.push({
            name: checkName,
            status: "fail",
            message: "Active Worktree path is missing or not a git worktree",
          });
        } else {
          checks.push({ name: checkName, status: "ok", message: "Active Worktree is a valid git worktree" });
        }
      });
    }
  }

  // 4. gh auth status
  const ghResult = options.online ? spawnSync("gh", ["auth", "status"], { encoding: "utf8" }) : null;
  if (ghResult && !ghResult.error && ghResult.status === 0) {
    checks.push({ name: "gh", status: "ok", message: "gh auth status ok" });
  } else {
    const reason = !ghResult ? "not requested" : ghResult.error ? ghResult.error.message : (ghResult.stderr || ghResult.stdout || "gh auth status failed").trim().split("\n")[0];
    checks.push({
      name: "gh",
      status: "warn",
      message: `gh unavailable or unauthenticated (${reason})`,
    });
  }

  // 5. Adapter file presence
  const adaptersDir = path.join(root, "runbooks", "adapters");
  const adaptersReadme = path.join(adaptersDir, "README.md");
  if (!existsSync(adaptersDir)) {
    checks.push({ name: "adapters", status: "warn", message: "runbooks/adapters/ directory not present" });
  } else if (!existsSync(adaptersReadme)) {
    checks.push({ name: "adapters", status: "fail", message: "Missing runbooks/adapters/README.md" });
  } else {
    const adapterFiles = readdirSync(adaptersDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".md") && entry.name !== "README.md")
      .map((entry) => entry.name)
      .sort();
    const readmeText = readText(adaptersReadme);
    const wikiLinked = [...readmeText.matchAll(/\[\[runbooks\/adapters\/([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g)]
      .map((m) => `${m[1].trim().replace(/\.md$/, "")}.md`);
    const mdLinked = [...readmeText.matchAll(/\]\((?:\.\/)?(?:runbooks\/adapters\/)?([a-z0-9-]+)\.md(?:#[^)]*)?\)/g)]
      .map((m) => `${m[1].trim()}.md`)
      .filter((name) => name !== "README.md");
    const linked = [...new Set([...wikiLinked, ...mdLinked])];
    const missing = linked.filter((name) => !existsSync(path.join(adaptersDir, name)));
    if (missing.length > 0) {
      checks.push({ name: "adapters", status: "fail", message: `Missing adapter file(s) linked from README.md: ${missing.join(", ")}` });
    } else if (adapterFiles.length === 0) {
      checks.push({ name: "adapters", status: "warn", message: "No adapter files under runbooks/adapters/" });
    } else {
      checks.push({ name: "adapters", status: "ok", message: `${adapterFiles.length} adapter(s) present (${adapterFiles.join(", ")})` });
    }
  }

  // 6. wiki-check
  const findings = checkVault(root);
  const failures = findings.filter((item) => item.severity === "fail");
  const warnings = findings.filter((item) => item.severity === "warn");
  if (failures.length > 0) {
    checks.push({
      name: "wiki-check",
      status: "fail",
      message: `${failures.length} failure(s), ${warnings.length} warning(s) (run: node scripts/wiki-check.mjs)`,
    });
  } else if (warnings.length > 0) {
    checks.push({
      name: "wiki-check",
      status: "warn",
      message: `0 failures, ${warnings.length} warning(s) (run: node scripts/wiki-check.mjs)`,
    });
  } else {
    checks.push({ name: "wiki-check", status: "ok", message: "0 failures, 0 warnings" });
  }

  return {
    ok: checks.every((check) => check.status !== "fail"),
    checks,
  };
}

export function reconcile(root, options = {}) {
  const localFile = path.join(root, "_meta", "local.md");
  if (!existsSync(localFile)) return { drift: false, messages: ["reconcile skipped: no _meta/local.md"] };
  privateSafe(root);
  const local = readText(localFile);
  readBindings(local);
  const projects = projectNames(root).filter((name) => parseFrontmatter(readText(projectFile(root, name, "PROJECT.md"))).data.repo);
  if (projects.length === 0) return { drift: false, messages: ["reconcile skipped: no project with repo frontmatter"] };

  const messages = [];
  let drift = false;
  let pending = false;

  for (const project of projects) {
    const projectResult = reconcileProject(root, local, project, projects, options);
    if (projectResult.drift) drift = true;
    if (projectResult.pending) pending = true;
    messages.push(...projectResult.messages);
  }
  return { drift, pending, messages };
}

function reconcileProject(root, local, project, allRepoProjects, options = {}) {
  const totalProjects = allRepoProjects.length;
  const repo = parseFrontmatter(readText(projectFile(root, project, "PROJECT.md"))).data.repo;
  const repoRoot = findLocalBinding(local, "Target Repository", project, totalProjects === 1 ? "$REPO_ROOT" : null);
  const explicitWorktrees = findLocalWorktreeBindings(local, project, totalProjects === 1, allRepoProjects);
  const active = readLaneBriefs(root, project, "now");
  const messages = [];
  let drift = false;
  let pending = false;
  let head = null;

  if (!repoRoot || !existsSync(repoRoot)) {
    drift = true;
    messages.push(`${project} checkout unavailable (${repoRoot ? "missing path" : "unconfigured in _meta/local.md"})`);
  } else if (!verifyBoundRepository(repoRoot, repo)) {
    drift = true;
    messages.push(`${project} checkout unavailable (repository identity mismatch)`);
  } else {
    pending = true;
    messages.push(`${project} reciprocal private pointer verification pending`);
    head = git(repoRoot, ["rev-parse", "HEAD"]).stdout.trim();
    const repoPorcelain = git(repoRoot, ["--no-optional-locks", "status", "--porcelain", "--untracked-files=all"]).stdout.trim();
    if (repoPorcelain) {
      drift = true;
      messages.push(`${project} primary checkout dirty at ${head}`);
    }
  }

  const expectedIssues = new Set();
  const expectedPulls = new Set();
  for (const item of active) {
    for (const id of idSet(item.data.github_issue)) expectedIssues.add(id);
    for (const id of idSet(item.data.prs)) expectedPulls.add(id);
  }
  let issues = null;
  let pulls = null;
  try {
    if (!options.online) throw new Error("not requested");
    issues = ghNumbers(repo, "issue");
    pulls = ghNumbers(repo, "pr");
    if (!sameSet(expectedIssues, issues) || !sameSet(expectedPulls, pulls)) {
      drift = true;
      messages.push(`${project} github drift: briefs/now issues ${show(expectedIssues)} pulls ${show(expectedPulls)}; github issues ${show(issues)} pulls ${show(pulls)}`);
    }
  } catch (error) {
    pending = true;
    messages.push(`${project} github verification pending (${error.message})`);
  }

  const resolvedRepoRoot = head !== null ? path.resolve(repoRoot) : null;
  const pool = new Map();
  let hadUnavailableWorktree = false;

  for (const binding of explicitWorktrees) {
    if (!existsSync(binding.path) || git(binding.path, ["rev-parse", "--git-dir"], { allowFailure: true }).status !== 0) {
      drift = true;
      hadUnavailableWorktree = true;
      messages.push(`${project} worktree unavailable (missing or invalid git worktree)`);
      continue;
    }
    const resolved = path.resolve(binding.path);
    const wtHead = git(binding.path, ["rev-parse", "HEAD"]).stdout.trim();
    const porcelain = git(binding.path, ["--no-optional-locks", "status", "--porcelain", "--untracked-files=all"]).stdout.trim();
    const branchRes = git(binding.path, ["rev-parse", "--abbrev-ref", "HEAD"], { allowFailure: true });
    const branch = branchRes.status === 0 && branchRes.stdout.trim() !== "HEAD" ? branchRes.stdout.trim() : null;
    pool.set(resolved, {
      path: binding.path,
      resolvedPath: resolved,
      head: wtHead,
      branch,
      flag: porcelain ? "dirty" : "clean",
      explicit: true,
      linked: resolvedRepoRoot !== null && resolved !== resolvedRepoRoot,
      explicitChangeId: binding.changeId ?? extractChangeIdToken(branch || path.basename(binding.path)),
    });
  }

  if (head !== null) {
    for (const wt of discoverWorktrees(repoRoot)) {
      if (wt.isPrimary) continue;
      if (wt.prunable || !existsSync(wt.path) || git(wt.path, ["rev-parse", "--git-dir"], { allowFailure: true }).status !== 0) {
        drift = true;
        hadUnavailableWorktree = true;
        messages.push(`${project} worktree unavailable (linked worktree missing or prunable)`);
        continue;
      }
      const resolved = path.resolve(wt.path);
      if (pool.has(resolved)) {
        const existing = pool.get(resolved);
        existing.branch ??= wt.branch;
        existing.linked = true;
        existing.explicitChangeId ??= extractChangeIdToken(wt.branch || path.basename(wt.path));
      } else {
        const wtHead = git(wt.path, ["rev-parse", "HEAD"]).stdout.trim();
        const porcelain = git(wt.path, ["--no-optional-locks", "status", "--porcelain", "--untracked-files=all"]).stdout.trim();
        pool.set(resolved, {
          path: wt.path,
          resolvedPath: resolved,
          head: wtHead,
          branch: wt.branch,
          flag: porcelain ? "dirty" : "clean",
          explicit: false,
          linked: true,
          explicitChangeId: extractChangeIdToken(wt.branch || path.basename(wt.path)),
        });
      }
    }
  }

  const candidates = [...pool.values()];
  if (active.length === 0) {
    if (candidates.length > 0) {
      const first = candidates[0];
      drift = true;
      messages.push(`${project} worktree drift: Active Worktree present (${first.flag} ${first.head}) but briefs/now/ is empty`);
    }
  } else {
    const matchedPaths = new Set();
    const briefMatches = new Map();
    for (const item of active) {
      const changeId = item.data.change_id;
      const matches = candidates.filter((wt) => worktreeMatchesBrief(wt, changeId));
      briefMatches.set(changeId, matches);
      for (const wt of matches) matchedPaths.add(wt.resolvedPath);
    }

    const unmatchedBriefs = active.filter((item) => (briefMatches.get(item.data.change_id)?.length ?? 0) === 0);
    const unmatchedExplicit = candidates.filter((wt) => wt.explicit && !matchedPaths.has(wt.resolvedPath));
    if (unmatchedBriefs.length === 1 && unmatchedExplicit.length === 1) {
      const onlyBrief = unmatchedBriefs[0];
      const onlyWt = unmatchedExplicit[0];
      briefMatches.set(onlyBrief.data.change_id, [onlyWt]);
      matchedPaths.add(onlyWt.resolvedPath);
    }

    for (const item of active) {
      const changeId = item.data.change_id;
      const matches = briefMatches.get(changeId) ?? [];
      const chosen = selectWorktreeForBrief(item.data, matches);
      if (item.data.worktree_head) {
        if (chosen) {
          if (chosen.head !== item.data.worktree_head) {
            const relation = classifyCommitRelation(chosen.path, item.data.worktree_head, chosen.head);
            drift = true;
            messages.push(
              `${project} worktree drift (${relation}): ${changeId} actual ${chosen.flag} ${chosen.head} does not match briefs/now/ worktree_head ${item.data.worktree_head}`,
            );
          }
        } else if (head && item.data.worktree_head !== head && !hadUnavailableWorktree) {
          drift = true;
          messages.push(
            `${project} worktree drift (missing_worktree): ${changeId} declares worktree_head ${item.data.worktree_head} but no matching worktree found`,
          );
        }
      }
    }

    for (const orphan of candidates.filter((wt) => wt.linked && !matchedPaths.has(wt.resolvedPath))) {
      const label = orphan.branch || path.basename(orphan.path);
      drift = true;
      messages.push(`${project} worktree drift (orphan_worktree): linked worktree ${label} (${orphan.flag} ${orphan.head}) has no matching brief in briefs/now/`);
    }
  }

  if (!drift) {
    messages.push(`reconcile ok (${project} main ${head.slice(0, 8)}; active ${active.length}; issues ${show(issues)}; pulls ${show(pulls)})`);
  }
  return { drift, pending, messages };
}

export function discoverWorktrees(repoRoot) {
  const res = git(repoRoot, ["worktree", "list", "--porcelain"], { allowFailure: true });
  if (res.status !== 0) return [];
  const resolvedPrimary = path.resolve(repoRoot);
  const blocks = res.stdout.replace(/\r\n/g, "\n").trim().split(/\n\n+/).filter(Boolean);
  const entries = [];
  for (const block of blocks) {
    let wtPath = null;
    let head = null;
    let branch = null;
    let prunable = false;
    for (const line of block.split("\n")) {
      if (line.startsWith("worktree ")) wtPath = line.slice("worktree ".length).trim();
      else if (line.startsWith("HEAD ")) head = line.slice("HEAD ".length).trim();
      else if (line.startsWith("branch refs/heads/")) branch = line.slice("branch refs/heads/".length).trim();
      else if (line.startsWith("prunable")) prunable = true;
    }
    if (!wtPath) continue;
    entries.push({
      path: wtPath,
      head,
      branch,
      prunable,
      isPrimary: path.resolve(wtPath) === resolvedPrimary,
    });
  }
  return entries;
}

function worktreeMatchesBrief(wt, changeId) {
  if (!changeId) return false;
  if (wt.explicitChangeId === changeId) return true;
  if (wt.branch === `change/${changeId}` || wt.branch === `closure/${changeId}` || wt.branch === changeId) return true;
  if (wt.branch && wt.branch.endsWith(`/${changeId}`)) return true;
  const base = path.basename(wt.path);
  return base === changeId || base.endsWith(`--${changeId}`);
}

function selectWorktreeForBrief(data, matches) {
  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];
  if (data.worktree_head) {
    const exact = matches.find((wt) => wt.head === data.worktree_head);
    if (exact) return exact;
  }
  const stage = String(data.stage ?? "").toLowerCase();
  const preferClosure = stage.includes("closure") || stage.includes("finish") || stage.includes("archive");
  const preferredPrefix = preferClosure ? "closure/" : "change/";
  return matches.find((wt) => wt.branch?.startsWith(preferredPrefix)) ?? matches[0];
}

function extractChangeIdToken(text) {
  if (!text) return null;
  const matches = [...String(text).matchAll(/\b([a-z][a-z0-9]*(?:-[a-z0-9]+)*-([0-9a-hjkmnp-tv-z]{26}))\b/g)];
  for (const m of matches) {
    if (ulidPattern.test(m[2])) return m[1];
  }
  return null;
}

function findLocalWorktreeBindings(local, project, allowUnscopedFallback, allRepoProjects = []) {
  const lines = local.replace(/\r\n/g, "\n").split("\n").filter((line) => line.includes("Active Worktree"));
  const scoped = lines.filter((line) => line.includes(`\`${project}\``));
  let selected = scoped;
  if (selected.length === 0 && allowUnscopedFallback) {
    const otherProjects = allRepoProjects.filter((name) => name !== project);
    selected = lines.filter((line) => !otherProjects.some((other) => line.includes(`\`${other}\``)));
  }
  const bindings = [];
  for (const line of selected) {
    const wtPath = extractPath(line);
    if (!wtPath) continue;
    bindings.push({
      path: wtPath,
      changeId: extractChangeIdToken(line) ?? extractChangeIdToken(path.basename(wtPath)),
    });
  }
  return bindings;
}

const IGNORED_SCOPE_TOKENS = new Set([
  "win32",
  "darwin",
  "linux",
  "now",
  "next",
  "later",
  "parked",
  "shipped",
  "brief",
  "active",
  "frozen",
  "executing",
  "implementing",
  "observation",
  "true",
  "false",
  "null",
  "none",
  "json",
  "ok",
  "fail",
  "warn",
  "working",
  "ready",
  "blocked",
  "done",
  "tasks.md",
  "proposal.md",
  "design.md",
  "spec.md",
  "SKILL.md",
  "STATE.md",
  "SHIPPED.md",
  "corrections.md",
  "driver-handover.json",
  "supervisor-decision.json",
  "host.json",
  "receipt.json",
  "status.json",
  "result.json",
  "report.md",
  "request.md",
]);

const KNOWN_ROOT_FILES = new Set([
  "AGENTS.md",
  "README.md",
  "GLOSSARY.md",
  "package.json",
  "hot.md",
  "index.md",
  "log.md",
]);

export function overlapCheck(root, options = {}) {
  const project = requireProject(root, options.project, "overlap-check");
  const ids = (options.changeIds ?? []).map((id) => String(id).trim()).filter(Boolean);
  if (ids.length < 2) {
    throw new Error(
      'overlap-check requires at least 2 <change_id> arguments.\nHint: run "node scripts/wiki.mjs overlap-check --help" for usage.',
    );
  }
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) {
      throw new Error(`Duplicate change_id "${id}" passed to overlap-check.\nHint: pass 2 or more distinct brief IDs.`);
    }
    seen.add(id);
  }

  const repoContext = loadProjectRepoContext(root, project);
  const profileFile = projectFile(root, project, "PROJECT.md");
  const profile = existsSync(profileFile) ? projectPlaybook(readText(profileFile)) : { companions: [], missing: [] };
  if (profile.missing.length) throw new Error(`[project-playbook] Missing playbook entries for: ${profile.missing.join(", ")}`);
  const companions = new Set(profile.companions);
  const sharedCompanions = new Set();
  const shippedIds = new Set(readShippedBriefs(root, project).map((item) => item.data.change_id).filter(Boolean));
  const activeLaneById = new Map();
  for (const lane of lanes) {
    for (const item of readLaneBriefs(root, project, lane)) {
      if (item.data.change_id) activeLaneById.set(item.data.change_id, lane);
    }
  }

  const candidateSet = new Set(ids);
  const summaries = [];
  const conflicts = [];

  for (const changeId of ids) {
    const file = locateActiveBrief(root, project, changeId);
    const text = readText(file);
    const { data, body } = parseFrontmatter(text);
    const extracted = extractBriefScope(changeId, data, body, repoContext);
    summaries.push({
      changeId,
      lane: data.lane ?? path.basename(path.dirname(file)),
      paths: extracted.paths,
      exclusivePaths: extracted.paths.filter((p) => !companions.has(p)),
      companionPaths: extracted.paths.filter((p) => companions.has(p)),
      readonlyScope: extracted.readonlyScope,
      specs: extracted.specs,
      dependencies: extracted.dependencies,
    });

    if (extracted.paths.length === 0 && extracted.specs.length === 0 && !extracted.readonlyScope) {
      conflicts.push({
        type: "unknown_scope",
        briefs: [changeId],
        detail: `${changeId} declares no extractable scope paths or capability specs (fail-closed)`,
      });
    }
    if (extracted.paths.length && extracted.paths.every((p) => companions.has(p))) {
      conflicts.push({ type: "companion_only_scope", briefs: [changeId], detail: `${changeId} declares only parallel companions (fail-closed)` });
    }

    for (const dep of extracted.dependencies) {
      if (dep.target === changeId) continue;
      if (candidateSet.has(dep.target)) {
        conflicts.push({
          type: "mutual_dependency",
          briefs: [changeId, dep.target],
          detail: `${changeId} references parallel candidate ${dep.target} (${dep.source})`,
        });
      } else if (dep.explicit && !shippedIds.has(dep.target)) {
        const lane = activeLaneById.get(dep.target);
        conflicts.push({
          type: "unmet_prerequisite",
          briefs: [changeId, dep.target],
          detail: `${changeId} depends_on unshipped brief ${dep.target}${lane ? ` (in briefs/${lane}/)` : ""}`,
        });
      } else if (!dep.explicit && activeLaneById.has(dep.target)) {
        const lane = activeLaneById.get(dep.target);
        conflicts.push({
          type: "unmet_prerequisite",
          briefs: [changeId, dep.target],
          detail: `${changeId} references unshipped brief ${dep.target} in briefs/${lane}/ (${dep.source})`,
        });
      }
    }
  }

  for (let i = 0; i < summaries.length; i += 1) {
    for (let j = i + 1; j < summaries.length; j += 1) {
      const left = summaries[i];
      const right = summaries[j];
      const sharedSkills = new Set();
      for (const pathA of left.paths) {
        const skillA = extractSkillPackage(pathA);
        for (const pathB of right.paths) {
          if (pathA === pathB && companions.has(pathA)) {
            sharedCompanions.add(pathA);
            continue;
          }
          if (pathsOverlap(pathA, pathB)) {
            conflicts.push({
              type: "path_overlap",
              briefs: [left.changeId, right.changeId],
              leftPath: pathA,
              rightPath: pathB,
              detail: `${left.changeId} (${pathA}) overlaps ${right.changeId} (${pathB})`,
            });
          } else if (skillA && skillA === extractSkillPackage(pathB) && !sharedSkills.has(skillA)) {
            sharedSkills.add(skillA);
            conflicts.push({
              type: "skill_overlap",
              briefs: [left.changeId, right.changeId],
              skill: skillA,
              detail: `${left.changeId} and ${right.changeId} both modify skill package "${skillA}" (version/manifest collision)`,
            });
          }
        }
      }
      for (const specA of left.specs) {
        if (right.specs.includes(specA)) {
          conflicts.push({
            type: "spec_overlap",
            briefs: [left.changeId, right.changeId],
            spec: specA,
            detail: `${left.changeId} and ${right.changeId} both modify capability spec "${specA}"`,
          });
        }
      }
    }
  }

  return {
    ok: conflicts.length === 0,
    project,
    briefs: summaries,
    conflicts,
    sharedCompanions: [...sharedCompanions].sort(),
  };
}

function renderOverlapCheck(result) {
  const lines = [];
  if (result.ok) {
    const names = result.briefs.map((b) => b.changeId).join(", ");
    if (result.sharedCompanions.length) {
      lines.push(`overlap-check ok (with parallel_companions: ${result.sharedCompanions.join(", ")} — apply projects/${result.project}/PROJECT.md ## Parallelism & Conflict Playbook on rebase)`);
    } else {
      lines.push(`overlap-check ok (${result.project}: ${result.briefs.length} briefs disjoint — ${names})`);
    }
  } else {
    lines.push(`overlap-check conflict (${result.project}: ${result.conflicts.length} conflict(s) across ${result.briefs.length} briefs)`);
  }
  for (const brief of result.briefs) {
    const pathText = brief.paths.length > 0 ? brief.paths.join(", ") : "(none)";
    const specText = brief.specs.length > 0 ? ` | specs: ${brief.specs.join(", ")}` : "";
    lines.push(`  - ${brief.changeId} [${brief.lane}]: paths: ${pathText}${specText}`);
  }
  for (const conflict of result.conflicts) {
    lines.push(`  ! [${conflict.type}] ${conflict.detail}`);
  }
  return lines.join("\n");
}

function loadProjectRepoContext(root, project) {
  const projFile = projectFile(root, project, "PROJECT.md");
  const projData = existsSync(projFile) ? parseFrontmatter(readText(projFile)).data : {};
  const repoProjects = projectNames(root).filter((name) => {
    const f = projectFile(root, name, "PROJECT.md");
    return existsSync(f) && parseFrontmatter(readText(f)).data.repo;
  });

  let repoRoot = null;
  if (projData.repo) {
    const localFile = path.join(root, "_meta", "local.md");
    if (existsSync(localFile)) {
      const local = readText(localFile);
      repoRoot = findLocalBinding(local, "Target Repository", project, repoProjects.length === 1 ? "$REPO_ROOT" : null);
    }
  } else if (project === "wiki") {
    repoRoot = root;
  }

  if (!repoRoot || !existsSync(repoRoot) || git(repoRoot, ["rev-parse", "--git-dir"], { allowFailure: true }).status !== 0) {
    return { project, hasExternalRepo: Boolean(projData.repo), repoRoot: null, repoFiles: null, filesByBasename: new Map(), skillDirs: new Map(), topDirs: new Set(), worktrees: [] };
  }

  const ls = git(repoRoot, ["ls-files", "-z"], { allowFailure: true });
  const files = ls.status === 0 ? ls.stdout.split("\0").filter(Boolean) : [];
  const repoFiles = new Set(files);
  const filesByBasename = new Map();
  const skillDirs = new Map();
  const topDirs = new Set();

  for (const rel of files) {
    const top = rel.split("/")[0];
    if (top && rel.includes("/")) topDirs.add(top);
    const base = path.posix.basename(rel);
    if (!filesByBasename.has(base)) filesByBasename.set(base, []);
    filesByBasename.get(base).push(rel);
    const skillMatch = rel.match(/^(skills\/[^/]+\/([^/]+))\//);
    if (skillMatch) skillDirs.set(skillMatch[2], skillMatch[1]);
  }

  return {
    project,
    hasExternalRepo: Boolean(projData.repo),
    repoRoot,
    repoFiles,
    filesByBasename,
    skillDirs,
    topDirs,
    worktrees: discoverWorktrees(repoRoot),
  };
}

function extractBriefScope(changeId, data, body, repoContext) {
  const pathSet = new Set();
  const specSet = new Set();

  if (data.scope_specs) {
    for (const raw of String(data.scope_specs).split(",")) {
      const clean = raw.trim();
      if (clean) specSet.add(clean);
    }
  }

  const openspec = readOpenSpecChangeScope(changeId, repoContext);
  for (const p of openspec.paths) pathSet.add(p);
  for (const s of openspec.specs) specSet.add(s);

  const readonlyScope = /^none$/i.test(String(data.scope_paths ?? "").trim()) && pathSet.size === 0 && specSet.size === 0;
  if (data.scope_paths && !readonlyScope) {
    for (const raw of String(data.scope_paths).split(",")) {
      if (/^none$/i.test(raw.trim())) continue;
      const norm = normalizeScopePath(raw);
      if (norm) pathSet.add(norm);
    }
  } else if (!data.scope_paths && openspec.paths.length === 0) {
    const scopeSection = extractMarkdownSection(body, "Scope");
    for (const span of extractBacktickSpans(scopeSection)) {
      for (const resolved of resolveScopeToken(span, repoContext)) {
        pathSet.add(resolved);
      }
      for (const cap of extractSpecNamesFromText(span)) {
        specSet.add(cap);
      }
    }
  }

  for (const cap of extractSpecNamesFromText(extractMarkdownSection(body, "Scope"))) {
    specSet.add(cap);
  }

  const dependencies = extractBriefDependencies(data, body);
  return {
    paths: collapseRedundantPaths([...pathSet]),
    specs: [...specSet].sort(),
    dependencies,
    readonlyScope: readonlyScope && pathSet.size === 0 && specSet.size === 0,
  };
}

function readOpenSpecChangeScope(changeId, repoContext) {
  if (!repoContext.repoRoot) return { paths: [], specs: [] };
  const rootsToCheck = [];
  for (const wt of repoContext.worktrees) {
    if (worktreeMatchesBrief(wt, changeId) && existsSync(wt.path)) {
      rootsToCheck.push(wt.path);
    }
  }
  rootsToCheck.push(repoContext.repoRoot);

  for (const candidateRoot of rootsToCheck) {
    const changeDir = path.join(candidateRoot, "openspec", "changes", changeId);
    if (!existsSync(changeDir)) continue;
    const paths = [];
    const specs = [];
    const proposalFile = path.join(changeDir, "proposal.md");
    if (existsSync(proposalFile)) {
      const proposalText = readText(proposalFile);
      const contractMatch = proposalText.match(/```openspec-goal-contract\s*\n([\s\S]*?)\n```/);
      if (contractMatch) {
        try {
          const parsed = JSON.parse(contractMatch[1]);
          if (Array.isArray(parsed.scope)) {
            for (const item of parsed.scope) {
              const norm = normalizeScopePath(item);
              if (norm) paths.push(norm);
            }
          }
        } catch {
          // Ignore malformed draft Goal Contract JSON during read-only inspection.
        }
      }
    }
    const specsDir = path.join(changeDir, "specs");
    if (existsSync(specsDir)) {
      for (const entry of readdirSync(specsDir, { withFileTypes: true })) {
        if (entry.isDirectory() && !entry.name.startsWith(".")) specs.push(entry.name);
      }
    }
    return { paths, specs };
  }
  return { paths: [], specs: [] };
}

function extractMarkdownSection(body, headingName) {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const startRe = new RegExp(`^##\\s+${headingName}\\b`, "i");
  let active = false;
  let fenced = false;
  const collected = [];
  for (const line of lines) {
    if (/^(```|~~~)/.test(line.trim())) {
      fenced = !fenced;
      if (active) collected.push(line);
      continue;
    }
    if (!fenced && /^##\s+/.test(line)) {
      if (active) break;
      if (startRe.test(line)) active = true;
      continue;
    }
    if (active) collected.push(line);
  }
  return collected.join("\n");
}

function extractBacktickSpans(text) {
  const spans = [];
  let fenced = false;
  for (const line of text.split("\n")) {
    if (/^(```|~~~)/.test(line.trim())) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    for (const match of line.matchAll(/`([^`\n]+)`/g)) {
      spans.push(match[1].trim());
    }
  }
  return spans;
}

function resolveScopeToken(rawSpan, repoContext) {
  if (!rawSpan) return [];
  let candidate = rawSpan.trim();
  if (/\s/.test(candidate)) {
    const parts = candidate.split(/\s+/);
    if (parts[0] === "node" && parts[1]) {
      candidate = parts[1];
    } else if (/\.(?:mjs|cjs|js|ts|py|sh)$/.test(parts[0]) && /^[a-z0-9-]+$/i.test(parts[1] ?? "")) {
      candidate = parts[0];
    } else {
      return [];
    }
  }

  const hadTrailingSlash = /[/\\]$/.test(candidate.trim());
  const norm = normalizeScopePath(candidate);
  if (!norm) return [];
  if (IGNORED_SCOPE_TOKENS.has(norm) || IGNORED_SCOPE_TOKENS.has(path.posix.basename(norm))) return [];
  if (/(?:^|\/)(?:YYYY-MM(?:-DD)?|X\.Y\.Z)(?:\/|$)/.test(norm)) return [];

  if (norm.includes("/")) {
    const top = norm.split("/")[0];
    if (
      repoContext.hasExternalRepo &&
      repoContext.repoFiles &&
      (top === "briefs" || top === "logs") &&
      !repoContext.topDirs.has(top)
    ) {
      return [];
    }
    return [norm];
  }

  if (hadTrailingSlash) {
    if (!repoContext.repoFiles || repoContext.topDirs.has(norm)) return [norm];
    return [];
  }

  if (KNOWN_ROOT_FILES.has(norm)) {
    if (!repoContext.repoFiles || repoContext.repoFiles.has(norm)) return [norm];
    return [];
  }

  if (repoContext.skillDirs.has(norm)) {
    return [repoContext.skillDirs.get(norm)];
  }

  if (repoContext.filesByBasename.has(norm)) {
    return repoContext.filesByBasename.get(norm);
  }

  if (!repoContext.repoFiles && /\.(?:mjs|cjs|js|ts|tsx|jsx|py|sh|rs|go)$/.test(norm)) {
    return [norm];
  }

  return [];
}

function normalizeScopePath(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().replace(/\\/g, "/");
  if (!trimmed) return null;
  if (/[\s<>"{}*?:=|]/.test(trimmed)) return null;
  if (/^(?:[-$~%/]|[A-Za-z]:)/.test(trimmed)) return null;
  const stripped = trimmed.replace(/^(?:\.\/)+/, "").replace(/\/+$/, "");
  if (!stripped || stripped === "." || stripped === ".." || stripped.startsWith("../") || stripped.includes("/../")) {
    return stripped === "." ? "." : null;
  }
  if (!/^[A-Za-z0-9._][A-Za-z0-9._/-]*$/.test(stripped)) return null;
  if (/^\d+(?:\.\d+)*$/.test(stripped)) return null;
  return stripped;
}

function extractSpecNamesFromText(text) {
  const specs = new Set();
  if (!text) return specs;
  for (const m of text.matchAll(/\bopenspec\/specs\/([a-z0-9][a-z0-9-]*)(?:\/spec\.md|\b)/g)) {
    specs.add(m[1]);
  }
  return specs;
}

function extractBriefDependencies(data, body) {
  const deps = [];
  const seen = new Set();
  if (data.depends_on) {
    for (const raw of String(data.depends_on).split(/[\s,]+/)) {
      const target = raw.trim();
      if (!target || seen.has(`explicit:${target}`)) continue;
      seen.add(`explicit:${target}`);
      deps.push({ target, explicit: true, source: "frontmatter depends_on" });
    }
  }

  const lines = body.replace(/\r\n/g, "\n").split("\n");
  let currentHeading = "";
  let fenced = false;
  for (const line of lines) {
    if (/^(```|~~~)/.test(line.trim())) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    const hMatch = line.match(/^##\s+(.+?)\s*#*$/);
    if (hMatch) {
      currentHeading = hMatch[1].trim().toLowerCase();
      continue;
    }
    if (!/\bdependenc(?:y|ies)\b|\bprerequisite/i.test(currentHeading)) continue;
    for (const match of line.matchAll(/\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g)) {
      const rawTarget = path.posix.basename(match[1].trim(), ".md");
      const id = extractChangeIdToken(rawTarget);
      if (!id || seen.has(`explicit:${id}`) || seen.has(`body:${id}`)) continue;
      seen.add(`body:${id}`);
      deps.push({ target: id, explicit: false, source: `section "${currentHeading || "body"}"` });
    }
  }
  return deps;
}

function collapseRedundantPaths(paths) {
  const sorted = [...new Set(paths)].sort((a, b) => a.length - b.length || a.localeCompare(b));
  const kept = [];
  for (const candidate of sorted) {
    if (kept.some((parent) => candidate === parent || parent === "." || candidate.startsWith(`${parent}/`))) {
      continue;
    }
    kept.push(candidate);
  }
  return kept.sort();
}

export function pathsOverlap(left, right) {
  if (left === "." || right === ".") return true;
  return left === right || left.startsWith(`${right}/`) || right.startsWith(`${left}/`);
}

function extractSkillPackage(relPath) {
  const m = relPath.match(/^(skills\/[^/]+\/[^/]+)(?:\/|$)/);
  return m ? m[1] : null;
}

function findLocalBinding(local, label, project, fallbackMarker) {
  if (local.replace(/\r\n/g, "\n").startsWith("---\nprojects: ")) {
    if (label !== "Target Repository") return null;
    return readBindings(local).find((entry) => entry.project_key === project)?.repository_root ?? null;
  }
  const lines = local.replace(/\r\n/g, "\n").split("\n").filter((line) => line.includes(label));
  const projectLine = lines.find((line) => line.includes(`\`${project}\``));
  if (projectLine) return extractPath(projectLine);
  if (fallbackMarker === null) return null;
  const fallbackLine = fallbackMarker ? lines.find((line) => line.includes(`\`${fallbackMarker}\``)) : lines[0];
  return fallbackLine ? extractPath(fallbackLine) : null;
}

export function extractPath(line, homedir = os.homedir()) {
  const match =
    line.match(/:\*\*\s+`([^`]+)`/) ??
    line.match(/`((?:\/|~[/\\]|[A-Za-z]:[/\\]|\\\\[^\\/`]+\\[^\\/`]+)[^`]*)`/);
  if (!match) return null;
  const raw = match[1];
  if (raw.startsWith("~/") || raw.startsWith("~\\")) {
    return path.join(homedir, raw.slice(2));
  }
  return raw;
}

function classifyCommitRelation(cwd, expectedHead, actualHead) {
  if (!expectedHead || !/^[0-9a-f]{7,40}$/i.test(String(expectedHead))) return "not_ancestor";
  const expected = String(expectedHead);
  const aheadCheck = git(cwd, ["merge-base", "--is-ancestor", expected, actualHead], { allowFailure: true });
  if (aheadCheck.status === 0) {
    const count = git(cwd, ["rev-list", "--count", `${expected}..${actualHead}`], { allowFailure: true }).stdout.trim();
    return `ahead ${count || "?"}`;
  }
  const behindCheck = git(cwd, ["merge-base", "--is-ancestor", actualHead, expected], { allowFailure: true });
  if (behindCheck.status === 0) {
    const count = git(cwd, ["rev-list", "--count", `${actualHead}..${expected}`], { allowFailure: true }).stdout.trim();
    return `behind ${count || "?"}`;
  }
  return "not_ancestor";
}

function ghNumbers(repo, kind) {
  const result = spawnSync("gh", [kind, "list", "--repo", repo, "--state", "open", "--json", "number"], { encoding: "utf8" });
  if (result.status !== 0) throw new Error((result.stderr || `gh ${kind} list failed`).trim());
  const rows = JSON.parse(result.stdout || "[]");
  return new Set(rows.map((row) => row.number));
}

function idSet(value) {
  if (value == null) return new Set();
  const text = String(value).trim();
  if (!text || text === "none" || text === "null") return new Set();
  return new Set(
    text
      .split(/[\s,]+/)
      .map((part) => Number(part.replace(/[^\d]/g, "")))
      .filter((num) => Number.isInteger(num) && num > 0),
  );
}

function sameSet(left, right) {
  if (left.size !== right.size) return false;
  for (const value of left) if (!right.has(value)) return false;
  return true;
}

function show(values) {
  return values.size ? [...values].sort((a, b) => a - b).join(",") : "none";
}

function briefTemplate(project, changeId, slug, title, lane) {
  return [
    "---",
    `title: Change Brief — ${title}`,
    "type: brief",
    `project: ${project}`,
    `slug: ${slug}`,
    `change_id: ${changeId}`,
    "github_issue: null",
    `lane: ${lane}`,
    "status: brief",
    `updated: ${todayUtc()}`,
    "---",
    "",
    `# Change Brief: ${title}`,
    "",
    "## Goal",
    "",
    "## Scope",
    "",
    "## Hard Invariants",
    "",
    "## Non-Goals",
    "",
    "## Done Looks Like",
    "",
  ].join("\n");
}

function activeBriefPath(root, project, lane, changeId) {
  return safeVaultPath(root, `projects/${project}/briefs/${lane}/${changeId}.md`);
}

function shippedBriefPath(root, project, yearMonth, changeId) {
  return safeVaultPath(root, `projects/${project}/briefs/shipped/${yearMonth}/${changeId}.md`);
}

function locateActiveBrief(root, project, changeId) {
  const matches = lanes
    .map((lane) => activeBriefPath(root, project, lane, changeId))
    .filter((file) => existsSync(file));
  if (matches.length === 0) {
    throw new Error(`Missing active brief ${changeId}.\nHint: run "node scripts/wiki.mjs view --project ${project}" to list active briefs.`);
  }
  if (matches.length > 1) throw new Error(`Duplicate active brief ${changeId}`);
  return matches[0];
}

function projectFile(root, project, name) {
  return safeVaultPath(root, `projects/${project}/${name}`);
}

function requireProject(root, project, command) {
  const available = projectNames(root);
  if (!project || !available.includes(project)) {
    const list = available.length > 0 ? available.join(", ") : "(none)";
    throw new Error(
      `Unknown project ${project ?? "(missing)"}.\nHint: available projects: ${list}. Run "node scripts/wiki.mjs ${command} --help" for usage.`,
    );
  }
  return project;
}

function requireLane(lane, command) {
  if (!lanes.includes(lane)) {
    throw new Error(`lane must be now, next, later, or parked.\nHint: run "node scripts/wiki.mjs ${command} --help" for usage.`);
  }
  return lane;
}

function requireChangeId(changeId, command) {
  if (!changeId || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*-[0-9a-hjkmnp-tv-z]{26}$/.test(changeId)) {
    throw new Error(`Invalid --change-id.\nHint: run "node scripts/wiki.mjs ${command} --help" for usage.`);
  }
  return changeId;
}

function requireSingleLine(value, label, command) {
  if (!value || /[\]|\n\r]/.test(value)) {
    throw new Error(`${label} must be a single line without ] or |.\nHint: run "node scripts/wiki.mjs ${command} --help" for usage.`);
  }
  return value;
}

function requireDate(value) {
  if (!datePattern.test(value)) throw new Error("date must be YYYY-MM-DD");
  return value;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
