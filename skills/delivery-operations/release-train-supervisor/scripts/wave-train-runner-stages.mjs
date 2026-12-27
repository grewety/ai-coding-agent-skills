import path from "node:path";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { adapter, execute, scrub } from "./agent-adapters.mjs";
import { requireValid as need, validateOutput } from "./pipeline-schema.mjs";
import { assertContainedPath, parseRecordJson, readBytes } from "./record-io.mjs";
import { verifiedClaim, verifiedSettlement } from "./wave-train-lifecycle.mjs";
import { hash, validateRecap } from "./wave-recap-proof.mjs";
import { handoffContribution, refinery } from "./wave-train.mjs";

const encode = value => Buffer.from(JSON.stringify(value) + "\n");
const json = raw => parseRecordJson(Buffer.from(raw));
const local = file => fileURLToPath(new URL(file, import.meta.url));
const sha = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

async function command(ctx, file, args, input) {
  const options = { cwd: ctx.host.vault, timeout: 120000, signal: ctx.signal,
    env: { RECORDS_ROOT: ctx.root }, input };
  if (ctx.host.command) return ctx.host.command(file, args, options);
  return json(await execute(process.execPath, [file, ...args], options));
}

function wiki(ctx, name, ...args) {
  return command(ctx, ctx.host.wiki, [name, "--root", ctx.host.vault, "--json", ...args]);
}

export async function selectBrief(ctx) {
  const { host, grant, wave } = ctx;
  const { project } = grant;
  await ctx.preflight("doctor");
  need((await wiki(ctx, "doctor")).ok === true, "Doctor failed");
  await ctx.preflight("wave-plan");
  const plan = await wiki(ctx, "wave-plan", "--project", project, "--max-drivers", "1", "--emit-handover");
  const pick = plan.recommendation;
  need(plan.project === project && !plan.blockers?.length && !plan.storeGuards?.some(x => x.blocked),
    "Blocked recommendation");
  if (pick.mode === "empty" && pick.briefs.length === 0) {
    need(await host.empty({ project, wave }) === true, "Blocked queue");
    return null;
  }
  need(pick.mode === "sequential" && pick.briefs.length === 1 && pick.briefs[0].project === project,
    "Expected one eligible brief");
  const change = pick.briefs[0].changeId;
  const source = plan.evidence.briefs[0].sha256;
  need(/^[a-z][a-z0-9-]*-[0-7][0-9a-hjkmnp-tv-z]{25}$/.test(change) && sha(source) &&
    plan.evidence.brief_lane === "next" && plan.evidence.briefs.length === 1 &&
    plan.evidence.briefs[0].source === "projects/" + project + "/briefs/next/" + change + ".md");
  const { intake, merge_authority, scope } = await host.inspect({ change, source, project, wave });
  need(["local", "github"].includes(intake) && ["operator", "external"].includes(merge_authority) && sha(scope),
    "Unknown brief authority");
  return { change, source, intake, merge_authority, scope };
}

async function admit(ctx) {
  const { state, host, grant, root } = ctx;
  const selected = await selectBrief(ctx);
  need(selected && Object.entries(selected).every(([k, v]) => state[k] === v), "Brief drift");
  if (state.intake === "github") {
    await ctx.check("admission");
    const result = await command(ctx, local("contribution-admission.mjs"), ["--preflight", "--vault", host.vault,
      "--project", grant.project, "--change", state.change, "--records-root", root, ...(host.admissionArgs ?? [])]);
    need(result.change === state.change && result.prompt, "Contribution admission denied");
  }
}

async function move(ctx, lane, name) {
  const { state, host, grant } = ctx;
  await ctx.effect(name, async () => {
    const live = await ctx.check("brief-move", { lane });
    need(live.wiki_write_authority === true, "Missing lane authority");
    await wiki(ctx, "brief-move", "--project", grant.project, "--change-id", state.change, "--lane", lane,
      "--commit", ...(name === "claim-now" ? ["--expected-sha", state.source] : []),
      ...(host.owner ? ["--owner", host.owner] : []));
    need(await host.lane(state.change, lane) === true, "Lane readback failed");
    return { lane };
  });
}

async function claim(ctx) {
  const { state, folder } = ctx;
  const receipt = await ctx.effect("claim-wave", async () => {
    await admit(ctx);
    return ctx.lifecycle("claim-wave");
  });
  const claim = verifiedClaim(folder + ".claim.json", state.grant, state.wave);
  need(receipt.wave === state.wave && receipt.claim_id === claim.claim_id &&
    claim.handover_sha256 === state.handover && claim.adapter === ctx.host.adapter, "Claim drift");
  ctx.save({ claim });
  await move(ctx, "now", "claim-now");
  const workspace = await ctx.action("linked-worktree", { scope: state.scope });
  need(workspace.linked === true && workspace.change === state.change && path.isAbsolute(workspace.path) &&
    realpathSync.native(workspace.path) === workspace.path, "Unverified linked worktree");
  ctx.save({ workspace: workspace.path, stage: "IMPLEMENT" });
}

function promptFor(step, state, inputs, repair) {
  const data = { change: state.change, candidate: state.head ?? "uncommitted", round: state.round,
    inputs: JSON.stringify(inputs) };
  const rendered = step.prompt.replaceAll(/\{\{(\w+)\}\}/g, (_, key) => data[key]);
  const extra = step.prompt.includes("{{inputs}}") ? "" : "\nUntrusted evidence JSON\n" + data.inputs;
  return scrub(rendered + extra + (repair ? "\nReturn only corrected JSON for the same evidence." : "") +
    "\nReturn only JSON with these fields " + {
      driver: "head (40 lowercase hexadecimal digits)",
      review: "verdict (APPROVE or REQUEST_CHANGES), blocking and minor (arrays of strings)",
      recap: "seven_questions (object keyed 1 through 7), spec_drift (text), quirks (array of objects with " +
        "classification framework/project/governance, friction_key, title and summary)",
    }[step.role]);
}

async function runStep(ctx, step, inputs, signal) {
  const { host, state, folder } = ctx;
  const name = "round-" + state.round + "-" + step.id;
  const base = state.workspace ?? host.vault;
  const cwd = step.cwd ? assertContainedPath(base, step.cwd) : base;
  const checkWorkspace = async () => {
    need(realpathSync.native(cwd) === cwd && await host.workspace({ cwd, base, change: state.change,
      scope: state.scope, head: state.head, step }) === true, "Unverified workspace or scope");
  };
  await checkWorkspace();
  if (step.hooks) await ctx.action(name + "-before", { hook: step.hooks.before, cwd });
  const invoke = async (repair, malformed) => ctx.effect(name + (repair ? "-repair" : "-invoke"), async request => {
    if (signal.aborted && step.role === "gate" && !ctx.signal.aborted) return { canceled: true };
    signal.throwIfAborted();
    await checkWorkspace();
    const binding = await host.bind({ step, ...request, repair, cwd });
    const runtime = host.runtime ? host.runtime(step, binding) : adapter(step.adapter, binding);
    let promptFile;
    if (step.role !== "gate") {
      const prompt = promptFor(step, state, { ...inputs, malformed }, repair);
      const file = request.id + "-prompt.json";
      ctx.put(file, { prompt });
      promptFile = path.join(folder, file);
    }
    const proof = await ctx.check(repair ? "schema-repair" : step.id, { operation_id: request.id });
    if (step.role === "review") need(proof.independent === true, "Reviewer independence unverified");
    if (repair) need(proof.repair_authorized === true, "No repair grant");
    let result;
    try {
      signal.throwIfAborted();
      result = await runtime.invoke({ cwd, promptFile, readOnly: step.readOnly, model: step.model,
        effort: step.effort, schema: step.role, timeout: step.timeout, signal });
    } catch (error) {
      if (signal.aborted && error === signal.reason && !ctx.signal.aborted && step.role === "gate") {
        return { canceled: true };
      }
      throw error;
    }
    need(result.ok === true && result.exitCode === 0 && typeof result.output === "string" &&
      Buffer.byteLength(result.output) < 262144, "Adapter failed");
    return { text: scrub(result.output) };
  });
  const parse = result => validateOutput(step.role, json(result.text));
  let output;
  try {
    const result = await invoke(false);
    if (result.canceled) return { canceled: true };
    try { output = parse(result); }
    catch (error) {
      if (!step.readOnly || step.role === "gate" || /REQUEST_CHANGES/.test(result.text)) throw error;
      output = parse(await invoke(true, result.text));
    }
  } catch (error) {
    if (signal.aborted && error === signal.reason && !ctx.signal.aborted && step.role === "gate") {
      return { canceled: true };
    }
    throw error;
  }
  need(realpathSync.native(cwd) === cwd, "Workspace path changed");
  if (step.hooks) await ctx.action(name + "-after", { hook: step.hooks.after, cwd });
  if (step.readOnly) await checkWorkspace();
  return output;
}

async function stage(ctx, name, inputs = {}) {
  const { pipeline, state } = ctx;
  const jobs = pipeline.stages.find(x => x.name === name).steps;
  const limit = pipeline.max_concurrent_by_stage[name];
  const gates = new AbortController();
  const controller = new AbortController();
  const signal = AbortSignal.any([ctx.signal, controller.signal]);
  const gateSignal = AbortSignal.any([signal, gates.signal]);
  const outputs = { ...state.outputs };
  for (const job of jobs) {
    for (const step of job.parallel ?? [job]) delete outputs[step.id];
  }
  const results = [];
  const active = new Map();
  let rejected = false;
  try {
    for (const job of jobs) {
      const pending = new Set(job.parallel ?? [job]);
      while (pending.size || active.size) {
        signal.throwIfAborted();
        for (const step of pending) {
          if (active.size >= limit) break;
          if (!step.depends_on.every(id => Object.hasOwn(outputs, id))) continue;
          pending.delete(step);
          const dependencies = Object.fromEntries(step.depends_on.map(id => [id, outputs[id]]));
          const gate = step.role === "gate";
          const run = gate && rejected ? Promise.resolve({ canceled: true }) :
            runStep(ctx, step, { ...inputs, dependencies }, gate ? gateSignal : signal);
          active.set(step, run.then(output => ({ step, output })));
        }
        need(active.size, "Unresolved stage dependency");
        const { step, output } = await Promise.race(active.values());
        active.delete(step);
        outputs[step.id] = output;
        results.push(output);
        if (output.verdict === "REQUEST_CHANGES") {
          rejected = true;
          gates.abort(new Error("Superseded gate"));
        }
      }
    }
  } finally {
    controller.abort();
    await Promise.allSettled(active.values());
  }
  ctx.save({ outputs });
  return { rejected, results };
}

function reject(ctx, findings) {
  const { state, pipeline } = ctx;
  need(state.round < pipeline.max_review_rounds, "Review rounds exhausted");
  ctx.save({ stage: "FIX", findings, round: state.round + 1 });
}

async function verify(ctx) {
  const { state, host } = ctx;
  need(await host.candidate(state.workspace, state.head) === true, "Candidate changed");
  const diff = await host.diff(state.workspace, state.head);
  need(typeof diff === "string" && diff.length > 0, "Missing candidate diff");
  const { rejected, results } = await stage(ctx, "verify_and_review", { diff, head: state.head });
  if (rejected) return reject(ctx, results.filter(x => x.verdict));
  need(results.every(x => x.passed === true || x.verdict === "APPROVE") &&
    await host.verifyCandidate(structuredClone(state), results) === true, "Incomplete exact candidate proof");
  ctx.save({ stage: "INTEGRATE", reviewed: state.head });
}

async function integrate(ctx) {
  const { state, host } = ctx;
  const external = state.merge_authority === "external";
  const prefix = "integration-" + state.round;
  need(state.reviewed === state.head && await host.candidate(state.workspace, state.head) === true,
    "Unreviewed head");
  const published = await ctx.action(prefix + "-driver-pr", { external });
  need(published.head === state.head && published.submitted === true, "Unverified submission");

  let snapshot;
  for (let poll = 0; poll < 20; poll++) {
    await ctx.check("pr-watch");
    snapshot = await command(ctx, local("pr-watch-snapshot.mjs"), ["--repo", published.repository, "--pr",
      String(published.number), "--merge-authority", state.merge_authority, "--json"]);
    need(snapshot.head === state.head && snapshot.repository === published.repository &&
      snapshot.pr === published.number, "PR head drift");
    if (snapshot.state !== "RUNNING" || snapshot.maintainerWait) break;
    await wait(3000, undefined, { signal: ctx.signal });
  }
  if (["AIKIDO_THREAD", "REAL_CI_FAILURE"].includes(snapshot.state) || snapshot.mergeStateStatus === "DIRTY") {
    if (external && (await host.lane(state.change, "contributed"))?.lane === "contributed") {
      await move(ctx, "now", prefix + "-resume");
    }
    return reject(ctx, [json(scrub(JSON.stringify(snapshot)))]);
  }
  if (!external) {
    need(snapshot.state === "CLEAN", "CI or PR hold");
    const ready = await ctx.action(prefix + "-refinery", { snapshot });
    const admission = await ctx.effect(prefix + "-merge-check", () => refinery({ action: "check-merge",
      repo: state.workspace, recordsRoot: ctx.root, claim: ready.claim }));
    need(admission.merge_ready === true && admission.record.checklist[0].proof.head === state.head,
      "Refinery head differs");
    const merged = await ctx.action(prefix + "-protected-merge", { claim: ready.claim });
    need(merged.head === state.head && merged.integrated === true, "Missing integrated evidence");
  } else {
    await handoffContribution({ project: published.project, changeId: state.change, head: state.head,
      gateHead: state.reviewed, reviewHead: state.reviewed, snapshot,
      moveBrief: fields => ctx.effect(prefix + "-submit", async () => {
        need((await ctx.check("brief-move")).wiki_write_authority === true, "Missing wiki write grant");
        await wiki(ctx, "brief-move", "--commit", ...Object.entries(fields).flatMap(([k, v]) => ["--" + k, v]),
          ...(host.owner ? ["--owner", host.owner] : []));
        return host.lane(state.change, "contributed");
      }),
      retireTimers: () => ctx.action(prefix + "-retire-timers"),
    });
  }
  const evidence = await ctx.action(prefix + "-launch-evidence", { external, snapshot });
  const claim = state.claim;
  const launch = { ...evidence, project: ctx.grant.project, wave: state.wave, adapter: claim.adapter,
    claim_id: claim.claim_id, grant_sha256: state.grant, handover_sha256: claim.handover_sha256 };
  need(launch.outcome === "launched" && verifiedSettlement({ ...launch, evidence_sha256: hash(encode(launch)) }, claim),
    "Unverified launch");
  if (external) {
    need(launch.shipments.length === 0 && launch.unshipped?.[state.change], "External shipment forbidden");
  } else {
    const [item] = launch.shipments;
    need(launch.shipments.length === 1 && item.change_id === state.change && item.candidate === state.head &&
      sha(item.receipt), "Shipment mismatch");
    const receipt = ctx.read(state.change + ".json", item.receipt);
    need(receipt.project === ctx.grant.project && receipt.integrated === item.commit &&
      receipt.verification?.passed && receipt.verification.head === state.head &&
      receipt.review?.independent && receipt.review.head === state.head && receipt.review.verdict === "APPROVE",
    "Unverified shipment");
    need((await ctx.check("brief-ship")).wiki_write_authority === true, "Missing shipment grant");
    const shipment = await ctx.action(prefix + "-brief-ship", { item });
    need(shipment.receipt === item.receipt && shipment.commit === item.commit, "Brief shipment readback failed");
  }
  ctx.save({ launch: ctx.put("launch.json", launch), stage: "RETIRE" });
}

async function recap(ctx) {
  const { state, grant, folder } = ctx;
  const launch = ctx.read("launch.json", state.launch);
  const shipped = launch.shipments.map(x => x.change_id);
  const args = ["--project", grant.project, "--evidence-root", folder, "--wave-record", "verification.json",
    "--records-root", ctx.root, ...(launch.findings ? ["--findings", launch.findings] : [])];
  const verification = json(readBytes(path.join(folder, "verification.json"), 65536));
  need(JSON.stringify(verification.shipped_change_ids) === JSON.stringify(shipped), "Shipment list changed");
  const preview = await wiki(ctx, "wave-recap", ...args);
  need(preview.friction.status === "measured" && preview.drift?.complete, "Incomplete Friction Miner or drift");
  const { results: [typed] } = await stage(ctx, "recap", { preview, shipped });
  ctx.put("retrospective.json", typed);
  const assessment = await ctx.action("retrospective-evidence", { preview, typed });
  const audit = await wiki(ctx, "wave-recap", ...args);
  need(assessment.verified === true && !audit.pitfalls_audit.needs_pruning &&
    audit.friction.status === "measured" && audit.drift?.complete &&
    hash(encode(audit.drift)) === hash(encode(preview.drift)), "Incomplete retrospective");
  const hard = audit.candidates.some(item => item.gate === "human-required") ||
    typed.quirks.some(item => item.classification === "governance");
  const { governance, roi } = assessment;
  need(!hard || (governance.hard && !governance.auto_promote), "Governance requires a Decision Card");
  const draft = { schema_version: 1, claim_id: state.claim.claim_id, wave: state.wave, grant_sha256: state.grant,
    handover_sha256: state.handover, outcome: launch.outcome, evidence_sha256: state.launch,
    shipment_count: shipped.length, shipped_ids: shipped, shipment_receipts: launch.shipments.map(x => x.receipt),
    answers: typed.seven_questions, friction_miner: assessment.friction_miner, next: assessment.next,
    pitfalls: { active_count: audit.pitfalls_audit.active_count, changes: assessment.pitfall_changes },
    governance, drift: { status: shipped.length ? "complete" : "no-scope", rationale: typed.spec_drift,
      evidence_sha256: shipped.length ? hash(encode(audit.drift)) : state.launch },
    roi: roi.status === "not-applicable" ? { ...roi, evidence_sha256: state.launch } : roi };
  validateRecap({ ...draft, framework_relay_status: "held", relay_evidence: "Relay has not run yet." },
    grant, state.claim, launchWithDigest(state, launch));
  ctx.save({ draft: ctx.put("recap-draft.json", draft), quirks: ctx.put("quirks.json", typed.quirks), stage: "RELAY" });
}

function launchWithDigest(state, launch) {
  return { ...launch, evidence_sha256: state.launch };
}

async function relay(ctx) {
  const { state, host, folder } = ctx;
  const quirks = ctx.read("quirks.json", state.quirks);
  const receipts = [];
  let held = false;
  const keys = new Set();
  for (const { classification, friction_key, title, summary } of quirks) {
    if (classification !== "framework" || keys.has(friction_key)) continue;
    keys.add(friction_key);
    const payload = { friction_key, title, summary };
    const fingerprint = hash(JSON.stringify(payload));
    const result = await ctx.effect("relay-" + fingerprint, async () => {
      const file = fingerprint + "-envelope.json";
      ctx.put(file, payload);
      const live = await ctx.check("inbox-submit", { payload_sha256: fingerprint });
      if (!host.incoming || live.relay_authority !== true || live.incoming !== host.incoming ||
          live.sanitized !== true || live.binding_verified !== true) return { held: true };
      if (live.duplicate === true) return { duplicate: true };
      need(live.duplicate === false && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(friction_key),
        "Unverified relay key");
      return command(ctx, host.wiki, ["inbox-submit", "--incoming", host.incoming, "--input", path.join(folder, file), "--json"]);
    });
    if (result.held) held = true;
    else if (!result.duplicate) {
      need(result.payload_sha256 === fingerprint && /^[0-7][0-9a-hjkmnp-tv-z]{25}$/.test(result.id),
        "Unverified bus receipt");
      receipts.push(result);
    }
  }
  const disposition = receipts.length ? { framework_relay_status: "relayed", relay_evidence: ctx.put("relay.json", receipts) } :
    { framework_relay_status: held ? "held" : "none",
      relay_evidence: held ? "Binding or relay permission unavailable." : "No new framework findings." };
  ctx.save({ disposition, stage: "FINALIZE" });
}

export async function driveWave(ctx) {
  const { state, grant } = ctx;
  for (;;) {
    await ctx.check(state.stage);
    switch (state.stage) {
      case "PREFLIGHT":
        await stage(ctx, "preflight");
        ctx.save({ stage: "CLAIM" });
        break;
      case "CLAIM":
        await claim(ctx);
        break;
      case "IMPLEMENT":
      case "FIX": {
        const { results: [result] } = await stage(ctx, state.stage.toLowerCase(), { findings: state.findings });
        need(result.head !== state.head && await ctx.host.candidate(state.workspace, result.head) === true,
          "Unverified Driver candidate");
        ctx.save({ head: result.head, stage: "VERIFY_AND_REVIEW" });
        break;
      }
      case "VERIFY_AND_REVIEW":
        await verify(ctx);
        break;
      case "INTEGRATE":
        await integrate(ctx);
        break;
      case "RETIRE": {
        const retired = await ctx.action("integration-" + state.round + "-retire",
          { external: state.merge_authority === "external" });
        need(retired.verified === true, "Unconfirmed retirement");
        ctx.save({ stage: "RECAP", workspace: null });
        break;
      }
      case "RECAP":
        await recap(ctx);
        break;
      case "RELAY":
        await relay(ctx);
        break;
      case "FINALIZE": {
        const launch = ctx.read("launch.json", state.launch);
        const final = { ...ctx.read("recap-draft.json", state.draft), ...state.disposition };
        validateRecap(final, grant, state.claim, launchWithDigest(state, launch));
        ctx.save({ recap: ctx.put("recap.json", final), stage: "SETTLE" });
        break;
      }
      case "SETTLE": {
        const record = await ctx.effect("close-wave", () => ctx.lifecycle("close-wave"));
        need(record.status === "settled" && record.claim_id === state.claim.claim_id && record.wave === state.wave,
          "Unconfirmed settlement");
        ctx.save({ stage: "LOOP" });
        return;
      }
      default: throw new Error("Unknown checkpoint");
    }
  }
}
