import { execFileSync } from "node:child_process";
import path from "node:path";
import {
  formatYamlScalar, generateChangeId, githubIdentity, issueBodyHashPattern, lanes, parseFrontmatter,
  parseTrustedApprovers, projectRepository, safeVaultPath, sha256Hex, todayUtc, withLock,
} from "./lib.mjs";
import { readBytes, readPrivateJson, publishBytes } from "./record-io.mjs";
import {
  boundSnapshot, manualKeys, manualEvidence, pruneEvidence, pullSnapshot, selectComments, snapshot, storeEvidence,
} from "./wiki-contribution-intake.mjs";
import { projectFile, readLaneBriefs, readShippedBriefs, requireProject } from "./wiki-briefs.mjs";
import { claimProjectConfigured, requireIntakeOwner } from "./wiki-claims.mjs";
import { subcommandHelp } from "./wiki-help.mjs";

const cliOptions = new Set(["project", "online", "input", "write", "max-proposals", "json", "root",
  "records-root", "manual", ...manualKeys, "pr", "include-prs", "comment", "prune-evidence"]);

export const INTAKE_SLUG_RE = /^github-issue-[1-9]\d*$/;

export function isIntakeBriefSlug(slug) {
  return typeof slug === "string" && INTAKE_SLUG_RE.test(slug);
}

export function runIssueIntake(root, { positionals, values }, optionNames) {
  const single = optionNames.filter(name => name !== "comment");
  if (new Set(single).size !== single.length || positionals.length !== 1 || optionNames.some((name) => !cliOptions.has(name))) {
    throw new Error(subcommandHelp["issue-intake"]);
  }
  const result = issueIntake(root, values);
  if (result.source === "prune" || result.source === "manual") return console.log(JSON.stringify(result, null, 2));
  console.log(values.json ? JSON.stringify(result, null, 2) : [
    "Issue intake (" + result.source + ")",
    ...result.issues.map((row) => "#" + row.number + " " + row.status + (row.externallyClosed ? " (externally closed)" : "")),
    ...result.pulls.map(row => "PR #" + row.number + " " + row.status + " " + row.evidence_sha256),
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

function classify(issue, approvers, previous) {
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
    trustedComments.some(({ body }) => typeof body === "string" && /^\/hold(?:[ \t][^\r\n]*)?$/.test(body.trim())));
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
    return JSON.parse(output);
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

function onlineIssues(repository, numbers, { list = false, pulls } = {}, gh = ghJson) {
  const base = "repos/" + repository + "/issues";
  const api = (suffix, pages = false) => {
    const data = gh(["api", "--hostname", "github.com", "--method", "GET",
      ...(pages ? ["--paginate", "--slurp"] : []), base + suffix]);
    if (!pages) return data;
    if (!Array.isArray(data) || !data.length || data.length > 10 || !data.every((page, i) =>
      Array.isArray(page) && page.length <= 100 && (i === data.length - 1 || page.length === 100))) throw new Error("Incomplete GitHub issue pagination");
    const seen = new Set();
    for (const page of data) {
      for (const entry of page) {
        if (entry?.id !== undefined && seen.has(entry.id)) throw new Error("Repeated GitHub issue page");
      }
      for (const entry of page) if (entry?.id !== undefined) seen.add(entry.id);
    }
    return data.flat();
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
  const open = [];
  const listed = new Set();
  if (list) {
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
  }
  return [...new Set([...open, ...numbers])].map((number) => {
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
    return { ...issue, last_edited_at: before.lastEditedAt, events, comments };
  });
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
  const lane = status === "ready" ? "next" : "later";
  const fields = {
    title: kind === "issue" ? "GitHub issue #" + row.number : kind === "pr" ? "GitHub PR #" + row.number : "Manual external evidence",
    type: "brief", project, slug, change_id: changeId, evidence_sha256: evidence.digest,
    ...(kind === "issue" ? { github_issue: url, source_issue_sha256: row.source_issue_sha256 } :
      { intake_origin: kind === "pr" ? "github-pr" : "external-manual" }),
    lane, status, updated: todayUtc(),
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

export function issueIntake(root, options, { gh = ghJson } = {}) {
  const project = requireProject(root, options.project, "issue-intake");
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
    const numbers = specific ? [+options.pr] : [];
    const issues = snapshotIssues(specific ? [] : options.online ? onlineIssues(repository, tracked,
      { list: true, pulls: options["include-prs"] ? numbers : undefined }, gh) : input?.issues ?? []);
    if (new Set(numbers).size !== numbers.length || numbers.some(number => issues.has(number)) ||
        [...selections.keys()].some(number => !issues.has(number) && !numbers.includes(number))) {
      throw new Error("Ambiguous source or unmatched comment selection");
    }
    const rows = [...issues.values()].sort((a, b) => a.number - b.number).map(issue => {
      const existing = briefs.get(issue.number);
      const evidence = snapshot(repository, issue, selections.get(issue.number));
      const row = classify(issue, approvers, existing?.data);
      if (existing?.data.evidence_sha256 && existing.data.evidence_sha256 !== evidence.digest && row.status !== "approval-stale-body-changed") {
        Object.assign(row, { status: "evidence-changed", held: true, approved: false });
      }
      return { issue, existing, row, evidence };
    });
    const candidates = numbers.length ? entries() : [];
    const pulls = numbers.map(number => {
      const capture = () => pullSnapshot(repository, number, selections.get(number), gh);
      const matches = candidates.filter(entry => entry.data.slug === "github-pr-" + number);
      if (matches.length > 1) throw new Error("Ambiguous inbound PR");
      return { number, capture, existing: matches[0], ...capture() };
    });
    const created = [];
    let save;
    const persist = (...args) => (save ??= storeEvidence(options))(...args);
    const results = rows.map(({ issue, existing, row, evidence }) => {
      const url = "https://github.com/" + repository + "/issues/" + issue.number;
      if (options.write && issue.state === "open" && !existing && created.length < cap) {
        const status = row.status === "ready" && options.online ? "ready" : row.status === "needs-details" ? "needs-details" : "triage";
        if (options.online) {
          const current = snapshotIssues(onlineIssues(repository, [issue.number], {}, gh)).get(issue.number);
          const confirmation = classify(current, approvers);
          if (confirmation.status !== row.status || confirmation.source_issue_sha256 !== row.source_issue_sha256 ||
              snapshot(repository, current, selections.get(issue.number)).digest !== evidence.digest ||
              JSON.stringify(confirmation.command) !== JSON.stringify(row.command)) {
            throw new Error("GitHub issue approval changed before writing the brief");
          }
        }
        created.push({ github_issue: url, ...createBrief(root, project, url, row, status,
          admissionOwner(root, project), evidence, persist) });
      }
      const { command, ...report } = row;
      return { ...report, github_issue: url, existing: Boolean(existing), evidence_sha256: evidence.digest,
        externallyClosed: issue.state === "closed" && ["next", "later"].includes(existing?.lane),
        ...(command?.track && { track: command.track }), ...(command?.priority && { priority: Number(command.priority) }) };
    });
    const reports = pulls.map(({ number, existing, capture, state, evidence }) => {
      const changed = existing && existing.data.evidence_sha256 !== evidence.digest;
      if (options.write && state === "open" && !existing && created.length < cap) {
        const current = capture();
        if (current.state !== state || current.evidence.digest !== evidence.digest) throw new Error("PR changed before writing");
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

export function checkIssueIntakeAdmission(root, project, brief, options = {}) {
  const { online, gh } = options;
  if (typeof brief.slug === "string" && /^external-manual-[a-f0-9]{32}$/.test(brief.slug) && brief.intake_origin !== "external-manual") {
    return "external-evidence-unverified";
  }
  const external = Object.hasOwn(brief, "intake_origin") || Object.hasOwn(brief, "evidence_sha256");
  if (!Object.hasOwn(brief, "source_issue_sha256")) {
    if (isIntakeBriefSlug(brief.slug)) return "issue-approval-missing-pin";
    if (typeof brief.slug === "string" && /^github-pr-[1-9]\d*$/.test(brief.slug)) return "inbound-pr-review-required";
    if (external) {
      try { boundSnapshot(root, project, brief, options); }
      catch { return "external-evidence-unverified"; }
    }
    return null;
  }
  if (!online) return "issue-approval-requires-online";
  if (!issueBodyHashPattern.test(brief.source_issue_sha256)) return "issue-approval-invalid-pin";
  const { repository, approvers } = profile(root, project);
  const number = issueNumber(brief, repository);
  if (!number) return "issue-approval-invalid-reference";
  const [issue] = snapshotIssues(onlineIssues(repository, [number], {}, gh)).values();
  const { status } = classify(issue, approvers, brief);
  if (status !== "ready") return status;
  if (external) {
    try {
      const stored = boundSnapshot(root, project, brief, options);
      if (stored.kind !== "issue" || snapshot(repository, issue, stored.comments).digest !== brief.evidence_sha256) {
        return "external-evidence-changed";
      }
    } catch { return "external-evidence-unverified"; }
  }
  return null;
}
