import { lstatSync, mkdirSync, readSync, realpathSync } from "node:fs";
import path from "node:path";
import { datePattern, parseFrontmatter, yearMonthPattern, discoverWorktrees, git, gitCheckoutPaths, sameNativePath, validChangeId, verifyRegisteredWorktree } from "./lib.mjs";
import { publishBytes, readBytes, verifyPrivateDirectory } from "./record-io.mjs";

const limit = 16 * 1024;
const fields = new Set(["worktree_head", "prs", "checks", "orca_run", "herdr_run", "next_action"]);

export function noteOwnership(body) {
  const sections = body.split(/^## Workspace & Worktree Policy[ \t]*$/m);
  if (sections.length !== 2) return new Map();
  const section = sections[1].split(/^#{1,2} /m)[0];
  const modes = new Map();
  for (const [, project, mode] of section.matchAll(/^- ([a-z0-9-]+): (orca-managed|external-adr005)[ \t]*$/gm)) {
    modes.set(project, modes.has(project) ? null : mode);
  }
  return modes;
}

export function setupHints(files) {
  const pnpm = files.includes("pnpm-lock.yaml");
  const npm = files.includes("package-lock.json");
  const nodeSetup = pnpm && npm ? "Confirm which Node lockfile and package manager the repo owns." :
    pnpm ? "pnpm install --offline --frozen-lockfile --ignore-scripts" :
    npm ? "npm ci --offline --ignore-scripts" :
    files.includes("package.json") && "Confirm the Node package manager and lockfile before setup.";
  return [
    nodeSetup,
    files.includes("pyproject.toml") && "python -m venv .venv (create only when absent)",
    files.includes("Cargo.toml") && "cargo metadata --offline --locked --format-version 1",
    files.includes("go.mod") && "go version (verify the pinned toolchain with GOTOOLCHAIN=local)",
  ].filter(Boolean);
}

function validate(state) {
  if (!state || typeof state !== "object" || Array.isArray(state)) throw new Error("Expected a runtime state JSON object");
  for (const [field, value] of Object.entries(state)) {
    if (!fields.has(field) || typeof value !== "string" || /[\x00-\x1f\x7f]/.test(value)) {
      throw new Error("Runtime state accepts only the documented single-line observation fields");
    }
  }
  if (state.worktree_head !== undefined && !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(state.worktree_head)) {
    throw new Error("Runtime worktree_head must be a full Git object ID");
  }
  return state;
}

function recordPath(recordsRoot, id, write) {
  if (!recordsRoot) return null;
  if (!validChangeId(id)) throw new Error("Invalid runtime change ID");
  if (!path.isAbsolute(recordsRoot)) throw new Error("Runtime records root must be an absolute path");
  const root = path.normalize(recordsRoot);
  if (!sameNativePath(root, realpathSync.native(root))) throw new Error("Runtime records root must use its canonical path");
  verifyPrivateDirectory(root);
  const parentGit = git(root, ["rev-parse", "--show-toplevel"], {
    allowFailure: true, env: { LC_ALL: "C", LANGUAGE: "" },
  });
  if (parentGit.status !== 128 || !/not a git repository/i.test(parentGit.stderr)) {
    throw new Error("Runtime records root must be outside Git worktrees");
  }
  let directory = root;
  for (const segment of ["changes", id]) {
    directory = path.join(directory, segment);
    if (write) {
      try { mkdirSync(directory, { mode: 0o700 }); }
      catch (error) { if (error.code !== "EEXIST") throw error; }
    } else if (!lstatSync(directory, { throwIfNoEntry: false })) return null;
    verifyPrivateDirectory(directory);
  }
  return path.join(directory, "runtime-state.json");
}

export function readRuntime(recordsRoot, project, id) {
  const file = recordPath(recordsRoot, id, false);
  return file ? readRecord(file, project, id) : null;
}

function readRecord(file, project, id) {
  const bytes = readBytes(file, limit, { missing: true });
  if (!bytes) return null;
  const record = JSON.parse(bytes.toString("utf8"));
  if (record.schemaVersion !== 1 || record.project !== project || record.change_id !== id) {
    throw new Error("Runtime record identity disagrees with the selected brief");
  }
  return validate(record.state);
}

export function storeRuntime(recordsRoot, project, id) {
  if (!recordsRoot) throw new Error("Set RECORDS_ROOT or pass --records-root to record runtime state");
  const buffer = Buffer.alloc(limit + 1);
  let size = 0;
  while (size < buffer.length) {
    const count = readSync(0, buffer, size, buffer.length - size, null);
    if (!count) break;
    size += count;
  }
  if (size > limit) throw new Error("Runtime input exceeds 16 KiB");
  const state = validate(JSON.parse(buffer.subarray(0, size).toString("utf8")));
  const bytes = Buffer.from(JSON.stringify({ schemaVersion: 1, project, change_id: id, state }) + "\n");
  if (bytes.length > limit) throw new Error("Runtime record exceeds 16 KiB");
  const file = recordPath(recordsRoot, id, true);
  publishBytes(file, bytes, {
    replace: true,
    beforePublish() {
      verifyPrivateDirectory(path.dirname(file));
      readRecord(file, project, id);
    },
  });
}

export function canonicalCheckoutRoot(root) {
  if (lstatSync(path.resolve(root)).isSymbolicLink()) throw new Error("Symbolic link or junction in checkout root");
  return realpathSync.native(root);
}

export function checkoutInventory(root, { verifySelected = true } = {}) {
  root = canonicalCheckoutRoot(root);
  const observed = gitCheckoutPaths(root);
  if (!observed || !sameNativePath(observed.top, root)) throw new Error("Select an exact Git checkout root");
  const { common } = observed;
  const worktrees = discoverWorktrees(root);
  const selected = worktrees.find(({ path: entry }) => sameNativePath(entry, root));
  if (!selected || (verifySelected && !verifyRegisteredWorktree(selected, common))) throw new Error("Selected worktree registration is stale or unverified");
  return { root, common, worktrees, ...(!verifySelected && { checkoutPaths: observed }) };
}

export function primaryCheckoutProblems({ root, common, worktrees, checkoutPaths }, label, { product = false } = {}) {
  const problems = [];
  const primary = worktrees.find(({ isPrimary }) => isPrimary);
  let branch = "main";
  if (product && primary) {
    const ref = git(primary.path, ["symbolic-ref", "--quiet", "refs/remotes/origin/HEAD"], { allowFailure: true });
    const target = ref.stdout.trim();
    const prefix = "refs/remotes/origin/";
    if (ref.status === 0 && target.startsWith(prefix) && target !== prefix + "HEAD" &&
        git(primary.path, ["rev-parse", "--verify", "--quiet", `${target}^{commit}`], { allowFailure: true }).status === 0) {
      branch = target.slice(prefix.length);
    } else if (ref.status !== 1 ||
        git(primary.path, ["show-ref", "--verify", "--quiet", "refs/remotes/origin/HEAD"], { allowFailure: true }).status !== 1) {
      problems.push(`${label} origin/HEAD does not resolve to a verified remote-tracking branch`);
    }
  }
  if (!primary || primary.branch !== branch || !primary.head) {
    problems.push(`${label} primary checkout must be on ${branch} with a commit`);
  }
  let primaryDirty;
  for (const worktree of worktrees) {
    const observed = verifyRegisteredWorktree(worktree, common, {
      checkoutPaths: checkoutPaths && sameNativePath(worktree.path, root) ? checkoutPaths : undefined,
      primaryStatus: Boolean(checkoutPaths) && worktree === primary && !problems.length,
    });
    if (!observed) {
      problems.push(`${label} stale or orphaned worktree registration: ${worktree.path}; inspect git worktree list`);
    }
    if (worktree === primary) primaryDirty = observed?.dirty;
  }
  if (primaryDirty) problems.push(`${label} primary checkout dirty: ${primary.path}; settle tracked and untracked changes`);
  if (primary && !problems.length && primaryDirty === undefined) {
    const result = git(primary.path, ["--no-optional-locks", "-c", "core.fsmonitor=false", "status",
      "--porcelain", "--untracked-files=all", "--ignore-submodules=none"], { allowFailure: true });
    if (result.status !== 0) problems.push(`${label} primary checkout status unavailable: ${primary.path}`);
    else if (result.stdout) problems.push(`${label} primary checkout dirty: ${primary.path}; settle tracked and untracked changes`);
  }
  return problems;
}

export const REQUIRED_ADAPTER_CAPABILITIES = ["Role", "Reactive timer", "Pane control"];

const topLevelEntrypoints = new Set([
  "README.md",
  "AGENTS.md",
  "hot.md",
  "index.md",
  "log.md",
  "GLOSSARY.md",
]);

export function checkAdapters(markdown, findings) {
  const indexText = markdown.get("runbooks/adapters/README.md");
  for (const [file, text] of markdown) {
    if (!file.startsWith("runbooks/adapters/") || file === "runbooks/adapters/README.md") continue;
    let data;
    try {
      data = parseFrontmatter(text).data;
    } catch (error) {
      findings.push(fail(file, 1, "frontmatter", error.message));
      continue;
    }
    if (data.type !== "runbook" || !data.title) {
      findings.push(fail(file, 1, "adapter-frontmatter", "Adapter file requires type: runbook and title frontmatter"));
    }
    const missing = REQUIRED_ADAPTER_CAPABILITIES.filter((cap) => {
      const rowRe = new RegExp(`^\\|\\s*${escapeRegex(cap)}\\s*\\|.+\\|`, "im");
      return !rowRe.test(text);
    });
    if (missing.length > 0) {
      findings.push(
        fail(
          file,
          1,
          "adapter-capabilities",
          `Adapter is missing required capability row(s): ${missing.join(", ")}`,
        ),
      );
    }
    if (indexText) {
      const stem = file.replace(/\.md$/, "");
      const base = path.basename(file, ".md");
      const mdLinkRe = new RegExp(`\\]\\((?:\\./)?(?:runbooks/adapters/)?${escapeRegex(base)}\\.md(?:#[^)]*)?\\)`);
      if (
        !indexText.includes(`[[${stem}]]`) &&
        !indexText.includes(`[[${stem}|`) &&
        !indexText.includes(`[[${base}]]`) &&
        !mdLinkRe.test(indexText)
      ) {
        findings.push(
          fail(
            file,
            1,
            "adapter-index",
            `Adapter ${file} is not indexed in runbooks/adapters/README.md`,
          ),
        );
      }
    }
  }
}

export function checkLogs(markdown, findings) {
  for (const [file, text] of markdown) {
    if (!file.startsWith("logs/")) continue;
    const parts = file.slice("logs/".length).split("/");
    if (parts.length !== 2 || !yearMonthPattern.test(parts[0]) || !/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/.test(parts[1])) {
      findings.push(fail(file, 1, "log-location", "Log entries must live in logs/YYYY-MM/YYYY-MM-DD-<slug>.md"));
      continue;
    }
    let data;
    try {
      data = parseFrontmatter(text).data;
    } catch (error) {
      findings.push(fail(file, 1, "frontmatter", error.message));
      continue;
    }
    if (data.type !== "log-entry" || !datePattern.test(String(data.date ?? "")) || !data.project || !data.summary) {
      findings.push(fail(file, 1, "log-frontmatter", "Log entries need type: log-entry, date, project, and summary"));
    } else if (String(data.date).slice(0, 7) !== parts[0]) {
      findings.push(fail(file, 1, "log-month-mismatch", `Log date ${data.date} does not match directory ${parts[0]}`));
    }
  }
}

export function checkHot(text, findings) {
  if (!text) {
    findings.push(fail("hot.md", 1, "missing-hot", "Missing hot.md"));
    return;
  }
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words > 500) findings.push(fail("hot.md", 1, "hot-budget", `hot.md has ${words} words; limit is 500`));
}

export function checkOrphans(markdown, incomingLinks, findings) {
  for (const file of markdown.keys()) {
    if (isEntrypoint(file)) continue;
    if ((incomingLinks.get(file)?.size ?? 0) === 0) {
      findings.push(warn(file, 1, "orphan-page", "Orphan page has no incoming wikilinks"));
    }
  }
}

function isEntrypoint(file) {
  if (topLevelEntrypoints.has(file)) return true;
  if (file.startsWith("logs/")) return true;
  if (/^projects\/[^/]+\/(?:PROJECT|TRAIN)\.md$/.test(file)) return true;
  if (/^projects\/[^/]+\/briefs\//.test(file)) return true;
  return false;
}

export function extractHeadings(text) {
  const headings = new Set();
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let fenced = false;
  for (const line of lines) {
    if (/^(```|~~~)/.test(line.trim())) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    const match = line.match(/^#{1,6}\s+(.+?)\s*#*$/);
    if (!match) continue;
    const raw = match[1].trim();
    const plain = stripInlineMarkdown(raw);
    headings.add(raw.toLowerCase());
    headings.add(plain.toLowerCase());
    headings.add(slugifyHeading(plain));
    headings.add(githubSlugifyHeading(plain));
  }
  return headings;
}

export function matchesHeading(headings, anchor) {
  const clean = stripInlineMarkdown(anchor.trim());
  return (
    headings.has(anchor.trim().toLowerCase()) ||
    headings.has(clean.toLowerCase()) ||
    headings.has(slugifyHeading(clean)) ||
    headings.has(githubSlugifyHeading(clean))
  );
}

function stripInlineMarkdown(text) {
  return text
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();
}

function slugifyHeading(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

function githubSlugifyHeading(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}_ -]/gu, "")
    .replace(/ /g, "-");
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function fail(file, line, rule, message) {
  return { severity: "fail", file, line, rule, message };
}

export function warn(file, line, rule, message) {
  return { severity: "warn", file, line, rule, message };
}
