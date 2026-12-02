import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { briefIdClaims, git, lanes, matchesBriefIdentity, parseFrontmatter, projectRepository, projectPlaybook, readText, safeVaultPath, sha256Hex, validCalendarDate, validChangeId } from "./lib.mjs";
import { privateSafe, readBindings, verifyBoundRepository } from "./scaffold.mjs";
import { discoverWorktrees, gitAbsolutePath, verifyRegisteredWorktree, worktreeMatchesBrief, extractChangeIdToken, readLaneBriefs, readShippedBriefs, locateActiveBrief, projectFile, requireProject } from "./wiki.mjs";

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
  return createOverlapCheck(root, project)(ids);
}

export function createOverlapCheck(root, project, { wave = false } = {}) {
  const repoContext = loadProjectRepoContext(root, project);
  if (wave && !repoContext.repoRoot) throw new Error("Missing verified repository identity for wave planning");
  const profileFile = projectFile(root, project, "PROJECT.md");
  const profile = existsSync(profileFile) ? projectPlaybook(readText(profileFile)) : { companions: [], missing: [] };
  if (profile.missing.length) throw new Error(`[project-playbook] Missing playbook entries for: ${profile.missing.join(", ")}`);
  const companions = new Set(profile.companions.map((item) => { const norm = normalizeScopePath(item); if (!norm) throw new Error("Invalid companion scope path"); return norm; }));
  const shipped = readShippedBriefs(root, project);
  const shippedIds = new Set(shipped.map((item) => item.data.change_id).filter(Boolean));
  const activeLaneById = new Map();
  const activeClaims = wave ? new Map() : null;
  for (const lane of lanes) {
    for (const item of readLaneBriefs(root, project, lane, { includeInvalid: wave })) {
      if (item.data.change_id) activeLaneById.set(item.data.change_id, lane);
      if (activeClaims) countBriefClaims(item, activeClaims);
    }
  }

  const shippedClaims = wave ? new Map() : null;
  if (shippedClaims) {
    for (const item of shipped) countBriefClaims(item, shippedClaims);
    shippedIds.clear();
    for (const item of shipped) {
      const { change_id: id, status, shipped_date: shippedDate, shipped_commit: commit, receipt_sha256: receipt, summary } = item.data;
      if (matchesBriefIdentity(item, project, "shipped") && status === "shipped" &&
        validCalendarDate(shippedDate) && shippedDate.slice(0, 7) === path.basename(path.dirname(item.file)) &&
        /^(?:[a-f0-9]{7,40}|[a-f0-9]{64})$/i.test(commit ?? "") &&
        (receipt === "none" || /^[a-f0-9]{64}$/i.test(receipt ?? "")) && summary &&
        shippedClaims.get(id) === 1 && !activeClaims.has(id)) {
        shippedIds.add(id);
      }
    }
  }
  return (ids) => compareBriefs(root, project, ids, { repoContext, companions, shippedIds, activeLaneById, activeClaims, shippedClaims });
}

function countBriefClaims(item, claims) {
  for (const id of briefIdClaims(item)) {
    claims.set(id, (claims.get(id) ?? 0) + 1);
  }
}

function compareBriefs(root, project, ids, { repoContext, companions, shippedIds, activeLaneById, activeClaims, shippedClaims }) {
  const wave = activeClaims !== null;
  const sharedCompanions = new Set();
  const candidateSet = new Set(ids);
  const summaries = [];
  const conflicts = [];

  for (const changeId of ids) {
    const file = locateActiveBrief(root, project, changeId);
    if (activeClaims && !lstatSync(file).isFile()) throw new Error("Expected a regular next brief file.");
    const bytes = readFileSync(file);
    const { data, body } = parseFrontmatter(bytes.toString("utf8"));
    if (activeClaims) {
      if (!matchesBriefIdentity({ file, data }, project, "next") || path.basename(path.dirname(file)) !== "next" ||
        activeClaims.get(changeId) !== 1 || shippedClaims.has(changeId)) {
        throw new Error("Ambiguous brief identity. Check the filename, project, change_id and lane.");
      }
      if (data.depends_on && data.depends_on !== "none" &&
        (!/^[^,\s]+(?:(?:\s*,\s*|\s+)[^,\s]+)*$/.test(data.depends_on) ||
          !data.depends_on.split(/[\s,]+/).every(validChangeId))) {
        throw new Error("Invalid depends_on. Use full brief IDs or none.");
      }
      if (data.scope_specs?.split(",").some((part) => !part.trim())) {
        throw new Error("Invalid scope_specs. Use comma-separated capability keys.");
      }
    }
    const extracted = extractBriefScope(changeId, data, body, repoContext, wave);
    summaries.push({
      changeId,
      lane: data.lane ?? path.basename(path.dirname(file)),
      paths: extracted.paths,
      exclusivePaths: extracted.paths.filter((p) => !companions.has(p)),
      companionPaths: extracted.paths.filter((p) => companions.has(p)),
      readonlyScope: extracted.readonlyScope,
      specs: extracted.specs,
      dependencies: extracted.dependencies.filter(({ target }) => target !== null),
      ...(activeClaims && { declaresDependencies: Boolean(data.depends_on), sourceSha256: sha256Hex(bytes), sourceData: data }),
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
    for (const token of extracted.unresolvedScope) {
      conflicts.push({ type: "unresolved_scope", briefs: [changeId], detail: `${changeId} has unresolved scope token ${JSON.stringify(token)}; declare concrete paths.` });
    }

    for (const dep of extracted.dependencies) {
      if (dep.target === null) {
        conflicts.push({
          type: "unresolved_prerequisite",
          briefs: [changeId],
          detail: `${changeId} has an unresolved prerequisite link ${JSON.stringify(dep.unresolvedLink)} (${dep.source}); use a full brief ID in this project.`,
        });
        continue;
      }
      if (dep.target === changeId) {
        if (activeClaims) {
          conflicts.push({
            type: "self_dependency",
            briefs: [changeId],
            detail: `${changeId} depends on itself (${dep.source})`,
          });
        }
        continue;
      }
      if (candidateSet.has(dep.target)) {
        conflicts.push({
          type: "mutual_dependency",
          briefs: [changeId, dep.target],
          detail: `${changeId} references parallel candidate ${dep.target} (${dep.source})`,
        });
      } else if ((dep.explicit || activeClaims) && !shippedIds.has(dep.target)) {
        const lane = activeLaneById.get(dep.target);
        conflicts.push({
          type: "unmet_prerequisite",
          briefs: [changeId, dep.target],
          detail: activeClaims
            ? `${changeId} depends on ${dep.target} (${dep.source}); ${lane ? `still in briefs/${lane}/` : "no verified shipped brief"}`
            : `${changeId} depends_on unshipped brief ${dep.target}${lane ? ` (in briefs/${lane}/)` : ""}`,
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
            const coarsePath = pathA !== pathB ? (pathA.length < pathB.length ? pathA : pathB) :
              (pathA === "." || repoContext.directories?.has(pathA) ? pathA : null);
            conflicts.push({
              type: "path_overlap",
              briefs: [left.changeId, right.changeId],
              leftPath: pathA,
              rightPath: pathB,
              ...(coarsePath && { coarsePath }),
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

export function renderOverlapCheck(result) {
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
  if (!existsSync(projFile) || !lstatSync(projFile).isFile()) throw new Error("Missing or invalid PROJECT.md for overlap-check");
  const projData = parseFrontmatter(readText(projFile)).data;
  const repository = projectRepository(projData, project);
  const localFile = safeVaultPath(root, "_meta/local.md");
  let binding;
  if (existsSync(localFile)) {
    privateSafe(root);
    binding = readBindings(readText(localFile)).find((entry) => entry.project_key.toLowerCase() === project.toLowerCase());
  }
  if (binding && (binding.project_key !== project || binding.repository !== repository)) throw new Error("PROJECT.md disagrees with private binding");
  let repoRoot = project === "wiki" && !repository ? root : null;
  if (repository) {
    if (!binding || !verifyBoundRepository(binding.repository_root, repository, binding.repository_host ?? "github.com")) {
      throw new Error("Repository identity could not be verified for overlap-check");
    }
    repoRoot = binding.repository_root;
  }
  if (!repoRoot || !existsSync(repoRoot) || git(repoRoot, ["rev-parse", "--git-dir"], { allowFailure: true }).status !== 0) {
    return { project, hasExternalRepo: Boolean(repository), repoRoot: null, repoFiles: null, filesByBasename: new Map(), skillDirs: new Map(), topDirs: new Set(), worktrees: [] };
  }

  let inventory;
  try {
    inventory = git(repoRoot, ["ls-files", "-z"]).stdout;
  } catch (error) {
    throw new Error("Repository file inventory unavailable", { cause: error });
  }
  const files = inventory.split("\0").filter(Boolean);
  const repoFiles = new Set(files);
  const filesByBasename = new Map();
  const skillDirs = new Map();
  const topDirs = new Set();
  const directories = new Set();

  for (const rel of files) {
    const top = rel.split("/")[0];
    if (top && rel.includes("/")) topDirs.add(top);
    for (let dir = path.posix.dirname(rel); dir !== "."; dir = path.posix.dirname(dir)) directories.add(dir);
    const base = path.posix.basename(rel);
    if (!filesByBasename.has(base)) filesByBasename.set(base, []);
    filesByBasename.get(base).push(rel);
    const skillMatch = rel.match(/^(skills\/[^/]+\/([^/]+))\//);
    if (skillMatch) skillDirs.set(skillMatch[2], skillMatch[1]);
  }

  return {
    project,
    hasExternalRepo: Boolean(repository),
    repoRoot,
    repoFiles,
    filesByBasename,
    skillDirs,
    topDirs,
    directories,
    worktrees: discoverWorktrees(repoRoot),
    common: gitAbsolutePath(repoRoot, "--git-common-dir"),
  };
}

function extractBriefScope(changeId, data, body, repoContext, wave) {
  const pathSet = new Set();
  const specSet = new Set();
  const unresolvedScope = new Set();
  const scopeSection = extractMarkdownSection(body, "Scope");

  if (data.scope_specs) {
    for (const raw of String(data.scope_specs).split(",")) {
      const clean = raw.trim();
      if (clean) specSet.add(clean);
    }
  }

  const openspec = readOpenSpecChangeScope(changeId, repoContext);
  for (const p of openspec.paths) pathSet.add(p);
  for (const s of openspec.specs) specSet.add(s);

  const explicitPaths = data.scope_paths?.trim();
  const declaresReadonly = /^none$/i.test(explicitPaths ?? "");
  const readonlyScope = declaresReadonly && pathSet.size === 0 && specSet.size === 0;
  if (explicitPaths && !declaresReadonly) {
    for (const raw of explicitPaths.split(",")) {
      const norm = normalizeScopePath(raw);
      if (!norm || /^none$/i.test(raw.trim())) throw new Error("Invalid explicit brief scope path");
      pathSet.add(norm);
    }
  }
  if (!explicitPaths && (wave || openspec.paths.length === 0)) {
    const declaredPaths = [...pathSet];
    for (const span of extractBacktickSpans(scopeSection)) {
      const resolved = resolveScopeToken(span, repoContext);
      const capabilities = extractSpecNamesFromText(span);
      if (wave && !resolved.length && /[/\\*?\[\]{}]|(?:^|\s)[\w.-]+\.[a-z0-9]+(?:$|\s)/i.test(span)) {
        const normalized = normalizeScopePath(span);
        const coveredPath = normalized && declaredPaths.some((file) => file === normalized || file === "." || normalized.startsWith(file + "/"));
        const reference = normalizeScopePath(span.split("#", 1)[0]);
        const coveredSpec = [...capabilities].some((capability) => {
          const specPath = `openspec/specs/${capability}`;
          return reference === specPath || reference === `${specPath}/spec.md`;
        });
        if (!coveredPath && !coveredSpec) unresolvedScope.add(span);
      }
      for (const file of resolved) pathSet.add(file);
      for (const cap of capabilities) {
        specSet.add(cap);
      }
    }
  }

  for (const cap of extractSpecNamesFromText(scopeSection)) {
    specSet.add(cap);
  }

  for (const spec of specSet) {
    if (!validSpecKey(spec)) throw new Error("Invalid capability spec scope");
    pathSet.add(`openspec/specs/${spec}`);
  }
  const dependencies = extractBriefDependencies(data, body, repoContext.project, wave);
  return {
    paths: collapseRedundantPaths([...pathSet]),
    specs: [...specSet].sort(),
    dependencies,
    unresolvedScope,
    readonlyScope: readonlyScope && pathSet.size === 0 && specSet.size === 0,
  };
}

function readOpenSpecChangeScope(changeId, repoContext) {
  if (!repoContext.repoRoot) return { paths: [], specs: [] };
  const rootsToCheck = [];
  for (const wt of repoContext.worktrees) {
    if (!worktreeMatchesBrief(wt, changeId)) continue;
    if (!repoContext.common || !verifyRegisteredWorktree(wt, repoContext.common)) throw new Error("Stale worktree identity");
    rootsToCheck.push(wt.path);
  }
  let evidence;
  for (const candidateRoot of new Set([...rootsToCheck, repoContext.repoRoot])) {
    const changeDir = safeVaultPath(candidateRoot, `openspec/changes/${changeId}`);
    if (!existsSync(changeDir)) {
      if (rootsToCheck.includes(candidateRoot)) throw new Error("Missing change directory in matching worktree");
      continue;
    }
    if (!lstatSync(changeDir).isDirectory()) throw new Error("Invalid change directory");
    const paths = [];
    const specs = [];
    const proposalFile = safeVaultPath(candidateRoot, `openspec/changes/${changeId}/proposal.md`);
    if (!existsSync(proposalFile) || !lstatSync(proposalFile).isFile()) throw new Error("Missing or invalid proposal file");
    const proposalText = readText(proposalFile);
    const contract = readGoalContract(proposalText);
    if (contract !== null) {
      let parsed;
      try { parsed = JSON.parse(contract); } catch { throw new Error("Invalid goal contract JSON"); }
      if (!Array.isArray(parsed?.scope)) throw new Error("Invalid goal contract scope");
      for (const item of parsed.scope) {
        const norm = normalizeScopePath(item);
        if (!norm) throw new Error("Invalid goal contract scope path");
        paths.push(norm);
      }
    }
    const specsDir = safeVaultPath(candidateRoot, `openspec/changes/${changeId}/specs`);
    if (existsSync(specsDir)) {
      if (!lstatSync(specsDir).isDirectory()) throw new Error("Invalid specs directory");
      specs.push(...discoverSpecKeys(specsDir));
    }
    specs.sort();
    if (evidence && (evidence.proposalText !== proposalText || JSON.stringify(evidence.specs) !== JSON.stringify(specs))) {
      throw new Error("Conflicting proposal evidence for matching worktrees");
    }
    evidence = { proposalText, paths, specs };
  }
  return { paths: evidence?.paths ?? [], specs: evidence?.specs ?? [] };
}

function readGoalContract(text) {
  let fence = null;
  let contract = null;
  for (const line of text.split(/\r?\n/)) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (!fence.lines && marker && marker[1][0] === "`" && marker[2].trim().startsWith("openspec-goal-contract")) {
        throw new Error("Invalid nested goal contract fence");
      }
      if (marker && marker[1][0] === fence.marker[0] && marker[1].length >= fence.marker.length && !marker[2].trim()) {
        if (fence.lines) contract = fence.lines.join("\n");
        fence = null;
      } else {
        fence.lines?.push(line);
      }
    } else if (marker && (marker[1][0] === "~" || !marker[2].includes("`"))) {
      const info = marker[2].trim();
      const goal = info.startsWith("openspec-goal-contract");
      if (goal && (info !== "openspec-goal-contract" || contract !== null)) throw new Error("Invalid or multiple goal contract fences");
      fence = { marker: marker[1], lines: goal ? [] : null };
    }
  }
  if (fence?.lines) throw new Error("Invalid goal contract fence");
  return contract;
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
  if (trimmed.split("/").includes("..")) throw new Error("Unsafe scope path");
  if (/[\s<>"{}*?:=|]/.test(trimmed)) return null;
  if (/^(?:[-$~%/]|[A-Za-z]:)/.test(trimmed)) return null;
  const stripped = trimmed.split("/").filter((part) => part && part !== ".").join("/") || (trimmed === "." ? "." : "");
  if (!stripped || stripped === ".") {
    return stripped === "." ? "." : null;
  }
  if (!/^[A-Za-z0-9._][A-Za-z0-9._/-]*$/.test(stripped)) return null;
  if (/^\d+(?:\.\d+)*$/.test(stripped)) return null;
  return stripped;
}

function validSpecKey(key) {
  return key.split("/").every((component) => /^[a-z0-9][a-z0-9-]*$/.test(component));
}

function discoverSpecKeys(root, prefix = "") {
  const keys = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error("Symbolic link in specs directory");
    if (entry.isDirectory() && !entry.name.startsWith(".")) {
      const key = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (!validSpecKey(key)) throw new Error("Invalid capability spec scope");
      keys.push(...discoverSpecKeys(path.join(root, entry.name), key));
    }
    if (entry.name === "spec.md") {
      if (!entry.isFile() || !prefix) throw new Error("Invalid capability spec file");
      keys.push(prefix);
    }
  }
  return keys;
}

function extractSpecNamesFromText(text) {
  const specs = new Set();
  if (!text) return specs;
  for (const m of text.matchAll(/\bopenspec\/specs\/([a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*?)(?:\/spec\.md|\/)?(?:\.)?(?=$|[#`\s"'“”‘’()[\]{}<>,;:!?*_~])/g)) {
    specs.add(m[1]);
  }
  return specs;
}

function extractBriefDependencies(data, body, project, wave) {
  const deps = [];
  const seen = new Set();
  if (data.depends_on && data.depends_on !== "none") {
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
      const link = match[1].trim();
      const normalizedLink = path.posix.normalize(link.replace(/\\/g, "/"));
      const linkedProject = /(?:^|\/)projects\/([^/]+)\//.exec(normalizedLink)?.[1];
      const rawTarget = path.posix.basename(wave ? normalizedLink : link, ".md");
      const source = `section "${currentHeading}"`;
      const id = wave ? (validChangeId(rawTarget) ? rawTarget : null) : extractChangeIdToken(rawTarget);
      if ((linkedProject && linkedProject !== project) || (wave && !id)) {
        deps.push({ target: null, unresolvedLink: link, source });
        continue;
      }
      if (!id || seen.has(`explicit:${id}`) || seen.has(`body:${id}`)) continue;
      seen.add(`body:${id}`);
      deps.push({ target: id, explicit: false, source });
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
