import { archiveBriefLinks, collectBriefLinks, rebaseBriefLinks } from "./wiki-markdown.mjs";
import { checkVault } from "./wiki-check.mjs";
import { existsSync, lstatSync, readdirSync, unlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  assertFileSnapshot, assertUnlinkedPath, atomicWrite, fileSnapshot, generateChangeId, git, lanes, monthUtc, mergeTarget, validateContribution, briefIdClaims,
  moveFile, parseFrontmatter, projectNames, readText, safeVaultPath, sha256Hex, todayUtc, ulidPattern,
  upsertField, validCalendarDate, validChangeId,
} from "./lib.mjs";
import { configFields, nodeInfo, parseConfig, projectSettings, readBindings, readConfig, readConfigSource, safeTarget } from "./scaffold-paths.mjs";
import { claimProjectConfigured, checkLaneCustody, requireIntakeOwner } from "./wiki-claims.mjs";
import { briefResult, briefTemplate, prepareTransition } from "./wiki-transition.mjs";
import { manualKeys, manualEvidence, storeEvidence } from "./wiki-contribution-intake.mjs";
import { checkIssueIntakeAdmission } from "./wiki-issue-intake.mjs";
import {
  briefReviewPolicy, briefReviewProblem, reviewHint, checkShipmentGates, customReviewPolicy, resolveReviewGates,
} from "./wiki-review-gates.mjs";

function verifyCustody(root, values, owner, options) {
  if (owner !== undefined || claimProjectConfigured(root, values.project)) {
    return checkLaneCustody(root, values, owner, options);
  }
  options.checkLocal();
}

function contributionTarget(root, project) {
  return mergeTarget(parseFrontmatter(readText(projectFile(root, project, "PROJECT.md"))).data);
}

function stampSubmission(text, values, target) {
  const prior = parseFrontmatter(text).data.upstream_pr;
  const evidence = {
    upstream_pr: values["upstream-pr"] ?? prior,
    contributed_commit: values["contributed-commit"]?.toLowerCase(),
    contributed_date: values["contributed-date"],
    status: "contributed",
  };
  if (prior && prior !== evidence.upstream_pr) throw new Error("Cannot replace the upstream PR thread");
  validateContribution(evidence, "contributed", target);
  const normalized = text.replaceAll("\r\n", "\n");
  const end = normalized.indexOf("\n---\n", 4) + 5;
  let front = normalized.slice(0, end);
  for (const [key, value] of Object.entries(evidence)) front = upsertField(front, key, value);
  return front + normalized.slice(end);
}

function leaveSubmission(text, lane) {
  const normalized = text.replaceAll("\r\n", "\n");
  const end = normalized.indexOf("\n---\n", 4);
  const front = normalized.slice(0, end).replace(/\ncontributed_(date|commit):[^\n]*/g, "");
  return upsertField(front + normalized.slice(end), "status", lane === "now" ? "active" : lane);
}

function assertUnique(root, project, id, source) {
  for (const item of [...lanes.flatMap(lane => readLaneBriefs(root, project, lane, { includeInvalid: true })),
    ...readShippedBriefs(root, project)]) {
    if (item.file !== source && briefIdClaims(item).has(id)) throw new Error("Duplicate brief already exists: " + id);
  }
}

export function briefNew(root, values, { fixture, feedback, mint = generateChangeId } = {}) {
  const project = requireProject(root, values.project, "brief-new");
  const lane = requireLane(values.lane, "brief-new");
  if (!["later", "parked", "contributed"].includes(lane)) throw new Error("New briefs must enter Later or Parked or Contributed");
  const shared = claimProjectConfigured(root, project);
  if (!shared && values.owner !== undefined) throw new Error("--owner requires a configured shared claim roster");
  const owner = shared ? requireIntakeOwner(root, project, values.owner, fixture) : undefined;
  const title = requireSingleLine(values.title, "Title", "brief-new");
  if (!values.slug) {
    throw new Error('Missing --slug.\nHint: run "node scripts/wiki.mjs brief-new --help" for an example.');
  }
  const evidence = manualKeys.some(key => Object.hasOwn(values, key)) ? manualEvidence(values) : null;
  const changeId = mint(values.slug);
  const destination = activeBriefPath(root, project, lane, changeId);
  if (existsSync(destination)) throw new Error(`Brief already exists: ${changeId}`);
  assertUnique(root, project, changeId);
  let text = briefTemplate(project, changeId, values.slug, title, lane, owner, feedback);
  if (lane === "contributed") {
    text = stampSubmission(text, values, contributionTarget(root, project));
    text = upsertField(text, "next_action", "Monitor upstream PR feedback");
    text = upsertField(text, "depends_on", "none");
  }
  const commit = prepareTransition(root, values, [destination], `wiki: create ${changeId}`, null, fixture);
  if (evidence) {
    text = upsertField(text, "intake_origin", "external-manual");
    text = upsertField(text, "evidence_sha256", evidence.digest);
    text = upsertField(text, "source_ref", evidence.value.source_ref);
    storeEvidence(values)(evidence, root, project, changeId);
  }
  const written = atomicWrite(destination, text,
    { createOnly: true, captureIdentity: Boolean(commit) });
  commit?.(written);
  return values.json ? briefResult(project, changeId, lane) : changeId;
}

export function briefMove(root, values, { dryRun = false, fixture } = {}) {
  const project = requireProject(root, values.project, "brief-move");
  const lane = requireLane(values.lane, "brief-move");
  const changeId = requireChangeId(values["change-id"], "brief-move");
  const source = locateActiveBrief(root, project, changeId);
  assertUnique(root, project, changeId, source);
  const checkRevision = () => verifyLaneRevision(root, values);
  const original = fileSnapshot(source);
  const checkLocal = () => { checkRevision(); verifyExpectedSha(root, source, original.digest, values["expected-sha"]); };
  const destination = activeBriefPath(root, project, lane, changeId);
  const relFrom = path.relative(root, source);
  const relTo = path.relative(root, destination);
  const brief = parseFrontmatter(original.bytes.toString("utf8"));
  const { data } = brief;
  const from = path.basename(path.dirname(source));
  const profile = parseFrontmatter(readText(projectFile(root, project, "PROJECT.md"))).data;
  const target = mergeTarget(profile);
  if (lane === "next" || lane === "now") {
    resolveReviewGates(customReviewPolicy(root, project, profile), { ...data, lane });
    const policy = briefReviewPolicy(root, project, profile);
    const problem = briefReviewProblem(policy, brief);
    if (problem) throw new Error(problem + ". " + reviewHint(policy));
  }
  validateContribution(data, from, target);
  let text = original.bytes.toString("utf8");
  const resumeHistory = target && from === "parked" && lane === "now" && data.status === "parked" && data.upstream_pr;
  if (from === "contributed" || lane === "contributed" || resumeHistory) {
    if (data.project !== project || data.change_id !== changeId || data.lane !== from) throw new Error("Contribution identity mismatch");
    if (lane === "contributed" && from === "now") text = stampSubmission(text, values, target);
    else if (resumeHistory || (from === "contributed" && ["now", "parked"].includes(lane))) text = leaveSubmission(text, lane);
    else throw new Error("Expected now to contributed or contributed to now or parked");
  }
  validateContribution(parseFrontmatter(text).data, lane, target);
  if (lane === "next" || lane === "now" || lane === "contributed") {
    const blocker = checkIssueIntakeAdmission(root, project, data, { ...values, gh: fixture?.issueGh });
    if (blocker) throw new Error("Cannot promote intake brief: " + blocker);
  }
  if (path.resolve(source) === path.resolve(destination)) {
    verifyCustody(root, values, data.owner, { dryRun, checkLocal, fixture });
    return `[dry-run] brief-move: no-op (${relFrom} is already in ${lane})`;
  }
  if (existsSync(destination)) {
    throw new Error(`Destination already exists: ${relTo}`);
  }
  const commit = !dryRun && prepareTransition(root, values, [source, destination], `wiki: move ${changeId} to ${lane}`, original, fixture);
  verifyCustody(root, values, data.owner, { dryRun, checkLocal, fixture });
  if (dryRun) {
    return `[dry-run] brief-move: ${relFrom} -> ${relTo}`;
  }
  text = upsertField(text, "project", project);
  text = upsertField(text, "lane", lane);
  if (from !== "contributed" && (lane === "next" || lane === "now") && Object.hasOwn(data, "evidence_sha256")) {
    text = upsertField(text, "status", "ready");
  }
  text = upsertField(text, "updated", todayUtc());
  const written = updateAndMove(root, source, destination, original, text, checkRevision, Boolean(commit));
  commit?.(written, checkRevision);
  return values.json ? briefResult(project, changeId, lane) : "brief-move ok";
}

export function briefLinks(root, file, text, destination) {
  return collectBriefLinks(text, file, destination, relative => {
    const stat = lstatSync(relative === "." ? root : safeVaultPath(root, relative));
    if (!stat.isFile() && !stat.isDirectory()) throw new Error("Unsupported link target");
  });
}

function stageShipment(root, from, to) {
  const paths = [from, to].map(file => file.split(path.sep).join("/"));
  const index = () => git(root, ["--literal-pathspecs", "ls-files", "--stage", "-z", "--", ...paths]).stdout;
  const before = index();
  if (before && (!/^100(?:644|755) [a-f0-9]+ 0\t/.test(before) || before.split("\t")[1] !== paths[0] + "\0")) {
    throw new Error("Shipment index conflict");
  }
  return () => {
    if (index() !== before) throw new Error("Shipment index changed");
    if (before) git(root, ["--literal-pathspecs", "add", "--", ...paths]);
  };
}

function verifyPlainShipment(root, destination, written, source, original, values, fixture, checkRevision, stage) {
  try {
    const file = path.relative(root, destination).split(path.sep).join("/");
    const issues = checkVault(root, {
      claimFixture: fixture, owner: values.owner, includePostMerge: false,
      recordsRoot: values["records-root"] ?? process.env.RECORDS_ROOT,
    }).filter(item => item.file === file);
    if (issues.length) throw new Error("Shipment rejected: " + issues.map(item => item.message).join("; "));
    checkRevision();
    safeVaultPath(root, file);
    assertFileSnapshot(destination, written);
    if (lstatSync(source, { throwIfNoEntry: false })) throw new Error("Wiki source reappeared during shipment");
    stage();
  } catch (error) {
    try {
      safeVaultPath(root, path.relative(root, source));
      safeVaultPath(root, path.relative(root, destination));
      assertFileSnapshot(destination, written);
      atomicWrite(source, original.bytes, { createOnly: true });
      assertFileSnapshot(destination, written);
      unlinkSync(destination);
    } catch (rollback) {
      throw new Error("Shipment needs reconciliation: " + rollback.message, { cause: error });
    }
    throw error;
  }
}

export function briefShip(root, values, { dryRun = false, fixture } = {}) {
  const project = requireProject(root, values.project, "brief-ship");
  const changeId = requireChangeId(values["change-id"], "brief-ship");
  const summary = values.summary;
  if (typeof summary !== "string" || !summary.trim() || /[\r\n]/.test(summary)) {
    throw new Error("Summary must be a single line. See brief-ship --help.");
  }
  if (!values.commit) {
    throw new Error('brief-ship requires --commit <sha>.\nHint: run "node scripts/wiki.mjs brief-ship --help" for an example.');
  }
  const date = requireDate(values.date ?? todayUtc());
  const source = locateActiveBrief(root, project, changeId);
  assertUnique(root, project, changeId, source);
  const original = fileSnapshot(source);
  const originalText = original.bytes.toString("utf8");
  const identity = parseFrontmatter(originalText).data;
  if (identity.change_id !== changeId || identity.project !== project) throw new Error("Brief identity does not match selected project and change");
  const requiredGates = checkShipmentGates(root, project, identity, values);
  const checkRevision = () => {
    verifyLaneRevision(root, values);
    if (checkShipmentGates(root, project, identity, values) !== requiredGates) {
      throw new Error("Required review gates changed during shipment");
    }
  };
  const checkLocal = () => { checkRevision(); verifyExpectedSha(root, source, original.digest, values["expected-sha"]); };
  const target = contributionTarget(root, project);
  const lane = path.basename(path.dirname(source));
  validateContribution(identity, lane, target);
  if (!target) validateContribution({ ...identity, status: "shipped" }, "shipped", target);
  if (target && (lane !== "contributed" || identity.lane !== lane || !/^[a-f0-9]{64}$/i.test(values.receipt) ||
      !/^[a-f0-9]{40}$/i.test(values.commit))) throw new Error("External shipment requires a contributed brief, full integrated commit and verified receipt");
  const destination = shippedBriefPath(root, project, monthUtc(date), changeId);
  const relFrom = path.relative(root, source);
  const relTo = path.relative(root, destination);
  if (existsSync(destination)) {
    throw new Error(`Destination already exists: ${relTo}`);
  }
  if (!/^(?:[a-f0-9]{7,40}|[a-f0-9]{64})$/i.test(values.commit) ||
      !/^(?:none|[a-f0-9]{64})$/i.test(values.receipt ?? "none")) throw new Error("Invalid shipment commit or receipt");
  if (target && !dryRun && !values.online && (identity.owner !== undefined || claimProjectConfigured(root, project))) {
    throw new Error("Shared external shipment requires --online for live lease settlement");
  }
  const file = relFrom.split(path.sep).join("/");
  const plan = () => {
    const { text, preview } = archiveBriefLinks(file, originalText, changeId, name => safeVaultPath(root, name));
    const links = briefLinks(root, file, text, relTo.split(path.sep).join("/"));
    const problem = links.find(link => link.severity !== "info");
    if (problem) throw new Error(relFrom + ":" + problem.line + ": " + problem.message);
    if (text.includes("](")) {
      const briefPreview = { file, bytes: Buffer.from(text) };
      const broken = checkVault(root, { claimFixture: fixture, owner: values.owner, briefPreview })
        .find(item => item.file === file && ["markdown-anchor", "markdown-link", "markdown-size"].includes(item.rule));
      if (broken) throw new Error(broken.message);
    }
    for (const { line, raw } of links) preview.push(`line ${line}: ${raw} -> ../${raw}`);
    return { rebased: rebaseBriefLinks(text, links), preview };
  };
  const { rebased, preview } = plan();
  const commit = !dryRun && prepareTransition(root, values, [source, destination], `wiki: ship ${changeId}`, original, fixture);
  const stage = !dryRun && !commit && stageShipment(root, relFrom, relTo);
  const custody = verifyCustody(root, values, identity.owner, { dryRun, ship: true, checkLocal, fixture });
  if (dryRun) {
    return [`[dry-run] brief-ship: ${relFrom} -> ${relTo} (commit ${values.commit}, date ${date})`, ...preview].join("\n");
  }
  let text = target ? leaveSubmission(rebased, "shipped") : rebased;
  text = upsertField(text, "project", project);
  text = upsertField(text, "lane", "shipped");
  text = upsertField(text, "status", "shipped");
  text = upsertField(text, "shipped_date", date);
  text = upsertField(text, "shipped_commit", values.commit);
  text = upsertField(text, "review_gates_required", requiredGates);
  text = upsertField(text, "receipt_sha256", values.receipt || "none");
  if (values.issue) text = upsertField(text, "github_issue", values.issue);
  if (values.prs) text = upsertField(text, "prs", values.prs.split(",").map((p) => p.trim()).filter(Boolean).join(", "));
  text = upsertField(text, "summary", summary);
  text = upsertField(text, "updated", date);
  try {
    if (plan().rebased !== rebased) throw new Error("Brief link resolution changed during shipment");
    const written = updateAndMove(root, source, destination, original, text, checkRevision, true);
    if (commit) commit(written, checkRevision);
    else verifyPlainShipment(root, destination, written, source, original, values, fixture, checkRevision, stage);
  } catch (error) {
    if (!custody) throw error;
    throw new Error(`Shipment interrupted after retaining publication-pending custody at ${custody.head}. Reconcile before resuming the shipment. ${error.message}`, { cause: error });
  }
  return values.json ? briefResult(project, changeId, "shipped") : "brief-ship ok";
}

function verifyLaneRevision(root, values) {
  const head = values["expected-head"];
  const ref = values["upstream-ref"];
  const upstream = values["expected-upstream"];
  if ((ref === undefined) !== (upstream === undefined) ||
      (ref !== undefined && (!ref.startsWith("refs/remotes/") ||
        git(root, ["check-ref-format",ref], {allowFailure:true}).status !== 0))) {
    throw new Error("Use a valid remote-tracking --upstream-ref with --expected-upstream");
  }
  for (const [label, revision, expected] of [["HEAD","HEAD",head], ["upstream",ref,upstream]]) {
    if (expected === undefined) continue;
    if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(expected)) throw new Error(`Expected a full wiki ${label} commit ID`);
    const observed = git(root, ["rev-parse","--verify",`${revision}^{commit}`], {allowFailure:true});
    if (observed.status !== 0 || observed.stdout.trim() !== expected) {
      throw new Error(`Wiki ${label} changed or could not be verified. Refresh Git state and revalidate the lane decision.`);
    }
  }
  if (upstream !== undefined && git(root, ["merge-base","--is-ancestor",upstream,"HEAD"], {allowFailure:true}).status !== 0) {
    throw new Error("Wiki HEAD does not contain the verified upstream. Rebase and revalidate the lane decision.");
  }
}

export function verifyExpectedSha(root, file, actual, expectedSha) {
  if (expectedSha === undefined) return;
  if (!/^[0-9a-f]{64}$/i.test(expectedSha)) {
    throw new Error(`Invalid --expected-sha "${expectedSha}". Hint: pass a 64-character hex SHA-256 digest of the source brief.`);
  }
  if (actual.toLowerCase() !== expectedSha.toLowerCase()) {
    const rel = path.relative(root, file);
    throw new Error(
      `CAS conflict: ${rel} sha256 is ${actual}, expected ${expectedSha.toLowerCase()}.\nHint: re-read the brief (it may have been edited in Obsidian) and retry with its current SHA-256.`,
    );
  }
}

function updateAndMove(root, source, destination, original, updatedText, checkRevision, captureDestination) {
  if (path.resolve(source) !== path.resolve(destination) && existsSync(destination)) {
    throw new Error(`Destination already exists: ${path.relative(root, destination)}`);
  }
  const checkSource = (snapshot) => {
    safeVaultPath(root, path.relative(root, source));
    assertFileSnapshot(source, snapshot);
  };
  if (captureDestination) {
    checkRevision();
    checkSource(original);
    const written = atomicWrite(destination, updatedText, { createOnly: true, captureIdentity: true });
    try {
      checkRevision();
      checkSource(original);
      unlinkSync(source);
    } catch (error) {
      try {
        safeVaultPath(root, path.relative(root, destination));
        assertFileSnapshot(destination, written);
        unlinkSync(destination);
      } catch (rollback) {
        throw new Error(`Wiki destination needs reconciliation: ${rollback.message}`, { cause: error });
      }
      throw error;
    }
    return written;
  }
  const staged = atomicWrite(source, updatedText, {captureIdentity:true,beforeAttempt() {
    checkRevision();
    checkSource(original);
  }});
  try {
    moveFile(root, source, destination, {source:staged,beforeAttempt:checkRevision});
  } catch (error) {
    try {
      atomicWrite(source, original.bytes, {beforeAttempt() { checkSource(staged); }});
    } catch (rollbackError) {
      throw new Error(`Brief move could not be rolled back safely. Reconcile source and destination (${rollbackError.message})`, {cause:error});
    }
    throw error;
  }
}

export function readLaneBriefs(root, project, lane, { includeInvalid = false, snapshot = false } = {}) {
  const dir = safeVaultPath(root, `projects/${project}/briefs/${lane}`);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => (entry.isFile() || includeInvalid) && entry.name.endsWith(".md"))
    .map((entry) => {
      const file = path.join(dir, entry.name);
      try {
        if (!entry.isFile()) throw new Error("Non-regular brief entry");
        if (path.sep === "/" && entry.name.includes("\\")) throw new Error("Unsupported filename in brief lane");
        safeVaultPath(root, path.relative(root, file));
        if (snapshot) {
          const source = fileSnapshot(file);
          return { file, ...parseFrontmatter(source.bytes.toString("utf8")), source };
        }
        return { file, data: parseFrontmatter(readText(file)).data };
      } catch (error) {
        if (!includeInvalid) throw error;
        return { file, data: {}, invalid: true };
      }
    })
    .sort((a, b) => String(b.data.updated ?? "").localeCompare(String(a.data.updated ?? "")) || a.file.localeCompare(b.file));
}

export function readShippedBriefs(root, project) {
  const base = safeVaultPath(root, `projects/${project}/briefs/shipped`);
  if (!existsSync(base)) return [];
  const items = [];
  for (const month of readdirSync(base, { withFileTypes: true })) {
    if (!month.isDirectory()) continue;
    if (path.sep === "/" && month.name.includes("\\")) throw new Error("Unsupported filename in shipped lane");
    const dir = safeVaultPath(root, path.relative(root, path.join(base, month.name)));
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
      if (path.sep === "/" && entry.name.includes("\\")) throw new Error("Unsupported filename in shipped lane");
      const file = safeVaultPath(root, path.relative(root, path.join(dir, entry.name)));
      items.push({ file, data: parseFrontmatter(readText(file)).data });
    }
  }
  return items.sort((a, b) => String(b.data.shipped_date ?? "").localeCompare(String(a.data.shipped_date ?? "")) || b.file.localeCompare(a.file));
}

function activeBriefPath(root, project, lane, changeId) {
  return safeVaultPath(root, `projects/${project}/briefs/${lane}/${changeId}.md`);
}

function shippedBriefPath(root, project, yearMonth, changeId) {
  return safeVaultPath(root, `projects/${project}/briefs/shipped/${yearMonth}/${changeId}.md`);
}

export function locateActiveBrief(root, project, changeId) {
  const matches = lanes
    .map((lane) => activeBriefPath(root, project, lane, changeId))
    .filter((file) => existsSync(file));
  if (matches.length === 0) {
    throw new Error(`Missing active brief ${changeId}.\nHint: run "node scripts/wiki.mjs view --project ${project}" to list active briefs.`);
  }
  if (matches.length > 1) throw new Error(`Duplicate active brief ${changeId}`);
  return matches[0];
}

export function projectFile(root, project, name) {
  return safeVaultPath(root, `projects/${project}/${name}`);
}

export function requireProject(root, project, command) {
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
    throw new Error(`lane must be now, next, later, parked, or contributed.\nHint: run "node scripts/wiki.mjs ${command} --help" for usage.`);
  }
  return lane;
}

export function requireChangeId(changeId, command) {
  if (!changeId || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*-[0-7][0-9a-hjkmnp-tv-z]{25}$/.test(changeId)) {
    throw new Error(`Invalid --change-id.\nHint: run "node scripts/wiki.mjs ${command} --help" for usage.`);
  }
  return changeId;
}

export function requireSingleLine(value, label, command) {
  if (!value || /[\]|\n\r]/.test(value)) {
    throw new Error(`${label} must be a single line without ] or |.\nHint: run "node scripts/wiki.mjs ${command} --help" for usage.`);
  }
  return value;
}

export function requireDate(value) {
  if (!validCalendarDate(value)) throw new Error("date must be a valid YYYY-MM-DD");
  return value;
}

export function worktreeMatchesBrief(wt, changeId) {
  const identities = wt.changeIds ?? worktreeChangeIds(wt);
  return identities.length === 1 && identities[0] === changeId;
}

export function worktreeChangeIds(wt, bindingId) {
  const explicit = [bindingId, ...changeIdTokens(wt.branch)].filter(Boolean);
  const observed = explicit.length ? explicit : changeIdTokens(path.basename(wt.path));
  return [...new Set(observed)];
}

export function selectWorktreeForBrief(data, matches) {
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

export function findLocalWorktreeBindings(local, project, allowUnscopedFallback, allRepoProjects = []) {
  if (/^---\r?\nprojects:(?: |\r?\n)/.test(local)) return [];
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

export function findLocalBinding(local, label, project, fallbackMarker, expectedRepository) {
  if (local.replace(/\r\n/g, "\n").match(/^---\nprojects:(?: |\n)/)) {
    if (label !== "Target Repository") return null;
    const binding = readBindings(local).find((entry) => entry.project_key === project);
    return binding && expectedRepository && binding.repository === expectedRepository ? binding.repository_root : null;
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

export function extractChangeIdToken(text) {
  return changeIdTokens(text)[0]??null;
}

export function changeIdTokens(text) {
  return [...String(text??"").matchAll(/\b([a-z][a-z0-9]*(?:-[a-z0-9]+)*-([0-9a-hjkmnp-tv-z]{26}))\b/g)]
    .filter((match)=>ulidPattern.test(match[2])).map((match)=>match[1]);
}

export function extractBriefDependencies(data, body, project, wave) {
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

const IGNORED_SCOPE_TOKENS = new Set([
  "win32", "darwin", "linux", "now", "next", "later", "parked", "contributed", "shipped", "brief", "active",
  "frozen", "executing", "implementing", "observation", "true", "false", "null", "none", "json",
  "ok", "fail", "warn", "working", "ready", "blocked", "done", "tasks.md", "proposal.md",
  "design.md", "spec.md", "SKILL.md", "STATE.md", "SHIPPED.md", "corrections.md",
  "driver-handover.json", "supervisor-decision.json", "host.json", "receipt.json", "status.json",
  "result.json", "report.md", "request.md",
]);

const KNOWN_ROOT_FILES = new Set([
  "AGENTS.md", "README.md", "GLOSSARY.md", "package.json", "hot.md", "index.md", "log.md",
]);

export { readGoalContract, extractMarkdownSection, extractBacktickSpans } from "./wiki-markdown.mjs";

export function resolveScopeToken(rawSpan, repoContext) {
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

export function normalizeScopePath(raw) {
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

export function validSpecKey(key) {
  return typeof key === "string" && key.length <= 200 && key.split("/").every(component => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(component));
}

export function extractSpecNamesFromText(text) {
  const specs = new Set();
  if (!text) return specs;
  for (const m of text.matchAll(/(?<![\w/.-])(?:openspec\/)?specs\/([a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*?)(?:\/spec\.md|\/)?(?:\.)?(?=$|[#`\s"'“”‘’()[\]{}<>,;:!?*_~])/g)) {
    if (validSpecKey(m[1])) specs.add(m[1]);
  }
  return specs;
}

export function collapseRedundantPaths(paths) {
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

const mapping = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonempty = value => typeof value === "string" && Boolean(value.trim());
const kebab = value => nonempty(value) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const only = (value, names) => mapping(value) && Object.keys(value).every(key => names.includes(key));

function collectLifecycle(block, actions, triggers) {
  if (!only(block, ["actions", "triggers"])) throw new Error("Invalid lifecycle mapping");
  const { actions: definitions = {}, triggers: entries = [] } = block;
  if (!mapping(definitions) || !Array.isArray(entries)) throw new Error("Invalid lifecycle actions or triggers");
  for (const [id, action] of Object.entries(definitions)) {
    if (!kebab(id) || Object.hasOwn(actions, id) || !only(action, ["instructions", "description", "title"]) ||
        !nonempty(action.instructions) || !Object.values(action).every(nonempty)) {
      throw new Error("Invalid or conflicting lifecycle action");
    }
    actions[id] = Object.fromEntries(Object.keys(action).sort().map(key => [key, action[key]]));
  }
  const seen = new Set();
  for (const entry of entries) {
    if (!only(entry, ["on", "action", "mode"])) throw new Error("Invalid lifecycle trigger fields");
    const { on, action, mode } = entry;
    if (!nonempty(on) || !/^(?:change\.(?:create|apply|archive)\.(?:before|completed)|custom\.[a-z0-9]+(?:[.-][a-z0-9]+)*)$/.test(on) ||
        !kebab(action) || !Object.hasOwn(definitions, action) || !["suggest", "auto"].includes(mode) ||
        seen.has(on + ":" + action)) throw new Error("Invalid or duplicate lifecycle trigger");
    seen.add(on + ":" + action);
    triggers.push({ action, mode, on });
  }
}

function presetBlocks(root, links, names, issues) {
  if (!Array.isArray(links)) throw new Error("Invalid presets list");
  const blocks = [];
  const uninspected = [];
  for (const link of links) {
    const local = mapping(link) && Object.hasOwn(link, "path");
    if (!only(link, local ? ["path", "use"] : ["repo", "sha", "use"]) ||
        !Array.isArray(link.use) || !link.use.length || !link.use.every(kebab) ||
        (local ? !nonempty(link.path) || /^(?:~|[a-z]:(?![\\/])|[\\/]{2})/i.test(link.path) :
          !nonempty(link.repo) || typeof link.sha !== "string" || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(link.sha))) {
      throw new Error("Invalid presets link");
    }
    for (const name of link.use) {
      if (names.has(name)) throw new Error("Duplicate preset name");
      names.add(name);
      if (!local) {
        uninspected.push(name);
        continue;
      }
      if (link.path.trim() !== link.path || /[\0\r\n]/.test(link.path)) throw new Error("Invalid presets path");
      const file = path.resolve(root, "openspec", link.path.replaceAll("\\", "/"), "presets", name + ".yaml");
      const relative = path.relative(root, file);
      if (path.isAbsolute(relative) || relative === ".." || relative.startsWith(".." + path.sep)) {
        issues.push("uncontained local preset path: " + name);
        uninspected.push(name);
        continue;
      }
      let source;
      try {
        assertUnlinkedPath(file);
        const info = nodeInfo(file);
        if (!info?.isFile() || info.size > 1048576) throw new Error("Unsafe local preset file");
        source = readText(file);
      } catch (error) {
        if (error.code === "WIKI_SYMLINK") issues.push("uncontained local preset path: " + name);
        uninspected.push(name);
        continue;
      }
      const preset = configFields(source, "planning");
      if (Object.hasOwn(preset, "lifecycle")) blocks.push(preset.lifecycle);
    }
  }
  return { blocks, uninspected };
}

export function inspectPlanning(root, profile = {}, binding = {}) {
  const names = new Set();
  const issues = [];
  const summary = { status: "unconfigured", lifecycle_sha256: null, auto_triggers: [], issues };
  let source;
  try {
    source = readConfigSource(root);
    const { presets = [], lifecycle } = configFields(source, "planning");
    const { blocks, uninspected } = presetBlocks(root, presets, names, issues);
    if (lifecycle !== undefined) blocks.push(lifecycle);
    if (lifecycle !== undefined || presets.length) {
      const actions = Object.create(null);
      const triggers = [];
      for (const block of blocks) collectLifecycle(block, actions, triggers);
      const ordered = Object.fromEntries(Object.keys(actions).sort().map(id => [id, actions[id]]));
      summary.status = "ok";
      const links = presets.map(({ repo, sha, path: dir, use }) => repo
        ? { repo: repo.trim(), sha: sha.toLowerCase(), use: [...use] }
        : { path: dir.trim().replace(/\\/g, "/").replace(/^(?:\.\/)+/, "").replace(/\/+$/, "") || ".", use: [...use] });
      summary.lifecycle_sha256 = sha256Hex(JSON.stringify({
        ...(links.length && { presets: links }), actions: ordered, triggers,
      }));
      summary.auto_triggers = triggers.filter(entry => entry.mode === "auto");
      const pins = [profile, binding].flatMap(data => Object.hasOwn(data, "trusted_lifecycle_sha256") ? [data.trusted_lifecycle_sha256] : []);
      const policies = [profile, binding].map(data => data.lifecycle_policy).filter(value => value !== undefined);
      const pinned = pins.length > 0 && pins.every(pin =>
        typeof pin === "string" && pin.toLowerCase() === summary.lifecycle_sha256);
      const trusted = policies.every(value => value === "trusted") && (uninspected.length ?
        pinned && policies.length > 0 : pinned || (!pins.length && policies.length > 0));
      if (uninspected.length && !trusted) {
        issues.push("uninspected preset lifecycle (" + uninspected.join(", ") + "); pin trusted_lifecycle_sha256 after offline review");
      }
      if (summary.auto_triggers.length && !trusted) issues.push("untrusted mode: auto lifecycle triggers; pin trusted_lifecycle_sha256 after review");
    }
  } catch (error) {
    summary.status = "invalid";
    issues.push(/^Invalid |^Duplicate |^Unsafe local/.test(error.message) ? error.message : "Invalid lifecycle or presets YAML");
  }
  if (source !== undefined) {
    try {
      const { operations } = configFields(source, "operations");
      summary.operations = projectSettings({ operations }).operations;
    } catch (error) {
      summary.status = "invalid";
      issues.push(/^Invalid operations/.test(error.message) ? error.message : "Invalid operations YAML");
    }
    try {
      const { skillsScope, githubCopilot } = binding.repository_root && binding.repository_root !== root
        ? readConfig(binding.repository_root, "placement") : configFields(source, "placement");
      summary.skillsScope = projectSettings({ skillsScope, githubCopilot }).skillsScope;
    } catch (error) {
      summary.status = "invalid";
      issues.push(/^Invalid (skillsScope|githubCopilot)/.test(error.message) ? error.message : "Invalid skill placement YAML");
    }
  }
  const findings = [...issues];
  try { inspectChanges(root, names, findings); }
  catch { findings.push("Unsafe or inaccessible OpenSpec changes directory"); }
  return { lifecycle: summary, findings };
}

export function changeMetadata(dir) {
  const file = safeTarget(dir, ".openspec.yaml");
  const info = nodeInfo(file);
  if (!info) return null;
  if (!info.isFile() || info.size > 1048576) throw new Error("Invalid .openspec.yaml file");
  const data = parseConfig(readText(file));
  if ((!nonempty(data.schema) && !kebab(data.preset)) || ("preset" in data && !kebab(data.preset)) ||
      ("schema" in data && !nonempty(data.schema))) throw new Error("Expected schema or preset in .openspec.yaml");
  return data;
}

function hasFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).some(entry =>
    !entry.isDirectory() || hasFiles(path.join(dir, entry.name)));
}

function inspectChanges(root, names, findings) {
  const base = safeTarget(root, "openspec/changes");
  if (!nodeInfo(base)) return;
  const known = ["schema", "created", "goal", "affected_areas", "initiative", "skip_specs", "retire_capabilities", "preset"];
  for (const entry of readdirSync(base, { withFileTypes: true })) {
    const id = entry.name;
    if (id === "archive" || id.startsWith(".")) continue;
    if (entry.isSymbolicLink()) throw new Error("Unsafe change directory");
    if (!entry.isDirectory()) continue;
    const dir = path.join(base, id);
    try {
      for (const child of readdirSync(dir, { withFileTypes: true })) {
        if (child.isSymbolicLink()) throw new Error("Unsafe change entry");
        if (["specs", "archive"].includes(child.name) || !child.isDirectory()) continue;
        if ([".openspec.yaml", "proposal.md"].some(file => nodeInfo(path.join(dir, child.name, file)))) {
          findings.push(id + "/" + child.name + " unsupported nested change namespace");
        }
      }
      const data = changeMetadata(dir);
      if (!data) continue;
      for (const key of Object.keys(data)) {
        if (!known.includes(key) && !/^x-\S+$/.test(key)) findings.push(id + " unknown .openspec.yaml key " + key);
      }
      if (data.preset && !names.has(data.preset)) findings.push(id + " unlinked preset " + data.preset);
      const specs = safeTarget(dir, "specs");
      if (data.skip_specs === true && nodeInfo(specs) && hasFiles(specs)) findings.push(id + " skip_specs contradicts present specs");
    } catch (error) {
      findings.push(id + " invalid .openspec.yaml or change layout" + (error.message.startsWith("Expected schema") ? " (missing schema or preset)" : ""));
    }
  }
}
