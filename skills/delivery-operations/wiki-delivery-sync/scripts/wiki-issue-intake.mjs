import { execFileSync } from "node:child_process";
import path from "node:path";
import {
  formatYamlScalar, generateChangeId, githubIdentity, issueBodyHashPattern, lanes, parseFrontmatter,
  parseTrustedApprovers, projectRepository, safeVaultPath, sha256Hex, todayUtc, withLock,
} from "./lib.mjs";
import { readBytes, readPrivateJson, publishBytes } from "./record-io.mjs";
import { projectFile, readLaneBriefs, readShippedBriefs, requireProject } from "./wiki-briefs.mjs";
import { claimProjectConfigured, requireIntakeOwner } from "./wiki-claims.mjs";
import { subcommandHelp } from "./wiki-help.mjs";

const cliOptions = new Set(["project", "online", "input", "write", "max-proposals", "json", "root"]);

export const INTAKE_SLUG_RE = /^github-issue-[1-9]\d*$/;

export function isIntakeBriefSlug(slug) {
  return typeof slug === "string" && INTAKE_SLUG_RE.test(slug);
}

export function runIssueIntake(root, { positionals, values }, optionNames) {
  if (positionals.length !== 1 || optionNames.some((name) => !cliOptions.has(name))) {
    throw new Error(subcommandHelp["issue-intake"]);
  }
  const result = issueIntake(root, values);
  console.log(values.json ? JSON.stringify(result, null, 2) : [
    "Issue intake (" + result.source + ")",
    ...result.issues.map((row) => "#" + row.number + " " + row.status + (row.externallyClosed ? " (externally closed)" : "")),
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

function onlineIssues(repository, numbers, { list = false } = {}, gh = ghJson) {
  const base = "repos/" + repository + "/issues";
  const api = (suffix, pages = false) => {
    const data = gh(["api", "--hostname", "github.com", "--method", "GET",
      ...(pages ? ["--paginate", "--slurp"] : []), base + suffix]);
    if (!pages) return data;
    if (!Array.isArray(data) || !data.every(Array.isArray)) throw new Error("Incomplete GitHub issue pagination");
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
  if (list) {
    for (let page = 1; page <= openIssuePageLimit; page++) {
      const rows = api(`?state=open&per_page=${openIssuePageSize}&page=${page}`);
      if (!Array.isArray(rows) || rows.length > openIssuePageSize ||
        rows.some((row) => !validNumber(row?.number))) throw new Error("Invalid GitHub open issue page");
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
    if (!validNumber(issue?.number) || issues.has(issue.number) || !["open", "closed"].includes(issue.state) ||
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

function createBrief(root, project, url, row, status, owner) {
  const slug = "github-issue-" + row.number;
  const changeId = generateChangeId(slug);
  const lane = status === "ready" ? "next" : "later";
  const fields = {
    title: "GitHub issue #" + row.number, type: "brief", project, slug, change_id: changeId,
    github_issue: url, source_issue_sha256: row.source_issue_sha256, lane, status, updated: todayUtc(),
    ...(owner && { owner }),
    ...(status === "ready" && row.command?.track && { track: row.command.track }),
    ...(status === "ready" && row.command?.priority && { priority: row.command.priority }),
    ...(status === "ready" && row.command?.scope.length && { scope_paths: row.command.scope.join(",") }),
  };
  const file = safeVaultPath(root, ["projects", project, "briefs", lane, changeId + ".md"].join("/"));
  const brief = ["---", ...Object.entries(fields).map(([field, value]) => field + ": " + formatYamlScalar(value)),
    "---", "", "# GitHub issue #" + row.number, "", "Review the bound issue and confirm scope in the vault before planning.", ""].join("\n");
  publishBytes(file, Buffer.from(brief));
  return { change_id: changeId, lane, status };
}

export function issueIntake(root, options, { gh } = {}) {
  const project = requireProject(root, options.project, "issue-intake");
  const cap = Number(options["max-proposals"] ?? 5);
  if (!/^\d+$/.test(options["max-proposals"] ?? "5") || !Number.isSafeInteger(cap)) throw new Error("Invalid --max-proposals");
  if (options.online && options.input !== undefined) throw new Error("Select one of --online and --input");
  if (options.input === "") throw new Error("--input requires a snapshot file");
  const apply = () => {
    const { repository, approvers } = profile(root, project);
    const briefs = existingBriefs(root, project, repository);
    const tracked = [...briefs].filter(([, { lane }]) => lane === "next" || lane === "later").map(([number]) => number);
    const snapshot = options.input === undefined ? null : readPrivateJson(path.resolve(options.input), bufferLimit);
    if (options.input !== undefined && !Array.isArray(snapshot?.issues)) throw new Error("Expected an issues array in the issue snapshot");
    const issues = snapshotIssues(options.online ? onlineIssues(repository, tracked, { list: true }, gh) : snapshot?.issues ?? []);
    const rows = [...issues.values()].sort((a, b) => a.number - b.number).map((issue) => {
      const existing = briefs.get(issue.number);
      return { issue, existing, row: classify(issue, approvers, existing?.data) };
    });
    const created = [];
    const owner = options.write && cap && rows.some(({ issue, existing }) => issue.state === "open" && !existing) &&
      claimProjectConfigured(root, project) ? requireIntakeOwner(root, project) : null;
    const results = rows.map(({ issue, existing, row }) => {
      const url = "https://github.com/" + repository + "/issues/" + issue.number;
      if (options.write && issue.state === "open" && !existing && created.length < cap) {
        const status = row.status === "ready" && options.online ? "ready" : row.status === "needs-details" ? "needs-details" : "triage";
        if (status === "ready") {
          const current = snapshotIssues(onlineIssues(repository, [issue.number], {}, gh)).get(issue.number);
          const confirmation = classify(current, approvers);
          if (confirmation.status !== status || confirmation.source_issue_sha256 !== row.source_issue_sha256 ||
            JSON.stringify(confirmation.command) !== JSON.stringify(row.command)) {
            throw new Error("GitHub issue approval changed before writing the Next brief");
          }
        }
        created.push({ github_issue: url, ...createBrief(root, project, url, row, status, owner) });
      }
      const { command, ...report } = row;
      return { ...report, github_issue: url, existing: Boolean(existing),
        externallyClosed: issue.state === "closed" && ["next", "later"].includes(existing?.lane),
        ...(command?.track && { track: command.track }), ...(command?.priority && { priority: Number(command.priority) }) };
    });
    return { schema_version: 1, project, source: options.online ? "github" : options.input ? "replay" : "offline",
      issues: results, created };
  };
  return options.write ? withLock(root, apply) : apply();
}

export function checkIssueIntakeAdmission(root, project, brief, { online, gh } = {}) {
  if (!Object.hasOwn(brief, "source_issue_sha256")) {
    return isIntakeBriefSlug(brief.slug) ? "issue-approval-missing-pin" : null;
  }
  if (!online) return "issue-approval-requires-online";
  if (!issueBodyHashPattern.test(brief.source_issue_sha256)) return "issue-approval-invalid-pin";
  const { repository, approvers } = profile(root, project);
  const number = issueNumber(brief, repository);
  if (!number) return "issue-approval-invalid-reference";
  const [issue] = snapshotIssues(onlineIssues(repository, [number], {}, gh)).values();
  const { status } = classify(issue, approvers, brief);
  return status === "ready" ? null : status;
}
