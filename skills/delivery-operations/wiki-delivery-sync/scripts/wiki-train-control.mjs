import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { nativePathKey, parseFrontmatter, slugPattern } from "./lib.mjs";
import { localSections, parseProjects, selfRecords } from "./local-config.mjs";
import { parseRecordJson, readBytes, sameNode, verifyPrivateDirectory } from "./record-io.mjs";
import { createPrivateMarker } from "./scaffold.mjs";
import { checkedDirectory, identity, validatedGrant } from "./wiki-fleet-status.mjs";
import { subcommandHelp } from "./wiki-help.mjs";
import { fleetRecordsBinding, validRecordsRoot } from "./wiki-runtime.mjs";

const standard = "wave-train.pause";
const windows = process.platform === "win32";
const decode = bytes => new TextDecoder("utf8", { fatal: true }).decode(bytes);

function requireValid(value) {
  if (!value) throw new Error("Train control failed.");
}

function canonical(value) {
  requireValid(validRecordsRoot(value) && path.resolve(value) === value);
  return nativePathKey(value);
}

function unchanged(before, after) {
  return before === null ? after === null : sameNode(before, after) &&
    before.ctimeNs === after.ctimeNs && before.mtimeNs === after.mtimeNs && before.size === after.size;
}

function selection({ vault, project, override }) {
  const evidence = [];
  function directory(dir) {
    evidence.push(checkedDirectory(dir));
  }
  function metadata(file, optional = false, privateFile = false) {
    const initial = identity(file, false, privateFile, optional);
    evidence.push(initial);
    if (!initial) return null;
    const bytes = readBytes(file, 1024 * 1024, { ownerOnly: privateFile });
    requireValid(unchanged(initial, identity(file, false, privateFile)));
    return decode(bytes);
  }
  directory(vault);
  directory(path.join(vault, "scripts"));
  evidence.push(identity(path.join(vault, "scripts/wiki.mjs"), false, false));
  const projects = path.join(vault, "projects");
  directory(projects);
  const registered = fs.readdirSync(projects, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && slugPattern.test(entry.name)).map(entry => entry.name);
  requireValid(registered.includes(project));
  directory(path.join(projects, project));
  const meta = path.join(vault, "_meta");
  const parent = identity(meta, true, false, true);
  evidence.push(parent);
  const local = parent && metadata(path.join(meta, "local.md"), true, true);
  const { settings, projects: lines } = local === null ? { settings: {}, projects: ["projects: []"] } : localSections(local);
  const rows = parseProjects(lines);
  const seen = new Set();
  for (const row of rows) {
    requireValid(typeof row.project_key === "string" && slugPattern.test(row.project_key) && !seen.has(row.project_key));
    seen.add(row.project_key);
    requireValid(row.project_path === "projects/" + row.project_key ||
      (row.project_key === "wiki" && row.project_path === undefined));
  }
  function bindingFor(name) {
    if (name !== "wiki") return fleetRecordsBinding(rows, name);
    const profile = parseFrontmatter(metadata(path.join(projects, name, "PROJECT.md"))).data;
    return selfRecords(vault, profile, rows, settings);
  }
  const binding = bindingFor(project);
  const fallback = binding.provenance === "default";
  const bound = canonical(binding.root);
  if (override && !fallback) requireValid(override === bound);
  const root = override ?? bound;
  const relative = path.relative(vault, root);
  requireValid(path.isAbsolute(relative) || relative.split(path.sep)[0] === "..");
  // An invocation-only override must not control a sibling's configured or default train.
  for (const peer of registered) {
    if (peer === project) continue;
    const other = bindingFor(peer);
    if (validRecordsRoot(other.root)) requireValid(path.relative(root, other.root) !== "");
  }
  return { root, createLeaf: fallback && !override, evidence };
}

function privateDirectory(root) {
  const dir = checkedDirectory(root, true);
  requireValid(sameNode(dir, verifyPrivateDirectory(root)) && (windows || (dir.mode & 0o7777n) === 0o700n));
  return dir;
}

function records(options, pause) {
  const { root, createLeaf, evidence } = selection(options);
  const parent = path.dirname(root);
  function verifiedParent() {
    const info = checkedDirectory(parent);
    if (!windows) {
      requireValid((info.uid === 0n || info.uid === BigInt(process.geteuid())) &&
        ((info.mode & 0o022n) === 0n || (info.mode & 0o1000n) !== 0n));
    }
    return info;
  }
  const ancestor = verifiedParent();
  function recheck() {
    const current = selection(options);
    requireValid(current.root === root && current.createLeaf === createLeaf &&
      current.evidence.length === evidence.length && evidence.every((entry, i) => unchanged(entry, current.evidence[i])));
    requireValid(sameNode(ancestor, verifiedParent()));
  }
  let dir = identity(root, true, true, true);
  if (!dir) {
    requireValid(createLeaf && sameNode(ancestor, privateDirectory(parent)));
    recheck();
    requireValid(sameNode(ancestor, privateDirectory(parent)));
    if (!pause) {
      requireValid(!identity(root, true, true, true) && sameNode(ancestor, privateDirectory(parent)));
      return null;
    }
    try {
      fs.mkdirSync(root, { mode: 0o700 });
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    dir = privateDirectory(root);
  }
  function verify() {
    recheck();
    requireValid(sameNode(dir, privateDirectory(root)));
  }
  verify();
  return { root, dir, verify };
}

function inspect(file, grant = false) {
  const info = identity(file, false, true, true);
  if (!info) return { info };
  requireValid(windows || (info.mode & 0o7777n) === 0o600n);
  // The owner-only reader also checks live Windows ACLs and reparse points.
  const bytes = grant || windows ? readBytes(file, grant ? 65536 : 1024 * 1024, { ownerOnly: true }) : null;
  requireValid(unchanged(info, identity(file, false, true)));
  return { info, bytes };
}

function pauseTrain({ root, dir, verify }) {
  const file = path.join(root, standard);
  const initial = inspect(file).info;
  verify();
  if (initial) {
    requireValid(unchanged(initial, inspect(file).info));
    return "already-paused";
  }
  const created = createPrivateMarker(root, dir, standard, opened => {
    verify();
    requireValid(opened.isFile() && opened.size === 0n && unchanged(opened, inspect(file).info));
  });
  if (created) return "paused";
  verify();
  requireValid(inspect(file).info);
  return "already-paused";
}

function resumeTrain({ root, verify }, project) {
  const file = path.join(root, "grant.json");
  const grant = inspect(file, true);
  const targets = new Map();
  if (grant.info) {
    const parsed = validatedGrant(parseRecordJson(grant.bytes));
    requireValid(parsed.project === project);
    targets.set(path.join(root, parsed.pause_file), null);
  }
  targets.set(path.join(root, standard), null);
  for (const target of targets.keys()) targets.set(target, inspect(target).info);
  function checkAll() {
    verify();
    const current = inspect(file, true);
    requireValid(unchanged(grant.info, current.info) && (!grant.info || grant.bytes.equals(current.bytes)));
    for (const [target, info] of targets) requireValid(unchanged(info, inspect(target).info));
  }
  let removed = false;
  for (const [target, info] of targets) {
    if (!info) continue;
    checkAll();
    requireValid(unchanged(info, inspect(target).info));
    fs.unlinkSync(target);
    targets.set(target, null);
    removed = true;
  }
  checkAll();
  return removed ? "resumed" : "already-resumed";
}

export function runTrainControl([command, ...args]) {
  requireValid(command === "train-pause" || command === "train-resume");
  if (args.length === 1 && ["--help", "-h"].includes(args[0])) return console.log(subcommandHelp[command]);
  const string = { type: "string" };
  const { values, tokens } = parseArgs({ args, tokens: true, options: {
    vault: string, project: string, "records-root": string, json: { type: "boolean" },
  } });
  requireValid(tokens.length === Object.keys(values).length);
  const { project, json } = values;
  requireValid(typeof project === "string" && slugPattern.test(project));
  const override = values["records-root"] === undefined ? undefined : canonical(values["records-root"]);
  const paused = command === "train-pause";
  const store = records({ project, vault: canonical(values.vault), override }, paused);
  const action = paused ? pauseTrain(store) : store ? resumeTrain(store, project) : "already-resumed";
  console.log(json ? JSON.stringify({ schema_version: 1, project, paused, action }) : project + ": " + action);
}
