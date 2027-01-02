import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { text } from "./wiki-help.mjs";
import { existsSync, linkSync, renameSync, unlinkSync, lstatSync, mkdirSync, readSync, realpathSync } from "node:fs";
import path from "node:path";
import { homedir } from "node:os";
import { standaloneRoots, markdownOutsideCode, githubIdentity, gitValue, projectNames, projectRepository, safeVaultPath, readText, datePattern, slugPattern, parseFrontmatter, yearMonthPattern, discoverWorktrees, git, gitCheckoutPaths, sameNativePath, validChangeId, verifyRegisteredWorktree } from "./lib.mjs";
import { publishBytes, readBytes, sameNode, verifyPrivateDirectory } from "./record-io.mjs";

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

// Porcelain v1 -z leaves names unquoted and puts the destination before the source.
function dirtyPaths(root) {
  const result = git(root, ["--no-optional-locks", "-c", "core.fsmonitor=false", "status",
    "--porcelain=v1", "-z", "--untracked-files=all", "--ignore-submodules=none"]);
  if (result.status !== 0 || result.stderr || result.stdout.includes("\uFFFD")) throw new Error("Uncertain status");
  const entries = result.stdout.split("\0");
  if (entries.pop() !== "") throw new Error("Truncated status");
  const paths = new Set();
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!/^(?!  )(?:[ MADRCTU]{2}|\?\?) ./s.test(entry)) throw new Error("Invalid status");
    paths.add(entry.slice(3));
    if (/[RC]/.test(entry.slice(0, 2))) paths.add(entries[++i]);
  }
  if (paths.has(undefined) || paths.has("")) throw new Error("Missing status path");
  return [...paths].sort();
}

function quoteDirtyPath(file) {
  // JSON escapes C0 but leaves other controls and Unicode line breaks intact.
  return JSON.stringify(file).replace(/[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/gu,
    character => "\\u" + character.codePointAt(0).toString(16).padStart(4, "0"));
}

function siblingOnly(root, project, paths) {
  const projects = new Set(projectNames(root));
  if (!projects.has(project)) return false;
  const siblings = new Set();
  for (const file of paths) {
    const [base, name, ...parts] = file.split("/");
    if (base !== "projects" || !projects.has(name) || name.toLowerCase() === project.toLowerCase() ||
        !parts.length || parts.some(part => !part || part === "." || part === ".." || part.includes("\\"))) return false;
    siblings.add(name);
  }
  // An untracked directory under projects/ does not establish a sibling identity.
  const profiles = [...siblings].map(name => `projects/${name}/PROJECT.md`);
  const result = git(root, ["ls-tree", "-z", "HEAD", "--", ...profiles], { allowFailure: true });
  if (result.status !== 0 || result.stderr) return false;
  const tracked = result.stdout.split("\0");
  return tracked.pop() === "" && tracked.length === profiles.length &&
    tracked.every(row => /^100(644|755) blob /.test(row));
}

export function primaryCheckoutProblems({ root, common, worktrees, checkoutPaths }, label, { product = false, wave } = {}) {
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
  if (primary && !problems.length && primaryDirty !== false) {
    try {
      const paths = dirtyPaths(primary.path);
      if (primaryDirty && !paths.length) throw new Error("Inconsistent status");
      if (paths.length) {
        const names = paths.map(quoteDirtyPath).join(", ");
        if (!product && wave?.project && siblingOnly(primary.path, wave.project, paths)) {
          wave.warnings.push({ project: wave.project, type: "dirty_sibling", paths,
            message: `Unrelated sibling edits in wiki primary checkout: ${names}` });
        } else {
          problems.push(`${label} primary checkout dirty: ${names}; settle tracked and untracked changes`);
        }
      }
    } catch {
      problems.push(`${label} primary checkout status unavailable`);
    }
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
    if (parts.length === 3 && parts[0] === "wave-recaps" && slugPattern.test(parts[1]) &&
      parts[2].endsWith(".md") && parts[2].length <= 103 && slugPattern.test(parts[2].slice(0, -3))) continue;
    if (parts.length !== 2 || !yearMonthPattern.test(parts[0]) || !/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/.test(parts[1])) {
      findings.push(fail(file, 1, "log-location", "Expected logs/YYYY-MM/YYYY-MM-DD-<slug>.md or logs/wave-recaps/<project>/<wave>.md"));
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
  if (/^projects\/[^/]+\/openspec\/(?:specs|changes)\//.test(file)) return true;
  if (file.startsWith("logs/")) return true;
  if (/^projects\/[^/]+\/(?:PROJECT|TRAIN)\.md$/.test(file)) return true;
  if (/^projects\/[^/]+\/briefs\//.test(file)) return true;
  return false;
}

// Keep original inline code for the slug, but reject headings in YAML and code blocks.
export function headingSections(text) {
  const lines = text.split("\n");
  const visible = markdownOutsideCode(text, { stripFrontmatter: true });
  const used = new Set();
  const suffixes = new Map();
  const sections = [];
  for (const [index, line] of visible.entries()) {
    if (!/^ {0,3}#{1,6}[ \t]/.test(line)) continue;
    const [, marks, title] = /^ {0,3}(#{1,6})[ \t]+(.*)/.exec(lines[index]);
    const raw = title.trimEnd().replace(/[ \t]+#+$/, "").trim();
    const plain = stripInlineMarkdown(raw);
    const base = githubSlugifyHeading(plain);
    let anchor = base;
    let suffix = suffixes.get(base) ?? 1;
    while (used.has(anchor)) anchor = base + "-" + suffix++;
    suffixes.set(base, suffix);
    used.add(anchor);
    sections.push({ index, level: marks.length, raw, plain, anchor });
  }
  return sections;
}

export function extractHeadings(text, { githubOnly = false } = {}) {
  const headings = new Set();
  for (const { raw, plain, anchor } of headingSections(text)) {
    headings.add(anchor);
    if (!githubOnly) {
      headings.add(raw.toLowerCase());
      headings.add(plain.toLowerCase());
      headings.add(slugifyHeading(plain));
    }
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

const scriptsV16 = ["lib.mjs", "wiki.mjs", "wiki-check.mjs", "wiki-overlap.mjs", "wiki-wave.mjs", "wiki-wave-recap.mjs", "scaffold.mjs"];
export const claimsPath = "scripts/wiki-claims.mjs";
const hygieneScripts = ["record-io.mjs", "wiki-help.mjs", "wiki-runtime.mjs", "wiki-transition.mjs"];
const extractedScripts = ["scaffold-paths.mjs", "wiki-briefs.mjs", "wiki-publication-evidence.mjs"];
const envProbeScript = "wiki-env-probe.mjs";
const portfolioScript = "wiki-portfolio.mjs";
const heartbeatScript = "wiki-heartbeat.mjs";
export const issueIntakeScript = "wiki-issue-intake.mjs";
const contributionScript = "wiki-contribution-intake.mjs";
const domainHelpers = ["wiki-env-probe-host.mjs", "wiki-check-hygiene.mjs", "wiki-contribution-verify.mjs"];
const groomingScript = "wiki-brief-grooming.mjs";
const reviewScript = "wiki-review-gates.mjs";
const markdownScript = "wiki-markdown.mjs";
const rotationAdapters = "session-rotation-adapters.mjs";
const busScripts = ["wiki-vault-lock.mjs", "wiki-bus.mjs"];
const skillDoctor = "wiki-skill-doctor.mjs";
const contextScript = "wiki-context.mjs";
const controlScript = "wiki-train-control.mjs";
const pitfallsScript = "wiki-pitfalls.mjs";
const localScript = "local-config.mjs";
const fleetScript = "wiki-fleet-status.mjs";
const ossLifecycle = "wiki-oss-pr-lifecycle.mjs";
export const scriptNames = [
  ...scriptsV16, "bootstrap.mjs", "wiki-claims.mjs", ...hygieneScripts, ...extractedScripts,
  envProbeScript, portfolioScript, heartbeatScript, issueIntakeScript, "session-rotation.mjs",
  contributionScript, ...domainHelpers, groomingScript, reviewScript, markdownScript, rotationAdapters, ...busScripts, skillDoctor, ossLifecycle,
  fleetScript, localScript, contextScript, pitfallsScript, controlScript,
];
export const bootstrapPath = "scripts/bootstrap.mjs";
export const runtimeV16 = [...scriptsV16.map((name) => `scripts/${name}`), "assets/pre-commit", ".githooks/pre-commit"];
export const runtimePreClaims = [...runtimeV16, bootstrapPath];
export const runtimePreHygiene = [...runtimePreClaims, claimsPath];
export const runtimePreExtraction = [...runtimePreHygiene, ...hygieneScripts.map((name) => `scripts/${name}`)];
export const runtimePreEnvProbe = [...runtimePreExtraction, ...extractedScripts.map((name) => `scripts/${name}`)];
export const runtimePrePortfolio = [...runtimePreEnvProbe, `scripts/${envProbeScript}`];
export const runtimePreHeartbeat = [...runtimePrePortfolio, `scripts/${portfolioScript}`];
export const runtimePreIssueIntake = [...runtimePreHeartbeat, `scripts/${heartbeatScript}`];
export const runtimePreSessionRotation = [...runtimePreIssueIntake, `scripts/${issueIntakeScript}`];
const runtimePreContribution = [...runtimePreSessionRotation, "scripts/session-rotation.mjs"];
const runtimePreDomainSplit = [...runtimePreContribution, `scripts/${contributionScript}`];
const runtimePreGrooming = [...runtimePreDomainSplit, ...domainHelpers.map(name => `scripts/${name}`)];
const runtimePreReview = [...runtimePreGrooming, `scripts/${groomingScript}`];
const runtimePreCustomReview = [...runtimePreReview, "scripts/" + reviewScript];
const runtimePreRotationAdapters = [...runtimePreCustomReview, "scripts/" + markdownScript];
const runtimePreBus = [...runtimePreRotationAdapters, "scripts/" + rotationAdapters];
const runtimePreSkillDoctor = [...runtimePreBus, ...busScripts.map(name => "scripts/" + name)];
export const runtimePreOssLifecycle = [...runtimePreSkillDoctor, `scripts/${skillDoctor}`];
export const runtimePreFleet = [...runtimePreOssLifecycle, `scripts/${ossLifecycle}`];
export const runtimePreLocalConfig = [...runtimePreFleet, `scripts/${fleetScript}`];
export const runtimePreContext = [...runtimePreLocalConfig, "scripts/" + localScript];
export const runtimePrePitfalls = [...runtimePreContext, "scripts/" + contextScript];
export const runtimePreControl = [...runtimePrePitfalls, "scripts/" + pitfallsScript];
export const runtimeNames = [...runtimePreControl, "scripts/" + controlScript];
export const runtimePreRecap = runtimeV16.filter((name) => name !== "scripts/wiki-wave-recap.mjs");
export const runtimePreWave = runtimePreRecap.filter((name) => name !== "scripts/wiki-wave.mjs");
export const ownershipPath = "scripts/runtime-manifest.json";

const portablePath = (name) => typeof name === "string" &&
  Buffer.from(name).toString("utf8") === name &&
  name.split("/").every((part) => part && part !== "." && part !== ".." && !/[\\:\x00-\x1f\x7f]/.test(part));

export function canonicalBaseline(entries) {
  const seen = new Set();
  for (const { path: name, sha256 } of entries) {
    if (!portablePath(name) || typeof sha256 !== "string" || !/^[a-f0-9]{64}$/.test(sha256) || seen.has(name)) {
      throw new Error("Invalid or duplicate baseline entry");
    }
    seen.add(name);
  }
  // UTF-8 byte order preserves Unicode code point order for well-formed strings.
  const manifest = entries.map(({ path, sha256 }) => ({ path, sha256 }))
    .sort((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)));
  const baseline_revision = createHash("sha256").update(manifest.map(({ path, sha256 }) => `${path}\0${sha256}\n`).join("")).digest("hex");
  return { manifest, baseline_revision };
}

const hexHash = /^[a-f0-9]{64}$/;

function historicalStarterPath(name) {
  return name !== ownershipPath && !/(?:^|\/)local\.md$/.test(name) &&
    (!name.startsWith("_meta/") || name === "_meta/voice.md") &&
    (!name.startsWith("projects/") || name.startsWith("projects/wiki/")) &&
    name.split("/").every((part) => !part.startsWith(".") || [".gitignore", ".githooks", ".gitkeep"].includes(part));
}

export function parseBaselineGeneration(bytes, index, previousHash) {
  const record = JSON.parse(bytes.toString("utf8"));
  const { manifest, baseline_revision } = canonicalBaseline(record.manifest);
  const validDate = (value) => typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) && new Date(value).toISOString() === value;
  const event = index === 1 ? ["init", "established"] : ["upgrade"];
  if (record.schemaVersion !== 1 || typeof record.skill_version !== "string" ||
      !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(record.skill_version) ||
      !event.includes(record.event) || !validDate(record.recorded_at) ||
      record.previous_sha256 !== previousHash ||
      baseline_revision !== record.baseline_revision ||
      manifest.length === 0 || manifest.some(({ path }) => !historicalStarterPath(path)) ||
      !Array.isArray(record.customizations) || record.customizations.some((entry, i, entries) =>
        !manifest.some(({ path }) => path === entry.path) ||
        (record.skill_version === "1.6.0" ? runtimeV16 :
          manifest.some(({ path }) => path === `scripts/${contributionScript}`) ? runtimeNames :
          manifest.some(({ path }) => path === "scripts/session-rotation.mjs") ? runtimePreContribution :
            manifest.some(({ path }) => path === `scripts/${issueIntakeScript}`) ? runtimePreSessionRotation :
              manifest.some(({ path }) => path === "scripts/scaffold-paths.mjs") ? runtimePreIssueIntake :
                manifest.some(({ path }) => path === "scripts/wiki-runtime.mjs") ? runtimePreExtraction :
                  manifest.some(({ path }) => path === claimsPath) ? runtimePreHygiene : runtimePreClaims).includes(entry.path) ||
        !["missing", "differs"].includes(entry.status) || entries.findIndex(({ path }) => path === entry.path) !== i ||
        (entry.sha256 !== undefined && (entry.status !== "differs" ||
          typeof entry.sha256 !== "string" || !hexHash.test(entry.sha256))))) {
    throw new Error("Invalid baseline evidence");
  }
  const canonical = { schemaVersion: 1, skill_version: record.skill_version, manifest, baseline_revision,
    event: record.event, recorded_at: record.recorded_at, previous_sha256: record.previous_sha256,
    customizations: record.customizations.map(({ path, status, sha256 }) =>
      ({ path, status, ...(sha256 !== undefined ? { sha256 } : {}) })) };
  if (!bytes.equals(text(JSON.stringify(canonical, null, 2)))) throw new Error("Noncanonical baseline evidence");
  return canonical;
}

export function parseRuntimeOwnership(manifestBytes, recorded) {
  const previous = JSON.parse(manifestBytes);
  if (!previous || typeof previous !== "object" || Array.isArray(previous) ||
      Object.values(previous).some((value) => typeof value !== "string" || !hexHash.test(value)) ||
      manifestBytes.toString("utf8").replace(/[ \r\n\t]/g, "") !== JSON.stringify(previous)) {
    throw new Error("Ambiguous runtime ownership");
  }
  const owned = Object.keys(previous ?? {}).sort();
  const owns = (inventory) => {
    const sorted = [...inventory].sort();
    return owned.length === sorted.length && owned.every((name, index) => name === sorted[index]);
  };
  const inventories = [runtimePreWave, runtimePreRecap, runtimeV16, runtimePreClaims, runtimePreHygiene, runtimePreExtraction,
    runtimePreEnvProbe, runtimePrePortfolio, runtimePreHeartbeat, runtimePreIssueIntake, runtimePreSessionRotation,
    runtimePreContribution, runtimePreDomainSplit, runtimePreGrooming, runtimePreReview, runtimePreCustomReview,
    runtimePreRotationAdapters, runtimePreBus, runtimePreSkillDoctor, runtimePreOssLifecycle, runtimePreFleet,
    runtimePreLocalConfig, runtimePreContext, runtimePrePitfalls, runtimePreControl, runtimeNames];
  // A reconciled vault can retain bootstrap and either standalone helper
  // across a wave rollback only with matching recorded ownership hashes.
  if (recorded?.manifest.some(({ path, sha256 }) => path === bootstrapPath && sha256 === previous[bootstrapPath])) {
    const retained = [bootstrapPath];
    for (const script of [skillDoctor, ossLifecycle]) {
      const file = `scripts/${script}`;
      if (recorded.manifest.some(({ path, sha256 }) => path === file && sha256 === previous[file])) {
        retained.push(file);
      }
    }
    inventories.push([...runtimePreWave, ...retained], [...runtimePreRecap, ...retained]);
  }
  if (!inventories.some(owns)) {
    throw new Error("Ambiguous runtime ownership");
  }
  return { previous, owned };
}

export function installRuntime(changes, files, { stage, target, verify, hold, begin, hash }) {
  const staged = [];
  let published = 0;
  try {
    for (const item of changes) {
      const temporary = item.path + "." + randomUUID() + ".tmp";
      stage(temporary, files[item.path], item);
      staged.push({ temporary, item });
    }
    verify();
    for (const { temporary, item } of staged) {
      hold({ [temporary]: hash(files[item.path]), [item.path]: item.beforeSha256 ?? null });
      begin();
      if (item.action === "replace") {
        renameSync(target(temporary), target(item.path));
      } else {
        linkSync(target(temporary), target(item.path));
        unlinkSync(target(temporary));
      }
      published += 1;
    }
  } finally {
    for (const { temporary, item } of staged.slice(published)) {
      try {
        hold({ [temporary]: hash(files[item.path]) });
        unlinkSync(target(temporary));
      } catch {
        // Never remove an unverifiable path.
      }
    }
  }
}

function actionsApi(host, endpoint) {
  return JSON.parse(execFileSync("gh", ["api", "--hostname", host, "--method", "GET", endpoint], {
    encoding: "utf8", timeout: 45_000, shell: false, stdio: ["ignore", "pipe", "pipe"],
  }));
}

export function mainHealthChecks(root, bindings, options) {
  if (!options.online || (options.githubApi && !options.mainCiApi && !options.checkMainCi)) return [];
  const checks = [];
  const api = options.mainCiApi ?? options.githubApi ?? actionsApi;
  const warn = (message) => checks.push({ name: "main_ci", status: "warn", message });
  const origin = gitValue(root, ["remote", "get-url", "origin"]);
  const wiki = githubIdentity(origin);
  const repos = new Map();
  if (wiki) repos.set(wiki.host + "/" + wiki.repository, wiki);
  else warn(origin ? "Wiki origin is not a GitHub repository" : "Wiki origin remote is missing");
  for (const project of projectNames(root)) {
    const file = safeVaultPath(root, "projects/" + project + "/PROJECT.md");
    if (!existsSync(file)) continue;
    const repository = projectRepository(parseFrontmatter(readText(file)).data, project);
    if (!repository) continue;
    const binding = bindings.find((item) => item.project_key === project);
    const host = binding?.repository_host ?? "github.com";
    if ((binding && binding.repository !== repository) || !/^(?:github\.com|[a-z0-9-]+\.ghe\.com)$/.test(host) ||
        !/^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(repository) || /\/\.{1,2}$/.test(repository)) {
      warn(project + " has an unsupported repository");
      continue;
    }
    repos.set(host + "/" + repository.toLowerCase(), { host, repository });
  }
  for (const { host, repository } of repos.values()) {
    const label = host + "/" + repository;
    try {
      const runs = api(host, "repos/" + repository + "/actions/runs?branch=main&per_page=30").workflow_runs;
      if (!Array.isArray(runs)) throw new Error();
      const seen = new Set();
      let failed = false;
      for (const run of runs) {
        const id = run.workflow_id ?? run.name;
        if (run.status !== "completed" || seen.has(id)) continue;
        if (!id || !run.conclusion) throw new Error();
        seen.add(id);
        if (!["success", "neutral", "skipped"].includes(run.conclusion)) {
          failed = true;
          checks.push({ name: "ci_failure", status: "fail",
            message: label + " main workflow " + (run.name ?? id) + ": " + run.conclusion });
        }
      }
      if (!seen.size) warn(label + " has no completed main workflows");
      else if (!failed) checks.push({ name: "main_ci", status: "ok", message: label + " main CI passed" });
    } catch {
      warn(label + " main CI verification pending");
    }
  }
  return checks;
}

// Compare bigint stats without atime, which our own verification reads may update.
export function unchanged(before, after) {
  if (before === null) return after === null;
  return sameNode(before, after) && before.nlink === after.nlink && before.mode === after.mode &&
    before.uid === after.uid && before.gid === after.gid && before.size === after.size &&
    before.ctimeNs === after.ctimeNs && before.mtimeNs === after.mtimeNs && before.birthtimeNs === after.birthtimeNs;
}

export function validRecordsRoot(value, paths = path) {
  return typeof value === "string" && paths.isAbsolute(value) && !/[\p{Cc}`]/u.test(value) &&
    (paths !== path.win32 || /^(?:[a-z]:[\\/]|[\\/]{2}[^\\/]+[\\/][^\\/]+)/i.test(value)) &&
    !value.split(paths === path.win32 ? /[\\/]/ : "/").some(part => part === "." || part === "..");
}

// Keep the selected source even when an override fails validation.
export function fleetRecordsBinding(declarations, project) {
  const rows = declarations?.filter(row => row.project_key === project);
  if (!rows) return { provenance: "unknown", reason: "Unavailable bindings" };
  if (rows.length > 1) return { provenance: "unknown", reason: "Duplicate project binding" };
  const row = rows[0] ?? {};
  const local = "records_root_" + process.platform;
  if (Object.keys(row).some(key => /^records_root(?:_|$)/.test(key))) {
    const platform = Object.hasOwn(row, local);
    const provenance = platform ? "platform" : Object.hasOwn(row, "records_root") ? "explicit" : "unknown";
    if (row.project_path !== "projects/" + project) return { provenance, reason: "Project path mismatch" };
    return { provenance, root: row[platform ? local : "records_root"] };
  }
  try {
    const { recordsRoot } = standaloneRoots(project, {
      paths: path, windows: process.platform === "win32", home: homedir(), absolute: validRecordsRoot,
      get: key => key === "OPENSPEC_DELIVERY_RECORDS_ROOT" ? undefined : process.env[key],
    });
    return { provenance: "default", root: recordsRoot };
  } catch {
    return { provenance: "default", root: null, reason: "Unavailable records root" };
  }
}

export function recordIdentifier(root, file, credentialPrefix) {
  if (!root || !validRecordsRoot(file)) return "[redacted]";
  const relative = path.relative(root, file);
  if (!relative) return ".";
  const parts = relative.split(path.sep);
  if (path.isAbsolute(relative) || parts.length > 4 ||
      parts.some(part => credentialPrefix.test(part) || !/^[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,254}$/.test(part) || part.endsWith("."))) {
    return "[redacted]";
  }
  return parts.join("/");
}

export function mergeRecordsRoot(selected, declared, value) {
  if (value === undefined) return;
  if (!validRecordsRoot(value)) throw new Error("Expected an absolute records_root");
  if (selected.records_root !== undefined && selected.records_root !== value) {
    throw new Error("Conflicting records_root binding");
  }
  selected.records_root = value;
  if (!declared) return;
  const local = "records_root_" + process.platform;
  const scoped = Object.hasOwn(declared, local) || (!Object.hasOwn(declared, "records_root") &&
    Object.keys(declared).some(key => /_root_(win32|linux|darwin)$/.test(key)));
  declared[scoped ? local : "records_root"] = value;
}

export function recordsScalar(value) {
  if (value.startsWith('"')) {
    try { return JSON.parse(value); }
    catch { return null; }
  }
  if (value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1).replace(/''/g, "'");
  if (/[#{}\[\]&*!|>'"%@]/.test(value)) return null;
  return value;
}
