import { lstatSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  decodePages, git, gitCheckoutPaths, validChangeId, formatYamlScalar, generateChangeId, githubIdentity, issueBodyHashPattern, lanes, parseFrontmatter,
  parseTrustedApprovers, projectRepository, safeVaultPath, sha256Hex, todayUtc, withLock,
} from "./lib.mjs";
import { readBytes, readPrivateJson, publishBytes } from "./record-io.mjs";
import {
  canonical, requireEvidence, admissionRoots, resolveAdmission, admissionTuple, intakeSignal, legacyAbsence, operatorDecision, readAdmission,
  boundSnapshot, manualKeys, manualEvidence, pruneEvidence, pullSnapshot, selectComments, snapshot, storeEvidence,
} from "./wiki-contribution-intake.mjs";
import { locateActiveBrief, projectFile, readLaneBriefs, readShippedBriefs, requireProject } from "./wiki-briefs.mjs";
import { claimProjectConfigured, requireIntakeOwner } from "./wiki-claims.mjs";
import { subcommandHelp } from "./wiki-help.mjs";

export const INTAKE_SLUG_RE = /^github-issue-[1-9]\d*$/;

export function isIntakeBriefSlug(slug) {
  return typeof slug === "string" && INTAKE_SLUG_RE.test(slug);
}

export function runIssueIntake(root, { positionals, values }, optionNames) {
  const cliOptions = new Set(["project", "online", "input", "write", "max-proposals", "json", "root",
    "records-root", "manual", ...manualKeys, "pr", "include-prs", "comment", "prune-evidence"]);
  const single = optionNames.filter(name => name !== "comment");
  if (new Set(single).size !== single.length || positionals.length !== 1 || optionNames.some((name) => !cliOptions.has(name))) {
    throw new Error(subcommandHelp["issue-intake"]);
  }
  const supplied = Object.fromEntries(optionNames.map(name => [name, values[name]]));
  const result = issueIntake(root, supplied);
  if (result.source === "prune" || result.source === "manual") return console.log(JSON.stringify(result, null, 2));
  console.log(values.json ? JSON.stringify(result, null, 2) : [
    "Issue intake (" + result.source + ")",
    ...result.issues.map(row => "#" + row.number + " " + row.status + (row.reason ? " " + row.reason : "") +
      (row.externallyClosed ? " (externally closed)" : "")),
    ...result.pulls.map(row => "PR #" + row.number + " " + row.status + " " + (row.reason ?? row.evidence_sha256)),
    "Created " + result.created.length + " briefs.",
  ].join("\n"));
}

const associations = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);
const bufferLimit = 8 * 1024 * 1024;
const openIssuePageSize = 100;
const openIssuePageLimit = 10;
const pathPart = "[A-Za-z0-9_.-]+";
const scopedPath = new RegExp("^(?:" + pathPart + "/)*" + pathPart + "/?$");
const repositoryFile = new RegExp("(?:^|[\\s(\x60])(?:" + pathPart + "/)+" +
  pathPart + "\\.[A-Za-z0-9]+(?=[:#)\\s\x60]|$)", "m");
const codeSymbol = /\x60(?:[a-z_$][\w$]*[A-Z][\w$]*|[A-Za-z_$][\w$]*(?:(?:::|\.)[A-Za-z_$][\w$]*)+(?:\(\))?|[A-Za-z_$][\w$]*\(\))\x60/;
const reproCommand = /^\s*(?:\$\s+)?(?:(?:npm|pnpm|yarn|bun)\s+(?:run\s+\S+|test)|(?:node|python3?|pytest|make)\s+\S+|cargo\s+test|go\s+test\s+\S+)(?=\s|$)/m;

function sanitize(value) {
  return value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, "")
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "").replace(/---/g, "");
}

function timestamp(value) {
  return typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value) ?
    Date.parse(value) : NaN;
}

function pinnedActor(approvers, actor) {
  const login = approvers.get(actor?.id);
  return Boolean(login && typeof actor.login === "string" && actor.login.toLowerCase() === login);
}

function scopePaths(value) {
  if (typeof value !== "string") return [];
  const paths = value.split(",").map((part) => part.trim());
  return paths.every((part) => scopedPath.test(part) && part.toLowerCase() !== "none" &&
    !part.split("/").some((segment) => [".", "..", ".git"].includes(segment.toLowerCase()))) ? [...new Set(paths)] : [];
}

function approvalCommand(body, hash) {
  if (typeof body !== "string" || !/^\/wave-approve(?:[ \t][^\r\n]*)?$/.test(body.trim())) return null;
  const fields = {};
  for (const token of body.trim().split(/[ \t]+/).slice(1)) {
    const match = /^(track|priority|sha256|scope)=(\S+)$/.exec(token);
    if (!match || Object.hasOwn(fields, match[1])) return null;
    fields[match[1]] = match[2];
  }
  if (fields.sha256 && (!/^[a-f0-9]{1,64}$/.test(fields.sha256) || !hash.startsWith(fields.sha256))) return null;
  if (fields.priority && (!/^\d+$/.test(fields.priority) || !Number.isSafeInteger(Number(fields.priority)))) return null;
  if (fields.track && !/^[a-z][a-z0-9-]{0,39}$/.test(fields.track)) return null;
  const scope = scopePaths(fields.scope);
  if (fields.scope && !scope.length) return null;
  return { track: fields.track, priority: fields.priority, scope };
}

function labelDecision(issue, name, approvers) {
  if (!issue.labels?.some((label) => (typeof label === "string" ? label : label.name) === name)) return null;
  const events = issue.events.filter((event) => ["labeled", "unlabeled"].includes(event.event) && event.label?.name === name);
  if (events.some((event) => !Number.isFinite(timestamp(event.created_at)))) return null;
  events.sort((left, right) => timestamp(right.created_at) - timestamp(left.created_at) ||
    (right.id ?? 0) - (left.id ?? 0));
  const [event, previous] = events;
  if (previous?.created_at === event?.created_at &&
    !(Number.isSafeInteger(event?.id) && Number.isSafeInteger(previous?.id) && event.id > previous.id)) return null;
  // GitHub timeline label events can omit association. Validate every value supplied.
  if (event?.event === "labeled" && pinnedActor(approvers, event.actor) &&
    [event, event.actor].every((source) => !Object.hasOwn(source, "author_association") ||
      associations.has(source.author_association))) return event;
  return null;
}

function activeHold(comments, approvers, holds) {
  for (const row of comments) {
    if (!pinnedActor(approvers, row.user) || !/^\/hold\b/.test(row.body?.trim())) continue;
    const tuple = /^\/hold evidence=[a-f0-9]{64} brief=[a-f0-9]{64} policy=[a-f0-9]{64} rev=([1-9]\d*)(?: security-ack=[a-f0-9]{64})?$/.exec(row.body);
    if (!tuple || !holds || !Number.isSafeInteger(Number(tuple[1])) ||
      row.created_at !== row.updated_at || !associations.has(row.author_association)) return true;
    holds.push({ revision: Number(tuple[1]), time: timestamp(row.created_at) });
  }
  return false;
}

function classify(issue, approvers, previous, holds) {
  const body = issue.body ?? "";
  const hash = sha256Hex(issue.title.trim() + "\n\n" + body.replace(/\r\n/g, "\n").trim());
  const displayedTitle = sanitize(issue.title);
  const excerpt = displayedTitle.replace(/\s+/g, " ").trim().slice(0, 160);
  const displayedBody = sanitize(body);
  const renamed = issue.events.filter(({ event }) => event === "renamed").map(({ created_at }) => timestamp(created_at));
  const lastEdit = Object.hasOwn(issue, "last_edited_at") ? issue.last_edited_at ?? issue.created_at : issue.updated_at;
  const latest = Math.max(timestamp(issue.created_at), timestamp(lastEdit), ...renamed);
  const approvalLabel = labelDecision(issue, "wave:approved", approvers);
  const approvedByLabel = approvalLabel && timestamp(approvalLabel.created_at) >= latest;
  const trustedComments = issue.comments.filter((comment) =>
    pinnedActor(approvers, comment.user) && associations.has(comment.author_association));
  const held = Boolean(labelDecision(issue, "wave:hold", approvers) ||
    activeHold(trustedComments, approvers, holds));
  const commands = trustedComments.flatMap((comment) => {
    const time = timestamp(comment.created_at);
    if (!(time >= latest) || comment.updated_at !== comment.created_at) return [];
    const command = approvalCommand(comment.body, hash);
    return command ? [{ ...command, time, id: comment.id ?? 0 }] : [];
  }).sort((left, right) => right.time - left.time || right.id - left.id);
  const command = commands[0];
  const display = displayedTitle + "\n" + displayedBody;
  const actionable = Boolean(command?.scope.length || scopePaths(previous?.scope_paths).length ||
    repositoryFile.test(display) || codeSymbol.test(display) || reproCommand.test(displayedBody));
  const stale = Boolean(previous && Object.hasOwn(previous, "source_issue_sha256") && previous.source_issue_sha256 !== hash);
  const approved = issue.state === "open" && !stale && Boolean(command || approvedByLabel);
  const status = stale ? "approval-stale-body-changed" : issue.state === "closed" ? "closed" :
    held ? "held" : !actionable ? "needs-details" : approved ? "ready" : "triage";
  return { number: issue.number, title: excerpt, excerpt: displayedBody.replace(/\s+/g, " ").trim().slice(0, 240),
    source_issue_sha256: hash, approved, held, status, command };
}

function profile(root, project) {
  const bytes = readBytes(projectFile(root, project, "PROJECT.md"), 1024 * 1024);
  const { data } = parseFrontmatter(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  const name = projectRepository(data, project);
  const host = data.repository_host ?? "github.com";
  const identity = typeof name === "string" && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(name) &&
    githubIdentity("https://" + host + "/" + name);
  if (!identity || identity.host !== "github.com" || identity.repository !== name.toLowerCase() ||
    name.split("/").some((part) => part === "." || part === "..") || ["local", "private"].includes(data.repo_visibility)) {
    throw new Error("Issue intake requires a public GitHub owner/repository project");
  }
  return { repository: identity.repository, approvers: parseTrustedApprovers(data) };
}

function ghJson(args) {
  let output;
  try {
    output = execFileSync("gh", args, { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8",
      timeout: 30_000, maxBuffer: bufferLimit, windowsHide: true,
      env: { ...process.env, GH_PROMPT_DISABLED: "1", GH_NO_UPDATE_NOTIFIER: "1" } });
    if (!args.includes("--paginate")) return JSON.parse(output);
    const pages = decodePages(output);
    if (!pages.length) throw new Error("Missing GitHub pages");
    return pages;
  } catch {
    throw new Error("GitHub issue evidence could not be read");
  }
}

function sortedLabelNames(labels) {
  if (!Array.isArray(labels)) return null;
  const names = labels.map((label) => label?.name);
  if (names.some((name) => typeof name !== "string" || !name.trim()) ||
    new Set(names).size !== names.length) return null;
  return names.sort();
}

function sameLabels(left, right) {
  return left?.length === right.length && right.every((name, index) => name === left[index]);
}

function issueEntries(data) {
  // gh may merge all REST pages into one array. Only separate pages expose
  // boundaries where we can enforce the requested per_page=100.
  if (!Array.isArray(data) || !data.length || !data.every(Array.isArray) ||
    (data.length > 1 && data.some((page, i) =>
      i === data.length - 1 ? page.length > 100 : page.length !== 100))) {
    throw new Error("Incomplete GitHub issue pagination");
  }
  // Timeline events and comments can legitimately share the same numeric ID.
  const seen = new Set();
  const pagesSeen = new Set();
  for (const page of data) {
    const digest = sha256Hex(JSON.stringify(page));
    if (pagesSeen.has(digest)) throw new Error("Repeated GitHub issue page");
    pagesSeen.add(digest);
    for (const entry of page) {
      if (entry?.id === undefined) continue;
      const key = JSON.stringify([entry.event ?? "comment", entry.id]);
      if (seen.has(key)) throw new Error("Repeated GitHub issue entry");
      seen.add(key);
    }
  }
  return data.flat();
}

function issueProvider(repository, gh = ghJson) {
  const base = "repos/" + repository + "/issues";
  const api = (suffix, pages = false) => {
    const data = gh(["api", "--hostname", "github.com", "--method", "GET",
      ...(pages ? ["--paginate"] : []), base + suffix]);
    return pages ? issueEntries(data) : data;
  };
  const [owner, name] = repository.split("/");
  const revision = (number) => {
    const query = "query($owner:String!,$name:String!,$number:Int!) { repository(owner:$owner,name:$name) { " +
      "nameWithOwner visibility issue(number:$number) { title body lastEditedAt state " +
      "labels(first: 100) { totalCount nodes { name } pageInfo { hasNextPage } } } } }";
    const result = gh(["api", "graphql", "--hostname", "github.com", "-f", "query=" + query,
      "-f", "owner=" + owner, "-f", "name=" + name, "-F", "number=" + number]);
    const found = result?.data?.repository;
    const issue = found?.issue;
    const labels = issue?.labels;
    const labelNames = sortedLabelNames(labels?.nodes);
    if (result?.errors || found?.visibility !== "PUBLIC" || found.nameWithOwner?.toLowerCase() !== repository ||
      typeof issue?.title !== "string" || typeof issue.body !== "string" ||
      !["OPEN", "CLOSED"].includes(issue.state) ||
      !labelNames || labelNames.length > 100 || labelNames.length !== labels.totalCount ||
      labels.pageInfo?.hasNextPage !== false ||
      !(issue.lastEditedAt === null || Number.isFinite(timestamp(issue.lastEditedAt)))) {
      throw new Error("GitHub issue revision is unverifiable");
    }
    return { ...issue, labelNames };
  };
  const list = (tracked, pulls) => {
    const open = [];
    const listed = new Set();
    for (let page = 1; page <= openIssuePageLimit; page++) {
      const rows = api(`?state=open&per_page=${openIssuePageSize}&page=${page}`);
      if (!Array.isArray(rows) || rows.length > openIssuePageSize ||
        rows.some((row) => !validNumber(row?.number))) throw new Error("Invalid GitHub open issue page");
      for (const row of rows) {
        if (listed.has(row.number)) throw new Error("Repeated GitHub listing entry");
        listed.add(row.number);
      }
      if (pulls) pulls.push(...rows.filter(row => row.pull_request).map(row => row.number));
      open.push(...rows.filter((row) => !row.pull_request).map(({ number }) => number));
      if (rows.length < openIssuePageSize) break;
      if (page === openIssuePageLimit) throw new Error(`GitHub open issue listing exceeded the ${openIssuePageLimit}-page intake bound`);
    }
    return [...new Set([...open, ...tracked])];
  };
  const read = number => {
    if (!validNumber(number)) throw new Error("Invalid GitHub issue number");
    const route = "/" + number;
    const before = revision(number);
    const issue = api(route);
    // REST corroborates title, body, state and labels. Only GraphQL reports lastEditedAt.
    if (issue?.number !== number || issue.title !== before.title ||
      (issue.body ?? "") !== before.body || issue.state !== before.state.toLowerCase() ||
      !sameLabels(sortedLabelNames(issue.labels), before.labelNames)) {
      throw new Error("GitHub issue changed during intake");
    }
    const events = issue.state === "open" ? api(route + "/timeline?per_page=100", true) : [];
    const comments = issue.state === "open" ? api(route + "/comments?per_page=100", true) : [];
    if (issue.pull_request || (issue.state === "open" && issue.comments !== comments.length)) throw new Error("Incomplete issue comments");
    const after = revision(number);
    if (before.title !== after.title || before.body !== after.body || before.lastEditedAt !== after.lastEditedAt ||
      before.state !== after.state || !sameLabels(before.labelNames, after.labelNames)) {
      throw new Error("GitHub issue changed during intake");
    }
    return snapshotIssues([{ ...issue, last_edited_at: before.lastEditedAt, events, comments }]).get(number);
  };
  return { list, read };
}

function validNumber(number) {
  return Number.isSafeInteger(number) && number > 0;
}

function snapshotIssues(rows) {
  const issues = new Map();
  if (!Array.isArray(rows)) throw new Error("Expected an issues array in the issue snapshot");
  for (const issue of rows) {
    if (!validNumber(issue?.number) || issue.pull_request || issues.has(issue.number) || !["open", "closed"].includes(issue.state) ||
      typeof issue.title !== "string" || !(issue.body == null || typeof issue.body === "string") ||
      !["labels", "events", "comments"].every((key) => Array.isArray(issue[key]) &&
        issue[key].every((entry) => entry && (typeof entry === "object" || (key === "labels" && typeof entry === "string"))))) {
      throw new Error("Invalid or duplicate GitHub issue snapshot entry");
    }
    issues.set(issue.number, issue);
  }
  return issues;
}

function issueNumber(data, repository) {
  const reference = data.github_issue ?? "";
  const match = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/issues\/([1-9]\d*)\/?$/i.exec(reference);
  const number = Number(match ? match[2] : reference);
  return validNumber(number) && (match ? match[1].toLowerCase() === repository : /^[1-9]\d*$/.test(reference)) ? number : null;
}

function existingBriefs(root, project, repository) {
  const briefs = new Map();
  for (const lane of [...lanes, "shipped"]) {
    const entries = lane === "shipped" ? readShippedBriefs(root, project) :
      readLaneBriefs(root, project, lane, { includeInvalid: true });
    for (const entry of entries) {
      if (entry.invalid) throw new Error("Cannot verify issue bindings in an unreadable brief");
      const number = issueNumber(entry.data, repository);
      if (number === null) continue;
      if (briefs.has(number)) throw new Error("Duplicate wiki brief binding for GitHub issue " + number);
      briefs.set(number, { lane, data: entry.data });
    }
  }
  return briefs;
}

function manualSlug(evidence) {
  return "external-manual-" + sha256Hex(evidence.value.source_ref).slice(0, 32);
}

function createBrief(root, project, url, row, status, owner, evidence, persist) {
  const kind = evidence.value.kind;
  const slug = kind === "issue" ? "github-issue-" + row.number :
    kind === "pr" ? "github-pr-" + row.number : manualSlug(evidence);
  const changeId = generateChangeId(slug);
  const lane = "later";
  const fields = {
    title: kind === "issue" ? "GitHub issue #" + row.number : kind === "pr" ? "GitHub PR #" + row.number : "Manual external evidence",
    type: "brief", project, slug, change_id: changeId, evidence_sha256: evidence.digest,
    ...(kind === "issue" ? { github_issue: url, source_issue_sha256: row.source_issue_sha256 } :
      { intake_origin: kind === "pr" ? "github-pr" : "external-manual",
        ...(kind === "manual" && { source_ref: evidence.value.source_ref }) }),
    lane, status, scope_specs: "none", updated: todayUtc(),
    ...(owner && { owner }),
    ...(status === "ready" && row.command?.track && { track: row.command.track }),
    ...(status === "ready" && row.command?.priority && { priority: row.command.priority }),
    ...(status === "ready" && row.command?.scope.length && { scope_paths: row.command.scope.join(",") }),
  };
  const file = safeVaultPath(root, ["projects", project, "briefs", lane, changeId + ".md"].join("/"));
  const brief = ["---", ...Object.entries(fields).map(([field, value]) => field + ": " + formatYamlScalar(value)),
    "---", "", "# " + fields.title, "", "Review the bound evidence and confirm scope in the vault before planning.", ""].join("\n");
  persist(evidence, root, project, changeId);
  publishBytes(file, Buffer.from(brief));
  return { change_id: changeId, lane, status, evidence_sha256: evidence.digest };
}

function inventory(root, project) {
  return [...lanes.flatMap(lane => readLaneBriefs(root, project, lane, { includeInvalid: true })),
    ...readShippedBriefs(root, project)];
}

function admissionOwner(root, project) {
  return claimProjectConfigured(root, project) ? requireIntakeOwner(root, project) : null;
}

// Only return fixed local diagnostics. Provider errors can contain private text.
function captureHold(number, error) {
  const reasons = [
    "Set a normalized absolute RECORDS_ROOT outside Git", "Snapshot missing from the selected RECORDS_ROOT",
    "Cannot verify the private snapshot directory under RECORDS_ROOT", "Missing evidence binding",
    "GitHub issue changed during intake", "GitHub issue revision is unverifiable",
    "GitHub issue approval changed before writing", "Incomplete issue comments",
    "Incomplete GitHub issue pagination", "Repeated GitHub issue page", "Repeated GitHub issue entry",
    "Missing or ambiguous selected comment", "Foreign or unverifiable comment",
    "Snapshot exceeds 256 KiB", "Too many attachment descriptors", "Unverified PR or more than 300 files",
    "Incomplete GitHub compare evidence", "Invalid compare file", "Unverified discussion count",
    "Incomplete comment pagination", "Duplicate comment page", "PR changed during capture", "PR changed before writing",
  ];
  const reason = reasons.includes(error?.message) ? error.message : "Unverifiable contribution evidence";
  return { number, status: "held", held: true, approved: false, reason };
}

export function issueIntake(root, options, { gh = ghJson } = {}) {
  const project = requireProject(root, options.project, "issue-intake");
  let lookupError;
  if (project === "wiki") {
    try {
      const { recordsRoot, wiki } = resolveAdmission(project, options, root);
      if (wiki.provenance === "default" && !lstatSync(recordsRoot, { throwIfNoEntry: false })) {
        lookupError = new Error("Set a normalized absolute RECORDS_ROOT outside Git");
      }
      options = { ...options, "records-root": recordsRoot };
    } catch (error) {
      if (options.write || options.manual || error.message !== "records-root-ambiguous" ||
          !options["records-root"] || lstatSync(options["records-root"], { throwIfNoEntry: false })) throw error;
      lookupError = new Error("Cannot verify the private snapshot directory under RECORDS_ROOT");
    }
  }
  const cap = Number(options["max-proposals"] ?? 5);
  if (!/^\d+$/.test(options["max-proposals"] ?? "5") || !Number.isSafeInteger(cap)) throw new Error("Invalid --max-proposals");
  const common = { schema_version: 1, project, issues: [], pulls: [], created: [] };
  const entries = () => inventory(root, project);
  if (options["prune-evidence"]) {
    if (!options.write || Object.keys(options).some(key =>
      !["project", "root", "json", "records-root", "prune-evidence", "write"].includes(key))) {
      throw new Error("Pruning requires standalone --prune-evidence --write");
    }
    return withLock(root, () => ({ ...common, source: "prune", ...pruneEvidence(root, project, options, entries) }));
  }
  if (options.manual) {
    if (options.online || options.input !== undefined || options.pr !== undefined || options["include-prs"] || options.comment) {
      throw new Error("--manual excludes --online, --input and provider selections");
    }
    const manual = () => {
      const evidence = manualEvidence(options);
      const candidates = entries();
      if (candidates.some(entry => entry.invalid)) throw new Error("Unverifiable brief inventory");
      const prior = candidates.filter(({ data }) => data.slug === manualSlug(evidence));
      const existing = prior.length > 0;
      if (existing) {
        const { data } = prior[0];
        if (prior.length !== 1 || data.intake_origin !== "external-manual" || data.evidence_sha256 !== evidence.digest) {
          throw new Error("Manual evidence changed or ambiguous");
        }
        boundSnapshot(root, project, data, options);
      }
      if (options.write && cap && !existing) {
        const owner = admissionOwner(root, project);
        common.created.push(createBrief(root, project, null, {}, "triage", owner, evidence, storeEvidence(options)));
      }
      return { ...common, source: "manual", evidence_sha256: evidence.digest, existing };
    };
    return options.write ? withLock(root, manual) : manual();
  }
  if (manualKeys.some(key => Object.hasOwn(options, key))) throw new Error("External manual input requires --manual");
  if (options.online && options.input !== undefined) throw new Error("Select one of --online and --input");
  if (options.input === "") throw new Error("--input requires a snapshot file");
  const specific = options.pr !== undefined;
  if ((specific && (options["include-prs"] || !/^[1-9]\d*$/.test(options.pr) || !validNumber(+options.pr))) ||
      ((specific || options["include-prs"]) && !options.online)) throw new Error("Select --online with --pr <number> or --include-prs");
  const apply = () => {
    const { repository, approvers } = profile(root, project);
    const briefs = existingBriefs(root, project, repository);
    const tracked = [...briefs].filter(([, { lane }]) => lane === "next" || lane === "later").map(([number]) => number);
    const input = options.input === undefined ? null : readPrivateJson(path.resolve(options.input), bufferLimit);
    if (options.input !== undefined && !Array.isArray(input?.issues)) throw new Error("Expected an issues array in the issue snapshot");
    const selections = selectComments(options.comment);
    const selectionFor = (number, existing) => {
      if (lookupError) throw lookupError;
      if (project === "wiki" && existing && !intakeSignal(existing.data)) legacyAbsence(root, project, existing.data, options);
      if (selections.has(number)) return selections.get(number);
      if (!existing?.data.evidence_sha256) return [];
      const stored = boundSnapshot(root, project, existing.data, options);
      if (stored.repository !== repository || stored.number !== number) throw new Error("Mismatched snapshot source");
      return stored.comments;
    };
    const numbers = specific ? [+options.pr] : [];
    const provider = issueProvider(repository, gh);
    const replay = snapshotIssues(input?.issues ?? []);
    const issueNumbers = specific ? [] : options.online ?
      provider.list(tracked, options["include-prs"] ? numbers : undefined) : [...replay.keys()];
    if (new Set(numbers).size !== numbers.length || numbers.some(number => issueNumbers.includes(number)) ||
        [...selections.keys()].some(number => !issueNumbers.includes(number) && !numbers.includes(number))) {
      throw new Error("Ambiguous source or unmatched comment selection");
    }
    const created = [];
    let save;
    const persist = (...args) => (save ??= storeEvidence(options))(...args);
    const results = issueNumbers.sort((a, b) => a - b).map(number => {
      const url = "https://github.com/" + repository + "/issues/" + number;
      const existing = briefs.get(number);
      const mayWrite = options.write && !existing && created.length < cap;
      let issue, row, evidence;
      try {
        issue = options.online ? provider.read(number) : replay.get(number);
        row = classify(issue, approvers, existing?.data);
        const selection = selectionFor(number, existing);
        evidence = snapshot(repository, issue, selection);
        if (existing?.data.evidence_sha256 && existing.data.evidence_sha256 !== evidence.digest &&
            row.status !== "approval-stale-body-changed") {
          Object.assign(row, { status: "evidence-changed", held: true, approved: false });
        }
        if (mayWrite && issue.state === "open" && options.online) {
          const current = provider.read(number);
          const confirmation = classify(current, approvers);
          if (confirmation.status !== row.status || confirmation.source_issue_sha256 !== row.source_issue_sha256 ||
              snapshot(repository, current, selection).digest !== evidence.digest ||
              JSON.stringify(confirmation.command) !== JSON.stringify(row.command)) {
            throw new Error("GitHub issue approval changed before writing");
          }
        }
      } catch (error) {
        return { ...captureHold(number, error), github_issue: url, existing: Boolean(existing) };
      }
      if (mayWrite && issue.state === "open") {
        const status = row.status === "ready" && options.online ? "ready" : row.status === "needs-details" ? "needs-details" : "triage";
        created.push({ github_issue: url, ...createBrief(root, project, url, row, status,
          admissionOwner(root, project), evidence, persist) });
      }
      const { command, ...report } = row;
      return { ...report, github_issue: url, existing: Boolean(existing), evidence_sha256: evidence.digest,
        externallyClosed: issue.state === "closed" && ["next", "later"].includes(existing?.lane),
        ...(command?.track && { track: command.track }), ...(command?.priority && { priority: Number(command.priority) }) };
    });
    const candidates = numbers.length ? entries() : [];
    const reports = numbers.map(number => {
      const matches = candidates.filter(entry => entry.data.slug === "github-pr-" + number);
      if (matches.length > 1) throw new Error("Ambiguous inbound PR");
      const existing = matches[0];
      const mayWrite = options.write && !existing && created.length < cap;
      let state, evidence;
      try {
        const selection = selectionFor(number, existing);
        const capture = () => pullSnapshot(repository, number, selection, gh);
        ({ state, evidence } = capture());
        if (mayWrite && state === "open") {
          const current = capture();
          if (current.state !== state || current.evidence.digest !== evidence.digest) throw new Error("PR changed before writing");
        }
      } catch (error) {
        return { ...captureHold(number, error), existing: Boolean(existing) };
      }
      const changed = existing && existing.data.evidence_sha256 !== evidence.digest;
      if (mayWrite && state === "open") {
        created.push(createBrief(root, project, null, { number }, "triage", admissionOwner(root, project), evidence, persist));
      }
      return { status: changed ? "held" : state === "closed" ? "closed" : "triage",
        existing: Boolean(existing), evidence_sha256: evidence.digest, ...evidence.value };
    });
    return { ...common, source: options.online ? "github" : options.input ? "replay" : "offline",
      issues: results, pulls: reports, created };
  };
  return options.write ? withLock(root, apply) : apply();
}


function held(data) {
  return data.status === "held" || data.review_revoked === "true";
}

function checkHistory(root, project, brief, time) {
  if (!gitCheckoutPaths(root)) return;
  const run = args => git(root, ["--no-replace-objects", ...args]).stdout.trimEnd();
  const pattern = "projects/" + project + "/briefs/*/" + brief.change_id + ".md";
  if (run(["rev-parse", "--is-shallow-repository"]) !== "false") throw new Error("Uncertain hold history");
  const staged = run(["ls-files", "-s", "--", pattern]);
  const check = id => {
    const data = parseFrontmatter(run(["cat-file", "blob", id]) + "\n").data;
    if (data.change_id !== brief.change_id || held(data)) throw new Error("Renew approval after hold");
  };
  if (staged) {
    if (!/^100[67][45][45] [0-9a-f]+ 0\t[^\n]+$/.test(staged)) throw new Error("Uncertain hold history");
    check(staged.split(" ")[1]);
  }
  if (git(root, ["rev-parse", "--verify", "HEAD"], { allowFailure: true }).status !== 0) return;
  const revisions = run(["log", "--full-history", "--format=%H %ct", "--", pattern]);
  for (const row of revisions.split("\n").filter(Boolean)) {
    const [sha, seconds] = row.split(" ");
    if (Number(seconds) < Math.floor(Date.parse(time) / 1000)) continue;
    const entries = run(["ls-tree", "-r", sha, "--", "projects/" + project + "/briefs"]);
    for (const line of entries.split("\n")) {
      if (line.endsWith("/" + brief.change_id + ".md")) check(line.split(/\s+/)[2]);
    }
  }
}

function verifyManualSource(stored, brief, options) {
  const confirmation = options.manualConfirmation === undefined ?
    JSON.parse(process.env.WIKI_MANUAL_CONFIRMATION ?? "null") : options.manualConfirmation;
  const invalid = "Missing or mismatched fresh manual confirmation";
  requireEvidence(confirmation?.source_ref === stored.source_ref &&
    confirmation.evidence_sha256 === brief.evidence_sha256, invalid);
  const { source_text, source_file, title, body } = confirmation;
  const inputs = [source_text, body, source_file].filter(value => value !== undefined);
  requireEvidence(inputs.length === 1 && typeof inputs[0] === "string" &&
    confirmation.source_bytes_sha256 === undefined && confirmation.title_sha256 === undefined, invalid);
  if (stored.title_sha256 !== undefined || title !== undefined) {
    requireEvidence(typeof title === "string" && sha256Hex(title) === stored.title_sha256, invalid);
  }
  const bytes = source_file === undefined ? Buffer.from(inputs[0]) : readBytes(path.resolve(source_file), 256 * 1024);
  requireEvidence(sha256Hex(bytes) === stored.body_sha256, invalid);
}

function liveSource(root, project, brief, options) {
  const { online, gh = ghJson } = options;
  const issuePin = Object.hasOwn(brief, "source_issue_sha256");
  if (isIntakeBriefSlug(brief.slug) && !issuePin) throw new Error("issue-approval-missing-pin");
  const holds = [];
  let issue, repository, approvers;
  if (issuePin) {
    if (!online) throw new Error("issue-approval-requires-online");
    if (!issueBodyHashPattern.test(brief.source_issue_sha256)) throw new Error("issue-approval-invalid-pin");
    ({ repository, approvers } = profile(root, project));
    const number = issueNumber(brief, repository);
    if (!number || brief.slug !== "github-issue-" + number || brief.intake_origin !== undefined) {
      throw new Error("issue-approval-invalid-reference");
    }
    issue = issueProvider(repository, gh).read(number);
    const { status } = classify(issue, approvers, brief, holds);
    if (holds.length && !options.revoke && issue.labels.some(label => label.name === "wave:hold")) throw new Error("held");
    if (status !== "ready" && !options.revoke) throw new Error(status);
  }
  let stored;
  try { stored = boundSnapshot(root, project, brief, options); }
  catch { throw new Error("external-evidence-unverified"); }
  const source = { holds, snapshot: stored, paths: [], comments: [], latest: 0 };
  if (stored.kind === "manual") {
    if (issuePin || brief.source_ref !== stored.source_ref || brief.intake_origin !== "external-manual" ||
      /^(github-issue-|github-pr-)/.test(brief.slug)) throw new Error("external-evidence-unverified");
    verifyManualSource(stored, brief, options);
    return source;
  }
  if (stored.kind === "pr" && !issuePin) {
    if (!online) throw new Error("inbound-pr-review-required");
    ({ repository, approvers } = profile(root, project));
    const result = pullSnapshot(repository, stored.number, stored.comments, gh);
    if (result.state !== "open" || brief.intake_origin !== "github-pr") throw new Error("Invalid PR source");
    source.paths = result.paths;
    if (result.evidence.digest !== brief.evidence_sha256) {
      const field = ["base", "head", "merge_base", "diff_sha256", "title_sha256", "body_sha256", "comments"]
        .find(k => JSON.stringify(result.evidence.value[k]) !== JSON.stringify(stored[k]));
      throw new Error("Admission drift: evidence." + (field ?? "source"));
    }
    const route = "repos/" + repository + "/issues/" + stored.number;
    const comments = issueEntries(gh(["api", "--hostname", "github.com", "--method", "GET", "--paginate",
      route + "/comments?per_page=100"]));
    const state = gh(["api", "--hostname", "github.com", "--method", "GET", route]);
    if (state.number !== stored.number || state.state !== "open" || !state.pull_request ||
      !Array.isArray(state.labels) || comments.length !== state.comments) throw new Error("Incomplete PR approval history");
    source.comments = comments;
    if (!options.revoke && (state.labels.some(label => label.name === "wave:hold") ||
      activeHold(source.comments, approvers, holds))) {
      throw new Error("held");
    }
    source.latest = timestamp(state.created_at);
    return source;
  }
  if (stored.kind !== "issue" || !issue || issue.number !== stored.number) throw new Error("external-evidence-unverified");
  let observed;
  try { observed = snapshot(repository, issue, stored.comments); }
  catch { throw new Error("Admission drift: evidence.comments unavailable"); }
  if (observed.digest !== brief.evidence_sha256) {
    const field = ["title_sha256", "body_sha256"].find(k => stored[k] !== observed.value[k]);
    if (field) throw new Error("Admission drift: evidence." + field);
    const changed = stored.comments.find((item, index) => item.body_sha256 !== observed.value.comments[index]?.body_sha256);
    if (changed) throw new Error("Admission drift: comments." + changed.kind + "." + changed.id);
    throw new Error("external-evidence-changed");
  }
  source.comments = issue.comments;
  source.latest = timestamp(issue.last_edited_at ?? issue.created_at);
  return source;
}

export function contributionAdmission(root, project, change, input = {}) {
  requireProject(root, project, "contribution-admission");
  if (!validChangeId(change)) throw new Error("Invalid change identity");
  const file = locateActiveBrief(root, project, change);
  const bytes = readBytes(file, 256 * 1024);
  const { data, body } = parseFrontmatter(bytes.toString("utf8"));
  if (data.change_id !== change || data.project !== project || data.lane !== path.basename(path.dirname(file)) ||
    !intakeSignal(data)) throw new Error("Missing intake identity");
  if (held(data) && !input.revoke) throw new Error("held");
  const options = { ...input, ...admissionRoots(project, input, root) };
  let source;
  if (input.revoke && !input.online) {
    // An operator can stop a previously bound local decision during a provider outage.
    const snapshot = boundSnapshot(root, project, data, options);
    source = { snapshot, paths: [], comments: [] };
  } else {
    source = liveSource(root, project, data, options);
  }
  source.body = body;
  const context = admissionTuple(root, project, data, source, options);
  if (source.holds?.length && context.auth.method !== "github-approver" && !input.revoke) throw new Error("held");
  if (input.revoke && !input.online && context.auth.method === "github-approver") {
    throw new Error("Live operator confirmation required");
  }
  if (!bytes.equals(readBytes(file, 256 * 1024))) throw new Error("Changed brief");
  if (input.preview || input.approve || input.revoke) return operatorDecision(context, source, options);
  const result = readAdmission(context, source, options);
  checkHistory(root, project, data, result.decided_at);
  return result;
}

export function checkIssueIntakeAdmission(root, project, brief, options = {}) {
  try {
    if (!intakeSignal(brief)) {
      // Slug-only classification has no brief identity or transition to authorize.
      if (Object.hasOwn(brief, "slug") && Object.keys(brief).length === 1) return null;
      legacyAbsence(root, project, brief, options);
      return null;
    }
    if (isIntakeBriefSlug(brief.slug) && !Object.hasOwn(brief, "source_issue_sha256")) return "issue-approval-missing-pin";
    if (held(brief)) return "held";
    const file = locateActiveBrief(root, project, brief.change_id);
    const actual = parseFrontmatter(readBytes(file, 256 * 1024).toString("utf8")).data;
    if (Object.keys(actual).length !== Object.keys(brief).length) return "intake-brief-changed";
    for (const [key, value] of Object.entries(brief)) {
      if (!Object.hasOwn(actual, key)) return "intake-brief-changed";
      const expected = typeof value === "number" ? String(value) : value;
      if (!isDeepStrictEqual(actual[key], expected)) return "intake-brief-changed";
    }
    contributionAdmission(root, project, brief.change_id, { online: options.online, gh: options.gh,
      ...admissionRoots(project, options, root), operatorKeyConfig: options.operatorKeyConfig,
      manualConfirmation: options.manualConfirmation, sessionBindings: options.sessionBindings });
    return null;
  } catch (error) {
    return /^(issue-approval-|external-evidence-|inbound-pr-|approval-stale-|Admission drift:|Missing admission|Decision |Invalid operator|Renew approval|records-root-|config-root-|held$|closed$|triage$|needs-details$)/.test(error.message) ?
      error.message : "intake-review-required";
  }
}

export function githubDecision(context, payload, source, proof) {
  // Local invocation only relays the pinned live actor's exact directive.
  const { repository, evidence_sha256, reviewed_brief_sha256, admission_policy_sha256,
    decision_revision, security_ack, status } = payload;
  const verb = status === "approved" ? "/wave-admit" : "/hold";
  const directive = verb + " evidence=" + evidence_sha256 + " brief=" + reviewed_brief_sha256 +
    " policy=" + admission_policy_sha256 + " rev=" + decision_revision +
    (security_ack.required ? " security-ack=" + security_ack.paths_sha256 : "");
  const rows = source.comments.filter(row => row.body === directive);
  const row = rows[0];
  const actor = context.auth.operator_id;
  requireEvidence(rows.length === 1 && validNumber(row.id) && row.user?.login?.toLowerCase() === actor &&
    parseTrustedApprovers(context.profile).get(row.user.id) === actor &&
    ["OWNER", "MEMBER", "COLLABORATOR"].includes(row.author_association) &&
    row.issue_url?.toLowerCase() === "https://api.github.com/repos/" + repository + "/issues/" + source.snapshot.number &&
    row.created_at === row.updated_at && Date.parse(row.created_at) >= source.latest, "Unverified /wave-admit or /hold");
  if (status === "approved" && source.holds?.some(hold =>
    decision_revision <= hold.revision || !(timestamp(row.created_at) > hold.time))) throw new Error("held");
  const observed = { repository, issue_number: source.snapshot.number, kind: "comment",
    id: row.id, body_sha256: sha256Hex(row.body) };
  if (proof) requireEvidence(canonical(proof) === canonical(observed) && payload.decided_at === row.created_at,
    "Changed GitHub proof");
  return { proof: observed, decided_at: row.created_at };
}

// Preserve the exact prior prefix under the decision lock. The private high-water
// record authenticates the tail, including its link to every preceding line.
export function decisionHistory(ledger, last) {
  const file = ledger.slice(0, -5) + ".history.jsonl";
  const limit = 16 * 1024 * 1024;
  const bytes = readBytes(file, limit, { missing: true });
  const invalid = "Decision history mismatch";
  requireEvidence(Boolean(bytes) === (last !== undefined), invalid);
  let link = null;
  let revision = 0;
  if (bytes) {
    const lines = new TextDecoder("utf-8", { fatal: true }).decode(bytes).split("\n");
    requireEvidence(lines.pop() === "" && lines.length === last.revision, invalid);
    for (const line of lines) {
      const row = JSON.parse(line);
      requireEvidence(row.revision === ++revision && row.prev_entry_sha256 === link &&
        issueBodyHashPattern.test(row.digest) && canonical(row) === line, invalid);
      link = sha256Hex(line);
    }
    const { entry_sha256, ...tail } = last;
    requireEvidence(entry_sha256 === link && canonical(tail) === lines.at(-1), invalid);
  }
  return entry => {
    requireEvidence(entry.revision === revision + 1 && Number.isSafeInteger(entry.revision), invalid);
    const row = { ...entry, prev_entry_sha256: link };
    const line = canonical(row);
    const high = Buffer.from(canonical({ ...row, entry_sha256: sha256Hex(line) }));
    const next = Buffer.concat([bytes ?? Buffer.alloc(0), Buffer.from(line + "\n")]);
    requireEvidence(next.length <= limit && high.length <= 256 * 1024, "Decision history full");
    return { file, next, high };
  };
}

export function previewDetails({ sensitive, scope, reviewed }) {
  const rules = { skills: /^skills\//, ci: /^\.github\//, scripts: /^scripts\//, packages: /^packages\//,
    hooks: /hook/, installers: /install/, memory: /memory/, permissions: /permission/, approval: /approval/,
    publishing: /publish/, validators: /validat/ };
  const categories = sensitive.flatMap(name => {
    const matches = Object.keys(rules).filter(key => rules[key].test(name));
    return matches.length ? matches : ["instructions"];
  });
  const effects = reviewed.effects === "none" ? [] : reviewed.effects.split(/[,;]/).map(s => s.trim()).filter(Boolean);
  return { sensitive, scope, sensitiveCategories: [...new Set(categories)].sort(),
    sideEffects: effects.map(effect => ({ effect, grant_status: "separate-grant-required" })) };
}
