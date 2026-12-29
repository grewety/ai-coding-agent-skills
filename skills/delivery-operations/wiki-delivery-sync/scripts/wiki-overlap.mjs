import { markdownOutsideCode, portabilityLanes } from "./wiki-markdown.mjs";
import { briefReviewPolicy, briefReviewProblem, reviewHint } from "./wiki-review-gates.mjs";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import {
  briefLinks, changeMetadata, inspectPlanning, extractBriefDependencies, readGoalContract, extractMarkdownSection, extractBacktickSpans, resolveScopeToken,
  normalizeScopePath, validSpecKey, extractSpecNamesFromText, collapseRedundantPaths, pathsOverlap,
} from "./wiki-briefs.mjs";
import { mergeTarget, validateContribution, briefIdClaims, fileSnapshot, git, lanes, matchesBriefIdentity, parseFrontmatter, projectRepository, projectPlaybook, readText, safeVaultPath, sameNativePath, sha256Hex, validCalendarDate, validChangeId } from "./lib.mjs";
import { checkoutInventory } from "./wiki-runtime.mjs";
import { readConfig, resolveStore, storeSettings } from "./scaffold-paths.mjs";
import { boundRepositoryState, productStoreInventory, readBindings } from "./scaffold.mjs";
import { claimProjectConfigured, claimProjection, validShippedBrief } from "./wiki-claims.mjs";
import { declaredPulls, githubRepo, matchesHead, pullIdentity, readClaim, sameBranchClaim, sameRemote } from "./wiki-publication-evidence.mjs";
import { discoverWorktrees, gitAbsolutePath, verifyRegisteredWorktree, worktreeMatchesBrief, readLaneBriefs, readShippedBriefs, locateActiveBrief, localWikiBindings, projectFile, requireProject } from "./wiki.mjs";

export { renderOverlapCheck } from "./wiki-help.mjs";
export {
  readGoalContract, extractMarkdownSection, extractBacktickSpans, resolveScopeToken, normalizeScopePath,
  validSpecKey, extractSpecNamesFromText, collapseRedundantPaths, pathsOverlap,
} from "./wiki-briefs.mjs";

export function overlapCheck(root, options = {}) {
  const project = requireProject(root, options.project, "overlap-check");
  const ids = (options.changeIds ?? []).map((id) => String(id).trim()).filter(Boolean);
  if (ids.length < (options.online ? 1 : 2)) {
    throw new Error(
      'overlap-check requires at least 2 <change_id> arguments.\nHint: run "node scripts/wiki.mjs overlap-check --help" for usage.',
    );
  }
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`Duplicate change_id "${id}" passed to overlap-check.\nHint: pass 2 or more distinct brief IDs.`);
    seen.add(id);
  }
  return createOverlapCheck(root, project, options)(ids);
}

export function verifiedShipment(item, project, target) {
  try {
    validateContribution(item.data, "shipped", target);
  } catch {
    return false;
  }
  if (target && Object.hasOwn(item.data, "upstream_pr") &&
      (!/^[a-f0-9]{64}$/i.test(item.data.receipt_sha256) || !/^[a-f0-9]{40}$/i.test(item.data.shipped_commit))) return false;
  return matchesBriefIdentity(item, project, "shipped") && validShippedBrief(item);
}

export function createOverlapCheck(root, project, { wave = false, online = false, githubApi, claimEvidence, nowIds, ...options } = {}) {
  const repoContext = loadProjectRepoContext(root, project, options.listStores ?? options.fixture?.listStores, wave);
  if (wave && !repoContext.repoRoot) throw new Error("Missing verified repository identity for wave planning");
  const profileFile = projectFile(root, project, "PROJECT.md");
  const profile = existsSync(profileFile) ? projectPlaybook(readText(profileFile)) : { companions: [], missing: [] };
  if (profile.missing.length) throw new Error(`[project-playbook] Missing playbook entries for: ${profile.missing.join(", ")}`);
  const target = mergeTarget(profile.data ?? {});
  const review = wave ? briefReviewPolicy(root, project, profile.data) : null;
  const companions = new Set(profile.companions.map((item) => { const norm = normalizeScopePath(item); if (!norm) throw new Error("Invalid companion scope path"); return norm; }));
  const shipped = readShippedBriefs(root, project);
  const shippedIds = new Set();
  const activeLaneById = new Map();
  const activeClaims = wave ? new Map() : null;
  for (const lane of lanes) {
    for (const item of readLaneBriefs(root, project, lane, { includeInvalid: wave })) {
      if (item.data.change_id) activeLaneById.set(item.data.change_id, lane);
      if (activeClaims) countBriefClaims(item, activeClaims);
    }
  }

  const shippedClaims = wave ? new Map() : null;
  if (shippedClaims) for (const item of shipped) countBriefClaims(item, shippedClaims);
  for (const item of shipped) {
    const id = item.data.change_id;
    if (verifiedShipment(item, project, target) &&
        !activeLaneById.has(id) && (!shippedClaims || (shippedClaims.get(id) === 1 && !activeClaims.has(id)))) shippedIds.add(id);
  }
  const configured = !wave && claimProjectConfigured(root, project);
  return (ids) => {
    const candidateNotes = online ? new Map() : null;
    const claims = configured ? claimProjection(root, project, ids, { ...options, online }) : claimEvidence;
    const result = compareBriefs(root, project, ids, {
      repoContext, companions, shippedIds, activeLaneById, activeClaims, shippedClaims, candidateNotes, claims, nowIds, review,
    });
    if (claims) {
      result.claims = claims;
      for (const id of ids) {
        const observation = claims[id];
        const blockers = observation?.dependencies?.blockers;
        // Active Drivers are compared for scope, not selected for a new lease.
        if (nowIds?.has(id)) {
          if (observation?.result === "foreign-claim" && observation.live) continue;
          if (observation?.result === "dependency-blocked" && blockers?.length &&
              blockers.every(target => target !== id && nowIds.has(target))) continue;
        }
        if (!observation || ["foreign-claim", "pending-unverifiable", "claim-lost", "dependency-blocked", "cas-conflict"].includes(observation.result)) {
          const type = observation?.result ?? "pending-unverifiable";
          const prerequisites = type === "dependency-blocked" && Array.isArray(blockers)
            ? blockers.filter(validChangeId) : [];
          const detail = `${id} claim or prerequisite: ${type}` +
            (prerequisites.length ? " on " + prerequisites.join(", ") : "");
          result.conflicts.push({ type, briefs: [id, ...prerequisites], detail });
        }
      }
      result.ok = result.conflicts.length === 0;
    } else {
      result.claimStatus = "pending-unverifiable";
    }
    if (!online) return result;
    try {
      const { repository, host } = repoContext;
      const active = readLaneBriefs(root, project, "now", {includeInvalid:true}).map((item) => {
        const candidate = candidateNotes.get(item.data.change_id);
        if (candidate && (candidate.file !== item.file || candidate.digest !== fileSnapshot(item.file).digest)) {
          throw new Error("Active candidate changed during remote observation");
        }
        if (!matchesBriefIdentity(item,project,"now")) throw new Error("Invalid active brief identity for remote observation");
        return candidate ? { file: candidate.file, data: candidate.data } : item;
      });
      const activeIds = new Set(active.map(({data})=>data.change_id));
      const candidates = [...candidateNotes].filter(([id])=>!activeIds.has(id)).map(([,item])=>item);
      const github = verifyProjectClaims(host, repository, profile.data, [...active, ...candidates], githubApi);
      const remoteConflicts = github.findings.map((detail) => ({ type: "remote_claim", detail }));
      for (const brief of result.briefs) {
        const claim = github.claims.get(brief.changeId);
        for (const pull of github.pulls) {
          if (claim.pulls.includes(pull.number) && matchesHead(pull, claim)) continue;
          const files = github.changedPaths(pull);
          const intersections = files.filter((file) => brief.paths.some((scope) =>
            pathsOverlap(scope, file) || (extractSkillPackage(scope) && extractSkillPackage(scope) === extractSkillPackage(file))));
          if (!intersections.length) continue;
          remoteConflicts.push({ type: "remote_overlap", briefs: [brief.changeId], pull: pull.number,
            branch: pull.headRef, paths: intersections,
            detail: `${brief.changeId} overlaps PR #${pull.number} (${pull.headRepo}:${pull.headRef}) at ${intersections.join(", ")}` });
        }
      }
      github.assertCurrent();
      for (const candidate of candidateNotes.values()) {
        const file = safeVaultPath(root,path.relative(root,candidate.file));
        if (candidate.digest !== fileSnapshot(file).digest) throw new Error("Candidate changed during remote observation");
      }
      result.conflicts.push(...remoteConflicts);
      result.online = "verified";
    } catch (error) {
      result.online = "incomplete";
      result.conflicts.push({ type: "remote_evidence_incomplete", detail: error.message });
    }
    return { ...result, ok: result.conflicts.length === 0 };
  };
}

function decodePages(stdout) {
  const pages = [];
  let start, depth = 0, quoted = false;
  for (let i = 0; i < stdout.length; i++) {
    const char = stdout[i];
    if (!depth) {
      if (" \t\r\n".includes(char)) continue;
      if (char !== "[") throw new SyntaxError("Expected a GitHub page array");
      start = i;
    }
    if (quoted && char === "\\") i++;
    else if (char === '"') quoted = !quoted;
    else if (!quoted && char === "[") depth++;
    else if (!quoted && char === "]" && --depth === 0) {
      pages.push(JSON.parse(stdout.slice(start, i + 1)));
    }
  }
  if (depth) throw new SyntaxError("Incomplete GitHub page");
  // A lone [] is one empty page. Only unwrap a nonempty collection of pages.
  if (pages.length === 1 && pages[0].some(Array.isArray)) {
    if (!pages[0].every(Array.isArray)) throw new SyntaxError("Invalid GitHub page collection");
    return pages[0];
  }
  return pages;
}

export function requestGitHub(host, endpoint, paginate) {
  const command = spawnSync("gh", ["api", "--hostname", host, "--method", "GET",
    ...(paginate ? ["--paginate"] : []), endpoint], {
    encoding: "utf8", timeout: 45_000, maxBuffer: 32 * 1024 * 1024,
  });
  if (command.error || command.status !== 0) throw new Error(`GitHub query unavailable for ${endpoint}`, { cause: command.error });
  return paginate ? decodePages(command.stdout) : JSON.parse(command.stdout);
}

export function verifyProjectClaims(host, repository, profile, active, api) {
  const target = mergeTarget(profile ?? {});
  if (!target) return verifyRemoteClaims(host, repository, active, api);
  return verifyRemoteClaims(host, target.repo, active.map(item => ({
    ...item, data: { ...item.data, head_repository: repository, prs: declaredPulls(item) },
  })), api, repository);
}

export function verifyRemoteClaims(host, repository, active, api = requestGitHub, issueRepository = repository) {
  if (host !== "github.com" && !/^[a-z0-9.-]+\.ghe\.com$/.test(host ?? "")) throw new Error("unsupported remote provider");
  if (!githubRepo.test(repository ?? "") || !githubRepo.test(issueRepository ?? "")) throw new Error("repository identity unverified");
  const identity = { host, repository };
  const get = (endpoint, paginate = false) => api(host, `repos/${repository}/${endpoint}`, paginate);
  const readPull = (number) => {
    const pull = pullIdentity(get(`pulls/${number}`), identity);
    if (pull.number !== number) throw new Error("Pull request number changed");
    return pull;
  };
  const listPulls = () => {
    const pages = get("pulls?state=open&per_page=100", true);
    if (!Array.isArray(pages) || !pages.length || !pages.every(Array.isArray)) throw new Error("Open pull request pagination incomplete");
    const pulls = pages.flat().map((row) => pullIdentity(row, identity)).sort((a, b) => a.number - b.number);
    if (pulls.some(({ state }) => state !== "open") || new Set(pulls.map(({ number }) => number)).size !== pulls.length) {
      throw new Error("Open pull request inventory changed");
    }
    return pulls;
  };
  const claims = new Map();
  for (const { data } of active) {
    if (claims.has(data.change_id)) throw new Error("Duplicate active change identity");
    const claim = readClaim(data, { ...identity, issueRepository });
    for (const other of claims.values()) {
      if (sameBranchClaim(claim,other) || claim.pulls.some((number)=>other.pulls.includes(number))) {
        throw new Error("Active PR or head branch is claimed by multiple briefs");
      }
    }
    claims.set(data.change_id, claim);
  }
  const pulls = listPulls();
  const findings = [];
  for (const [id,claim] of claims) {
    for (const number of claim.issues) {
      const issue = api(host, `repos/${issueRepository}/issues/${number}`, false);
      if (issue?.number !== number || issue.pull_request ||
          !sameRemote(issue.html_url, `https://${host}/${issueRepository}/issues/${number}`) ||
          !["open", "closed"].includes(issue.state)) throw new Error("Issue identity unavailable");
      if (issue.state !== "open") findings.push(`${id} declares closed issue #${number}`);
    }
    for (const number of claim.pulls) {
      const pull = readPull(number);
      if (pull.state !== "open" || !matchesHead(pull, claim)) {
        findings.push(`${id} declares PR #${number} with inactive state or different head`);
      } else if (!pulls.some((listed) => JSON.stringify(listed) === JSON.stringify(pull))) {
        throw new Error("Declared pull request changed during inventory");
      }
    }
    for (const pull of pulls) {
      if (sameRemote(pull.headRepo, claim.headRepo) && pull.headRef === claim.branch && !claim.pulls.includes(pull.number)) {
        findings.push(`Unlinked open PR #${pull.number} on claimed branch ${claim.branch} (${id})`);
      }
    }
  }
  const comparisons = new Map();
  return {
    identity, claims, pulls, findings,
    changedPaths(pull) {
      if (comparisons.has(pull.number)) return comparisons.get(pull.number);
      const compared = get(`compare/${pull.baseSha}...${pull.headSha}`);
      if (compared?.base_commit?.sha !== pull.baseSha || !Array.isArray(compared.files) || compared.files.length >= 300 ||
          !Array.isArray(compared.commits) || (compared.commits.at(-1)?.sha ?? compared.merge_base_commit?.sha) !== pull.headSha) {
        throw new Error(`PR #${pull.number} immutable comparison has incomplete file evidence`);
      }
      const safeRemotePath = (file) => typeof file === "string" && !file.includes("\\") &&
        !/[\x00-\x1f]/.test(file) && file.split("/").every((part) => part && part !== "." && part !== "..");
      const files = new Set();
      for (const file of compared.files) {
        if (!safeRemotePath(file?.filename) || (file.status === "renamed" && !safeRemotePath(file.previous_filename))) {
          throw new Error(`PR #${pull.number} comparison contains an invalid path`);
        }
        files.add(file.filename);
        if (file.status === "renamed") files.add(file.previous_filename);
      }
      if (JSON.stringify(readPull(pull.number)) !== JSON.stringify(pull)) throw new Error(`PR #${pull.number} refs changed during comparison`);
      const result = [...files].sort();
      comparisons.set(pull.number, result);
      return result;
    },
    assertCurrent() {
      if (JSON.stringify(listPulls()) !== JSON.stringify(pulls)) throw new Error("Open pull request inventory changed");
    },
  };
}

function countBriefClaims(item, claims) {
  for (const id of briefIdClaims(item)) {
    claims.set(id, (claims.get(id) ?? 0) + 1);
  }
}

function compareBriefs(root, project, ids, {
  repoContext, companions, shippedIds, activeLaneById, activeClaims, shippedClaims, candidateNotes, claims, nowIds, review,
}) {
  const wave = activeClaims !== null;
  const sharedCompanions = new Set();
  const candidateSet = new Set(ids);
  const summaries = [];
  const conflicts = [];
  const addConflict = (type, briefs, detail) => conflicts.push({ type, briefs, detail });

  for (const changeId of ids) {
    const file = locateActiveBrief(root, project, changeId);
    if ((activeClaims || candidateNotes) && !lstatSync(file).isFile()) throw new Error("Expected a regular brief file.");
    const snapshot = candidateNotes || nowIds ? fileSnapshot(file) : null;
    const bytes = snapshot?.bytes ?? readFileSync(file);
    const { data, body } = parseFrontmatter(bytes.toString("utf8"));
    const lane = path.basename(path.dirname(file));
    if (candidateNotes) {
      if (!matchesBriefIdentity({file,data}, project, lane) || data.change_id !== changeId) {
        throw new Error(`Invalid online candidate brief identity: ${changeId}`);
      }
      candidateNotes.set(changeId, {file,data,digest:snapshot.digest});
    }
    if (activeClaims) {
      const expectedLane = nowIds?.has(changeId) ? "now" : "next";
      if (!matchesBriefIdentity({ file, data }, project, expectedLane) || lane !== expectedLane ||
        activeClaims.get(changeId) !== 1 || shippedClaims.has(changeId)) {
        throw new Error("Ambiguous brief identity. Check the filename, project, change_id and lane.");
      }
      if (lane === "next") {
        const problem = briefReviewProblem(review, { data, body });
        if (problem) addConflict(problem, [changeId], reviewHint(review));
      }
      if (data.depends_on && data.depends_on !== "none" &&
        (!/^[^,\s]+(?:(?:\s*,\s*|\s+)[^,\s]+)*$/.test(data.depends_on) ||
          !data.depends_on.split(/[\s,]+/).every(validChangeId))) {
        throw new Error("Invalid depends_on. Use full brief IDs or none.");
      }
    }
    const { paths, specs, readonlyScope, dependencies, unresolvedScope } =
      extractBriefScope(changeId, data, body, repoContext, wave, Boolean(candidateNotes));
    const exclusivePaths = paths.filter((file) => !companions.has(file));
    summaries.push({
      changeId,
      lane: data.lane ?? lane,
      paths,
      exclusivePaths,
      companionPaths: paths.filter((p) => companions.has(p)),
      readonlyScope,
      specs,
      dependencies: dependencies.filter(({ target }) => target !== null),
      ...(activeClaims && { declaresDependencies: Boolean(data.depends_on), sourceSha256: sha256Hex(bytes), sourceData: data }),
    });

    if (!paths.length && !specs.length && !readonlyScope) {
      addConflict("unknown_scope", [changeId],
        `${changeId} declares no extractable scope paths or capability specs (fail-closed)`);
    }
    if (paths.length && !exclusivePaths.length) {
      addConflict("companion_only_scope", [changeId],
        `${changeId} declares only parallel companions (fail-closed)`);
    }
    for (const token of unresolvedScope) {
      addConflict("unresolved_scope", [changeId],
        `${changeId} has unresolved scope token ${JSON.stringify(token)}; declare concrete paths.`);
    }

    for (const { target, source, explicit, unresolvedLink } of dependencies) {
      if (target === null) {
        addConflict("unresolved_prerequisite", [changeId],
          `${changeId} has an unresolved prerequisite link ${JSON.stringify(unresolvedLink)} (${source}); use a full brief ID in this project.`);
        continue;
      }
      if (target === changeId) {
        if (activeClaims) addConflict("self_dependency", [changeId], `${changeId} depends on itself (${source})`);
        continue;
      }
      // Only a dependency between two verified Now entries is outside this choice.
      if (nowIds?.has(changeId) && nowIds.has(target)) continue;
      if (candidateSet.has(target)) {
        addConflict("mutual_dependency", [changeId, target],
          `${changeId} references parallel candidate ${target} (${source})`);
      } else if (!claims && (explicit || activeClaims) && !shippedIds.has(target)) {
        const lane = activeLaneById.get(target);
        addConflict("unmet_prerequisite", [changeId, target], activeClaims
            ? `${changeId} depends on ${target} (${source}); ${lane ? `still in briefs/${lane}/` : "no verified shipped brief"}`
            : `${changeId} depends_on unshipped brief ${target}${lane ? ` (in briefs/${lane}/)` : ""}`);
      } else if (!claims && !explicit && activeLaneById.has(target)) {
        const lane = activeLaneById.get(target);
        addConflict("unmet_prerequisite", [changeId, target],
          `${changeId} references unshipped brief ${target} in briefs/${lane}/ (${source})`);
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
      for (const spec of left.specs) {
        if (!right.specs.includes(spec)) continue;
        conflicts.push({
          type: "spec_overlap", briefs: [left.changeId, right.changeId], spec,
          detail: `${left.changeId} and ${right.changeId} both modify capability spec "${spec}"`,
        });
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

function loadProjectRepoContext(root, project, listStores, wave = false, skipUnbound = false) {
  const projFile = projectFile(root, project, "PROJECT.md");
  if (!existsSync(projFile) || !lstatSync(projFile).isFile()) throw new Error("Missing or invalid PROJECT.md for overlap-check");
  const projData = parseFrontmatter(readText(projFile)).data;
  const repository = projectRepository(projData, project);
  const binding = readBindings(localWikiBindings(root)).find((entry) => entry.project_key.toLowerCase() === project.toLowerCase());
  if (skipUnbound && !binding) return null;
  if (binding && (binding.project_key !== project || binding.repository !== repository)) throw new Error("PROJECT.md disagrees with private binding");
  let repoRoot = project === "wiki" && !repository ? root : null;
  const host = binding?.repository_host ?? "github.com";
  if (repository) {
    const state = binding ? boundRepositoryState(binding.repository_root, repository, host) : "missing private binding";
    if (state === "verified") repoRoot = binding.repository_root;
    else if (wave || state !== "missing path" || !storeSettings(projData, binding).externalStore) {
      throw new Error(`Repository identity could not be verified for overlap-check (${state})`);
    }
  }
  if (!repoRoot || !existsSync(repoRoot) || git(repoRoot, ["rev-parse", "--git-dir"], { allowFailure: true }).status !== 0) {
    return { project, hasExternalRepo: Boolean(repository), repoRoot: null, repoFiles: null, filesByBasename: new Map(), skillDirs: new Map(), topDirs: new Set(), worktrees: [] };
  }

  const store = resolveStore(root, projData, binding, listStores);
  function dedicatedCheckout(repository_root) {
    const linked = resolveStore(root, projData, { ...binding, repository_root }, listStores);
    if (linked.checkout !== "dedicated" || linked.openspecStoreId !== store.openspecStoreId) {
      throw new Error("Verify dedicated worktree binding via worktree-lifecycle.mjs and --store " + store.openspecStoreId);
    }
    return linked.openspecStoreRoot;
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
    repository,
    host,
    ...store,
    projData, binding,
    dedicatedCheckout,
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

export function directoryPresent(root, relative) {
  const entry = lstatSync(safeVaultPath(root, relative), { throwIfNoEntry: false });
  if (entry && !entry.isDirectory()) throw new Error("Expected an OpenSpec directory");
  return Boolean(entry);
}

export function storeOwnership(root, project, product, store) {
  const configured = store.externalStore;
  const shadow = directoryPresent(root, `projects/${project}/openspec/specs`);
  // Planning directories can mask a pointer in normal store resolution.
  if (!store.checkout && Object.hasOwn(readConfig(product), "store")) throw new Error("Unresolved product pointer");
  // The final retirement can leave only archived deltas in the vault.
  if (!configured && !shadow && (directoryPresent(product, "openspec") ||
      !directoryPresent(root, `projects/${project}/openspec/changes/archive`))) return null;
  const primary = productStoreInventory(product, store);
  if (!configured && primary.conflict) return null;
  const mode = configured ? "external-store" : "shadow-store";
  return { mode, primary };
}

// The bound checkout establishes ownership. A Driver cannot change it by staging a stub.
export function inspectStoreGuard(root, project, driverRoot, listStores, head) {
  const file = safeVaultPath(root, `projects/${project}/PROJECT.md`);
  const profile = parseFrontmatter(fileSnapshot(file).bytes.toString("utf8")).data;
  const repository = projectRepository(profile, project);
  if (!repository) {
    if (driverRoot) throw new Error("Missing product repository");
    return null;
  }
  const binding = readBindings(localWikiBindings(root)).find(entry => entry.project_key === project);
  if (!binding || binding.repository !== repository ||
      boundRepositoryState(binding.repository_root, repository, binding.repository_host) !== "verified") {
    throw new Error("Unverified store guard binding");
  }
  const product = binding.repository_root;
  const store = resolveStore(root, profile, binding, listStores);
  const owner = storeOwnership(root, project, product, store);
  if (!owner) return null;
  const { mode, primary } = owner;
  let inventory = primary;
  if (driverRoot) {
    if (!sameNativePath(checkoutInventory(product).common, checkoutInventory(driverRoot).common)) {
      throw new Error("Driver checkout belongs to another repository");
    }
    if (head && git(driverRoot, ["rev-parse", "HEAD"]).stdout.trim() !== head) throw new Error("Driver HEAD changed");
    const driver = resolveStore(root, profile, { ...binding, repository_root: driverRoot }, listStores);
    if (driver.openspecStoreId !== store.openspecStoreId || driver.checkout !== store.checkout) {
      throw new Error("Driver store pointer changed");
    }
    inventory = productStoreInventory(driverRoot, driver, head);
  }
  const present = inventory.stub;
  const conflict = primary.conflict || inventory.conflict;
  const blocked = conflict || (store.externalStore && present);
  const message = conflict ? "Tracked product openspec/ conflicts with store custody." :
    present ? "Unexpected product openspec/ directory. Preserve files and verify the diff before copying." : null;
  return { project, mode, blocked, untracked: present && !conflict, message };
}

export function checkDriverStore(root, project, driverRoot, mode, head, listStores) {
  requireProject(root, project, "wave-plan");
  if (!driverRoot || !["shadow-store", "external-store"].includes(mode)) throw new Error("Missing Driver store context");
  if (typeof head !== "string" || !/^[0-9a-f]{40}$/.test(head)) throw new Error("Expected full Driver HEAD");
  const guard = inspectStoreGuard(root, project, driverRoot, listStores, head);
  if (!guard || guard.mode !== mode || guard.blocked) throw new Error(guard?.message || "Store custody changed");
  if (git(driverRoot, ["rev-parse", "HEAD"]).stdout.trim() !== head) throw new Error("Driver HEAD changed");
  return guard;
}

function capabilityRoot(root, repo) {
  if (!repo.repository) return repo.repoRoot;
  const owner = storeOwnership(root, repo.project, repo.repoRoot, repo);
  if (!owner) return repo.repoRoot;
  if (owner.mode === "shadow-store") return safeVaultPath(root, `projects/${repo.project}`);
  if (owner.primary.conflict || owner.primary.stub) throw new Error("External store conflict");
  return repo.openspecStoreRoot;
}

function checkDeclaredSpecs(base, scope, id, findings) {
  for (const key of scope.declaredSpecs) {
    const name = `openspec/specs/${key}/spec.md`;
    const file = safeVaultPath(base, name);
    if (!lstatSync(file, { throwIfNoEntry: false })) findings.push(`${id} has missing scope ${name}`);
    else fileSnapshot(file);
  }
}

export function lintNextBriefs(root, project, options = {}) {
  const messages = [];
  let next;
  for (const lane of portabilityLanes) {
    const briefs = readLaneBriefs(root, project, lane, { includeInvalid: true, snapshot: true });
    if (lane === "next") next = briefs;
    for (const item of briefs) {
      if (item.invalid) continue;
      const file = path.relative(root, item.file).split(path.sep).join("/");
      for (const link of briefLinks(root, file, item.source.bytes.toString("utf8"))) {
        const message = `${file}:${link.line}: ${link.message}`;
        if (link.severity === "info" && options.onAdvisory) options.onAdvisory(message);
        else messages.push(message);
      }
    }
  }
  const storeProblems = new Set();
  try {
    messages.push(...lintNextScope(root, project, options, next, storeProblems));
  } catch (error) {
    if (!messages.length && !storeProblems.size) throw error;
    messages.push(error.code ? "Readiness check failed. Inspect the vault and repository." : error.message.split("\n", 1)[0]);
  }
  if (storeProblems.size) {
    // Doctor displays the complete error. Wave planning also needs the blocking reasons separately.
    throw Object.assign(new Error([...messages, ...storeProblems].join("\n")),
      { code: "WIKI_SCOPE_STORE", findings: messages, storeProblems: [...storeProblems] });
  }
  return messages;
}

function lintNextScope(root, project, options, next, storeProblems) {
  const repo = loadProjectRepoContext(root, project, options.listStores ?? options.fixture?.listStores, false, !next.length);
  if (!repo?.repoRoot) {
    if (!next.length) return [];
    throw new Error("Missing verified repository for readiness lint");
  }
  const { findings } = inspectPlanning(repo.openspecStoreRoot ?? repo.repoRoot, repo.projData, repo.binding);
  const scopes = [];
  let specRoot;
  for (const item of next) {
    if (!matchesBriefIdentity(item, project, "next")) {
      findings.push(`${path.basename(item.file)} has invalid next brief identity`);
      continue;
    }
    const { data, data: { change_id: id } } = item;
    let scope;
    try {
      scope = extractBriefScope(id, data, item.body, repo, true);
    } catch (error) {
      findings.push(`${id} has unusable scope (${error.message})`);
      continue;
    }
    for (const token of scope.unresolvedScope) findings.push(`${id} has unusable scope ${token}`);
    const storeProblem = "Cannot verify OpenSpec store or declared specs for " + id + ".";
    if (scope.declaredSpecs.size) {
      try {
        specRoot ??= capabilityRoot(root, repo);
        checkDeclaredSpecs(specRoot, scope, id, findings);
      } catch {
        storeProblems.add(storeProblem);
      }
    }
    const observedDirectories = new Set();
    const plannedDirectories = new Set();
    for (const name of new Set([...scope.paths,...scope.declaredPaths.keys()])) {
      if (name === ".") continue;
      // Declared capabilities were checked independently of collapsed overlap paths.
      const key = name.startsWith("openspec/specs/") ? name.slice("openspec/specs/".length) : "";
      const specPath = name === "openspec/specs" || key.length > 0;
      if (scope.declaredSpecs.has(key)) continue;
      const declaredSpecFile = key.endsWith("/spec.md") && scope.declaredSpecs.has(path.posix.dirname(key));
      if (declaredSpecFile && scope.declaredPaths.get(name) !== "directory") continue;
      try {
        const external = repo.externalStore && (name === "openspec" || name.startsWith("openspec/"));
        const planningRoot = external ? scope.planningRoot : repo.repoRoot;
        if (specPath) specRoot ??= capabilityRoot(root, repo);
        const base = specPath ? specRoot : planningRoot;
        const absolute = safeVaultPath(base, name);
        const existing = lstatSync(absolute, { throwIfNoEntry: false });
        const declared = scope.declaredPaths.get(name);
        if (existing) {
          if (existing.isDirectory()) observedDirectories.add(name);
          else if (declared === "directory") {
            findings.push(`${id} declares directory scope ${name} but the path is not a directory`);
          }
          continue;
        }
        // Inferred change deltas may introduce new capabilities.
        if (external && key && scope.specs.includes(key) &&
            lstatSync(safeVaultPath(base, "openspec/specs"), { throwIfNoEntry: false })?.isDirectory()) continue;
        if (declared === "directory" && !repo.repoFiles.has(name)) plannedDirectories.add(name);
        const parent = path.posix.dirname(name);
        if (declared === "file" &&
            lstatSync(parent === "." ? base : safeVaultPath(base, parent), { throwIfNoEntry: false })?.isDirectory()) continue;
      } catch (error) {
        if (specPath) storeProblems.add(storeProblem);
        else findings.push(`${id} has unsafe or inaccessible scope ${name} (${error.code ?? error.message})`);
        continue;
      }
      findings.push(`${id} has missing scope ${name}`);
    }
    const skillPackages = new Set(scope.paths.map((name) => extractSkillPackage(name, (candidate) =>
      observedDirectories.has(candidate) || repo.directories.has(candidate) || plannedDirectories.has(candidate))).filter(Boolean));
    scopes.push({ id, ...scope, observedDirectories, skillPackages });
  }
  for (const [index, left] of scopes.entries()) {
    for (const right of scopes.slice(index + 1)) {
      if (left.dependencies.some(({ target }) => target === right.id) || right.dependencies.some(({ target }) => target === left.id)) continue;
      const common = [...right.skillPackages].filter((skill) => left.skillPackages.has(skill));
      const capabilityPaths = new Set([left,right].flatMap(({paths,specs,declaredPaths,observedDirectories}) => [
        ...specs.map((spec) => `openspec/specs/${spec}`),
        ...paths.map((name) => /^(openspec\/specs\/.+?)\/spec\.md$/.exec(name)?.[1]).filter(Boolean),
        ...[...declaredPaths.keys()].filter((name) => {
          const prefix="openspec/specs/";
          return name.startsWith(prefix)&&validSpecKey(name.slice(prefix.length))&&
            (declaredPaths.get(name)==="directory"||observedDirectories.has(name)||repo.directories.has(name));
        }),
      ]));
      for (const capability of capabilityPaths) {
        if ([left,right].every(({paths}) => paths.some((name) => pathsOverlap(name, capability)))) common.push(capability);
      }
      if (common.length) findings.push(`${left.id} and ${right.id} have unsequenced scope overlap at ${common.join(", ")}`);
    }
  }
  return findings;
}

function extractBriefScope(changeId, data, body, repoContext, wave, online = false) {
  const pathSet = new Set();
  const specSet = new Set();
  const unresolvedScope = new Set();
  const declaredPaths = new Map();
  const scopeSection = extractMarkdownSection(body, "Scope");

  function addDeclaredSpecs(list) {
    for (const part of list.split(",")) {
      const key = part.trim();
      if (!key) throw new Error(`Invalid scope_specs for ${changeId}. Use comma-separated capability keys.`);
      if (key !== "none") specSet.add(key);
    }
  }
  if (data.scope_specs !== undefined && data.scope_specs !== null) addDeclaredSpecs(String(data.scope_specs));
  for (const line of markdownOutsideCode(scopeSection)) {
    const declaration = /^\s*(?:[-*+]\s+)?scope_specs:\s*([a-z0-9/-]+(?:\s*,\s*[a-z0-9/-]+)*)\s*$/.exec(line);
    if (declaration) addDeclaredSpecs(declaration[1]);
  }

  const declaredSpecs = new Set(specSet);
  const { paths, specs, planningRoot } = readOpenSpecChangeScope(changeId, repoContext);
  for (const file of paths) pathSet.add(file);
  for (const spec of specs) specSet.add(spec);

  const explicitPaths = data.scope_paths?.trim();
  const declaresReadonly = /^none$/i.test(explicitPaths ?? "");
  if (explicitPaths && !declaresReadonly) {
    const pathGates = wave && repoContext.projData.custom_review_gates?.some(gate => gate.trigger.startsWith("paths:"));
    for (const raw of explicitPaths.split(",")) {
      const norm = normalizeScopePath(raw);
      if (!norm || /^none$/i.test(raw.trim())) throw new Error("Invalid explicit brief scope path");
      pathSet.add(norm);
      if (pathGates && !/[/\\]$/.test(raw.trim()) && repoContext.directories.has(norm)) {
        throw new Error("Append '/' to directory scope '" + raw.trim() + "' when path review gates are configured");
      }
      if (/[/\\]$/.test(raw.trim())) declaredPaths.set(norm,"directory");
      else if (!declaredPaths.has(norm)) declaredPaths.set(norm,"file");
    }
  }
  if (!explicitPaths && (wave || online || !paths.length)) {
    const plannedPaths = [...pathSet];
    for (const span of extractBacktickSpans(scopeSection)) {
      const resolved = resolveScopeToken(span, repoContext).filter((file) => !online ||
        repoContext.repoFiles?.has(file) || repoContext.directories?.has(file));
      const capabilities = extractSpecNamesFromText(span);
      if ((wave || online) && !resolved.length && /[/\\*?\[\]{}]|(?:^|\s)[\w.-]+\.[a-z0-9]+(?:$|\s)/i.test(span)) {
        const normalized = normalizeScopePath(span);
        const coveredPath = normalized && plannedPaths.some((file) => file === "." || file === normalized || normalized.startsWith(file + "/"));
        const reference = normalizeScopePath(span.split("#", 1)[0]);
        const coveredSpec = [...capabilities].some((capability) => {
          const specPath = `openspec/specs/${capability}`;
          return reference === specPath || reference === `${specPath}/spec.md` || reference === `specs/${capability}/spec.md`;
        });
        if (!coveredPath && !coveredSpec) unresolvedScope.add(span);
      }
      for (const file of resolved) pathSet.add(file);
      for (const cap of capabilities) specSet.add(cap);
    }
  }

  for (const cap of extractSpecNamesFromText(scopeSection)) specSet.add(cap);

  for (const spec of specSet) {
    if (!validSpecKey(spec)) throw new Error("Invalid capability spec scope");
    pathSet.add(`openspec/specs/${spec}`);
  }
  const dependencies = extractBriefDependencies(data, body, repoContext.project, wave);
  return {
    planningRoot,
    declaredSpecs,
    paths: collapseRedundantPaths([...pathSet]),
    specs: [...specSet].sort(),
    dependencies,
    declaredPaths,
    unresolvedScope,
    readonlyScope: declaresReadonly && !pathSet.size && !specSet.size,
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
  const roots = repoContext.checkout === "dedicated" && rootsToCheck.length ?
    [...rootsToCheck.map(repoContext.dedicatedCheckout), repoContext.openspecStoreRoot] :
    repoContext.externalStore ? [repoContext.openspecStoreRoot] : [...rootsToCheck, repoContext.repoRoot];
  for (const candidateRoot of new Set(roots)) {
    const changeDir = safeVaultPath(candidateRoot, `openspec/changes/${changeId}`);
    if (!existsSync(changeDir)) {
      if (!repoContext.externalStore && rootsToCheck.includes(candidateRoot)) throw new Error("Missing change directory in matching worktree");
      continue;
    }
    if (!lstatSync(changeDir).isDirectory()) throw new Error("Invalid change directory");
    const paths = [];
    const specs = [];
    const proposalFile = safeVaultPath(candidateRoot, `openspec/changes/${changeId}/proposal.md`);
    const proposal = lstatSync(proposalFile, { throwIfNoEntry: false });
    if (proposal ? !proposal.isFile() : !changeMetadata(changeDir)) throw new Error("Missing or invalid proposal file");
    const proposalText = proposal ? readText(proposalFile) : customArtifacts(changeDir);
    if (!proposal) {
      for (const span of extractBacktickSpans(proposalText)) paths.push(...resolveScopeToken(span, repoContext));
      specs.push(...extractSpecNamesFromText(proposalText));
    }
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
    evidence ??= { proposalText, paths, specs, planningRoot: candidateRoot };
  }
  return { paths: evidence?.paths ?? [], specs: evidence?.specs ?? [], planningRoot: evidence?.planningRoot ?? repoContext.openspecStoreRoot ?? repoContext.repoRoot };
}

function customArtifacts(dir) {
  const texts = [];
  for (const name of readdirSync(dir).sort()) {
    const file = path.join(dir, name);
    const info = lstatSync(file);
    if (info.isSymbolicLink()) throw new Error("Symbolic link in change artifacts");
    if (info.isDirectory()) texts.push(customArtifacts(file));
    else if (name.endsWith(".md")) {
      if (!info.isFile() || info.size > 1048576) throw new Error("Invalid change artifact");
      texts.push(readText(file));
    }
  }
  return texts.join("\n");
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

function extractSkillPackage(relPath, isDirectory = () => true) {
  const match = /^(skills\/[^/]+\/[^/]+)(\/|$)/.exec(relPath);
  return match && (match[2] || isDirectory(match[1])) ? match[1] : null;
}
