import { lstatSync } from "node:fs";
import path from "node:path";
import {
  assertFileSnapshot, atomicWrite, briefIdClaims, git, lanes, matchesBriefIdentity,
  nextPromotionPolicy, mergeTarget, rewriteHeader, projectPlaybook, projectNames, projectRepository, readText, safeVaultPath, todayUtc, validCalendarDate,
  validChangeId, withLock,
} from "./lib.mjs";
import { boundRepositoryState, readBindings } from "./scaffold.mjs";
import { localWikiBindings } from "./wiki.mjs";
import {
  locateActiveBrief, extractBriefDependencies, normalizeScopePath, pathsOverlap, projectFile, readLaneBriefs, readShippedBriefs,
  requireChangeId, requireProject, verifyExpectedSha,
} from "./wiki-briefs.mjs";
import { admissionRoots, checkIntakeReviews, intakeSignal, legacyAbsence } from "./wiki-contribution-intake.mjs";
import { checkVault } from "./wiki-check.mjs";
import { claimProjectConfigured, dependencyIds } from "./wiki-claims.mjs";
import { verifiedShipment } from "./wiki-overlap.mjs";
import { checkoutInventory, primaryCheckoutProblems } from "./wiki-runtime.mjs";
import { briefSummary, rank } from "./wiki-wave.mjs";
import { briefReviewHash, briefReviewPolicy, briefReviewProblem, evaluateBriefReview } from "./wiki-review-gates.mjs";

const backlog = ["next", "later", "parked"];
const recentDays = 30;
const daysSince = (date, today) => validCalendarDate(date) ? (Date.parse(today) - Date.parse(date)) / 86400000 : null;

function playbook(root, project) {
  return projectPlaybook(readText(projectFile(root, project, "PROJECT.md")));
}

function inventory(root, project, book = playbook(root, project)) {
  const { data: profile, companions, missing } = book;
  const policy = nextPromotionPolicy(profile);
  const target = mergeTarget(profile);
  const items = [];
  const claims = new Map();
  for (const lane of [...lanes, "shipped"]) {
    const entries = lane === "shipped" ? readShippedBriefs(root, project) :
      readLaneBriefs(root, project, lane, { includeInvalid: true, snapshot: true, required: lane === "now" && policy.nextPromotionPolicy === "after-wave" });
    for (const item of entries) {
      const row = { ...item, lane, id: path.basename(item.file, ".md") };
      items.push(row);
      for (const id of briefIdClaims(row)) {
        if (!claims.has(id)) claims.set(id, []);
        claims.get(id).push(row);
      }
    }
  }
  const verified = new Map();
  for (const item of items) {
    const { id, lane, data } = item;
    if (claims.get(id)?.length !== 1 || !matchesBriefIdentity(item, project, lane)) continue;
    const valid = lane === "shipped" ? verifiedShipment(item, project, target) :
      typeof data.status === "string" && data.status.trim() && !["archived", "shipped"].includes(data.status);
    if (valid) verified.set(id, item);
  }
  function resolve(id) {
    if (claims.get(id)?.length > 1) throw new Error("Duplicate brief identity: " + id);
    if (!verified.has(id)) throw new Error("Missing or invalid brief: " + id);
    return verified.get(id);
  }
  const review = briefReviewPolicy(root, project, profile);
  return { profile, policy, project, review, items, verified, resolve,
    companions: new Set(companions.filter(file => !missing.includes(file))) };
}

export function resolveReviewBrief(root, values) {
  const command = "brief-review-record";
  const project = requireProject(root, values.project, command);
  const id = requireChangeId(values["change-id"], command);
  const index = inventory(root, project);
  const item = index.resolve(id);
  if (!item.source || item.lane === "contributed") throw new Error("Expected an active editable brief");
  if (intakeSignal(item.data)) checkIntakeReviews(item.data, admissionRoots(project, values, root), true);
  else if (project === "wiki") legacyAbsence(root, project, item.data, values);
  return { item, policy: index.review };
}

function primaryTree(repo, label, product) {
  const checkout = checkoutInventory(repo);
  const problems = primaryCheckoutProblems(checkout, label, { product });
  if (problems.length) {
    const dirty = problems.some(issue => issue.startsWith(label + " primary checkout dirty:"));
    return { status: dirty ? "dirty" : "unavailable" };
  }
  const primary = checkout.worktrees.find(entry => entry.isPrimary);
  const tree = git(repo, ["ls-tree", "-r", "-t", "-z", "--name-only", primary.head], { maxBuffer: 64 * 1024 * 1024 });
  return { status: "verified", branch: primary.branch, head: primary.head, paths: new Set([".", ...tree.stdout.split("\0")]) };
}

function defaultBranchTree(root, { project, profile }) {
  try {
    const expected = projectRepository(profile, project);
    if (project === "wiki" && !expected) return primaryTree(root, "Wiki", false);
    const local = localWikiBindings(root);
    if (!local) return { status: "unbound" };
    const binding = readBindings(local).find(entry => entry.project_key === project);
    if (!binding) return { status: "unbound" };
    const { repository_root: repo, repository, repository_host: host } = binding;
    if (repository !== expected || boundRepositoryState(repo, repository, host) !== "verified") {
      return { status: "unverified" };
    }
    return primaryTree(repo, "Product", true);
  } catch {
    return { status: "unavailable" };
  }
}

function declaredPaths(value) {
  if (value == null) return [];
  if (typeof value !== "string") throw new Error("Invalid scope_paths");
  if (/^none$/i.test(value)) return [];
  const paths = value.split(",").map(token => {
    const normalized = normalizeScopePath(token);
    if (!normalized || /^none$/i.test(normalized)) throw new Error("Invalid scope_paths");
    return normalized;
  });
  return [...new Set(paths)];
}

function prerequisites(value) {
  if (value === undefined) return [];
  if (typeof value !== "string" || !/^[^,\s]+(?:(?:\s*,\s*|\s+)[^,\s]+)*$/.test(value)) {
    throw new Error("Expected depends_on full IDs or none");
  }
  if (value !== "none" && !value.split(/[\s,]+/).every(validChangeId)) {
    throw new Error("Expected depends_on distinct full change IDs or none");
  }
  return dependencyIds(value);
}

function briefDependencies({ data, body = "" }, project) {
  const ids = [];
  const problems = [];
  try {
    ids.push(...prerequisites(data.depends_on));
  } catch {
    problems.push("Invalid depends_on");
  }
  for (const { target, explicit, unresolvedLink, source } of extractBriefDependencies(data, body, project, true)) {
    if (target === null) problems.push("Unresolved prerequisite: " + unresolvedLink + " in " + source);
    else if (explicit === false) ids.push(target);
  }
  return { ids, problems };
}

// Use the planner's ordering without probing a ledger, fetching intake evidence or admitting a Driver.
function rankedBriefs(index, today, pending = new Set()) {
  const rows = [];
  for (const item of index.items) {
    const { lane, id, data } = item;
    if (!backlog.includes(lane)) continue;
    const row = { ...briefSummary(index.project, item), lane, ageDays: daysSince(data.updated, today),
      problems: [], paths: [], unmet: [] };
    if (index.verified.get(id) !== item) row.problems.push("Invalid or ambiguous brief identity");
    else row.sourceSha256 = item.source.digest;
    if (lane !== "parked" && !item.invalid) {
      const { problem, reason } = evaluateBriefReview(index.review, item);
      if (problem) {
        pending.add(row);
        row.problems.push(problem);
      }
      if (index.review.dual && reason) row.reviewReason = reason;
    }
    try {
      row.paths = declaredPaths(data.scope_paths);
    } catch {
      row.problems.push("Invalid scope_paths");
    }
    if (data.superseded_by) {
      const target = String(data.superseded_by).replace(/^\[\[/, "").split(/[\]|#]/, 1)[0].trim();
      row.supersededBy = path.posix.basename(target, ".md");
    }
    const { ids, problems } = briefDependencies(item, index.project);
    row.dependsOn = ids;
    row.unmet = ids.filter(dep => index.verified.get(dep)?.lane !== "shipped");
    row.problems.push(...problems);
    if (data.depends_on === undefined) row.problems.push("Missing depends_on");
    rows.push(row);
  }
  return rows.sort(rank);
}

const briefLabel = row => row.changeId ?? row.filename;

function waveRanking(rows) {
  return rows.filter(row => row.lane === "next").map(row => ({
    changeId: briefLabel(row), priority: row.priority, unmet: row.unmet, problems: row.problems,
  }));
}

function reviewTerms({ data, body }) {
  const goal = body.split(/^##[ \t]+(?:Goal|Outcome)[ \t]*$/im, 2)[1]?.split(/^#{1,2}[ \t]/m, 1)[0] ?? "";
  const text = ((data.title ?? "") + " " + goal).normalize("NFKC").toLowerCase();
  const ignore = new Set(["the", "and", "for", "with", "change", "brief", "this", "should", "from"]);
  return new Set((text.match(/[\p{L}\p{N}]+/gu) ?? []).filter(term => term.length > 2 && !ignore.has(term)));
}

function laterSignals(rows, index) {
  const broadScopes = [];
  const overlaps = [];
  const possibleDuplicates = [];
  const later = [];
  for (const row of rows) {
    const item = index.verified.get(row.changeId);
    if (!item || row.lane !== "later") continue;
    const specs = new Set(typeof item.data.scope_specs === "string" ?
      item.data.scope_specs.split(/[,\s]+/).filter(name => name && !/^none$/i.test(name)) : []);
    const broad = new Set();
    if (row.paths.length) {
      for (const token of item.data.scope_paths.split(",")) {
        if (token.trim() === "." || /[/\\]$/.test(token.trim())) broad.add(normalizeScopePath(token));
      }
    }
    later.push({ id: item.id, paths: row.paths, terms: reviewTerms(item), specs, broad });
  }
  for (const [i, left] of later.entries()) {
    for (const right of later.slice(i + 1)) {
      const briefs = [left.id, right.id];
      const companions = [];
      for (const a of left.paths) {
        for (const b of right.paths) {
          if (a === b && index.companions.has(a)) companions.push(a);
          if (a !== b && pathsOverlap(a, b)) {
            if (a === "." || b.startsWith(a + "/")) left.broad.add(a);
            else right.broad.add(b);
          }
        }
      }
      const specs = [...left.specs].filter(name => right.specs.has(name));
      if (companions.length || specs.length) overlaps.push({ briefs, companions, specs });
      const terms = [...left.terms].filter(term => right.terms.has(term)).sort();
      if (terms.length < 3) continue;
      const score = terms.length / (left.terms.size + right.terms.size - terms.length);
      if (score >= 0.6) possibleDuplicates.push({ briefs, score, terms });
    }
    for (const path of left.broad) broadScopes.push({ changeId: left.id, path });
  }
  return { broadScopes, overlaps, possibleDuplicates };
}

function signals(rows, index, today) {
  const overlaps = [];
  const sharedTargets = new Map();
  const possibleSupersedes = [];
  const recent = [];
  for (const item of index.verified.values()) {
    if (item.lane !== "shipped") continue;
    const age = daysSince(item.data.shipped_date, today);
    if (age < 0 || age > recentDays) continue;
    try {
      recent.push({ id: item.id, paths: declaredPaths(item.data.scope_paths) });
    } catch {
      // Invalid historical scope cannot establish a match.
    }
  }
  for (const [i, row] of rows.entries()) {
    const changeId = briefLabel(row);
    const { supersededBy, paths } = row;
    if (validChangeId(supersededBy)) {
      if (!sharedTargets.has(supersededBy)) sharedTargets.set(supersededBy, []);
      sharedTargets.get(supersededBy).push(changeId);
    }
    for (const shipped of recent) {
      const identical = paths.filter(file => shipped.paths.includes(file));
      if (identical.length) possibleSupersedes.push({ changeId, shipped: shipped.id, paths: identical,
        signal: "possible supersede — human verify" });
    }
    if (row.lane === "parked") continue;
    for (const other of rows.slice(i + 1)) {
      if (other.lane === "parked") continue;
      const matches = paths.flatMap(left => other.paths.filter(right => pathsOverlap(left, right)).map(right => [left, right]));
      if (matches.length) overlaps.push({ briefs: [changeId, briefLabel(other)], paths: matches });
    }
  }
  const sharedSupersededBy = [...sharedTargets].filter(([, ids]) => ids.length > 1)
    .map(([target, briefs]) => ({ target, briefs }));
  return { overlaps, sharedSupersededBy, possibleSupersedes,
    ...(index.review.dual && { reviewSignals: laterSignals(rows, index) }) };
}

function promotions(index, briefs, pending) {
  const now = index.items.filter(item => item.lane === "now");
  if (now.some(item => index.verified.get(item.id) !== item)) {
    return { revisitStatus: "unavailable", revisitError: "Cannot verify Now briefs" };
  }
  if (index.policy.nextPromotionPolicy === "after-wave" && now.length) return { revisitStatus: "deferred" };
  const nextPromotionCandidates = [];
  const nextPromotionReviewQueue = [];
  for (const row of briefs) {
    if (row.lane !== "later" || row.unmet.length) continue;
    if (!row.problems.length) nextPromotionCandidates.push(row.changeId);
    else if (pending.has(row) && row.problems.length === 1) nextPromotionReviewQueue.push(row.changeId);
  }
  return { revisitStatus: "available", nextPromotionCandidates, nextPromotionReviewQueue };
}

export function revisit(root, project, policy, book) {
  try {
    const index = inventory(root, project, book);
    if (index.policy.nextPromotionPolicy !== policy.nextPromotionPolicy || index.policy.source !== policy.source) {
      return { revisitStatus: "unavailable", revisitError: "Promotion policy changed" };
    }
    const pending = new Set();
    return promotions(index, rankedBriefs(index, todayUtc(), pending), pending);
  } catch {
    return { revisitStatus: "unavailable", revisitError: "Cannot inspect backlog. Run brief-audit." };
  }
}

export function wavePromotions(root, target, portfolio = false) {
  const single = target !== undefined;
  if (single) requireProject(root, target, "wave-plan");
  const projects = [];
  const products = new Map();
  const failures = new Map();
  const results = [];
  let repositories = 0;
  for (const project of projectNames(root)) {
    if (portfolio && project === "wiki") continue;
    const selected = !single || project === target;
    if (selected) projects.push(project);
    try {
      const book = playbook(root, project);
      const repo = projectRepository(book.data, project);
      if (repo) repositories++;
      if (!selected) continue;
      const policy = nextPromotionPolicy(book.data);
      if (repo) products.set(project, { profile: book.data, repo });
      results.push({ project, ...policy, ...revisit(root, project, policy, book) });
    } catch (cause) {
      if (!selected) continue;
      if (single) throw cause;
      const error = "Cannot verify PROJECT.md or next_promotion_policy";
      failures.set(project, error);
      results.push({ project, nextPromotionPolicy: null, revisitStatus: "unavailable", error });
    }
  }
  const promotion = single ? results[0] : { nextPromotions: results };
  return { projects, products, repositories, failures, promotion };
}

export function reviewHash(root, values, names, positionals, help) {
  if (positionals.length !== 1 || new Set(names).size !== names.length ||
      names.some(name => !["root", "project", "change-id", "json"].includes(name))) {
    throw new Error(help);
  }
  const project = requireProject(root, values.project, "brief-review-hash");
  const id = requireChangeId(values["change-id"], "brief-review-hash");
  return briefReviewHash(locateActiveBrief(root, project, id), project, id);
}

function audit(root, index) {
  const today = todayUtc();
  const { paths, ...checkout } = defaultBranchTree(root, index);
  const pending = new Set();
  const briefs = rankedBriefs(index, today, pending);
  const laneCounts = Object.fromEntries(backlog.map(lane => [lane, briefs.filter(row => row.lane === lane).length]));
  const staleScopePaths = paths ? briefs.flatMap(row => row.paths.filter(file => !paths.has(file))
    .map(file => ({ changeId: briefLabel(row), path: file }))) : null;
  const promotionCandidates = briefs.filter(row => row.lane === "later" && row.dependsOn?.length &&
    !row.unmet.length && !row.problems.length).map(row => row.changeId);
  const wavePlan = waveRanking(briefs);
  const blockedNext = wavePlan.filter(row => row.unmet.length || row.problems.length);
  return { project: index.project, today, checkout, laneCounts, briefs, wavePlan, staleScopePaths,
    ...index.policy, ...promotions(index, briefs, pending),
    promotionCandidates, blockedNext, recentDays, ...signals(briefs, index, today) };
}

function checkDependencies(index, start) {
  const visiting = new Set();
  const complete = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error("Dependency cycle at " + id);
    if (complete.has(id)) return;
    const item = index.resolve(id);
    if (item.lane === "shipped") return;
    visiting.add(id);
    const { ids, problems } = briefDependencies(item, index.project);
    if (problems.length) throw new Error(id + ": " + problems.join("; "));
    for (const dep of ids) {
      if (dep === id) throw new Error("Self-reference in prerequisites: " + id);
      visit(dep);
    }
    visiting.delete(id);
    complete.add(id);
  }
  visit(start);
}

function blockingDependents(root, index, id) {
  const dependents = [];
  for (const project of projectNames(root)) {
    const active = project === index.project ? index.items.filter(item => item.lane !== "shipped") :
      lanes.flatMap(lane => readLaneBriefs(root, project, lane, { includeInvalid: true }));
    for (const other of active) {
      const name = path.basename(other.file, ".md");
      if (project === index.project && name === id) continue;
      if (other.invalid) throw new Error("Unreadable brief: " + name);
      let ids;
      try {
        ids = other.data.depends_on == null ? [] : dependencyIds(other.data.depends_on);
      } catch {
        throw new Error("Cannot verify depends_on for " + project + "/" + name);
      }
      const linked = project === index.project &&
        extractBriefDependencies({}, other.body, project, true).some(dep => dep.target === id);
      if (ids.includes(id) || linked) dependents.push(project + "/" + name);
    }
  }
  return dependents.sort();
}

function dropDetails(root, index, item, values) {
  const supersededBy = values["superseded-by"];
  if (supersededBy !== undefined) {
    if (!validChangeId(supersededBy) || supersededBy === item.id) throw new Error("Invalid --superseded-by");
    index.resolve(supersededBy);
  }
  const reason = values.reason;
  if (reason !== undefined && (!reason.trim() || /[\x00-\x1f\x7f]/.test(reason))) throw new Error("Expected a single-line reason");
  const dependents = blockingDependents(root, index, item.id);
  if (dependents.length) throw new Error("Blocked by open dependents: " + dependents.join(", "));
  return { supersededBy, reason };
}

function reprioritize(index, item, values, today) {
  const priority = values.priority;
  const dependencies = values["depends-on"];
  if (priority === undefined && dependencies === undefined) throw new Error("Supply --priority or --depends-on");
  const fields = { updated: today };
  if (priority !== undefined) {
    if (!/^\d+$/.test(priority) || !Number.isSafeInteger(Number(priority))) {
      throw new Error("Expected --priority to be a nonnegative safe integer");
    }
    fields.priority = Number(priority);
  }
  if (dependencies !== undefined) fields.depends_on = prerequisites(dependencies).join(", ") || "none";
  Object.assign(item.data, fields);
  if (item.lane === "next" && index.review.required && dependencies !== undefined &&
      briefReviewProblem(index.review, item) === "brief_review_stale") {
    throw new Error("brief_review_stale. Move the brief back to later, run brief-reprioritize --depends-on, " +
      "re-review the brief and record the updated brief-review-hash, then promote it back to next.");
  }
  checkDependencies(index, item.id);
  return { fields, wavePlan: waveRanking(rankedBriefs(index, today)) };
}

function checkWiki(root, options) {
  const failures = checkVault(root, options).filter(finding =>
    finding.severity === "fail" && !(options?.removingBrief && finding.file === options.removingBrief));
  if (failures.length) {
    throw new Error("wiki-check failed: " + failures.map(row => row.file + " " + row.rule + " " + row.message).join("; "));
  }
}

function workspace(root, relative, tracked) {
  const scoped = (...args) => git(root, ["--no-optional-locks", "--literal-pathspecs", ...args, "--", relative]).stdout;
  const head = () => git(root, ["rev-parse", "--verify", "HEAD"]).stdout.trim();
  const revision = tracked ? head() : null;
  const index = () => scoped("ls-files", "-v", "-s", "-z");
  const prior = index();
  if (tracked && (!prior.startsWith("H 100644 ") || scoped("status", "--porcelain", "--untracked-files=all", "--ignored"))) {
    throw new Error("Drop or commit requires a clean tracked brief");
  }
  function verify(deleted) {
    if ((tracked && head() !== revision) || index() !== (deleted ? "" : prior)) {
      throw new Error("Wiki HEAD or index changed during grooming");
    }
  }
  return { scoped, verify };
}

function apply(root, relative, original, replacement, state, message) {
  const file = safeVaultPath(root, relative);
  const dropping = !replacement;
  const beforeAttempt = () => {
    state.verify(false);
    assertFileSnapshot(safeVaultPath(root, relative), original);
  };
  let written;
  if (dropping) {
    beforeAttempt();
    state.scoped("rm");
  } else {
    written = atomicWrite(file, replacement, { captureIdentity: true, beforeAttempt });
  }
  const verify = () => {
    state.verify(dropping);
    safeVaultPath(root, relative);
    if (written) assertFileSnapshot(file, written);
    else if (lstatSync(file, { throwIfNoEntry: false })) throw new Error("Deleted brief reappeared");
  };
  try {
    checkWiki(root);
    verify();
    if (message) state.scoped("commit", "--only", "-m", message);
  } catch (error) {
    try {
      verify();
      if (dropping) {
        atomicWrite(file, original.bytes, { createOnly: true });
        state.scoped("restore", "--staged");
      } else {
        atomicWrite(file, original.bytes, { beforeAttempt: verify });
      }
    } catch (rollback) {
      throw new Error("Reconcile wiki change: " + error.message + ". Recovery stopped: " + rollback.message, { cause: error });
    }
    throw error;
  }
}

function mutate(root, project, command, values) {
  const changeId = requireChangeId(values["change-id"], command);
  const index = inventory(root, project);
  const item = index.resolve(changeId);
  if (!backlog.includes(item.lane)) throw new Error("Cannot groom briefs/" + item.lane + "/" + changeId);
  if (item.data.owner !== undefined || claimProjectConfigured(root, project)) {
    throw new Error("Grooming requires an ownerless brief without shared claims");
  }
  if (project === "wiki") {
    if (intakeSignal(item.data)) checkIntakeReviews(item.data, admissionRoots(project, values, root), true);
    else legacyAbsence(root, project, item.data, values);
  }
  const original = item.source;
  verifyExpectedSha(root, item.file, original.digest, values["expected-sha"]);
  const relative = path.relative(root, item.file).split(path.sep).join("/");
  const dropping = command === "brief-drop";
  const details = dropping ? dropDetails(root, index, item, values) : reprioritize(index, item, values, todayUtc());
  const replacement = dropping ? null : rewriteHeader(original.bytes, details.fields);
  checkWiki(root, dropping ? { removingBrief: relative } : { briefPreview: { file: relative, bytes: replacement } });
  const state = workspace(root, relative, dropping || values.commit);
  const dryRun = Boolean(values["dry-run"]);
  if (!dryRun) {
    const message = ["wiki: " + command + " " + changeId,
      details.supersededBy && "superseded by " + details.supersededBy, details.reason].filter(Boolean).join(" — ");
    apply(root, relative, original, replacement, state, values.commit && message);
  }
  return { command, project, changeId, dryRun, committed: Boolean(values.commit), sourceSha256: original.digest, ...details };
}

function renderRanking(rows) {
  const lines = ["Next in wave-plan ranking order (verify eligibility separately)"];
  for (const [i, row] of rows.entries()) {
    const blockers = [...row.problems, ...row.unmet.map(id => "waiting for " + id)];
    lines.push((i + 1) + ". " + briefLabel(row) + " (priority " + row.priority + ") " + blockers.join(", "));
  }
  if (!rows.length) lines.push("No Next briefs");
  return lines;
}

export function renderGrooming(result) {
  if (result.command) {
    const action = result.dryRun ? "[dry-run]" : result.committed ? "[committed]" : "[applied]";
    const lines = [action + " " + result.command + " " + result.changeId, "Source SHA-256 " + result.sourceSha256];
    if (result.supersededBy) lines.push("Superseded by " + result.supersededBy);
    if (result.reason) lines.push("Reason " + result.reason);
    if (result.fields) {
      for (const [name, value] of Object.entries(result.fields)) lines.push(name + " → " + value);
      lines.push(...renderRanking(result.wavePlan));
    }
    return lines.join("\n");
  }
  const lines = ["Backlog for " + result.project + " on " + result.today,
    "Scope comparison (verified default branch) " + result.checkout.status +
      (result.checkout.head ? " " + result.checkout.branch + " " + result.checkout.head : ""),
    ...renderRanking(result.wavePlan)];
  for (const [lane, count] of Object.entries(result.laneCounts)) {
    lines.push(lane + " (" + count + ")");
    for (const row of result.briefs.filter(entry => entry.lane === lane)) {
      const age = row.ageDays === null ? "unknown age" : row.ageDays + " days since update";
      lines.push("- " + briefLabel(row) + " · " + age + " · priority " + row.priority);
      for (const problem of row.problems) lines.push("  " + problem);
      if (row.reviewReason) lines.push("  " + row.reviewReason);
      if (row.unmet.length) lines.push("  Waiting for " + row.unmet.join(", "));
    }
  }
  if (!result.staleScopePaths) lines.push("Stale path comparison unavailable");
  for (const row of result.staleScopePaths ?? []) {
    lines.push("Missing on verified default branch " + row.changeId + " · " + row.path);
  }
  for (const id of result.promotionCandidates) lines.push("Promotion candidate " + id);
  for (const pair of result.overlaps) lines.push("Overlap " + pair.briefs.join(" and ") + " · " +
    pair.paths.map(paths => paths.join(" / ")).join(", "));
  if (result.reviewSignals) {
    for (const row of result.reviewSignals.broadScopes) lines.push("Broad scope " + row.changeId + " · " + row.path);
    for (const pair of result.reviewSignals.overlaps) {
      const ids = pair.briefs.join(" and ");
      if (pair.companions.length) lines.push("Shared companions " + ids + " · " + pair.companions.join(", "));
      if (pair.specs.length) lines.push("Shared specs " + ids + " · " + pair.specs.join(", "));
    }
    for (const pair of result.reviewSignals.possibleDuplicates) {
      lines.push("Possible duplicate " + pair.briefs.join(" and ") + " · " + pair.score.toFixed(2) + " · " + pair.terms.join(", "));
    }
  }
  for (const group of result.sharedSupersededBy) lines.push(group.briefs.join(", ") + " share superseded_by " + group.target);
  for (const pair of result.possibleSupersedes) {
    lines.push(pair.signal + " · " + pair.changeId + " and " + pair.shipped + " · " + pair.paths.join(", "));
  }
  return lines.join("\n");
}

export function runGrooming(root, { positionals, values }, names) {
  const [command] = positionals;
  const auditOnly = command === "brief-audit";
  if (!auditOnly && command !== "brief-drop" && command !== "brief-reprioritize") {
    if (names.some(name => ["superseded-by", "priority", "depends-on"].includes(name))) {
      throw new Error("Expected brief-drop or brief-reprioritize");
    }
    return;
  }
  const allowed = ["root", "project", "json"];
  if (auditOnly && values.json && values.project === undefined) allowed.push("all-projects");
  if (!auditOnly) {
    allowed.push("change-id", "dry-run", "commit", "expected-sha");
    allowed.push(...(command === "brief-drop" ? ["superseded-by", "reason"] : ["priority", "depends-on"]));
  }
  if (positionals.length !== 1 || new Set(names).size !== names.length || names.some(name => !allowed.includes(name))) {
    throw new Error("Unexpected or duplicate argument for " + command);
  }
  if (values.commit && values["dry-run"]) throw new Error("Select one of --commit and --dry-run");
  root = checkoutInventory(root).root;
  if (auditOnly && values["all-projects"]) {
    return { projects: projectNames(root).map(project => audit(root, inventory(root, project))) };
  }
  const project = requireProject(root, values.project, command);
  if (auditOnly) return audit(root, inventory(root, project));
  const run = () => mutate(root, project, command, values);
  return values["dry-run"] ? run() : withLock(root, run);
}
