import { execFileSync } from "node:child_process";
import { lstatSync, mkdirSync, readdirSync, unlinkSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { compilePipeline, requireValid as need, runnerOptions, stages, validateStep } from "./pipeline-schema.mjs";
import { effortLevels, stepEffort } from "./effort-profiles.mjs";
import { parseRecordJson, publishBytes, readBytes, verifyPrivateDirectory, withPrivateRecordUpdate } from "./record-io.mjs";
import { hash } from "./wave-recap-proof.mjs";
import { syncDirectory } from "./wave-train-lifecycle.mjs";

const encode = value => Buffer.from(JSON.stringify(value) + "\n");
const exists = file => Boolean(lstatSync(file, { throwIfNoEntry: false }));
const read = (file, missing = false) => readBytes(file, 262144, { ownerOnly: true, missing });
const object = value => value && Object.getPrototypeOf(value) === Object.prototype;
const key = value => typeof value === "string" && /^[a-z][a-z0-9_-]{0,62}$/.test(value);
const sha = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const globalNames = ["policy.json", "templates.json", "approvals.json"];
const review = "verify_and_review";
const limits = { max_review_rounds: 100, max_triage_attempts: 20, stall_timeout_ms: 7200000, timeout: 7200000 };
const adapters = ["shell", "codex", "codex-direct", "codex-app-server", "claude", "agy"];

function fields(value, allowed) {
  need(object(value) && Object.keys(value).every(name => allowed.includes(name)), "Unexpected configuration field");
  if (Object.hasOwn(value, "metadata")) {
    const data = value.metadata;
    need(object(data) && (!Object.hasOwn(data, "description") ||
      (typeof data.description === "string" && data.description.length <= 1024)), "Invalid metadata");
  }
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!object(value)) return value;
  return Object.fromEntries(Object.keys(value).sort().map(name => [name, canonical(value[name])]));
}

export const compositeDigest = ({ pipeline, runnerOptions, effectivePolicy }) =>
  hash(encode(canonical({ contract_version: 1, pipeline, runnerOptions, effectivePolicy })));

function bounded(value, max) {
  need(Number.isSafeInteger(value) && value >= 1 && value <= max, "Invalid policy ceiling");
}

function layer(value, project) {
  fields(value, [...Object.keys(limits), "allowed_adapters", "mandatory_steps", "max_concurrent_by_stage",
    "effort_max", "metadata", ...(project ? ["remove_steps"] : [])]);
  for (const [name, max] of Object.entries(limits)) if (name in value) bounded(value[name], max);
  if ("effort_max" in value) need(effortLevels.includes(value.effort_max), "Invalid effort ceiling");
  if ("max_concurrent_by_stage" in value) {
    fields(value.max_concurrent_by_stage, stages);
    for (const count of Object.values(value.max_concurrent_by_stage)) bounded(count, 32);
  }
  for (const name of ["allowed_adapters", "remove_steps", "mandatory_steps"]) {
    if (!(name in value)) continue;
    const items = value[name];
    need(Array.isArray(items) && items.length <= 64, "Invalid policy list");
    const ids = new Set();
    for (const item of items) {
      const id = name === "mandatory_steps" ? item.id : item;
      need(!ids.has(id), "Duplicate policy item");
      ids.add(id);
      if (name === "allowed_adapters") need(adapters.includes(id), "Unknown adapter");
      else need(key(id) && id.startsWith("policy_"), "Invalid policy ID");
      if (name === "mandatory_steps") {
        const { stage, ...step } = item;
        need(stage === review, "Mandatory checks require verify_and_review");
        validateStep(step, stage);
        need(step.depends_on.every(dep => dep.startsWith("policy_")), "Unlocked dependency");
      }
    }
  }
  const { metadata, ...rules } = value;
  return rules;
}

function supportedVersion(version) {
  if (typeof version !== "string" || !/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(version)) return false;
  const runner = [1, 31, 22];
  const parts = version.split(".").map(Number);
  const difference = parts.findIndex((part, index) => part !== runner[index]);
  return difference < 0 || parts[difference] < runner[difference];
}

function validateMandatory(rules) {
  const pending = new Set(rules.mandatory_steps);
  need(pending.size <= 64 && rules.timeout !== 1, "Invalid mandatory limits");
  const seen = new Set();
  while (pending.size) {
    const step = [...pending].find(item => item.depends_on.every(id => seen.has(id)));
    need(step, "Missing or cyclic mandatory dependency");
    need(step.timeout > 1, "No positive stall interval");
    need(!rules.allowed_adapters || rules.allowed_adapters.includes(step.adapter), "Blocked mandatory adapter");
    if (step.role === "review") need(stepEffort(step, 0, rules).reason !== "policy_clamped", "Locked reviewer conflict");
    pending.delete(step);
    seen.add(step.id);
  }
}

export function resolvePolicy(policy, project) {
  need(key(project) && project !== "wiki", "Invalid host project");
  fields(policy, ["schema_version", "min_runner_version", "global", "projects", "metadata"]);
  need(policy.schema_version === 1 && supportedVersion(policy.min_runner_version), "Unsupported policy version");
  const { projects = {} } = policy;
  need(object(projects) && Object.keys(projects).every(key) &&
    new Set(Object.keys(projects).map(id => id.toLowerCase())).size === Object.keys(projects).length,
  "Invalid or ambiguous project key");
  const matched = Object.hasOwn(projects, project);
  const base = layer(policy.global, false);
  validateMandatory(base);
  const local = layer(matched ? projects[project] : {}, true);
  const mandatory = new Map((base.mandatory_steps ?? []).map(item => [item.id, item]));
  for (const item of local.mandatory_steps ?? []) mandatory.set(item.id, item);
  for (const id of local.remove_steps ?? []) {
    need(!local.mandatory_steps?.some(item => item.id === id) && mandatory.delete(id), "Invalid removal");
  }
  const effective = { ...base, ...local, mandatory_steps: [...mandatory.values()],
    max_concurrent_by_stage: { ...base.max_concurrent_by_stage, ...local.max_concurrent_by_stage } };
  delete effective.remove_steps;
  validateMandatory(effective);
  return { effectivePolicy: effective, matched: matched ? project : null,
    warnings: Object.keys(projects).filter(id => id !== project).map(id => "Unmatched project: " + id) };
}

const members = stage => stage.steps.flatMap(item => item.parallel ?? [item]);
const single = name => ["implement", "fix", "recap"].includes(name);
const options = ["max_review_rounds", "max_concurrent_by_stage", "max_triage_attempts",
  "stall_timeout_ms", "update_policy", "integration_timeout_ms"];

function materialize(local, template, provenance) {
  const { metadata, ...graph } = structuredClone(template ?? local);
  if (metadata !== undefined) fields({ metadata }, ["metadata"]);
  compilePipeline(graph, new Set());
  const source = template ? "templates.json" : "pipeline.json";
  for (const name of Object.keys(graph)) provenance[name] = source;
  const ids = new Set();
  for (const stage of graph.stages) for (const step of members(stage)) {
    ids.add(step.id);
    for (const field of Object.keys(step)) provenance["steps." + step.id + "." + field] = source;
  }
  if (!template) return graph;
  fields(local, ["schema_version", "project", "extends", "operations", "metadata", ...options]);
  need(local.schema_version === 1 && key(local.project), "Invalid extension");
  for (const name of ["project", ...options]) if (name in local) {
    graph[name] = local[name];
    provenance[name] = "pipeline.json";
  }
  const { operations = [] } = local;
  need(Array.isArray(operations) && operations.length <= 128, "Invalid operations");
  for (const op of operations) {
    if (op.op === "add") {
      fields(op, ["op", "stage", "step"]);
      const stage = graph.stages.find(item => item.name === op.stage);
      need(stage && !single(stage.name) && !ids.has(op.step.id), "Invalid addition");
      validateStep(op.step, stage.name);
      need(!op.step.id.startsWith("policy_"), "Reserved ID");
      ids.add(op.step.id);
      stage.steps.push(structuredClone(op.step));
      for (const name of Object.keys(op.step)) provenance["steps." + op.step.id + "." + name] = "pipeline.json";
      continue;
    }
    const stage = graph.stages.find(item => members(item).some(step => step.id === op.id));
    need(stage && !op.id.startsWith("policy_"), "Missing or reserved step");
    if (op.op === "patch") {
      fields(op, ["op", "id", "fields"]);
      fields(op.fields, ["adapter", "prompt", "model", "effort", "timeout", "depends_on", "cwd", "hooks"]);
      Object.assign(members(stage).find(step => step.id === op.id), op.fields);
      for (const name of Object.keys(op.fields)) provenance["steps." + op.id + "." + name] = "pipeline.json";
    } else {
      fields(op, ["op", "id"]);
      need(op.op === "disable" && !single(stage.name), "Invalid disable");
      stage.steps = stage.steps.filter(item => {
        if (!item.parallel) return item.id !== op.id;
        item.parallel = item.parallel.filter(step => step.id !== op.id);
        return item.parallel.length;
      });
    }
  }
  return compilePipeline(graph, new Set());
}

export function resolvePipeline({ project, local, template, policy }) {
  need(key(project) && project !== "wiki", "Invalid host binding");
  const provenance = {};
  const policy_clamped = [];
  const resolved = policy === undefined ? { effectivePolicy: {}, matched: null, warnings: [] } : resolvePolicy(policy, project);
  const rules = resolved.effectivePolicy;
  need(("extends" in local) === Boolean(template) && (!template || key(local.extends)), "Missing template");
  const graph = materialize(local, template, provenance);
  if (graph.project !== project) resolved.warnings.push("Using host project instead of pipeline identity");
  graph.project = project;
  provenance.project = "runner-host.mjs";
  const mandatory = (rules.mandatory_steps ?? []).map(({ stage, ...step }) => structuredClone(step));
  if (mandatory.length) graph.stages.find(stage => stage.name === review).steps.push({ parallel: mandatory });
  const clamp = (field, requested, maximum, rule_id = field, source = "policy.json") => {
    if (maximum === undefined || requested <= maximum) return requested;
    provenance[field] = source;
    policy_clamped.push({ field, requested, effective: maximum, source, rule_id });
    return maximum;
  };
  graph.max_review_rounds = clamp("max_review_rounds", graph.max_review_rounds, rules.max_review_rounds);
  const runtime = runnerOptions(graph);
  for (const field of Object.keys(runtime)) provenance[field] ??= "runner default";
  runtime.max_triage_attempts = clamp("max_triage_attempts", runtime.max_triage_attempts, rules.max_triage_attempts);
  runtime.max_concurrent_by_stage = {};
  let shortest = 7200000;
  for (const stage of graph.stages) {
    const field = "max_concurrent_by_stage." + stage.name;
    provenance[field] = provenance.max_concurrent_by_stage;
    runtime.max_concurrent_by_stage[stage.name] = clamp(field, graph.max_concurrent_by_stage[stage.name],
      rules.max_concurrent_by_stage?.[stage.name], "max_concurrent_by_stage");
    for (const step of members(stage)) {
      const prefix = "steps." + step.id + ".";
      if (step.id.startsWith("policy_")) for (const name of Object.keys(step)) provenance[prefix + name] = "policy.json";
      need(!rules.allowed_adapters || rules.allowed_adapters.includes(step.adapter), "Forbidden adapter");
      step.timeout = clamp(prefix + "timeout", step.timeout, rules.timeout, "timeout");
      if (step.role !== "gate") {
        const profile = stepEffort(step, 0, rules);
        shortest = Math.min(shortest, step.timeout, profile.timeoutMs);
        if (profile.reason === "policy_clamped") {
          step.effort = profile.effort;
          provenance[prefix + "effort"] = "policy.json";
          const { requested, effective, source, rule_id } = profile;
          policy_clamped.push({ field: prefix + "effort", requested, effective, source, rule_id });
        }
      }
    }
  }
  if (runtime.stall_timeout_ms !== undefined || rules.stall_timeout_ms !== undefined) {
    need(shortest > 1, "No positive stall interval");
    const stall = clamp("stall_timeout_ms", runtime.stall_timeout_ms ?? 180000, rules.stall_timeout_ms);
    runtime.stall_timeout_ms = clamp("stall_timeout_ms", stall, shortest - 1, "below_agent_timeout", "runner");
  }
  const pipeline = compilePipeline(graph, new Set(mandatory.map(step => step.id)));
  need(encode(pipeline).length <= 262144, "Oversized resolved pipeline");
  return { ...resolved, pipeline, runnerOptions: runtime, provenance, policy_clamped };
}

export function globalRoot(explicit, env = process.env, platform = process.platform) {
  const windows = platform === "win32";
  const paths = windows ? path.win32 : path.posix;
  const selected = explicit ?? (env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT || undefined);
  const root = selected ?? (windows ?
    paths.join(env.LOCALAPPDATA || paths.join(env.USERPROFILE || homedir(), "AppData", "Local"), "openspec-delivery", "config") :
    paths.join(env.XDG_CONFIG_HOME || paths.join(env.HOME || homedir(), ".config"), "openspec-delivery"));
  if (selected !== undefined) {
    need(typeof root === "string" && paths.isAbsolute(root) && paths.resolve(root) === root &&
      !(windows ? root.startsWith("\\\\") : /^\/mnt\/[a-z](\/|$)/i.test(root)), "Noncanonical global config root");
  }
  return root;
}

export function configuration(explicit, required = false, enrolledRoot, verify = verifyPrivateDirectory) {
  const override = explicit !== undefined || Boolean(process.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT);
  const root = override ? globalRoot(explicit) : enrolledRoot ?? globalRoot();
  need(!enrolledRoot || enrolledRoot === root, "Enrolled root drift");
  const files = globalNames.filter(name => exists(path.join(root, name)));
  const active = files.length > 0 || required;
  const strict = active || override;
  if (strict) verify(globalRoot(root));
  need(!required || files.includes("policy.json"), "Missing required policy");
  return { root: path.resolve(root), active, strict, files };
}

export function lifecycleArguments(args, env = process.env) {
  const index = args.indexOf("--global-config-root");
  const explicit = index < 0 ? undefined : args[index + 1];
  if (index >= 0) {
    need(explicit && args.lastIndexOf("--global-config-root") === index &&
      (!env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT || env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT === explicit),
    "Lifecycle root mismatch");
    args.splice(index, 2);
  }
  configuration(explicit);
  return args;
}

export function locations(records, host, verify = verifyPrivateDirectory) {
  const { project, policy_required = false } = host;
  need(key(project) && project !== "wiki" && typeof policy_required === "boolean", "Invalid host project");
  const config = configuration(host.global_config_root, policy_required, host.enrolledRoot, verify);
  need(!policy_required || host.pipelines?.length === 0, "Retire legacy host approvals first");
  const { root, active } = config;
  const directory = path.join(root, project);
  const preferred = path.join(directory, "pipeline.json");
  const legacy = path.join(records, "pipeline.json");
  const custom = process.env.OPENSPEC_DELIVERY_CONFIG_ROOT || undefined;
  const roaming = process.platform === "win32" &&
    (process.env.APPDATA || path.join(process.env.USERPROFILE || homedir(), "AppData", "Roaming"));
  const legacyRoot = roaming ? path.join(roaming, "openspec-delivery", project) : directory;
  const trailing = process.platform === "win32" ? /[\\/]+$/ : /\/+$/;
  const prefix = custom && path.parse(custom).root;
  const prior = custom ? prefix + custom.slice(prefix.length).replace(trailing, "") : legacyRoot;
  if (active || custom) need(path.isAbsolute(prior) && path.resolve(prior) === prior, "Invalid project config root");
  const other = path.join(prior, "pipeline.json");
  const conflict = "Pipeline migration conflict";
  if (prior !== directory) need(!(custom !== undefined && active) &&
    !(exists(other) && (active || exists(preferred) || (other !== legacy && exists(legacy)))), conflict);
  if (active) {
    need(directory !== records && root !== records, conflict);
    if (exists(directory)) verify(directory);
    need(!(exists(preferred) && exists(legacy)), conflict);
  }
  const file = active && exists(preferred) ? preferred : legacy;
  return { ...config, file, preferred, legacy, directory };
}

function templatesDocument(value) {
  fields(value, ["schema_version", "templates", "metadata"]);
  need(value.schema_version === 1 && object(value.templates), "Invalid templates");
  return value.templates;
}

function source(config, name, load = read) {
  if (!config.files.includes(name)) return;
  return load(path.join(config.root, name));
}

export function explain(records, host, replacement) {
  return resolveFiles(records, host, replacement);
}

function resolveFiles(records, host, replacement, load = read, verify) {
  const config = locations(records, host, verify);
  const { root, file, active, strict } = config;
  const bytes = replacement ?? (active ? load(file) : readBytes(file, 262144));
  const local = parseRecordJson(bytes);
  const fingerprints = { local: hash(bytes), host: host.host_sha256 ?? host.project };
  const common = { global_config_root: root, strict, fingerprints, active };
  if (!active) {
    const pipeline = compilePipeline(local);
    need(pipeline.project === host.project, "Pipeline project mismatch");
    return { ...common, pipeline, pipeline_sha256: hash(encode(pipeline)), policy_sha256: null };
  }
  const policyBytes = source(config, "policy.json", load);
  const templateBytes = source(config, "templates.json", load);
  const templates = templateBytes && templatesDocument(parseRecordJson(templateBytes));
  if (policyBytes) fingerprints.policy = hash(policyBytes);
  let template;
  if ("extends" in local) {
    need(key(local.extends) && templates && Object.hasOwn(templates, local.extends), "Missing template");
    template = templates[local.extends];
    fingerprints.template = hash(encode(template));
  }
  const resolved = resolvePipeline({ project: host.project, local, template,
    policy: policyBytes && parseRecordJson(policyBytes) });
  return { ...common, ...resolved, policy_sha256: fingerprints.policy ?? null,
    pipeline_sha256: compositeDigest(resolved) };
}

function approvals(bytes) {
  if (!bytes) return { schema_version: 1, projects: {} };
  const value = parseRecordJson(bytes);
  fields(value, ["schema_version", "projects"]);
  need(value.schema_version === 1 && object(value.projects), "Invalid approval store");
  for (const [id, digests] of Object.entries(value.projects)) {
    need(key(id) && Array.isArray(digests) && digests.every(sha), "Invalid approval");
  }
  return value;
}

function liveApproval(host, pin, load = read) {
  const store = approvals(load(path.join(pin.global_config_root, "approvals.json")));
  need(Object.hasOwn(store.projects, host.project) && store.projects[host.project].includes(pin.pipeline_sha256),
    "Unapproved pipeline or revoked approval");
}

export function startPipeline(records, host) {
  return approvedPipeline(records, host);
}

function approvedPipeline(records, host, load, verify) {
  let result;
  try { result = resolveFiles(records, host, undefined, load, verify); }
  catch (error) {
    if (error.message === "Unexpected or missing schema field") throw new Error("Invalid pipeline without validated fallback");
    throw error;
  }
  const { pipeline, provenance, ...pin } = result;
  if (pin.active) liveApproval(host, pin, load);
  else need(host.pipelines.includes(pin.pipeline_sha256), "Unapproved pipeline");
  return { pipeline, pin, pin_sha256: hash(encode(pin)) };
}

// One ACL inspection for the challenge. Paths travel as data, never as PowerShell source.
const windowsCustody = String.raw`
$ErrorActionPreference = 'Stop'
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$owners = @($identity.User.Value, $identity.Owner.Value)
$allowed = $owners + @('S-1-5-18', 'S-1-5-32-544')
foreach ($item in (ConvertFrom-Json -InputObject $env:SUPERVISOR_CUSTODY_PATHS)) {
  if ($item.directory) {
    $target = [IO.DirectoryInfo]::new($item.path)
    $parent = $target
  } else {
    $target = [IO.FileInfo]::new($item.path)
    $parent = $target.Directory
  }
  if ($target.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Redirected target' }
  for (; $null -ne $parent; $parent = $parent.Parent) {
    if ($parent.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Redirected ancestor' }
  }
  $acl = $target.GetAccessControl()
  if ($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -notin $owners) { throw 'Unexpected owner' }
  foreach ($rule in $acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])) {
    if ($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin $allowed) {
      throw 'Unexpected principal'
    }
  }
}
`;

class ReplacedFile extends Error {}

function custodyEntry(file, directory) {
  const stat = lstatSync(file, { bigint: true });
  need(directory ? stat.isDirectory() : stat.isFile(), "Custody changed");
  const identity = [stat.dev, stat.ino, directory].join("/");
  const stamp = [identity, stat.ctimeNs, stat.mtimeNs, stat.size, stat.nlink, stat.mode].join("/");
  return { path: file, directory, identity, stamp };
}

function compareCustody(before, after) {
  if (before.directory) {
    need(before.identity === after.identity, "Custody changed");
  } else {
    if (before.identity !== after.identity) throw new ReplacedFile("Custody changed");
    need(before.stamp === after.stamp, "Custody changed");
  }
}

function windowsBatch(previous) {
  const entries = new Map();
  function track(file, directory) {
    const current = custodyEntry(file, directory);
    if (entries.has(file)) compareCustody(entries.get(file), current);
    entries.set(file, current);
    return true;
  }
  return {
    verify: directory => verifyPrivateDirectory(directory, file => track(file, true)),
    read(file) {
      track(file, false);
      try {
        return readBytes(file, 262144);
      } catch (error) {
        // An atomic replacement can also race the descriptor checks inside readBytes.
        compareCustody(entries.get(file), custodyEntry(file, false));
        throw error;
      }
    },
    finish() {
      const paths = [...entries.values()];
      const changed = paths.filter(item => previous?.get(item.path) !== item.stamp);
      if (changed.length) {
        const system = process.env.SystemRoot;
        need(system && path.isAbsolute(system), "Windows system directory is unavailable");
        const base = path.join(system, "System32", "WindowsPowerShell", "v1.0");
        execFileSync(path.join(base, "powershell.exe"),
          ["-NoProfile", "-NonInteractive", "-InputFormat", "None", "-Command", windowsCustody], {
            env: { ...process.env, PSModulePath: path.join(base, "Modules"),
              SUPERVISOR_CUSTODY_PATHS: JSON.stringify(changed) },
            timeout: 15000, stdio: "ignore", windowsHide: true,
          });
      }
      for (const item of paths) compareCustody(item, custodyEntry(item.path, item.directory));
      for (const item of paths) previous?.set(item.path, item.stamp);
    },
  };
}

export function checkPipeline(ctx, challenge) {
  if (process.platform !== "win32") return verifyPipeline(ctx);
  for (let attempt = 1; ; attempt++) {
    const batch = windowsBatch(challenge);
    try {
      const result = verifyPipeline(ctx, batch.read, batch.verify);
      batch.finish();
      return result;
    } catch (error) {
      if (!(error instanceof ReplacedFile) || attempt >= 3) throw error;
    }
  }
}

function verifyPipeline({ root, folder, host, state }, load = read, verify) {
  if (host.host_sha256) need(hash(load(path.join(root, host.jsonHost ? "host.json" : "runner-host.mjs"))) === host.host_sha256, "Host changed");
  if (!state) return approvedPipeline(root, host, load, verify);
  const { pin } = state;
  const config = locations(root, host, verify);
  need(state.global_config_root === undefined || state.global_config_root === config.root, "Pinned root mismatch");
  const handover = readBytes(path.join(folder, "handover.json"), 2097152);
  need(hash(handover) === state.handover && parseRecordJson(handover).pin_sha256 === state.pin_sha256 &&
    Boolean(pin) === Boolean(state.pin_sha256), "Unbound pipeline evidence");
  if (pin) {
    need(pin.global_config_root === config.root && state.global_config_root === config.root &&
      hash(encode(pin)) === state.pin_sha256 && pin.fingerprints.host === (host.host_sha256 ?? host.project),
    "Pipeline evidence drift");
  }
  if (!pin?.active) {
    need(!config.active && (!pin || state.pipeline === pin.pipeline_sha256) && host.pipelines.includes(state.pipeline), "Revoked pipeline");
    return;
  }
  need(config.active && (!pin.policy_sha256 || config.files.includes("policy.json")), "Required policy disappeared");
  need(!pin.fingerprints.template || config.files.includes("templates.json"), "Selected template store disappeared");
  // Check live custody only. Edited content cannot replace pinned execution inputs.
  for (const name of ["policy.json", "templates.json"]) source(config, name, load);
  load(config.file);
  const bytes = load(path.join(folder, "pipeline.json"));
  need(hash(bytes) === state.pipeline && compositeDigest({ ...pin, pipeline: parseRecordJson(bytes) }) === pin.pipeline_sha256,
    "Composite approval mismatch");
  liveApproval(host, pin, load);
}

export function executionPipeline(pipeline, pin) {
  const locked = pin?.active ? new Set(pin.effectivePolicy?.mandatory_steps?.map(step => step.id)) : undefined;
  const graph = compilePipeline(pipeline, locked);
  return pin?.active ? { ...graph, ...pin.runnerOptions } : graph;
}

function publish(file, before, after, check) {
  need(after.length <= 262144, "Oversized configuration");
  const directory = path.dirname(file);
  publishBytes(file, after, { replace: true, beforePublish() {
    check?.();
    verifyPrivateDirectory(directory);
    const current = read(file, true);
    need(before ? current?.equals(before) : !current, "Configuration changed");
  } });
  syncDirectory(directory);
  need(read(file).equals(after), "Configuration readback failed");
}

export function approve(records, host, { selections = [], revoke = false, apply } = {}, beforePublish) {
  const config = locations(records, host);
  need(config.active, "Standalone digests belong to the host");
  const file = path.join(config.root, "approvals.json");
  const before = read(file, true);
  const store = approvals(before);
  const candidates = new Set([host.project]);
  for (const root of [config.root, records]) {
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory() || !key(entry.name)) continue;
      try {
        if (exists(path.join(root, entry.name, "pipeline.json"))) candidates.add(entry.name);
      } catch {
        // List unreadable candidates as unavailable instead of assuming absence.
        candidates.add(entry.name);
      }
    }
  }
  const scan = [];
  for (const project of [...candidates].sort()) {
    try {
      const directory = project === host.project ? records : path.join(records, project);
      if (directory !== records && exists(directory)) verifyPrivateDirectory(directory);
      const result = explain(directory, { ...host, project });
      scan.push({ project, digest: result.pipeline_sha256 });
    } catch { scan.push({ project, unavailable: true }); }
  }
  for (const selection of selections) {
    const [project, digest, ...extra] = selection.split("=");
    need(!extra.length && key(project) && sha(digest), "Invalid selection");
    const previous = Object.hasOwn(store.projects, project) ? store.projects[project] : [];
    if (revoke) need(previous.includes(digest), "Unknown approval");
    else need(scan.some(item => item.project === project && item.digest === digest), "Unverified selection");
    store.projects[project] = revoke ? previous.filter(id => id !== digest) : [...new Set([...previous, digest])];
  }
  const preview = { authoritative: false, scan, selections, revoke,
    preview_sha256: hash(encode([config.root, records, before && hash(before), selections, revoke, scan])) };
  if (apply === undefined) return preview;
  need(selections.length && apply === preview.preview_sha256, "Approval preview changed");
  withPrivateRecordUpdate(file, () => publish(file, before, encode(store), beforePublish));
  return { ...preview, applied: true };
}

export function preflightConfig(explicit, project) {
  const config = configuration(explicit);
  const bytes = source(config, "policy.json");
  const rules = bytes && resolvePolicy(parseRecordJson(bytes), project);
  return { global_config_root: config.root, policy_sha256: bytes ? hash(bytes) : null,
    matched: rules?.matched, warnings: rules?.warnings };
}

// Retire the host approvals before moving any bytes. An interruption after
// publication leaves two files, which locations() rejects on every entry.
export function migrate(records, host, apply, idle) {
  need(host.policy_required === true && host.pipelines?.length === 0, "Retire legacy host approvals first");
  const { directory, legacy, preferred, file } = locations(records, host);
  need(file === legacy, "No legacy pipeline to migrate");
  const original = read(legacy);
  const preview = { legacy, preferred, digest: hash(original), composite: explain(records, host).pipeline_sha256 };
  preview.preview_sha256 = hash(encode(preview));
  if (apply === undefined) return preview;
  need(apply === preview.preview_sha256, "Migration preview changed");
  idle(records);
  if (!exists(directory)) {
    mkdirSync(directory, { mode: 0o700 });
    syncDirectory(path.dirname(directory));
  }
  verifyPrivateDirectory(directory);
  return withPrivateRecordUpdate(preferred, () => {
    const verify = () => {
      idle(records);
      need(read(legacy).equals(original), "Legacy pipeline changed");
    };
    publish(preferred, null, original, verify);
    verify();
    unlinkSync(legacy);
    syncDirectory(records);
    return { ...preview, applied: true };
  });
}

export function editTarget(prompt, interactive) {
  need(typeof prompt === "string" && prompt.length <= 4096, "Invalid operator prompt");
  const names = prompt.split(/\s+/);
  const targets = globalNames.slice(0, 2).filter(name => names.includes(name));
  if (targets.length !== 1 || names.includes("pipeline.json")) return "pipeline.json";
  need(interactive === true, "Global changes require an interactive operator");
  return targets[0];
}

function validateDocument(name, document, host, records, previous) {
  if (name === "policy.json") {
    resolvePolicy(document, host.project);
    for (const project of Object.keys(document.projects ?? {})) resolvePolicy(document, project);
  } else if (name === "templates.json") {
    const templates = templatesDocument(document);
    for (const [id, template] of Object.entries(templates)) {
      if (JSON.stringify(template) === JSON.stringify(previous?.templates?.[id])) continue;
      need(key(id), "Invalid template ID");
      materialize(template, undefined, {});
    }
  } else explain(records, host, encode(document));
}

function patchDocument(document, patch) {
  need(Array.isArray(patch) && patch.length > 0 && patch.length <= 32 && encode(patch).length <= 65536,
    "Bounded patch required");
  const result = structuredClone(document);
  for (const change of patch) {
    fields(change, ["path", "value", "remove"]);
    const parts = change.path;
    need(Array.isArray(parts) && parts.length && parts.length <= 12 &&
      parts.every(part => key(part) && !["constructor", "prototype"].includes(part)) &&
      (change.remove === true ? !("value" in change) : !("remove" in change) && "value" in change),
    "Invalid patch path or operation");
    let target = result;
    for (const part of parts.slice(0, -1)) {
      need(Object.hasOwn(target, part) && object(target[part]), "Unknown patch path");
      target = target[part];
    }
    const field = parts.at(-1);
    if (change.remove) {
      need(Object.hasOwn(target, field), "Missing field");
      delete target[field];
    } else target[field] = structuredClone(change.value);
  }
  return result;
}

export function patchConfig(records, host, { prompt, interactive, patch, rollback, apply }, beforePublish) {
  const name = editTarget(prompt, interactive);
  const config = locations(records, host);
  const file = name === "pipeline.json" ? config.file : path.join(config.root, name);
  const directory = path.dirname(file);
  verifyPrivateDirectory(directory);
  const original = read(file);
  const before = parseRecordJson(original);
  if (name !== "policy.json" && config.files.includes("policy.json")) {
    validateDocument("policy.json", parseRecordJson(source(config, "policy.json")), host, records);
  }
  validateDocument(name, before, host, records, before);
  const history = file + ".history";
  let candidate;
  if (rollback !== undefined) {
    need(sha(rollback) && patch === undefined, "Invalid rollback");
    verifyPrivateDirectory(history);
    candidate = read(path.join(history, rollback + "-" + hash(original)));
    need(hash(candidate) === rollback, "Snapshot drift");
  } else candidate = encode(patchDocument(before, patch));
  const after = parseRecordJson(candidate);
  validateDocument(name, after, host, records, before);
  const snapshot = hash(original);
  const preview = { name, before, after, snapshot, grants_authority: false,
    preview_sha256: hash(encode([file, snapshot, hash(candidate)])) };
  need(candidate.length <= 262144, "Oversized configuration");
  if (apply === undefined) return preview;
  need(apply === preview.preview_sha256, "Configuration preview changed");
  withPrivateRecordUpdate(file, () => {
    if (!exists(history)) mkdirSync(history, { mode: 0o700 });
    verifyPrivateDirectory(history);
    const backup = path.join(history, snapshot + "-" + hash(candidate));
    if (!exists(backup)) publishBytes(backup, original);
    syncDirectory(history);
    publish(file, original, candidate, () => {
      beforePublish?.();
      need(read(backup).equals(original), "Snapshot changed");
      if (rollback !== undefined) {
        need(read(path.join(history, rollback + "-" + snapshot)).equals(candidate), "Rollback snapshot changed");
      }
    });
  });
  return { ...preview, applied: true };
}
