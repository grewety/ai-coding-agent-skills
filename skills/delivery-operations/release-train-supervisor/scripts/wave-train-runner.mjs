#!/usr/bin/env node
import { runTick, statusPosition } from "./runner-tick.mjs";
import { inspectCommand } from "./runner-derivation.mjs";

import { lstatSync, realpathSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { assertDecisionAllowsWave } from "./decision-gate-bridge.mjs";
import { execute } from "./agent-adapters.mjs";
import { stepEffort } from "./effort-profiles.mjs";
import { checkPipeline, executionPipeline, startPipeline, explain, locations } from "./pipeline-resolve.mjs";
import { requireValid as need } from "./pipeline-schema.mjs";
import { privateRecordsRoot, publishBytes, readBytes, readPrivateJson, parseRecordJson,
  verifyPrivateDirectory } from "./record-io.mjs";
import { grantDigest, syncDirectory, validatedGrant, verifiedRecordedSettlement } from "./wave-train-lifecycle.mjs";
import { effectiveBounds, verifyTimeAndPause } from "./wave-train-extensions.mjs";
import { hash, wavePath, verifyRecap } from "./wave-recap-proof.mjs";
const script = fileURLToPath(import.meta.url);
const encode = value => Buffer.from(JSON.stringify(value) + "\n");
const exists = file => lstatSync(file, { throwIfNoEntry: false });
const max = 2097152;

export function put(file, value, replace = false) {
  const bytes = encode(value);
  need(bytes.length <= max, "Oversized checkpoint");
  if (replace || !exists(file)) publishBytes(file, bytes, { replace });
  syncDirectory(path.dirname(file));
  need(readBytes(file, max).equals(bytes), "Checkpoint mismatch");
  return hash(bytes);
}

export function loadGrant(root) {
  const raw = readPrivateJson(path.join(root, "grant.json"), 65536);
  const grant = validatedGrant(raw);
  need(Object.keys(raw).every(key => Object.hasOwn(grant, key)) &&
    (!grant.decisionRecordsRoot || grant.decisionRecordsRoot === root), "Unrecognized grant controls");
  return grant;
}

function checkGrant(root, grant, receipt) {
  verifyPrivateDirectory(root);
  const live = loadGrant(root);
  need(grantDigest(live) === grantDigest(grant), "Grant changed");
  verifyTimeAndPause(root, live, grantDigest(live), Date.now, receipt);
}

// A qualified host reads the actual project controls for each challenge. A
// pipeline has no field for supplying observations, program paths or grants.
export async function observe(context, request) {
  const { root, grant, host, receipt, state } = context;
  checkGrant(root, grant, receipt);
  const now = Date.now();
  const signal = AbortSignal.timeout(4400);
  const reply = await Promise.race([host.observe(structuredClone(request), signal),
    new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }))]);
  need(reply && Object.entries(request).every(([key, value]) => Object.hasOwn(reply, key) && reply[key] === value) &&
    Number.isSafeInteger(reply.observed_at) && reply.observed_at >= now && reply.observed_at <= Date.now() &&
    Date.now() - now < 4500, "Missing, stale or mismatched live reply");
  need(reply.revoked === false && reply.phase_authority === true && reply.live_scope_verified === true &&
    reply.adapter_qualified === true && reply.adapter === host.adapter && reply.custody_verified === true &&
    reply.budget_available === true && reply.run_state === "active" &&
    ["goal_drift", "scope_drift", "invariant_drift", "ci_failure", "security_finding"].every(k => reply[k] === false),
  "Live custody, budget, CI or security hold");
  checkGrant(root, grant, receipt);
  if (state?.change) assertDecisionAllowsWave(root, grant.project, Date.now(), state.change, { requireChangeId: true });
  return reply;
}

export function locate(root, grant) {
  const sha = grantDigest(grant);
  const bounds = effectiveBounds(root, grant, sha);
  for (let wave = 1; wave <= bounds.max_waves; wave++) {
    const folder = wavePath(root, grant, wave);
    const settled = folder + ".settled.json";
    if (!exists(settled)) {
      if (exists(folder)) verifyPrivateDirectory(folder);
      const state = exists(folder) ? readPrivateJson(path.join(folder, "state.json"), max) : undefined;
      need(!exists(folder + ".claim.json") || state, "Unmanaged claim requires reconciliation");
      return { folder, state, wave, receipt: bounds.receipt };
    }
    const claim = readPrivateJson(folder + ".claim.json", 65536);
    need(claim?.grant_sha256 === sha && claim.wave === wave, "Claim drift");
    const record = readPrivateJson(settled, 65536);
    need(verifiedRecordedSettlement(record, claim, grant), "Invalid settlement");
    verifyRecap(root, grant, claim, record);
    const closed = readPrivateJson(path.join(folder, "state.json"), max);
    if (closed?.terminalReason) return { stopped: true, wave, folder, state: closed };
    if (wave === bounds.max_waves) return { exhausted: true, wave, folder, state: closed };
  }
  return { exhausted: true };
}

export function status(directory) {
  const root = privateRecordsRoot(directory);
  const grant = loadGrant(root);
  const next = statusPosition(root, grant, effectiveBounds(root, grant, grantDigest(grant)).max_waves) ?? locate(root, grant);
  const { exhausted, stopped } = next;
  const { wave, state } = exhausted ? {} : next;
  const paused = [grant.pause_file, "wave-train.pause"].some(name => exists(path.join(root, name)));
  return { project: grant.project, wave, ...(next.unpublished && { unpublished: true }), max_waves: effectiveBounds(root, grant, grantDigest(grant)).max_waves,
    stage: stopped ? "failed" : exhausted ? "exhausted" : state?.stage ?? "idle", round: state?.round, paused,
    hold: state?.hold, pending: Object.values(state?.effects ?? {}).filter(x => !x.digest).length };
}

function inspectionSummary(root) {
  const legacy = status(root);
  const grant = loadGrant(root);
  let active = false;
  try {
    verifyTimeAndPause(root, grant, grantDigest(grant), Date.now);
    active = !legacy.hold && !["failed", "exhausted"].includes(legacy.stage);
  } catch { /* Invalid time bounds and pauses hold inactive slots. */ }
  const ordinal = legacy.stage === "exhausted" ? legacy.max_waves : legacy.wave;
  return { legacy, grant: { grant_id: grant.grant_id, digest: grantDigest(grant), ordinal, active } };
}

async function main([command, ...args]) {
  if (["status", "explain-slot", "doctor"].includes(command)) {
    return inspectCommand(command, args, inspectionSummary);
  }
  const { values, tokens } = parseArgs({ args, tokens: true, options: {
    "global-config-root": { type: "string" },
    once: { type: "boolean" },
    "records-root": { type: "string" }, "host-sha256": { type: "string" }, json: { type: "boolean" },
  } });
  need(tokens.length === Object.keys(values).length && (values.json || command === "tick"), "Use --json and unique arguments");
  const root = privateRecordsRoot(values["records-root"]);
  if (command === "tick") {
    need(values.once && Object.keys(values).every(k => ["once", "records-root", "host-sha256", "json", "global-config-root"].includes(k)),
      "Use tick --once");
    // Bound a host that ignores cancellation. Process death leaves the lock
    // and launch receipts for the next contender to reconcile.
    const expiry = setTimeout(() => process.exit(1), process.platform === "win32" ? 285000 : 105000);
    try { return await runTick(root, values["host-sha256"], process.env.STATE_ROOT, values["global-config-root"]); }
    finally { clearTimeout(expiry); }
  }
  need(!values.once, "Unexpected --once");
  const global_config_root = values["global-config-root"];
  if (command === "dry-run") {
    const host = values["host-sha256"] ? await verifiedHost(root, values["host-sha256"], global_config_root) : loadGrant(root);
    need(values["host-sha256"] || !exists(path.join(root, "runner-host.mjs")) && !exists(path.join(root, "host.json")), "Pin the host for dry-run");
    const result = explain(root, { ...host, global_config_root });
    return { project: host.project, pipeline_sha256: result.pipeline_sha256, global_config_root: result.global_config_root,
      policy_sha256: result.policy_sha256, matched: result.matched, warnings: result.warnings };
  }
  throw new Error("Legacy start and resume retired. Drain legacy work before tick --once");
}

// Offline previews and teardown can read older grants. Live tick admission
// requires both keys, already checked for type and separation by validatedGrant.
export function loadTickGrant(root) {
  const grant = loadGrant(root);
  need(grant.host_sha256 && grant.closeout_public_key && grant.recovery_public_key,
    "Tick requires distinct closeout and operator recovery keys");
  return grant;
}

async function enrollment(root, approved, state, selected, grant) {
  const { readRegistry } = await import("./wave-train-watchdog.mjs");
  const row = readRegistry(path.join(state, "registry.json")).find(item => item.root === root);
  need(row?.host_sha256 === approved && row.grant_sha256 === grantDigest(grant) && row.project === grant.project &&
    (!selected || selected === row.global_config_root), "Host enrollment mismatch");
  return row;
}

export async function enrolledHost(root, approved, state, selected) {
  const row = await enrollment(root, approved, state, selected, loadTickGrant(root));
  const host = await verifiedHost(root, approved, row.explicit_root === false ? undefined : row.global_config_root, row.global_config_root);
  need(host.grant === row.grant_sha256 && host.vault === row.vault, "Enrolled host drift");
  return host;
}

// Never reuse this limited handle to start work. A damaged history must not
// prevent containment verification or termination of an existing launch.
export async function reapHost(root, approved, state, selected, grant) {
  const row = await enrollment(root, approved, state, selected, grant);
  const live = loadGrant(root);
  need(grantDigest(live) === row.grant_sha256, "Grant changed before teardown");
  const host = await pinnedAdapter(root, approved, live, hostBytes(root, approved, live));
  need(host.grant === row.grant_sha256 && host.vault === row.vault, "Reaper binding changed");
  return { hc: host.hc, verifyContainment: host.verifyContainment.bind(host), treeEmpty: host.treeEmpty.bind(host) };
}

export async function verifiedHost(root, approved, global_config_root, enrolledRoot) {
  const grant = loadGrant(root);
  const input = hostBytes(root, approved, grant);
  const binding = { project: grant.project, global_config_root, enrolledRoot };
  const config = locations(root, binding);
  const source = readBytes(config.file, 262144, { ownerOnly: true });
  const position = statusPosition(root, grant, effectiveBounds(root, grant, grantDigest(grant)).max_waves);
  if (!config.active && !position?.current) need(hash(source) === grant.pipeline_sha256, "Changed host or pipeline");
  if (position?.current) need(position.current.closeout.policy, "Drain unpinned waves before cutover");
  return pinnedAdapter(root, approved, grant, input);
}

async function pinnedAdapter(root, approved, grant, { bytes, json }) {
  if (json) return standardHost(root, parseRecordJson(bytes), grant);
  need(hash(bytes) === approved, "Unverified operator host");
  const { default: host } = await import("data:text/javascript;base64," + bytes.toString("base64"));
  need(!host.command && !host.checkpoint && !host.faultPoint && !host.runtime && !host.wait, "Test overrides are unavailable in the CLI");
  need(host.project === grant.project && typeof host.policy_required === "boolean" &&
    Array.isArray(host.pipelines) && host.pipelines.every(pin => /^[a-f0-9]{64}$/.test(pin)) &&
    (host.grant === undefined || host.grant === grantDigest(grant)), "Invalid custom host binding");
  const bound = Object.create(Object.getPrototypeOf(host), Object.getOwnPropertyDescriptors(host));
  if (host.grant === undefined) Object.defineProperty(bound, "grant", { value: grantDigest(grant), enumerable: true });
  return bound;
}

if (process.argv[1] && path.resolve(process.argv[1]) === script) {
  main(process.argv.slice(2)).then(result => console.log(typeof result === "string" ? result : JSON.stringify(result))).catch(() => {
    console.error("Wave-Train held. Check private custody, pipeline, live authority and pending receipts.");
    process.exitCode = 1;
  });
}

export function hostBytes(root, approved, grant) {
  const json = Boolean(exists(path.join(root, "host.json")));
  const custom = Boolean(exists(path.join(root, "runner-host.mjs")));
  need(json !== custom && grant.host_sha256, "Select one pinned host");
  need(privateRecordsRoot(root) === root && grant.host_sha256 === approved, "Changed host pin");
  const bytes = readBytes(path.join(root, json ? "host.json" : "runner-host.mjs"), 262144, { ownerOnly: true });
  need(hash(bytes) === approved, "Host digest mismatch");
  return { bytes, json };
}

// Commands are fixed by the approved file. No request field is interpreted as
// argv, an environment variable or an executable. Control requests use stdin.
function standardHost(root, spec, grant) {
  const { project, vault, adapter, policy_required, commands, executables, worktrees, environment } = spec;
  const absolute = value => typeof value === "string" && path.isAbsolute(value) &&
    realpathSync.native(value) === value;
  const interpreter = /^(?:.*sh|cmd|powershell|env|osascript|wscript|cscript|node(?:js)?|pythonw?|pyw?|pypy|rscript|julia|[gmn]?awk|perl|ruby|bun|deno|php|lua|mshta|rundll32|regsvr32|java|dotnet|busybox|wsl)[\d.-]*$/;
  const wrapper = /^(?:timeout|nohup|nice|setsid|stdbuf|xargs|sudo)$/;
  const tool = file => {
    if (!absolute(file) || !Object.hasOwn(spec.executable_sha256, file)) return false;
    const name = path.basename(file).toLowerCase().replace(/\.exe$/, "");
    if (interpreter.test(name) || wrapper.test(name) ||
      /\.(?:bat|cmd|com|ps1|vbs|js|mjs|cjs|sh|pyw?|php|lua|hta)$/i.test(name)) return false;
    const windows = process.platform === "win32";
    verifyPrivateDirectory(path.dirname(file));
    const stat = lstatSync(file);
    if (!stat.isFile() || (windows ? !/\.exe$/i.test(file) :
      stat.uid !== process.getuid() || (stat.mode & 0o7777) !== 0o700)) return false;
    const bytes = readBytes(file, 134217728, { ownerOnly: windows });
    const magic = bytes.subarray(0, 4).toString("hex");
    const native = windows ? magic.startsWith("4d5a") : process.platform === "linux" ? magic === "7f454c46" :
      ["feedface", "feedfacf", "cefaedfe", "cffaedfe", "cafebabe", "cafebabf"].includes(magic);
    return native && hash(bytes) === spec.executable_sha256[file];
  };
  need(spec.schema_version === 1 && project === grant.project && absolute(vault) &&
    ["herdr", "orca", "antigravity"].includes(adapter) && typeof policy_required === "boolean" &&
    spec.executable_sha256 && Array.isArray(executables) && executables.length && executables.every(tool) &&
    Array.isArray(worktrees) && worktrees.length && worktrees.every(dir => absolute(dir) && lstatSync(dir).isDirectory()) &&
    Array.isArray(environment) && environment.every(key =>
      ["LANG", "LC_ALL", "SystemRoot", "TEMP", "TMP", "HOME", "USERPROFILE"].includes(key)) &&
    Object.keys(spec).every(k => ["schema_version", "project", "vault", "adapter", "policy_required", "commands",
      "executables", "executable_sha256", "worktrees", "environment", "pipelines", "hc"].includes(k)), "Invalid JSON host");
  const env = Object.fromEntries(environment.filter(k => process.env[k] !== undefined).map(k => [k, process.env[k]]));
  const command = name => {
    const argv = commands[name];
    need(Object.hasOwn(commands, name) && Array.isArray(argv) && executables.includes(argv[0]) &&
      tool(argv[0]) && argv.every(arg => typeof arg === "string" && !/[\0\r\n]/.test(arg)) &&
      !argv.some(arg => /^(?:-c|-e|--eval|--command|\/c)(?:=|$)/i.test(arg)), "Invalid host command");
    return argv;
  };
  for (const name of Object.keys(commands)) command(name);
  const call = async (name, request, signal) => {
    hostBytes(root, grant.host_sha256, grant);
    const [file, ...argv] = command(name);
    const output = await execute(file, argv, { cwd: root, env, inherit: false, signal, timeout: 10000,
      input: JSON.stringify(request) + "\n" });
    return parseRecordJson(Buffer.from(output));
  };
  const host = { jsonHost: true, verifyCommand: name => {
    command(name);
    if (spec.hc) need(tool(spec.hc), "Changed Core executable");
  }, project, vault, adapter, policy_required, grant: grantDigest(grant),
    pipelines: spec.pipelines ?? (policy_required ? [] : [grant.pipeline_sha256]),
    observe: (request, signal) => call("observe", request, signal),
    moveTick: (request, signal) => call("move", request, signal),
    effect: (request, signal) => call("effect", request, signal),
    captureTick: (request, evidence) => call("capture", { request, evidence }),
    async prepareTick(request) {
      const cwd = request.member.worktree;
      need(worktrees.includes(cwd) && absolute(cwd), "Worktree is not approved");
      const argv = command(request.operation);
      const input = path.join(request.directory, "request.json");
      put(input, request);
      const result = { argv, cwd, env: { ...env, TICK_REQUEST: input } };
      if (spec.hc) result.containment = await call("prepare", { request, command: result });
      return result;
    } };
  if (spec.hc) {
    need(executables.includes(spec.hc), "Unapproved Core executable");
    Object.assign(host, { hc: spec.hc, tickContainment: "core",
      verifyContainment: (handle, request) => call("verify", { handle, request }),
      runContained: (handle, request, log) => call("run", { handle, request, log }),
      treeEmpty: handle => call("empty", { handle }) });
  }
  return host;
}

// Keep policy material separate from slot ownership. The immutable wave pointer
// binds these files, while approvals and custody are checked on every use.
export function wavePolicy(root, wave, host, create = false) {
  const folder = path.join(root, "waves", wave.wave_id);
  const marker = path.join(folder, "handover.json");
  need(create || wave.closeout.policy, "Missing wave policy");
  if (create && !exists(marker)) {
    const { pipeline, pin, pin_sha256 } = startPipeline(root, host);
    if (!pin.active && host.host_sha256) {
      need(pin.fingerprints.local === loadGrant(root).pipeline_sha256, "Standalone input pin changed");
    }
    if (!exists(folder)) mkdirSync(folder, { mode: 0o700 });
    verifyPrivateDirectory(folder);
    const pipelineDigest = put(path.join(folder, "pipeline.json"), pipeline);
    put(marker, { pin, pin_sha256, pipeline: pipelineDigest, grant: host.grant, global_config_root: pin.global_config_root });
  }
  verifyPrivateDirectory(folder);
  const bytes = readBytes(marker, max, { ownerOnly: true });
  const state = parseRecordJson(bytes);
  const handover = hash(bytes);
  need(state.grant === host.grant && (create || wave.closeout.policy === handover), "Changed wave binding");
  if (!state.pin.active && host.host_sha256) {
    need(state.pin.fingerprints.local === loadGrant(root).pipeline_sha256, "Frozen standalone pin changed");
    readBytes(locations(root, host).file, 262144, { ownerOnly: true });
  }
  checkPipeline({ root, folder, host, state: { ...state, handover } });
  const pipeline = readPrivateJson(path.join(folder, "pipeline.json"), 262144);
  need(hash(encode(pipeline)) === state.pipeline, "Pinned pipeline changed");
  return { handover, pipeline: executionPipeline(pipeline, state.pin), pin: state.pin };
}

export function selection(policy, operation, rounds, recovery, timeout) {
  const { pipeline, pin } = policy;
  const stage = { "phase1-propose": "preflight", "phase2-apply": "implement", "dispatch-review": "verify_and_review",
    "run-gates": "verify_and_review", "review-fix": "fix" }[operation];
  need(stage && Number.isSafeInteger(rounds) && rounds >= 0, "Invalid runtime selection");
  if (operation === "review-fix") need(rounds < pipeline.max_review_rounds, "Review rounds exhausted");
  if (recovery) need(rounds < (pipeline.max_triage_attempts ?? 5), "Triage exhausted");
  const steps = pipeline.stages.find(s => s.name === stage).steps.flatMap(s => s.parallel ?? [s])
    .filter(s => stage !== "verify_and_review" || s.role === (operation === "run-gates" ? "gate" : "review"));
  const rules = pin.effectivePolicy ?? {};
  const profiles = steps.map(step => {
    const profile = step.role === "gate" ? null : stepEffort(step, rounds, rules);
    need(!profile?.secondOpinion, "Independent second opinion required");
    return { ...step, profile };
  });
  const ceiling = Math.min(timeout, rules.timeout ?? timeout, ...steps.map(s => s.timeout));
  need(Number.isSafeInteger(ceiling) && ceiling > 0, "Invalid runtime timeout");
  return { profiles, timeout_ms: ceiling, pipeline_sha256: pin.pipeline_sha256 };
}
