#!/usr/bin/env node
import { inspectPlanning, validSpecKey, readLaneBriefs } from "./wiki-briefs.mjs";
import { existsSync, lstatSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { spawnSync } from "node:child_process";
import {
  checkAdapters, checkLogs, checkHot, checkOrphans, extractHeadings, matchesHeading, fail, warn,
} from "./wiki-runtime.mjs";
import { inspectRelationshipHealth, resolveStore, storeSettings } from "./scaffold-paths.mjs";
import { boundRepositoryState, inspectVaultBaseline, readBindings } from "./scaffold.mjs";
import { findLocalBinding, findLocalWorktreeBindings, localWikiBindings, projectFile } from "./wiki.mjs";
import { lintNextBriefs } from "./wiki-overlap.mjs";
import { supervisorReadiness } from "./wiki-env-probe.mjs";
import { checkOwnerEdits, claimProjectConfigured, claimProjection } from "./wiki-claims.mjs";
import { validChangeId } from "./lib.mjs";
import {
  admissionRoots, admissionTuple, boundSnapshot, decisionAuth, intakeSignal, legacyAbsence, outcome,
  recordState, verifyRetainedDecision,
} from "./wiki-contribution-intake.mjs";
import { isIntakeBriefSlug } from "./wiki-issue-intake.mjs";
import {
  datePattern,
  git,
  issueBodyHashPattern,
  lanes, mergeTarget, validateContribution,
  markdownOutsideCode,
  parseFrontmatter,
  parseTrustedApprovers,
  projectPlaybook,
  projectNames,
  projectRepository,
  readText,
  resumeLine,
  safeVaultPath,
  scannedFiles,
  slugPattern,
  todayUtc,
  ulidPattern,
  vaultRoot,
  wikiSubcommands,
  yearMonthPattern,
} from "./lib.mjs";
export {
  REQUIRED_ADAPTER_CAPABILITIES, checkAdapters, checkLogs, checkHot, checkOrphans, extractHeadings,
  matchesHeading, fail, warn,
} from "./wiki-runtime.mjs";

export const MAX_MARKDOWN_BYTES = 1024 * 1024;
export const DEFAULT_STALE_DAYS = 14;
const hygieneRules = [
  { rule: "home-path", re: /(?<![A-Za-z0-9._-])\/home\/[A-Za-z0-9._-]+/g },
  { rule: "mount-path", re: /(?<![A-Za-z0-9._-])\/mnt\/[a-z]\//g },
  { rule: "users-path", re: /(?<![A-Za-z0-9._-]|[A-Za-z]:)\/Users\/[A-Za-z0-9._-]+/g },
  { rule: "win-users-path", re: /\b[A-Za-z]:[\\/]Users[\\/][A-Za-z0-9][A-Za-z0-9._-]*/g },
  { rule: "appdata-path", re: /(?:^|[\\/])AppData[\\/](?:Local|LocalLow|Roaming)(?:[\\/]|$)/gim },
  { rule: "onedrive-path", re: /OneDrive[\\/]/g },
  { rule: "ipv4", re: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g },
  { rule: "secret", re: /(?:sk-|ghp_|github_pat_|AKIA|xox[baprs]-|AIza)[A-Za-z0-9_-]{8,}/g },
];
const genericWindowsHome = /(?:^|[\s"'\x60(=])(?:%USERPROFILE%|\$env:USERPROFILE|\$\{(?:env:)?USERPROFILE\}|\$USERPROFILE|%HOMEDRIVE%%HOMEPATH%|[a-z]:[\\/]Users[\\/](?:%USERNAME%|\$env:USERNAME|\$\{env:USERNAME\}))$/i;

const textExtensions = new Set([
  ".toml", ".ini", ".conf", ".jsonc", ".env",
  ".md", ".mjs", ".js", ".yml", ".yaml", ".json", ".txt", ".sh", ".gitignore",
]);

// Git grep selects candidate filenames with portable ERE. Inspect the actual
// index bytes separately so working edits cannot hide a staged leak.
const memoryPatterns = [
  "HINDSIGHT_API_KEY[\"' \t]*[:=][ \"'\t]*[^<${ \"'[:space:]]",
  "https?://[^ \"'<>[:space:]]+/mcp([^a-zA-Z0-9_~-]|$)",
  "hindsight[_-]?((api|base)[_-]?)?(url|origin|endpoint)[\"' \t]*[:=][ \"'\t]*https?://",
  "(authorization[\"' \t]*[:=][ \"'\t]*(bearer|basic)[ \t]+|x-(hindsight-)?api-key[\"' \t]*[:=][ \"'\t]*)[a-z0-9._~+/-]{12,}",
];
const memoryLeak = new RegExp(memoryPatterns.join("|").replaceAll("[:space:]", "\\s"), "i");
const loopbackExample = /(?<![^\s"'`(\[=])https?:\/\/(?:localhost|127\.0\.0\.1)(?::[0-9]+)?\/mcp\/(?=<[^<>\r\n]+>\/?(?:[\s"'`)\]]|$))/gi;

function hasMemoryLeak(text) {
  return memoryLeak.test(text.replace(loopbackExample, ""));
}

function stagedMemoryLeaks(root) {
  const result = git(root, ["grep", "--cached", "-ilzE", ...memoryPatterns.flatMap(pattern => ["-e", pattern]), "--"],
    { allowFailure: true });
  if (result.status !== 0 && result.status !== 1) throw new Error("Cannot verify staged memory hygiene");
  const leaks = new Set();
  for (const file of result.stdout.split("\0").filter(Boolean)) {
    const blob = git(root, ["cat-file", "blob", ":0:" + file], { allowFailure: true, maxBuffer: 16 * MAX_MARKDOWN_BYTES });
    if (blob.status !== 0 || hasMemoryLeak(blob.stdout)) leaks.add(file);
  }
  return leaks;
}

const checkHelp = `Usage:
  node scripts/wiki-check.mjs [--root <dir>] [--strict] [--help]

Options:
  --root <dir>  Vault root directory (default: repository root)
  --strict      Treat warnings as failures (exit code 1)
  -h, --help    Show this help message
`;

export function checkVault(root, options = {}) {
  const staleDays = options.staleDays ?? DEFAULT_STALE_DAYS;
  const today = options.today ?? todayUtc();
  const findings = [];
  const { files, indexedSymlinks } = scannedFiles(root);
  const memoryFiles = stagedMemoryLeaks(root);
  if (files.includes("_meta/local.md")) {
    findings.push(fail("_meta/local.md", 1, "tracked-local", "Machine-local bindings must stay gitignored"));
  }
  for (const file of files) {
    if (/(^|\/)\.agents\/plugins\/local-memory(\/|$)/i.test(file)) memoryFiles.add(file);
    if (file === ".obsidian" || file.startsWith(".obsidian/")) {
      findings.push(fail(file, 1, "tracked-obsidian", "Personal Obsidian state must stay gitignored"));
    }
  }

  const markdown = new Map();
  const invalidHeaders = new Map();
  for (const file of files) {
    if (indexedSymlinks.has(file)) {
      findings.push(fail(file, 1, "unsafe-path", "Git index contains a symbolic link"));
      continue;
    }
    if (path.sep === "/" && file.includes("\\")) {
      findings.push(fail(file, 1, "unsupported-filename", "Tracked filenames containing backslashes cannot be safely inspected"));
      continue;
    }
    let absolute;
    try {
      absolute = safeVaultPath(root, file);
    } catch (error) {
      if (error.code !== "WIKI_SYMLINK") throw error;
      findings.push(fail(file, 1, "unsafe-path", error.message));
      continue;
    }
    if (!existsSync(absolute)) continue;
    const stat = statSync(absolute);
    if (!stat.isFile()) continue;
    if (!isText(file)) continue;
    if (file.endsWith(".md") && stat.size > MAX_MARKDOWN_BYTES) {
      findings.push(
        fail(
          file,
          1,
          "markdown-size",
          `Markdown file is ${stat.size} bytes; exceeds ${MAX_MARKDOWN_BYTES}-byte crash guard`,
        ),
      );
      continue;
    }
    const bytes = readFileSync(absolute);
    const text = bytes.toString("utf8");
    if (file.endsWith(".md") && /^\uFEFF?---[ \t]*(?:\r?\n|$)/.test(text)) {
      try {
        parseFrontmatter(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      } catch (error) {
        invalidHeaders.set(file, error.message);
      }
    }
    if (hasMemoryLeak(text)) memoryFiles.add(file);
    if (text.includes("\0")) continue;
    scanHygiene(file, text, findings);
    if (file.endsWith(".md")) markdown.set(file, text);
  }

  for (const file of memoryFiles) {
    findings.push(fail(file, 1, "hindsight", "Keep memory configuration and credentials private (content redacted)"));
  }
  const headingsByFile = new Map();
  for (const [file, text] of markdown) {
    headingsByFile.set(file, extractHeadings(text));
  }

  const incomingLinks = new Map();
  for (const [file, text] of markdown) {
    scanWikilinks(root, file, text, files, headingsByFile, incomingLinks, findings);
    scanMarkdownLinks(root, file, text, files, headingsByFile, incomingLinks, findings);
    scanCliSubcommands(file, text, findings);
    checkSupersededBy(root, file, text, files, incomingLinks, findings);
  }

  let projects = [];
  try {
    if (!indexedSymlinks.has("projects")) {
      projects = projectNames(root, (name) => {
        findings.push(fail(`projects/${name}`, 1, "invalid-project-key", "Invalid project directory name"));
      });
    }
  } catch (error) {
    if (error.code !== "WIKI_SYMLINK" && error.code !== "ENOTDIR") throw error;
    if (!findings.some((item) => item.file === "projects" && item.rule === "unsafe-path")) {
      findings.push(fail("projects", 1, "unsafe-path", "Expected a real projects directory"));
    }
  }
  for (const project of projects) {
    checkProject(root, options, project, markdown, today, staleDays, findings);
    try {
      const prefix = `projects/${project}/briefs/`;
      const candidates = files.filter((file) => file.startsWith(prefix) && !indexedSymlinks.has(file))
        .map((file) => [file, markdown.get(file)]);
      for (const { file, detail } of checkOwnerEdits(root, project, candidates, options.claimFixture, options.owner)) {
        findings.push(fail(file, 1, "claim-owner", detail));
      }
    } catch (error) {
      findings.push(fail(`projects/${project}/PROJECT.md`, 1, "claim-owner", error.message));
    }
  }
  checkAdapters(markdown, findings);
  checkLogs(markdown, findings);
  checkHot(markdown.get("hot.md"), findings);
  checkOrphans(markdown, incomingLinks, findings);
  // Project, brief and log checks can already have reported the same header.
  for (const item of findings) {
    if (item.rule === "frontmatter") invalidHeaders.delete(item.file);
  }
  for (const [file, reason] of invalidHeaders) findings.push(fail(file, 1, "frontmatter", reason));
  // Link and metadata diagnostics may quote the offending value too.
  for (const item of findings) {
    if (item.rule !== "hindsight" && (memoryFiles.has(item.file) || hasMemoryLeak(item.message))) {
      item.message = "Content redacted due to memory hygiene findings";
    }
  }
  return findings;
}

function claimProjects(root) {
  const names = new Set(projectNames(root));
  const collect = listing => {
    for (const file of listing.split("\0")) {
      const name = /^projects\/([^/]+)\/PROJECT\.md$/.exec(file)?.[1];
      if (name && slugPattern.test(name)) names.add(name);
    }
  };
  collect(git(root, ["ls-files", "-z", "--", "projects/*/PROJECT.md"]).stdout);
  // An unborn vault can already have a staged roster.
  const head = git(root, ["rev-parse", "--verify", "--quiet", "HEAD"], { allowFailure: true });
  if (head.status === 0) {
    collect(git(root, ["ls-tree", "-r", "-z", "--name-only", "HEAD", "--", "projects"]).stdout);
  } else if (head.status !== 1) {
    throw new Error("Cannot inspect HEAD for claim rosters");
  }
  return [...names];
}

export function doctor(root, options = {}) {
  const platform = options.platform ?? process.platform;
  const checks = [];
  if (claimProjectConfigured(root, claimProjects(root))) {
    const protection = claimProjection(root, null, [], options);
    checks.push({
      name: "claim-protection", status: protection.protection === "verified" ? "ok" : "warn",
      message: protection.protection === "verified" ? `Verified claims ledger ${protection.head}` :
        protection.result + " - " + protection.detail,
    });
  }
  const baseline = inspectVaultBaseline(root);
  const describe = (record) => record ? `${record.skill_version} ${record.baseline_revision}` : "unknown";
  checks.push({
    name: "baseline",
    status: baseline.conflicts.length ? "fail" : baseline.status === "recorded" ? "ok" : "warn",
    message: `Recorded ${describe(baseline.recorded)}; installed ${describe(baseline.installed)}. ${[...baseline.conflicts, baseline.guidance].join(" ")}`,
  });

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
      message: `core.hooksPath is ${hooksPath || "unset"}. Inspect and confirm a local config change in the selected vault.`,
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
  const local = localWikiBindings(root);
  addGitIdentityChecks(root, "vault", checks);
  const repoProjects = projectNames(root).filter((name) => {
    const file = projectFile(root, name, "PROJECT.md");
    return existsSync(file) && projectRepository(parseFrontmatter(readText(file)).data, name);
  });
  if (!local) {
    checks.push({ name: "local", status: "warn", message: "_meta/local.md not present (machine-local bindings optional)" });
  } else {
    let bindings;
    try { bindings = readBindings(local); }
    catch (error) {
      if (!error.invalidProject) throw error;
      checks.push({ name: `local:${error.invalidProject}:repo`, status: "fail",
        message: "Target Repository cannot be verified (invalid binding)" });
      return { ok: false, checks, baseline, invalidProject: error.invalidProject };
    }
    if (repoProjects.length === 0) {
      checks.push({ name: "local", status: "ok", message: "_meta/local.md present (no repo-backed projects)" });
    }
    for (const project of repoProjects) {
      const profile = parseFrontmatter(readText(projectFile(root, project, "PROJECT.md"))).data;
      const repo = projectRepository(profile, project);
      const repoRoot = findLocalBinding(local, "Target Repository", project, repoProjects.length === 1 ? "$REPO_ROOT" : null, repo);
      const worktrees = findLocalWorktreeBindings(local, project, repoProjects.length === 1, repoProjects);
      const state = repoRoot ? boundRepositoryState(repoRoot, repo, bindings.find((entry) => entry.project_key === project)?.repository_host ?? "github.com") :
        "unconfigured in _meta/local.md";
      if (state !== "verified") {
        checks.push({
          name: `local:${project}:repo`,
          status: "fail",
          message: `Target Repository cannot be verified (${state})`,
        });
      } else {
        checks.push({ name: `local:${project}:repo`, status: "ok", message: "Target Repository is a valid git checkout" });
        try {
          const binding = bindings.find(entry => entry.project_key === project);
          const store = resolveStore(root, profile, binding, options.listStores);
          checks.push({ name: "local:" + project + ":openspec",
            ...supervisorReadiness(repoRoot, { ...options, activeWorktrees: worktrees.map(item => item.path) },
              store.openspecStoreRoot) });
          if (options.relationships !== false) {
            const { lifecycle, findings } = inspectPlanning(store.openspecStoreRoot ?? binding.repository_root, profile, binding);
            checks.push({ name: "local:" + project + ":lifecycle", lifecycle,
              status: lifecycle.issues.length ? "warn" : "ok", message: lifecycle.issues.join(", ") || lifecycle.status });
            for (const message of findings.slice(lifecycle.issues.length)) {
              checks.push({ name: "local:" + project + ":planning", status: "warn", message });
            }
            for (const { code, message } of inspectRelationshipHealth(root, binding, store, options.listStores)) {
              checks.push({ name: "local:" + project + ":" + code, status: "warn", message });
            }
          }
          if (store.externalStore) checks.push({ name: `local:${project}:reciprocal`, status: "ok", message: "not-applicable (external-store)" });
          else checks.push({ name: `local:${project}:reciprocal`, status: "warn", message: "Reciprocal private pointer requires separate verification before routing" });
        } catch (error) {
          checks.push({ name: `local:${project}:store`, status: "fail", message: error.message });
        }
        addGitIdentityChecks(repoRoot, project, checks);
        const manifest = safeVaultPath(repoRoot, "package.json");
        if (existsSync(manifest)) {
          try {
            const pkg = JSON.parse(readText(manifest));
            const hasDependencies = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"].some((key) => Object.keys(pkg[key] ?? {}).length);
            if (hasDependencies && !lstatSync(safeVaultPath(repoRoot, "node_modules"), { throwIfNoEntry: false })?.isDirectory()) {
              checks.push({ name: `local:${project}:dependencies`, status: "warn", message: "Declared dependencies have no node_modules directory" });
            }
          } catch (error) {
            checks.push({ name: `local:${project}:dependencies`, status: "warn", message: `Dependency readiness unavailable (${error.code ?? error.message})` });
          }
        }
      }
      const waiting = new Set(readLaneBriefs(root, project, "contributed", { includeInvalid: true })
        .map(item => item.data.change_id).filter(Boolean));
      worktrees.forEach((binding, index) => {
        if (waiting.has(binding.changeId)) return;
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

  if (options.readinessLint) {
    for (const project of projectNames(root)) {
      try {
        for (const message of lintNextBriefs(root, project, options)) checks.push({ name: `readiness:${project}`, status: "warn", message });
      } catch (error) {
        checks.push({ name: `readiness:${project}`, status: "warn", message: error.message });
      }
    }
  }

  if (!options.online) {
    checks.push({ name: "gh", status: "skip", message: "Skipped offline. Use --online to check GitHub authentication." });
  } else {
    const result = spawnSync("gh", ["auth", "status"], { encoding: "utf8" });
    if (!result.error && result.status === 0) {
      checks.push({ name: "gh", status: "ok", message: "gh auth status ok" });
    } else {
      const reason = result.error?.message ||
        (result.stderr || result.stdout || "").trim().split(/\r?\n/, 1)[0] || "gh auth status failed";
      checks.push({ name: "gh", status: "warn", message: `gh unavailable or unauthenticated (${reason}). Run gh auth status for details.` });
    }
  }

  // 5. Adapter file presence
  const adaptersDir = safeVaultPath(root, "runbooks/adapters");
  const adaptersReadme = safeVaultPath(root, "runbooks/adapters/README.md");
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
    checks, baseline,
  };
}

function addGitIdentityChecks(root, label, checks) {
  for (const [field, author] of [["name", process.env.GIT_AUTHOR_NAME], ["email", process.env.GIT_AUTHOR_EMAIL]]) {
    const config = (key) => {
      const result = git(root, ["config", "--get", key], { allowFailure: true });
      return result.status === 0 ? result.stdout : undefined;
    };
    const value = author ?? config(`author.${field}`) ?? config(`user.${field}`) ??
      (field === "email" ? process.env.EMAIL : undefined) ?? "";
    if (!value.trim()) checks.push({ name: `git-identity:${label}:${field}`, status: "warn", message: `Git author ${field} is unset` });
  }
}

function checkProject(root, options, project, markdown, today, staleDays, findings) {
  const base = `projects/${project}`;
  const required = ["PROJECT.md", "TRAIN.md"];
  for (const name of required) {
    if (!markdown.has(`${base}/${name}`)) {
      findings.push(fail(`${base}/${name}`, 1, "missing-project-file", `Missing ${name}`));
    }
  }
  const train = markdown.get(`${base}/TRAIN.md`);
  if (train) {
    if (!train.includes(resumeLine(project))) {
      findings.push(fail(`${base}/TRAIN.md`, 1, "resume-line", "TRAIN.md is missing the stable resume line"));
    }
    if (!train.includes("```dataview")) {
      findings.push(fail(`${base}/TRAIN.md`, 1, "dataview-board", "TRAIN.md must render lanes with dataview blocks"));
    }
    if (!train.includes(`projects/${project}/briefs/shipped`)) {
      findings.push(fail(`${base}/TRAIN.md`, 1, "shipped-section", "TRAIN.md must include a Shipped Dataview section"));
    }
  }
  const projectFile = markdown.get(`${base}/PROJECT.md`);
  let target;
  if (projectFile) {
    try {
      const { data, companions, missing } = projectPlaybook(projectFile);
      target = mergeTarget(data);
      storeSettings(data);
      decisionAuth(data.intake_decision_auth);
      try {
        parseTrustedApprovers(data);
      } catch (error) {
        findings.push(fail(`${base}/PROJECT.md`, 1, "trusted-approvers", error.message));
      }
      if (data.type === "project" && data.repo_visibility != null && !["public", "private", "local"].includes(data.repo_visibility)) {
        findings.push(fail(`${base}/PROJECT.md`, 1, "project-schema", "repo_visibility must be public, private, or local"));
      }
      if (companions.length && missing.length) {
        findings.push(fail(`${base}/PROJECT.md`, 1, "project-playbook", `Missing playbook entries for: ${missing.join(", ")}`));
      }
    } catch (error) {
      findings.push(fail(`${base}/PROJECT.md`, 1, "frontmatter", error.message));
    }
  }
  checkBriefs(root, options, project, markdown, today, staleDays, findings, target);
}

function checkBriefs(root, options, project, markdown, today, staleDays, findings, target) {
  const prefix = `projects/${project}/briefs/`;
  const seen = new Map();
  for (const [file, text] of markdown) {
    if (!file.startsWith(prefix)) continue;
    let data, body;
    try {
      ({ data, body } = parseFrontmatter(text));
    } catch (error) {
      findings.push(fail(file, 1, "frontmatter", error.message));
      continue;
    }
    const rel = file.slice(prefix.length);
    const parts = rel.split("/");
    try {
      validateContribution(data, parts[0], target);
    } catch (error) {
      findings.push(fail(file, 1, "contribution", error.message));
    }
    validateBrief(file, project, parts, data, today, staleDays, findings);
    if (lanes.includes(parts[0]) && validChangeId(data.change_id)) {
      try {
        inspectLocalIntake(root, project, data, body, options);
      } catch (error) {
        findings.push(fail(file, 1, "intake-admission", intakeDiagnostic(error.message)));
      }
    }
    if (data.change_id) {
      if (seen.has(data.change_id)) {
        findings.push(fail(file, 1, "duplicate-brief", `Duplicate change_id ${data.change_id} (also at ${seen.get(data.change_id)})`));
      } else {
        seen.set(data.change_id, file);
      }
    }
  }
}

const intakeMessages = new Set([
  "records-root-ambiguous", "config-root-ambiguous", "Missing intake markers",
  "Missing or conflicting intake pins", "Mismatched local evidence", "Live intake verification required",
  "Unverified admission runtime", "Invalid operator signature", "Invalid operator proof",
  "Invalid bridge pairing", "Invalid gateway pairing", "Invalid gateway session binding",
  "Decision revision or proof changed", "Invalid decision revision", "Invalid decision status",
  "Missing scope paths", "Missing intake_decision_auth", "Invalid verifier",
  "Admission drift: PROJECT.md", "Admission drift: operator_id", "Admission drift: bridge_verifier_sha256",
  "Admission drift: operator_public_key_sha256", "Admission drift: bridge_binding_sha256", "Admission drift: decision",
]);

// Both fingerprint names and old values can come from an untrusted ledger.
const driftFields = new Set([
  "policy.trusted_approvers", "policy.trusted_lifecycle_sha256", "policy.lifecycle_policy",
  "policy.merge_authority", "policy.intake_decision_auth", "policy.rule",
  "auth.method", "auth.operator_id", "auth.operator_public_key_sha256", "auth.bridge_binding_sha256",
  "auth.bridge_verifier_sha256", "paths.required", "paths.paths_sha256", "evidence.schema_version",
  "evidence.kind", "evidence.source_ref", "evidence.title_sha256", "evidence.body_sha256",
  "review.title", "review.type", "review.project", "review.slug", "review.change_id", "review.evidence_sha256",
  "review.intake_origin", "review.source_ref", "review.owner", "review.scope_paths", "review.reviewed_outcome",
  "review.requirements", "review.criteria", "review.exclusions", "review.effects", "review.analysis_sha256",
  "review.body", "review.scope", "review.scope_specs", "review.github_issue", "review.source_issue_sha256",
  "review.depends_on", "review.track", "review.gate", "review.priority", "review.priority_class",
  "review.classification", "review.urgent", "review.fixes_main_ci", "review.parallel_companions",
  "review.drift_key", "review.signal_key", "review.roi_metric", "review.roi_result",
  "review.upstream_pr", "review.contributed_date", "review.contributed_commit", "review.head_repository",
  "review.head_branch", "review.branch", "review.worktree_branch", "review.pr_head",
  "review.summary", "review.receipt_sha256", "review.shipped_date", "review.shipped_commit",
]);

function intakeDiagnostic(message) {
  if (intakeMessages.has(message)) return message;
  const prefix = "Admission drift: ";
  const fallback = "Cannot verify local intake evidence or decision";
  if (typeof message !== "string" || !message.startsWith(prefix)) return fallback;
  const changes = message.slice(prefix.length).split(", ");
  if (changes.length > 8) return fallback;
  const safeChanges = [];
  for (const change of changes) {
    const match = /^([a-z0-9._]+) (?:missing|[a-f0-9]{8}) -> (?:missing|[a-f0-9]{8})$/.exec(change);
    if (!match) return fallback;
    if (driftFields.has(match[1])) safeChanges.push(change);
  }
  return safeChanges.length ? prefix + safeChanges.join(", ") : fallback;
}

function inspectLocalIntake(root, project, data, body, options) {
  const roots = admissionRoots(project, options);
  const local = existsSync(path.join(roots.recordsRoot, "intake"));
  const bound = existsSync(path.join(roots.configRoot, "intake-runtime.json"));
  if (!intakeSignal(data)) {
    if (local && bound) legacyAbsence(root, project, data, roots, { structural: true });
    return;
  }
  const issue = isIntakeBriefSlug(data.slug);
  const pr = /^github-pr-[1-9]\d*$/.test(data.slug);
  if (!issueBodyHashPattern.test(data.evidence_sha256) || issue !== Object.hasOwn(data, "source_issue_sha256") ||
    (issue ? data.intake_origin !== undefined : data.intake_origin !== (pr ? "github-pr" : "external-manual")) ||
    (!issue && !pr && /^github-(?:issue|pr)-/.test(data.slug)) ||
    (data.source_ref !== undefined && (typeof data.source_ref !== "string" ||
      !data.source_ref.trim() || /\p{Cc}/u.test(data.source_ref))) ||
    (data.analysis_sha256 !== undefined && !issueBodyHashPattern.test(data.analysis_sha256)) ||
    (data.review_revoked !== undefined && !["true", "false"].includes(data.review_revoked))) {
    throw new Error("Missing or conflicting intake pins");
  }
  if (data.reviewed_outcome !== undefined) outcome(data);
  if (!local || !bound) return;
  const snapshot = boundSnapshot(root, project, data, roots);
  if (snapshot.kind === "manual" && data.source_ref !== undefined && snapshot.source_ref !== data.source_ref ||
    issue && data.slug !== "github-issue-" + snapshot.number) throw new Error("Mismatched local evidence");
  const state = recordState({ tuple: data }, roots);
  if (!state.record) return;
  // PR comparison paths and live issue history cannot be recovered from the snapshot.
  if (issue || pr) throw new Error("Live intake verification required");
  if (snapshot.kind !== "manual" || snapshot.source_ref !== data.source_ref) throw new Error("Mismatched local evidence");
  const source = { snapshot, body, paths: [], comments: [] };
  const context = admissionTuple(root, project, data, source, roots);
  if (context.auth.method === "github-approver") throw new Error("Live intake verification required");
  verifyRetainedDecision(context, source, roots, state);
}

const scalarBriefFields = [
  "type", "title", "project", "slug", "change_id", "lane", "owner", "status", "stage", "gate", "track",
  "priority", "priority_class", "classification", "urgent", "scope_paths", "scope_specs", "depends_on", "next_action",
  "updated", "worktree_head", "worktree_branch", "branch", "head_branch", "head_repository", "pr_head",
  "github_issue", "prs", "upstream_pr", "contributed_commit", "superseded_by",
  "contributed_date", "shipped_commit", "shipped_date", "receipt_sha256", "summary", "signal_key",
  "drift_key", "roi_result", "fixes_main_ci", "intake_origin", "source_ref", "source_issue_sha256",
  "evidence_sha256", "analysis_sha256", "reviewed_outcome", "review_revoked", "reviewer",
];

function validateBrief(file, project, parts, data, today, staleDays, findings) {
  for (const key of scalarBriefFields) {
    if (Object.hasOwn(data, key) && data[key] !== null && typeof data[key] !== "string") {
      findings.push(fail(file, 1, "brief-scalar", key + " must be a scalar"));
    }
  }
  if ((Object.hasOwn(data, "intake_origin") || Object.hasOwn(data, "evidence_sha256")) &&
      (typeof data.evidence_sha256 !== "string" || !issueBodyHashPattern.test(data.evidence_sha256) ||
       (Object.hasOwn(data, "intake_origin") && !["external-manual", "github-pr"].includes(data.intake_origin)))) {
    findings.push(fail(file, 1, "evidence-sha256", "External intake requires a known origin and valid evidence_sha256"));
  }
  const hasPin = Object.hasOwn(data, "source_issue_sha256");
  if (!hasPin && parts.length === 2 && lanes.includes(parts[0]) && isIntakeBriefSlug(data.slug)) {
    findings.push(fail(file, 1, "source-issue-sha256", "Intake briefs require source_issue_sha256"));
  } else if (hasPin && !issueBodyHashPattern.test(data.source_issue_sha256)) {
    findings.push(fail(file, 1, "source-issue-sha256", "source_issue_sha256 must be 64 lowercase hexadecimal characters"));
  }
  const slug = data.slug;
  const changeId = data.change_id;
  if (data.project !== project) {
    findings.push(fail(file, 1, "project-mismatch", `Brief project ${data.project ?? "missing"} must match ${project}`));
  }
  if (data.scope_specs !== undefined && String(data.scope_specs).split(",").some(key => !validSpecKey(key.trim()))) {
    findings.push(fail(file, 1, "scope-specs", "Invalid scope_specs capability key"));
  }
  if (typeof slug !== "string" || !slugPattern.test(slug)) {
    findings.push(fail(file, 1, "slug", "Brief slug must be lowercase kebab-case"));
  }
  if (typeof changeId !== "string" || !slug || !changeId.startsWith(`${slug}-`)) {
    findings.push(fail(file, 1, "change-id", "change_id must be <slug>-<ulid>"));
    return;
  }
  const suffix = changeId.slice(slug.length + 1);
  if (!ulidPattern.test(suffix)) {
    findings.push(fail(file, 1, "ulid", "change_id suffix must be a 26-character lowercase ULID"));
  }
  const base = parts[parts.length - 1];
  if (base !== `${changeId}.md`) {
    findings.push(fail(file, 1, "brief-name", "Brief filename must stay invariant and equal <change_id>.md"));
  }
  if (parts.length === 3 && parts[0] === "shipped") {
    const ym = parts[1];
    if (!yearMonthPattern.test(ym)) {
      findings.push(fail(file, 1, "shipped-month", "Shipped briefs must live under briefs/shipped/YYYY-MM/<change_id>.md"));
    }
    if (data.lane !== "shipped" || data.status !== "shipped") {
      findings.push(fail(file, 1, "shipped-status", "Shipped briefs need lane: shipped and status: shipped"));
    }
    if (!data.shipped_date || !datePattern.test(String(data.shipped_date))) {
      findings.push(fail(file, 1, "shipped-date", "Shipped briefs need shipped_date: YYYY-MM-DD"));
    } else if (String(data.shipped_date).slice(0, 7) !== ym) {
      findings.push(fail(file, 1, "shipped-month-mismatch", `shipped_date ${data.shipped_date} does not match directory ${ym}`));
    }
    if (!data.shipped_commit || !data.receipt_sha256 || !data.summary) {
      findings.push(fail(file, 1, "shipped-stamp", "Shipped briefs need shipped_commit, receipt_sha256, and summary"));
    }
    return;
  }
  if (parts.length === 2 && lanes.includes(parts[0])) {
    const dirLane = parts[0];
    if (data.lane !== dirLane) {
      findings.push(fail(file, 1, "lane-mismatch", `Brief frontmatter lane ${data.lane ?? "missing"} does not match directory briefs/${dirLane}/`));
    }
    if (data.status === "shipped" || data.status === "archived") {
      findings.push(fail(file, 1, "shipped-status", "Shipped briefs belong under briefs/shipped/YYYY-MM/"));
    }
    if (dirLane === "now" && data.updated && datePattern.test(String(data.updated)) && datePattern.test(today)) {
      const ageDays = Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${data.updated}T00:00:00Z`)) / 86400000);
      if (ageDays > staleDays) {
        findings.push(
          warn(
            file,
            1,
            "stale-brief",
            `Active brief in briefs/now/ has not been updated in ${ageDays} days (updated ${data.updated}; threshold ${staleDays}d)`,
          ),
        );
      }
    }
    return;
  }
  findings.push(fail(file, 1, "brief-location", "Brief must live in briefs/{now,next,later,parked,contributed}/<change_id>.md or briefs/shipped/YYYY-MM/<change_id>.md"));
}

export function scanHygiene(file, text, findings) {
  const lines = text.split("\n");
  lines.forEach((line, index) => {
    for (const { rule, re } of hygieneRules) {
      const source = rule === "ipv4" ? line.replace(loopbackExample, "") : line;
      const violation = [...source.matchAll(re)].some((match) =>
        rule !== "appdata-path" || !genericWindowsHome.test(line.slice(0, match.index)));
      if (violation) findings.push(fail(file, index + 1, rule, `Public-repo hygiene violation (${rule})`));
    }
  });
}

function isActiveOperationalDoc(file) {
  if (file.startsWith("logs/") || file.startsWith("references/") || file.startsWith("decisions/")) return false;
  if (/^projects\/[^/]+\/briefs\/(?:next|later|parked|contributed|shipped)\//.test(file)) return false;
  return true;
}

function scanCliSubcommands(file, text, findings) {
  if (!isActiveOperationalDoc(file)) return;
  const lines = text.split("\n");
  const cmdRe = /\bnode\s+scripts\/wiki\.mjs\s+([a-z][a-z0-9-]*)\b/g;
  lines.forEach((line, index) => {
    for (const match of line.matchAll(cmdRe)) {
      const subcmd = match[1];
      if (!wikiSubcommands.includes(subcmd)) {
        findings.push(
          fail(
            file,
            index + 1,
            "cli-subcommand",
            `Unknown wiki.mjs subcommand "${subcmd}" (valid: ${wikiSubcommands.join(", ")})`,
          ),
        );
      }
    }
  });
}

function checkSupersededBy(root, file, text, files, incomingLinks, findings) {
  let data;
  try {
    data = parseFrontmatter(text).data;
  } catch {
    return;
  }
  if (!data.superseded_by) return;
  const raw = String(data.superseded_by).trim();
  const unwrapped = raw.replace(/^\[\[/, "").replace(/\]\]$/, "").split("|")[0].split("#")[0].trim();
  const matches = resolveWikilinkTargets(root, unwrapped, files);
  if (matches.length === 0) {
    findings.push(fail(file, 1, "superseded-by", `Broken superseded_by target "${raw}"`));
    return;
  }
  for (const targetFile of matches) {
    recordIncoming(incomingLinks, targetFile, file);
  }
}

function scanWikilinks(root, file, text, files, headingsByFile, incomingLinks, findings) {
  const lines = markdownOutsideCode(text);
  const linkRe = /!?\[\[([^\]|#]*)(?:#([^\]|]+))?(?:\|[^\]]+)?\]\]/g;
  lines.forEach((line, index) => {
    for (const match of line.matchAll(linkRe)) {
      const target = match[1].trim();
      const anchor = match[2]?.trim() ?? null;
      if (!target && !anchor) {
        findings.push(fail(file, index + 1, "wikilink", "Empty wikilink [[]]"));
        continue;
      }
      let resolvedFiles;
      if (!target && anchor) {
        resolvedFiles = [file];
      } else {
        resolvedFiles = resolveWikilinkTargets(root, target, files);
        if (resolvedFiles.length === 0) {
          findings.push(fail(file, index + 1, "wikilink", `Broken wikilink [[${target}]]`));
          continue;
        }
        if (resolvedFiles.length > 1) {
          findings.push(
            warn(
              file,
              index + 1,
              "ambiguous-wikilink",
              `Ambiguous bare wikilink [[${target}]] matches: ${resolvedFiles.join(", ")}`,
            ),
          );
        }
      }
      for (const resolved of resolvedFiles) {
        recordIncoming(incomingLinks, resolved, file);
      }
      if (anchor && !anchor.startsWith("^")) {
        const headingFound = resolvedFiles.some((resolved) => {
          const headings = headingsByFile.get(resolved);
          return headings ? matchesHeading(headings, anchor) : false;
        });
        if (!headingFound) {
          const label = target ? `[[${target}#${anchor}]]` : `[[#${anchor}]]`;
          findings.push(fail(file, index + 1, "wikilink-anchor", `Broken heading anchor ${label}`));
        }
      }
    }
  });
}

function scanMarkdownLinks(root, file, text, files, headingsByFile, incomingLinks, findings) {
  const lines = markdownOutsideCode(text);
  const mdLinkRe = /!?\[[^\]]*\]\(([^)]+)\)/g;
  lines.forEach((line, index) => {
    for (const match of line.matchAll(mdLinkRe)) {
      const rawSpec = match[1].trim().split(/\s+["']/)[0].trim();
      if (!rawSpec) {
        findings.push(fail(file, index + 1, "markdown-link", "Empty Markdown link target ()"));
        continue;
      }
      if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawSpec)) continue;

      const hashIndex = rawSpec.indexOf("#");
      const rawPath = hashIndex >= 0 ? rawSpec.slice(0, hashIndex) : rawSpec;
      const rawAnchor = hashIndex >= 0 ? rawSpec.slice(hashIndex + 1).trim() : null;
      const decodedPath = safeDecodeUri(rawPath);
      const decodedAnchor = rawAnchor ? safeDecodeUri(rawAnchor) : null;

      if (!decodedPath && decodedAnchor) {
        const headings = headingsByFile.get(file);
        if (!headings || !matchesHeading(headings, decodedAnchor)) {
          findings.push(fail(file, index + 1, "markdown-anchor", `Broken heading anchor (#${rawAnchor})`));
        }
        continue;
      }

      if (decodedPath.startsWith("/") || decodedPath.includes("\\")) {
        findings.push(
          fail(file, index + 1, "markdown-link", `Markdown link (${rawSpec}) must use relative forward-slash paths`),
        );
        continue;
      }

      const fromDir = path.posix.dirname(file);
      const joined =
        fromDir === "."
          ? path.posix.normalize(decodedPath)
          : path.posix.normalize(path.posix.join(fromDir, decodedPath));
      if (joined === ".." || joined.startsWith("../")) {
        findings.push(fail(file, index + 1, "markdown-link", `Markdown link (${rawSpec}) escapes vault root`));
        continue;
      }

      const resolved = resolveRepoTarget(root, joined, files);
      if (!resolved) {
        findings.push(fail(file, index + 1, "markdown-link", `Broken Markdown link (${rawSpec})`));
        continue;
      }
      if (resolved.endsWith(".md")) {
        recordIncoming(incomingLinks, resolved, file);
        if (decodedAnchor) {
          const headings = headingsByFile.get(resolved);
          if (!headings || !matchesHeading(headings, decodedAnchor)) {
            findings.push(fail(file, index + 1, "markdown-anchor", `Broken heading anchor (${rawSpec})`));
          }
        }
      }
    }
  });
}

function resolveRepoTarget(root, repoRelPath, files) {
  const clean = repoRelPath.replace(/\/+$/, "");
  if (files.includes(clean)) return clean;
  const absolute = path.join(root, clean);
  if (existsSync(absolute)) {
    const stat = statSync(absolute);
    if (stat.isFile()) return clean;
    if (stat.isDirectory()) {
      const readme = path.posix.join(clean, "README.md");
      if (files.includes(readme) || existsSync(path.join(root, readme))) return readme;
      return clean;
    }
  }
  return null;
}

function safeDecodeUri(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function resolveWikilinkTargets(root, target, files) {
  if (!target || target.startsWith("/") || target.split(/[\\/]/).includes("..")) return [];
  const relative = path.extname(target) ? target : `${target}.md`;
  if (files.includes(relative)) return [relative];
  const absolute = path.join(root, relative);
  if (existsSync(absolute) && statSync(absolute).isFile()) return [relative];
  if (!target.includes("/") && !path.extname(target)) {
    return files.filter((file) => file.endsWith(".md") && path.basename(file, ".md") === target);
  }
  return [];
}

function recordIncoming(incomingLinks, targetFile, sourceFile) {
  if (targetFile === sourceFile) return;
  let sources = incomingLinks.get(targetFile);
  if (!sources) {
    sources = new Set();
    incomingLinks.set(targetFile, sources);
  }
  sources.add(sourceFile);
}

function isText(file) {
  if (file === ".gitignore" || path.basename(file).startsWith(".env")) return true;
  return textExtensions.has(path.extname(file));
}

function main() {
  const { values } = parseArgs({
    options: {
      root: { type: "string" },
      strict: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  if (values.help) {
    console.log(checkHelp.trimEnd());
    return;
  }
  const root = path.resolve(values.root ?? vaultRoot());
  const findings = checkVault(root);
  const failures = findings.filter((item) => item.severity === "fail");
  const warnings = findings.filter((item) => item.severity === "warn");

  for (const item of failures) {
    console.error(`FAIL ${item.file}:${item.line} [${item.rule}]: ${item.message}`);
  }
  for (const item of warnings) {
    console.error(`WARN ${item.file}:${item.line} [${item.rule}]: ${item.message}`);
  }

  const failed = failures.length > 0 || (values.strict && warnings.length > 0);
  if (failed) {
    const suffix = warnings.length > 0 ? `, ${warnings.length} warnings` : "";
    console.error(`wiki-check failed (${failures.length} failures${suffix})`);
    process.exitCode = 1;
    return;
  }
  if (warnings.length > 0) {
    console.log(`wiki-check ok (${warnings.length} warnings)`);
    return;
  }
  console.log("wiki-check ok");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
