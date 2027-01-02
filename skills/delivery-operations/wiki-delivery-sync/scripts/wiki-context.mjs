import { lstatSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  assertUnlinkedPath, fileSnapshot, lanes, markdownOutsideCode, matchesBriefIdentity, parseFrontmatter,
  pitfallsPath, projectNames, projectRepository, safeVaultPath, sameNativePath, slugPattern, vaultRoot,
} from "./lib.mjs";
import { extractMarkdownSection, readGoalContract, readLaneBriefs, requireChangeId } from "./wiki-briefs.mjs";
import { claimProjectConfigured, claimProjection } from "./wiki-claims.mjs";
import { incompatibleEffort, privateSettings, wikiRecords } from "./local-config.mjs";
import { boundRepositoryState, diagnoseBindings } from "./scaffold-paths.mjs";
import { canonicalCheckoutRoot, checkoutInventory, extractHeadings, matchesHeading, primaryCheckoutProblems, readRuntime } from "./wiki-runtime.mjs";
import { privateRecordsRoot } from "./record-io.mjs";
import { pitfallSelectors, projectPitfalls } from "./wiki-pitfalls.mjs";

const dispatch = "runbooks/agent-dispatch-contract.md#agent-dispatch-contract";
const overrides = "runbooks/supervisor-dispatch.md#local-overrides";
const rules = pitfallsPath + "#active-rules";
const wiki = "wiki-delivery-sync";
const supervisor = "release-train-supervisor";
const custody = wiki + "/references/brief-custody.md#";
const train = supervisor + "/references/wave-train.md#";
const safeguards = supervisor + "/references/driver-safeguards.md#";
const playbook = supervisor + "/references/dispatch.md#";
const closeout = wiki + "/references/closeout.md#verify-the-sources";
const stages = {
  boot: [overrides, rules, wiki + "/references/runtime-provenance.md#supervisor-context", train + "bootstrap-preflight"],
  plan: ["concepts/delivery.md#how-delivery-works", rules, custody + "scope-and-evidence", safeguards + "openspec-admission"],
  dispatch: [dispatch, overrides, rules, safeguards + "dispatch-and-retry", custody + "ownership-and-leases"],
  monitor: [dispatch, overrides, playbook + "dispatch-and-monitor",
    supervisor + "/references/cli-efficiency.md#reconcile-startup", supervisor + "/references/handover.md#driver-checkpoint"],
  review: [dispatch, rules, custody + "review-gates", safeguards + "driver-verification-boundary"],
  finish: [dispatch, overrides, rules, playbook + "verification-before-integration", train + "serialized-repository-integration"],
  closeout: [dispatch, "concepts/delivery.md#how-delivery-works", closeout, train + "wave-closeout-gate"],
  rotate: [overrides, dispatch, train + "rotate-with-fresh-context", train + "retire-old-supervisor-panes"],
};
const deferred = new Set(["boot", "closeout", "rotate"]);

function request(args) {
  const string = { type: "string" };
  const { values, tokens } = parseArgs({ args, tokens: true, options: {
    root: string, project: string, stage: string, "records-root": string, "change-id": string, json: { type: "boolean" },
    platform: string, client: string,
  } });
  if (tokens.some(token => token.kind !== "option") || new Set(tokens.map(t => t.name)).size !== tokens.length ||
      !values.json || !values.project || !slugPattern.test(values.project) || !Object.hasOwn(stages, values.stage) ||
      args.some(arg => /[\x00-\x1f\x7f]/.test(arg)) ||
      (values.root !== undefined && !values.root.trim()) ||
      (values["records-root"] !== undefined && !path.isAbsolute(values["records-root"]))) throw new Error("Invalid context selector");
  const changeId = values["change-id"];
  if (changeId !== undefined) requireChangeId(changeId, "context");
  return { root: path.resolve(values.root ?? vaultRoot()), project: values.project, stage: values.stage,
    selectors: pitfallSelectors(values), changeId, recordsRoot: values["records-root"] ?? process.env.RECORDS_ROOT };
}

function sorted(value) {
  if (Array.isArray(value)) return value.map(sorted);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, sorted(value[key])]));
}

export function runContext(args, readers, help) {
  if (args.length === 1 && ["--help", "-h"].includes(args[0])) return console.log(help);
  let options;
  try {
    options = request(args);
  } catch {
    console.error(help);
    process.exitCode = 1;
    return;
  }
  console.log(JSON.stringify(sorted(compileContext(options, readers))));
}

function document(root, relative) {
  const bytes = fileSnapshot(safeVaultPath(root, relative)).bytes;
  const text = bytes.toString("utf8");
  if (!text.trim() || !bytes.equals(Buffer.from(text))) throw new Error("Invalid document");
  return text;
}

// A copied vault runtime has no implicit package roots. Resolve only operator
// selections or the executing package and its installed sibling.
function packageDirectory(name, root) {
  const installed = canonicalCheckoutRoot(vaultRoot());
  const packaged = path.basename(installed) === wiki && !sameNativePath(installed, root);
  const explicit = name === wiki ? process.env.WIKI_SKILL : process.env.SUPERVISOR_SKILL;
  const selected = explicit ?? (packaged ? path.join(path.dirname(installed), name) : undefined);
  if (!selected || !path.isAbsolute(selected)) throw new Error("Missing skill directory");
  assertUnlinkedPath(selected);
  const directory = canonicalCheckoutRoot(selected);
  if (!lstatSync(directory).isDirectory()) throw new Error("Invalid skill directory");
  const relative = path.relative(root, directory);
  if (!path.isAbsolute(relative) && relative.split(path.sep)[0] !== "..") throw new Error("Vault is not a trusted package source");
  const manifest = document(directory, "SKILL.md");
  if (parseFrontmatter(manifest).data.name !== name) throw new Error("Wrong skill");
  return directory;
}

function reference(root, target, report) {
  report.requiredReferences.add(target);
  const [file, anchor] = target.split("#");
  const [name, ...parts] = file.split("/");
  const packaged = name === wiki || name === supervisor;
  if (packaged) {
    try {
      root = packageDirectory(name, root);
    } catch {
      report.missingInputs.add(name + "/SKILL.md");
      report.missingInputs.add(target);
      return;
    }
  }
  try {
    const text = document(root, packaged ? parts.join("/") : file);
    if (!matchesHeading(extractHeadings(text, { githubOnly: true }), anchor)) throw new Error("Missing heading");
    return text;
  } catch {
    report.missingInputs.add(target);
  }
}

// Match only real headings. Slice the original lines because the ordinary
// section reader normalizes CRLF and cannot distinguish duplicate headings.
function contract(item, source, report) {
  const text = item.source.bytes.toString("utf8");
  const lines = text.split("\n");
  const headings = [];
  for (const [index, line] of markdownOutsideCode(text, { stripFrontmatter: true }).entries()) {
    const match = /^ {0,3}#{1,2}[ \t]+(.+?)\s*$/.exec(line);
    if (match) headings.push({ index, title: match[1].replace(/\s+#+$/, "").toLowerCase() });
  }
  const prose = { label: "untrusted data" };
  try {
    const fenced = readGoalContract(text);
    if (fenced !== null) JSON.parse(fenced);
  } catch {
    report.missingInputs.add(source + "#openspec-goal-contract");
  }
  for (const name of ["Goal", "Hard Invariants", "Non-Goals"]) {
    const matches = headings.filter(h => h.title === name.toLowerCase() || (name === "Goal" && h.title === "outcome"));
    if (matches.length === 1) {
      const start = matches[0].index;
      const end = headings.find(h => h.index > start)?.index ?? lines.length;
      const value = lines.slice(start + 1, end).join("\n") + (end < lines.length ? "\n" : "");
      if (value.trim()) {
        prose[name] = value;
        continue;
      }
    }
    report.missingInputs.add(source + "#" + name);
  }
  return prose;
}

function inventory(root, project, stage, changeId, report) {
  const selected = changeId ? lanes : ["now"];
  if (!changeId && stage === "plan") selected.push("next");
  if (!changeId && stage === "closeout") selected.push("contributed");
  const items = [];
  for (const lane of selected) {
    const directory = "projects/" + project + "/briefs/" + lane;
    try {
      if (lane === "now" && !lstatSync(safeVaultPath(root, directory)).isDirectory()) throw new Error("Missing Now lane");
      for (const item of readLaneBriefs(root, project, lane, { snapshot: true, includeInvalid: true })) {
        if (item.invalid || !matchesBriefIdentity(item, project, lane) ||
            !item.source.bytes.equals(Buffer.from(item.source.bytes.toString("utf8")))) {
          report.missingInputs.add(directory);
          continue;
        }
        items.push(item);
      }
    } catch {
      report.missingInputs.add(directory);
    }
  }
  return items.sort((a, b) => Buffer.compare(Buffer.from(a.data.change_id), Buffer.from(b.data.change_id)));
}

function briefView(item, options, report) {
  const { change_id, lane, status, stage, project } = item.data;
  const source = ["projects", project, "briefs", lane, change_id + ".md"].join("/");
  const view = { change_id, lane };
  for (const [field, value] of Object.entries({ status, stage })) {
    if (value === undefined && field === "stage") continue;
    if (typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(value)) view[field] = value;
    else report.missingInputs.add(source + "#" + field);
  }
  if (options.changeId || (lane === "now" && !deferred.has(options.stage))) {
    view.contract = contract(item, source, report);
  } else {
    report.omitted.add(source);
    report.requiredReferences.add(source);
  }
  return view;
}

// Never include the raw diagnostics: they can contain paths, branch names,
// private note text and unrelated worktree identities.
const reasons = [
  "origin/HEAD does not resolve", "primary checkout must be on", "stale or orphaned worktree registration",
  "primary checkout dirty", "primary checkout status unavailable", "checkout unavailable", "checkout has no commits",
  "worktree inventory unavailable", "worktree unavailable (conflicting change identity)",
  "worktree unavailable (stale linked worktree registration)", "worktree unavailable (missing or invalid git worktree)",
  "worktree unavailable (unsafe path)", "worktree unavailable (access denied)", "worktree has no commits",
  "worktree drift (missing_worktree)", "worktree drift (unborn_head)", "worktree drift (orphan_worktree)",
  "worktree drift: Active Worktree present", "worktree drift",
];

function blockers(label, messages, drift = messages.length > 0) {
  const codes = new Set();
  for (const message of messages) {
    if (!drift || message.startsWith(label + " live worktree ")) continue;
    const reason = reasons.find(prefix => message.startsWith(label + " " + prefix));
    if (reason === "primary checkout must be on") codes.add("wrong primary branch or missing commit");
    else if (reason === "worktree drift") codes.add("worktree revision mismatch");
    else codes.add(reason ?? "unclassified blocker");
  }
  if (drift && !codes.size) codes.add("unclassified blocker");
  return { label: "untrusted data", reasons: [...codes].sort() };
}

function localState(root, readers, report) {
  const inventory = checkoutInventory(root);
  const problems = primaryCheckoutProblems(inventory, "Wiki");
  report.wikiDrift = problems.length > 0;
  report.wikiBlockers = blockers("Wiki", problems);
  const { file, contents } = readers.localWikiNote(root, inventory);
  if (!contents) throw new Error("Missing local settings");
  const { bindings, settings } = diagnoseBindings(contents, root);
  if (!privateSettings(file, contents, settings) || incompatibleEffort(settings.roles)) throw new Error("Unsafe roles");
  report.roles = { ...settings.roles, supervisor: { agent: "agy", zero_touch: true, ...settings.roles?.supervisor } };
  return { bindings, contents };
}

function observePause(recordsRoot) {
  const marker = safeVaultPath(privateRecordsRoot(recordsRoot), "wave-train.pause");
  return Boolean(lstatSync(marker, { throwIfNoEntry: false }));
}

function observeClaims(root, view, report) {
  const { project, briefs } = view;
  const active = briefs.filter(brief => brief.lane === "now" || brief.lane === "next");
  if (!active.length || !claimProjectConfigured(root, project)) return false;
  const claims = claimProjection(root, project, active.map(brief => brief.change_id), { online: false });
  let lost = false;
  for (const brief of active) {
    const { result } = claims[brief.change_id];
    brief.claim = result;
    if (result === "pending-unverifiable") report.missingInputs.add(project + "/claim-mirror");
    if (result === "claim-lost") lost = true;
  }
  return lost;
}

function projectView(options, readers, report, project, items, local) {
  const binding = local.bindings.find(entry => entry.project_key === project);
  const { root, changeId } = options;
  const base = "projects/" + project;
  const profile = reference(root, base + "/PROJECT.md#project-policy", report);
  const train = reference(root, base + "/TRAIN.md#train-policy", report);
  const selected = items.filter(item => !changeId || item.data.change_id === changeId);
  const view = { project, briefs: selected.map(item => briefView(item, options, report)),
    holds: { session: "unknown", recorded: selected.filter(({ data }) => /^(?:blocked|held|hold|paused)$/.test(data.status))
      .map(item => item.data.change_id) }, paused: null, additionalPause: "unknown", drift: null };
  if (train) {
    const holds = extractMarkdownSection(train, "Holds");
    if (holds.trim()) view.holds.train = { label: "untrusted data", text: holds };
  }
  let records;
  try {
    records = project === "wiki" ? wikiRecords(root, options.recordsRoot).root : options.recordsRoot ?? binding?.records_root;
    view.paused = observePause(records);
  } catch {
    report.missingInputs.add(project + "/wave-train.pause");
  }
  function unavailable(reason, input) {
    if (input) report.missingInputs.add(project + "/" + input);
    view.blockers = { label: "untrusted data", reasons: [reason] };
    return view;
  }
  if (!profile) return unavailable("project policy unavailable");
  let repo;
  try {
    repo = projectRepository(parseFrontmatter(profile).data, project);
  } catch {
    return unavailable("project profile invalid", "profile");
  }
  let claimLost;
  try {
    claimLost = observeClaims(root, view, report);
  } catch {
    return unavailable("claim evidence unavailable", "claim-mirror");
  }
  if (!repo && project === "wiki") {
    view.drift = claimLost || report.wikiDrift;
    view.blockers = report.wikiBlockers && { ...report.wikiBlockers, reasons: [...report.wikiBlockers.reasons] };
    if (claimLost) {
      view.blockers ??= blockers(project, []);
      view.blockers.reasons.unshift("claim lost");
    }
    return view;
  }
  try {
    if (!repo || repo !== binding?.repository ||
        boundRepositoryState(binding.repository_root, repo, binding.repository_host) !== "verified") {
      return unavailable("binding unverified", "binding");
    }
  } catch {
    return unavailable("binding unverified", "binding");
  }
  view.binding = { repository: repo, repository_host: binding.repository_host ?? "github.com",
    repository_root: binding.repository_root, openspec_store: binding.openspec_store };
  const shared = items.filter(item => item.data.lane === "now");
  const active = shared.filter(item => !changeId || item.data.change_id === changeId);
  const runtime = Object.create(null);
  if (view.paused !== null) {
    try {
      for (const { data } of active) runtime[data.change_id] = readRuntime(records, project, data.change_id);
    } catch {
      return unavailable("runtime record invalid", "runtime");
    }
  }
  try {
    const result = readers.reconcileProject(root, local.contents, project, local.allRepoProjects, {
      bindings: [binding], checkoutOnly: true, requireWikiPrimary: true, runtime,
      active, shared, scoped: Boolean(changeId),
    });
    view.drift = claimLost || result.drift;
    view.blockers = blockers(project, result.messages, result.drift);
    if (claimLost) view.blockers.reasons.unshift("claim lost");
    if (result.pending) report.missingInputs.add(project + "/reconcile");
  } catch {
    return unavailable("reconciliation unavailable", "reconcile");
  }
  return view;
}

function compileContext(options, readers) {
  const { project, stage, changeId } = options;
  const report = { project, stage, changeId, wikiDrift: null, roles: null, projects: [],
    omitted: new Set(), truncated: [], requiredReferences: new Set(), missingInputs: new Set() };
  let root;
  try {
    root = canonicalCheckoutRoot(options.root);
  } catch {
    return { ...report, complete: false, omitted: [], requiredReferences: [], missingInputs: ["vault root"] };
  }
  for (const target of stages[stage]) {
    const text = reference(root, target, report);
    if (target !== rules) continue;
    const projection = projectPitfalls(text ?? "", options.selectors);
    report.pitfalls = { label: projection.label, rules: projection.rules };
    for (const line of projection.omitted) report.omitted.add(pitfallsPath + ":" + line);
    for (const { line, code } of projection.diagnostics) report.missingInputs.add(pitfallsPath + ":" + line + " " + code);
  }
  let local = { bindings: [], contents: "" };
  try {
    local = localState(root, readers, report);
  } catch {
    report.missingInputs.add("_meta/local.md");
  }
  let names = [];
  try {
    const available = projectNames(root).sort();
    names = available.filter(name => project === "all" || name === project);
    local.allRepoProjects = available.filter(name => {
      try {
        const profile = document(root, "projects/" + name + "/PROJECT.md");
        return Boolean(projectRepository(parseFrontmatter(profile).data, name));
      } catch {
        // An unknown profile must not enable an unscoped single-project fallback.
        return true;
      }
    });
  } catch {
    report.missingInputs.add("projects");
  }
  if (!names.length) report.missingInputs.add("project");
  const targets = names.map(name => ({ name, items: inventory(root, name, stage, changeId, report) }));
  if (changeId) {
    const matches = targets.flatMap(({ items }) => items.filter(item => item.data.change_id === changeId));
    const unverifiable = [...report.missingInputs].some(input => input.includes("/briefs/"));
    if (matches.length !== 1 || unverifiable) {
      report.missingInputs.add(matches.length > 1 ? "ambiguous change-id" :
        unverifiable ? "unverifiable change-id scope" : "missing change-id");
      names = [];
    } else names = [matches[0].data.project];
  }
  for (const { name, items } of targets) {
    if (names.includes(name)) report.projects.push(projectView({ ...options, root }, readers, report, name, items, local));
  }
  report.complete = report.missingInputs.size === 0;
  for (const field of ["omitted", "requiredReferences", "missingInputs"]) report[field] = [...report[field]].sort();
  return report;
}
