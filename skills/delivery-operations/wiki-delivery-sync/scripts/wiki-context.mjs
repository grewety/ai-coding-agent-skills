import { lstatSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  fileSnapshot, lanes, markdownOutsideCode, matchesBriefIdentity, parseFrontmatter,
  projectNames, projectRepository, safeVaultPath, slugPattern, vaultRoot,
} from "./lib.mjs";
import { extractMarkdownSection, readGoalContract, readLaneBriefs, requireChangeId } from "./wiki-briefs.mjs";
import { claimProjectConfigured, claimProjection } from "./wiki-claims.mjs";
import { incompatibleEffort, privateSettings } from "./local-config.mjs";
import { boundRepositoryState, diagnoseBindings } from "./scaffold-paths.mjs";
import { checkoutInventory, primaryCheckoutProblems, readRuntime } from "./wiki-runtime.mjs";
import { verifyPrivateDirectory } from "./record-io.mjs";

const dispatch = "runbooks/agent-dispatch-contract.md#agent-dispatch-contract";
const overrides = "runbooks/supervisor-dispatch.md#local-overrides";
const rules = "runbooks/pitfalls.md#active-rules";
const stages = {
  boot: [overrides, rules],
  plan: ["concepts/delivery.md#how-delivery-works", rules],
  dispatch: [dispatch, overrides, rules],
  monitor: [dispatch, overrides],
  review: [dispatch, rules],
  finish: [dispatch, overrides, rules],
  closeout: [dispatch, "concepts/delivery.md#how-delivery-works"],
  rotate: [overrides, dispatch],
};
const deferred = new Set(["boot", "closeout", "rotate"]);

function request(args) {
  const string = { type: "string" };
  const { values, tokens } = parseArgs({ args, tokens: true, options: {
    root: string, project: string, stage: string, "records-root": string, "change-id": string, json: { type: "boolean" },
  } });
  if (tokens.some(token => token.kind !== "option") || new Set(tokens.map(t => t.name)).size !== tokens.length ||
      !values.json || !values.project || !slugPattern.test(values.project) || !Object.hasOwn(stages, values.stage) ||
      args.some(arg => /[\x00-\x1f\x7f]/.test(arg)) ||
      (values.root !== undefined && !values.root.trim()) ||
      (values["records-root"] !== undefined && !path.isAbsolute(values["records-root"]))) throw new Error("Invalid context selector");
  const changeId = values["change-id"];
  if (changeId !== undefined) requireChangeId(changeId, "context");
  return { root: path.resolve(values.root ?? vaultRoot()), project: values.project, stage: values.stage,
    changeId, recordsRoot: values["records-root"] ?? process.env.RECORDS_ROOT };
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

function reference(root, target, report) {
  report.requiredReferences.add(target);
  const [file, anchor] = target.split("#");
  try {
    const text = document(root, file);
    if (anchor) {
      const headings = markdownOutsideCode(text).filter(line => /^#{1,6} +/.test(line))
        .map(line => line.replace(/^#+ +/, "").trim().toLowerCase().replaceAll(" ", "-"));
      if (!headings.includes(anchor)) throw new Error("Missing heading");
    }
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

function localState(root, readers, report) {
  const inventory = checkoutInventory(root);
  report.wikiDrift = primaryCheckoutProblems(inventory, "Wiki").length > 0;
  const { file, contents } = readers.localWikiNote(root, inventory);
  if (!contents) throw new Error("Missing local settings");
  const { bindings, settings } = diagnoseBindings(contents, root);
  if (!privateSettings(file, contents, settings) || incompatibleEffort(settings.roles)) throw new Error("Unsafe roles");
  report.roles = { ...settings.roles, supervisor: { agent: "agy", zero_touch: true, ...settings.roles?.supervisor } };
  return bindings;
}

function observePause(recordsRoot) {
  if (!recordsRoot || !path.isAbsolute(recordsRoot)) throw new Error("Unknown records root");
  verifyPrivateDirectory(recordsRoot);
  const marker = safeVaultPath(recordsRoot, "wave-train.pause");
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

function projectView(options, readers, report, project, items, binding) {
  const { root, changeId } = options;
  const base = "projects/" + project;
  const profile = reference(root, base + "/PROJECT.md", report);
  const train = reference(root, base + "/TRAIN.md", report);
  const selected = items.filter(item => !changeId || item.data.change_id === changeId);
  const view = { project, briefs: selected.map(item => briefView(item, options, report)),
    holds: { session: "unknown", recorded: selected.filter(({ data }) => /^(?:blocked|held|hold|paused)$/.test(data.status))
      .map(item => item.data.change_id) }, paused: null, additionalPause: "unknown", drift: null };
  if (train) {
    const holds = extractMarkdownSection(train, "Holds");
    if (holds.trim()) view.holds.train = { label: "untrusted data", text: holds };
  }
  const records = options.recordsRoot ?? binding?.records_root;
  try {
    view.paused = observePause(records);
  } catch {
    report.missingInputs.add(project + "/wave-train.pause");
  }
  try {
    const repo = projectRepository(parseFrontmatter(profile).data, project);
    const claimLost = observeClaims(root, view, report);
    if (!repo && project === "wiki") {
      view.drift = claimLost || report.wikiDrift;
      return view;
    }
    if (!repo || repo !== binding?.repository ||
        boundRepositoryState(binding.repository_root, repo, binding.repository_host) !== "verified") {
      throw new Error("Unverified binding");
    }
    view.binding = { repository: repo, repository_host: binding.repository_host ?? "github.com",
      repository_root: binding.repository_root, openspec_store: binding.openspec_store };
    const shared = items.filter(item => item.data.lane === "now");
    const active = shared.filter(item => !changeId || item.data.change_id === changeId);
    const runtime = Object.create(null);
    if (view.paused !== null) {
      for (const { data } of active) runtime[data.change_id] = readRuntime(records, project, data.change_id);
    }
    const result = readers.reconcileProject(root, "", project, [project], {
      bindings: [binding], checkoutOnly: true, requireWikiPrimary: true, runtime,
      active, shared, scoped: Boolean(changeId),
    });
    view.drift = claimLost || result.drift;
    if (result.pending) report.missingInputs.add(project + "/reconcile");
  } catch {
    report.missingInputs.add(project + "/binding-or-reconcile");
  }
  return view;
}

function compileContext(options, readers) {
  const { root, project, stage, changeId } = options;
  const report = { project, stage, changeId, wikiDrift: null, roles: null, projects: [],
    omitted: new Set(), truncated: [], requiredReferences: new Set(), missingInputs: new Set() };
  for (const target of stages[stage]) reference(root, target, report);
  let bindings = [];
  try {
    bindings = localState(root, readers, report);
  } catch {
    report.missingInputs.add("_meta/local.md");
  }
  let names = [];
  try {
    names = projectNames(root).filter(name => project === "all" || name === project).sort();
  } catch {
    report.missingInputs.add("projects");
  }
  if (!names.length) report.missingInputs.add("project");
  const targets = names.map(name => ({ name, items: inventory(root, name, stage, changeId, report) }));
  if (changeId) {
    const matches = targets.flatMap(({ items }) => items.filter(item => item.data.change_id === changeId));
    if (matches.length !== 1 || [...report.missingInputs].some(input => input.includes("/briefs/"))) {
      report.missingInputs.add(matches.length ? "ambiguous change-id" : "missing change-id");
      names = [];
    } else names = [matches[0].data.project];
  }
  for (const { name, items } of targets) {
    if (names.includes(name)) report.projects.push(projectView(options, readers, report, name, items,
      bindings.find(entry => entry.project_key === name)));
  }
  report.complete = report.missingInputs.size === 0;
  for (const field of ["omitted", "requiredReferences", "missingInputs"]) report[field] = [...report[field]].sort();
  return report;
}
