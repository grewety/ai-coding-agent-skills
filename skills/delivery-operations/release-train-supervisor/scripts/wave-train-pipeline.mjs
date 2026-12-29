#!/usr/bin/env node
import { lstatSync, mkdirSync, readdirSync, rmdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";
import { approve, configuration, editTarget, explain, migrate, patchConfig } from "./pipeline-resolve.mjs";
import { parseArgs } from "node:util";
import { compilePipeline, requireValid as need } from "./pipeline-schema.mjs";
import { privateRecordsRoot, verifyPrivateDirectory, parseRecordJson, publishBytes, readBytes,
  readPrivateJson, sameNode } from "./record-io.mjs";
import { hash } from "./wave-recap-proof.mjs";
import { syncDirectory, verifiedRecordedSettlement, verifiedClaim } from "./wave-train-lifecycle.mjs";

const limit = 262144;
const read = file => readBytes(file, limit, { ownerOnly: true });
const exists = file => lstatSync(file, { throwIfNoEntry: false });
const encode = value => Buffer.from(JSON.stringify(value) + "\n");
const unsupported = "No patch. Use one documented step edit. New stages or deployment require separately approved schema and authority.";

function locate(graph, id) {
  for (const stage of graph.stages) {
    for (const entry of stage.steps) {
      const list = entry.parallel ?? stage.steps;
      const index = list.findIndex(step => step.id === id);
      if (index >= 0) return { list, index, step: list[index] };
    }
  }
  throw new Error(unsupported);
}

function edit(before, prompt) {
  const graph = structuredClone(before);
  const add = /^add ([a-z_]+) (\{.*\})$/u.exec(prompt);
  const remove = /^remove ([a-z0-9_-]+)$/u.exec(prompt);
  const move = /^move ([a-z0-9_-]+) before ([a-z0-9_-]+)$/u.exec(prompt);
  if (add) {
    const stage = graph.stages.find(item => item.name === add[1]);
    need(stage, unsupported);
    const step = parseRecordJson(Buffer.from(add[2]));
    need(step?.role && !step.parallel, unsupported);
    stage.steps.push(step);
  } else if (remove) {
    const { list, index, step } = locate(graph, remove[1]);
    need(step.role === "review", "Cannot remove a gate or required role");
    list.splice(index, 1);
  } else if (move) {
    const { list, index, step } = locate(graph, move[1]);
    const target = locate(graph, move[2]);
    need(list === target.list && step !== target.step, unsupported);
    list.splice(index, 1);
    list.splice(list.indexOf(target.step), 0, step);
  } else throw new Error(unsupported);
  return compilePipeline(graph);
}

function authority(before, after) {
  const steps = graph => graph.stages.flatMap(stage => stage.steps.flatMap(item => item.parallel ?? [item]));
  const previous = steps(before);
  const next = steps(after);
  const added = next.filter(step => !previous.some(old => old.id === step.id));
  const removed = previous.filter(step => !next.some(item => item.id === step.id));
  const expansion = added.length > 0;
  return { added: added.map(step => step.id), removed: removed.map(step => step.id),
    spend: expansion ? "possible increase" : "no new steps", remote_write: false, deploy: false,
    confirmation_required: expansion, grants_authority: false };
}

function idle(root) {
  need(!exists(path.join(root, "runner.lock")) && !exists(path.join(root, "watchdog.pending.json")),
    "Conflict with runner lease or pending launch");
  for (const name of readdirSync(root)) {
    if (!/^[a-z][a-z0-9-]*-wave-[0-9]+$/.test(name)) continue;
    const directory = path.join(root, name);
    verifyPrivateDirectory(directory);
    const state = readPrivateJson(path.join(directory, "state.json"), 2097152);
    if (state === undefined && !exists(directory + ".claim.json")) continue;
    need(state?.stage === "LOOP" && state.recap_disposition === "complete" && state.claim,
      "Conflict with active checkpoint");
    const grant = readPrivateJson(path.join(root, "grant.validated.json"), 65536);
    const claim = verifiedClaim(directory + ".claim.json", state.grant, state.wave);
    const settlement = readPrivateJson(directory + ".settled.json", 65536);
    need(claim.claim_id === state.claim.claim_id && settlement?.recap_sha256 === state.recap &&
      grant && verifiedRecordedSettlement(settlement, claim, grant), "Conflict with unverified settlement");
  }
}

function verifyEdit(before, after, bytes) {
  const operation = parseRecordJson(bytes);
  need(typeof operation?.prompt === "string" && typeof operation.reverse === "boolean", "Invalid snapshot proof");
  const result = edit(operation.reverse ? after : before, operation.prompt);
  need(JSON.stringify(result) === JSON.stringify(operation.reverse ? before : after), "Snapshot edit mismatch");
  return operation;
}

function transact(root, { prompt, rollback, apply, confirm }, beforePublish) {
  const file = path.join(root, "pipeline.json");
  const history = path.join(root, "pipeline.history");
  const original = read(file);
  const before = compilePipeline(original);
  need((typeof prompt === "string") !== (rollback !== undefined), unsupported);
  let candidate;
  let source, proof;
  let operation = { prompt, reverse: false };
  if (rollback !== undefined) {
    need(/^[a-f0-9]{64}$/.test(rollback), "Invalid snapshot");
    verifyPrivateDirectory(history);
    source = path.join(history, rollback + "-" + hash(original) + ".json");
    candidate = read(source);
    need(hash(candidate) === rollback, "Snapshot drift");
    proof = read(source + ".edit");
  } else candidate = encode(edit(before, prompt));
  need(candidate.length <= limit, "Oversized pipeline");
  const after = compilePipeline(candidate);
  need(before.project === after.project && JSON.stringify(before) !== JSON.stringify(after), unsupported);
  if (source) {
    const prior = verifyEdit(after, before, proof);
    operation = { prompt: prior.prompt, reverse: !prior.reverse };
  }
  const delta = authority(before, after);
  const preview = { before, after, diff: { remove: original.toString(), insert: candidate.toString() },
    authority: delta, snapshot: hash(original), pipeline_sha256: hash(encode(after)) };
  preview.preview_sha256 = hash(encode([root, prompt, rollback, preview]));
  if (apply === undefined) return preview;
  need(apply === preview.preview_sha256, "Conflict with preview");
  need(!delta.confirmation_required || confirm === true, "Explicit authority confirmation required");
  if (!exists(history)) mkdirSync(history, { mode: 0o700 });
  verifyPrivateDirectory(history);
  const backup = path.join(history, preview.snapshot + "-" + hash(candidate) + ".json");
  if (!exists(backup)) publishBytes(backup, original);
  // Different prompts (including inverse edits) can prove the same edge.
  let receipt = encode(operation);
  if (exists(backup + ".edit")) {
    receipt = read(backup + ".edit");
    verifyEdit(before, after, receipt);
  } else publishBytes(backup + ".edit", receipt);
  syncDirectory(history);
  publishBytes(file, candidate, { replace: true, beforePublish() {
    beforePublish?.();
    idle(root);
    verifyPrivateDirectory(history);
    need(read(backup).equals(original) && read(file).equals(original) &&
      read(backup + ".edit").equals(receipt) && (!source || (read(source).equals(candidate) &&
        read(source + ".edit").equals(proof))), "Conflict during publication");
  } });
  try {
    syncDirectory(root);
    need(read(file).equals(candidate), "Publication mismatch");
  } catch (error) {
    if (read(file).equals(candidate)) {
      publishBytes(file, original, { replace: true });
      syncDirectory(root);
      need(read(file).equals(original), "Restore mismatch");
    }
    throw error;
  }
  return { ...preview, applied: true };
}

export function configure(directory, options, beforePublish) {
  const root = privateRecordsRoot(directory);
  need(editTarget(options.prompt ?? "", false) === "pipeline.json" && !configuration(options["global-config-root"]).active,
    "Use the bound edit command");
  if (options.apply === undefined) return transact(root, options);
  const guard = path.join(root, "runner.acquire");
  need(!exists(guard), "Conflict with runner acquisition");
  mkdirSync(guard, { mode: 0o700 });
  const identity = verifyPrivateDirectory(guard);
  try {
    idle(root);
    return transact(root, options, () => {
      beforePublish?.();
      need(sameNode(identity, verifyPrivateDirectory(guard)), "Conflict with runner acquisition");
    });
  } finally {
    need(sameNode(identity, verifyPrivateDirectory(guard)), "Acquisition changed");
    rmdirSync(guard);
  }
}

async function pipelineCommand(args) {
  const command = args[0]?.startsWith("--") ? "configure" : args.shift();
  const string = { type: "string" };
  const flag = { type: "boolean" };
  const { tokens, values } = parseArgs({ args, tokens: true, options: {
    "records-root": string, prompt: string, rollback: string, apply: string,
    confirm: flag, json: flag, "global-config-root": string, "host-sha256": string,
    select: { ...string, multiple: true }, revoke: flag, patch: string,
  } });
  need(tokens.every(token => token.name === "select" ||
    tokens.filter(other => other.name === token.name).length === 1), unsupported);
  const root = privateRecordsRoot(values["records-root"]);
  if (command === "configure") return configure(root, values);
  const { verifiedHost } = await import("./wave-train-runner.mjs");
  const host_sha256 = values["host-sha256"];
  const host = { ...await verifiedHost(root, host_sha256), host_sha256, global_config_root: values["global-config-root"] };
  const { apply, rollback } = values;
  if (command === "explain") return explain(root, host);
  if (command === "approve") return approve(root, host, { selections: values.select, revoke: values.revoke, apply });
  if (command === "migrate") {
    if (!apply) return migrate(root, host, apply, idle);
    const guard = path.join(root, "runner.acquire");
    mkdirSync(guard, { mode: 0o700 });
    try { return migrate(root, host, apply, idle); }
    finally { rmdirSync(guard); }
  }
  need(command === "edit" && process.stdin.isTTY && process.stderr.isTTY && values.prompt === undefined,
    "Use an interactive operator terminal for edit");
  const terminal = createInterface({ input: process.stdin, output: process.stderr });
  try {
    const prompt = await terminal.question("Describe the edit and name the intended configuration file: ");
    const patch = values.patch === undefined ? undefined : parseRecordJson(Buffer.from(values.patch));
    const request = { prompt, interactive: true, patch, rollback, apply };
    if (!apply) return patchConfig(root, host, request);
    const guard = path.join(root, "runner.acquire");
    mkdirSync(guard, { mode: 0o700 });
    try {
      idle(root);
      return patchConfig(root, host, request, () => idle(root));
    } finally { rmdirSync(guard); }
  } finally { terminal.close(); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    console.log(JSON.stringify(await pipelineCommand(process.argv.slice(2))));
  } catch (error) {
    console.error(JSON.stringify({ patch: null, reason: error.message }));
    process.exitCode = 1;
  }
}
