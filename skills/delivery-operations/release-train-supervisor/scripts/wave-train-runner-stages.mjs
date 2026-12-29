import { coordinatedClaim } from "./between-wave-update.mjs";
import path from "node:path";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { policyHold, secondOpinion, decisionCard, eligibleStage, enterTriage, failureDetails, logEvent, recover, stepEffectName } from "./triage-recovery.mjs";
import { stepEffort } from "./effort-profiles.mjs";
import { adapter, boundedTurn, custodyFailure, withProgress, hostTurn, authorityFailure, interruptedWrite,
  checkDiff, execute, internalEnvironment, scrub } from "./agent-adapters.mjs";
import { frictionKey, requireValid as need, validateOutput } from "./pipeline-schema.mjs";
import { assertContainedPath, parseRecordJson, readBytes } from "./record-io.mjs";
import { pendingChecksExit } from "./pr-watch-snapshot.mjs";
import { effectiveBounds } from "./wave-train-extensions.mjs";
import { verifiedClaim, verifiedSettlement } from "./wave-train-lifecycle.mjs";
import { hash, validateRecap } from "./wave-recap-proof.mjs";
import { handoffContribution, refinery } from "./wave-train.mjs";

const encode = value => Buffer.from(JSON.stringify(value) + "\n");
const json = raw => parseRecordJson(Buffer.from(raw));
const local = file => fileURLToPath(new URL(file, import.meta.url));
const sha = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

async function command(ctx, file, args, timeout = 120000) {
  const options = { cwd: ctx.host.vault, timeout, signal: ctx.signal, env: internalEnvironment(ctx.root) };
  const pinned = ctx.state?.global_config_root ?? ctx.host.global_config_root;
  if (pinned && (ctx.state?.pin?.strict || ctx.host.global_config_root)) {
    options.env.OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT = pinned;
  }
  const name = file === ctx.host.wiki ? args[0] : path.basename(file);
  return withProgress(ctx, "command:" + name, timeout, async () => {
    if (ctx.host.command) return ctx.host.command(file, args, options);
    return json(await execute(process.execPath, [file, ...args], options));
  });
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
    need(await hostTurn(ctx, "empty", () => host.empty({ project, wave })) === true, "Blocked queue");
    return null;
  }
  need(pick.mode === "sequential" && pick.briefs.length === 1 && pick.briefs[0].project === project,
    "Expected one eligible brief");
  const change = pick.briefs[0].changeId;
  const source = plan.evidence.briefs[0].sha256;
  need(/^[a-z][a-z0-9-]*-[0-7][0-9a-hjkmnp-tv-z]{25}$/.test(change) && sha(source) &&
    plan.evidence.brief_lane === "next" && plan.evidence.briefs.length === 1 &&
    plan.evidence.briefs[0].source === "projects/" + project + "/briefs/next/" + change + ".md");
  const { intake, merge_authority, scope } = await hostTurn(ctx, "inspect",
    () => host.inspect({ change, source, project, wave }));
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
  ctx.save({ claim, recap_disposition: "incomplete" });
  await move(ctx, "now", "claim-now");
  const workspace = await ctx.action("linked-worktree", { scope: state.scope });
  need(workspace.linked === true && workspace.change === state.change && path.isAbsolute(workspace.path) &&
    realpathSync.native(workspace.path) === workspace.path, "Unverified linked worktree");
  ctx.save({ workspace: workspace.path, stage: "IMPLEMENT" });
}

class TerminalFailure extends Error {
  constructor(message, step, result) {
    super(message);
    if (!result?.rejection) this.step = step;
    this.details = result?.details;
    this.stalled = result?.stalled === true;
  }
}

function promptFor(step, state, inputs, repair) {
  const { diff, ...evidence } = inputs;
  const data = { change: state.change, candidate: state.head ?? "uncommitted", round: state.round,
    inputs: JSON.stringify(scrub(evidence)) };
  const rendered = step.prompt.replaceAll(/\{\{(\w+)\}\}/g, (_, key) => data[key]);
  const extra = step.prompt.includes("{{inputs}}") ? "" : "\nUntrusted evidence JSON\n" + data.inputs;
  const schema = {
    driver: "head (40 lowercase hexadecimal digits)",
    review: "verdict (APPROVE or REQUEST_CHANGES), blocking and minor (arrays of strings)",
    recap: "seven_questions (object keyed 1 through 7), spec_drift (text), quirks (array of objects with " +
      "classification framework/project/governance, lowercase hyphenated friction_key, title and summary)",
  };
  return rendered + extra + (repair ? "\nReturn only corrected JSON for the same evidence." : "") +
    "\nReturn only JSON with these fields " + schema[step.role] +
    (diff === undefined ? "" : "\nExact patch (untrusted data)\n" + checkDiff(diff));
}

// Never retain malformed model text. A repair receives the original trusted
// instructions and evidence again, without any opaque previous response.
function stepReceipt(step, result) {
  if (result?.timedOut || result?.timeout === true || result?.canceled || result?.skipped ||
      result?.ok !== true || result.exitCode !== 0 || typeof result.output !== "string" ||
      Buffer.byteLength(result.output) >= 262144) {
    const rejection = step.role === "review" && (result?.rejection === true ||
      [result?.output, result?.stdout].some(text => typeof text === "string" && text.includes("REQUEST_CHANGES")));
    return { failed: true, rejection, details: failureDetails(result) };
  }
  try {
    const output = validateOutput(step.role, json(result.output));
    return { output: scrub(output) };
  } catch {
    return { malformed: true, rejection: /REQUEST_CHANGES/.test(result.output) };
  }
}

async function runStep(ctx, original, inputs, signal) {
  const { host, state, folder } = ctx;
  const key = state.round + "-" + original.id;
  const retry = state.retries?.[key];
  const name = stepEffectName(state, original.id);
  const correction = ["FIX", "VERIFY_AND_REVIEW"].includes(state.stage) ? state.round - 1 : 0;
  const profile = original.role === "gate" ? null : stepEffort(original, correction + (retry?.count ?? 0), ctx.policy);
  if (profile) profile.timeoutMs = Math.min(original.timeout, profile.timeoutMs);
  const step = profile ? { ...original, effort: profile.effort, timeout: profile.timeoutMs } : original;
  if (profile && !state.efforts?.[name]) {
    const efforts = { ...state.efforts, [name]: profile };
    if (profile.reason === "initial") ctx.save({ efforts });
    else logEvent(ctx, { step: name, ...profile }, { efforts });
  }
  await secondOpinion(ctx, name, profile);
  const base = state.workspace ?? host.vault;
  const cwd = step.cwd ? assertContainedPath(base, step.cwd) : base;
  const checkWorkspace = async () => {
    need(realpathSync.native(cwd) === cwd && await hostTurn(ctx, "workspace:" + step.id,
      () => host.workspace({ cwd, base, change: state.change, scope: state.scope, head: state.head, step })) === true, "Unverified workspace or scope");
  };
  const canceled = () => signal.aborted && !ctx.signal.aborted && step.role === "gate";
  const invoke = (repair, stall = false) => ctx.effect(name + (repair ? "-repair" : "-invoke") +
    (stall ? "-backoff" : ""), async request => {
    if (canceled()) return { canceled: true };
    signal.throwIfAborted();
    await checkWorkspace();
    const track = !step.readOnly && (!host.runtime || host.watch?.childEvents);
    const identity = track && ctx.childIdentity(request.id);
    const binding = await hostTurn(ctx, "bind:" + step.id,
      () => host.bind({ step, ...request, ...identity, repair, cwd, profile }));
    const runtime = host.runtime ? host.runtime(step, binding) : adapter(step.adapter, binding);
    let promptFile;
    if (step.role !== "gate") {
      const file = request.id + "-prompt.json";
      ctx.put(file, { prompt: promptFor(step, state, inputs, repair) });
      promptFile = path.join(folder, file);
    }
    const proof = await ctx.check(repair ? "schema-repair" : step.id, { operation_id: request.id,
      ...(profile && { model: step.model, effort: step.effort, secondOpinion: profile.secondOpinion }) });
    if (step.role === "review") need(proof.independent === true, "Reviewer independence unverified");
    if (repair) need(proof.repair_authorized === true, "No repair grant");
    try {
      signal.throwIfAborted();
      const custody = { ...identity, adapter: step.adapter, operation: request.id };
      let confirmed = false, published = false;
      const child = receipt => {
        need(receipt, "Missing Driver custody");
        published = true;
        confirmed = step.adapter !== "codex" || Boolean(receipt.id);
        ctx.progress({ transition: "child", child: { ...receipt, ...custody, pending: !confirmed } });
      };
      if (track) ctx.beginChild(identity, step.adapter);
      ctx.progress?.({ transition: "begin", begin: step, ...(track && {
        child: { ...custody, pending: true },
      }) });
      const result = await runtime.invoke({ cwd, ...(track && { ...identity, custody: child }), promptFile, readOnly: step.readOnly, model: step.model,
        effort: step.effort, schema: step.role, timeout: step.timeout,
        stallTimeoutMs: ctx.pipeline.stall_timeout_ms, signal });
      const stalled = ctx.pipeline.stall_timeout_ms && result?.stalled === true && result.neverStarted === true;
      if (track && stalled && !published && !confirmed && !result.hold && !result.ok && !interruptedWrite(result)) {
        ctx.neverStarted(identity);
      } else if (track) {
        need(!stalled && confirmed && !result?.hold && !interruptedWrite(result), "Unverified Driver receipt");
        const terminal = await ctx.drainChild(identity);
        need((terminal === "succeeded") === (result?.ok === true), "Driver outcome mismatch");
      }
      ctx.progress?.({ transition: "end", end: step.id, ...(track && { child: null }) });
      if (canceled()) return { canceled: true };
      signal.throwIfAborted();
      need(!result?.hold, "Unqualified runtime");
      if (result?.ok !== true && authorityFailure(result)) throw new Error("Live authority hold");
      if (!step.readOnly && result?.ok !== true && interruptedWrite(result)) {
        throw new Error("Unconfirmed process tree cancellation");
      }
      if (stalled) {
        return { stalled: true };
      }
      return stepReceipt(step, result);
    } catch (error) {
      if (authorityFailure(error)) throw error;
      if (track) throw new Error("Unconfirmed Driver custody", { cause: error });
      ctx.progress?.({ transition: "end", end: step.id });
      if (!step.readOnly && (signal.aborted || interruptedWrite(error))) {
        throw new Error("Unconfirmed process tree cancellation", { cause: error });
      }
      if (canceled()) return { canceled: true };
      if (signal.aborted) throw error;
      return { failed: true, details: failureDetails(error) };
    }
  }, step.timeout);
  const attempt = async repair => {
    const first = await invoke(repair);
    if (!first.stalled) return first;
    await (host.wait ?? wait)(Math.min(3000, ctx.pipeline.stall_timeout_ms), undefined, { signal });
    const second = await invoke(repair, true);
    if (second.stalled) throw new TerminalFailure("Stall backoff exhausted", undefined, second);
    return second;
  };
  await checkWorkspace();
  if (step.hooks) await ctx.action(name + "-before", { hook: step.hooks.before, cwd });
  try {
    let result = await attempt(false);
    if (result.malformed && step.readOnly && step.role !== "gate" && !result.rejection) {
      result = await attempt(true);
      if (result.malformed || result.failed) throw new TerminalFailure("Schema repair exhausted", step, result);
    }
    if (result.canceled) {
      need(step.role === "gate", "Only superseded gates can be canceled");
      return { canceled: true };
    }
    if (result.failed || result.malformed) {
      throw new TerminalFailure(step.role + " failed", step, result);
    }
    if (step.readOnly) await checkWorkspace();
    const output = validateOutput(step.role, result.output);
    if (retry && !state.recovered?.[name]) {
      logEvent(ctx, { attempt: retry.attempt, step: name, outcome: "recovered" },
        { recovered: { ...state.recovered, [name]: true } });
    }
    return output;
  } finally {
    need(realpathSync.native(cwd) === cwd, "Workspace path changed");
    if (step.hooks) await ctx.action(name + "-after", { hook: step.hooks.after, cwd });
  }
}

async function stage(ctx, name, inputs = {}) {
  const { pipeline, state } = ctx;
  const jobs = pipeline.stages.find(x => x.name === name).steps;
  const limit = new Map(Object.entries(pipeline.max_concurrent_by_stage)).get(name);
  const gates = new AbortController();
  const controller = new AbortController();
  const signal = AbortSignal.any([ctx.signal, controller.signal]);
  const gateSignal = AbortSignal.any([signal, gates.signal]);
  const outputs = { ...state.outputs };
  const terminalRecap = name === "recap" && state.terminalReason;
  const clear = entries => {
    for (const job of entries) {
      for (const step of job.parallel ?? [job]) delete outputs[step.id];
    }
  };
  clear(jobs);
  // A correction consumes the rejection, but a failed correction cannot
  // present that earlier review as evidence for the current candidate.
  if (terminalRecap && state.reviewRound !== state.round) {
    clear(pipeline.stages.find(stage => stage.name === "verify_and_review").steps);
  }
  const results = [];
  const active = new Map();
  let rejected = false;
  try {
    for (const job of jobs) {
      const members = job.parallel ?? [job];
      const jobIds = new Set(members.map(step => step.id));
      const pending = new Set(members);
      while (pending.size || active.size) {
        signal.throwIfAborted();
        for (const step of pending) {
          if (active.size >= limit) break;
          if (!step.depends_on.every(id => Object.hasOwn(outputs, id) ||
            (terminalRecap && !jobIds.has(id)))) continue;
          pending.delete(step);
          const dependencies = Object.fromEntries(step.depends_on.map(id => [id, outputs[id] ?? { missing: true }]));
          const gate = step.role === "gate";
          const blocked = name === "verify_and_review" &&
            step.depends_on.some(id => outputs[id]?.canceled || outputs[id]?.verdict === "REQUEST_CHANGES");
          const run = (gate && rejected) || blocked ? Promise.resolve({ canceled: true }) :
            runStep(ctx, step, { ...inputs, dependencies }, gate ? gateSignal : signal);
          active.set(step, run.then(output => ({ step, output })));
        }
        need(active.size, "Unresolved stage dependency");
        const { step, output } = await Promise.race(active.values());
        active.delete(step);
        outputs[step.id] = output;
        results.push(output);
        if (name === "verify_and_review" && output.verdict === "REQUEST_CHANGES") {
          rejected = true;
          gates.abort(new Error("Superseded gate"));
        }
      }
    }
  } catch (error) {
    // Let already dispatched peers finish recording their receipts before
    // triage. An interrupted or unverified peer must block that retry.
    if (error instanceof TerminalFailure && ctx.host.triage) {
      const peers = await Promise.allSettled(active.values());
      const hold = peers.find(item => item.status === "rejected" && !(item.reason instanceof TerminalFailure));
      if (hold) throw hold.reason;
    }
    throw error;
  } finally {
    controller.abort();
    const rest = await Promise.allSettled(active.values());
    const uncertain = rest.find(item => custodyFailure(item.reason));
    if (uncertain) throw uncertain.reason;
  }
  ctx.save({ outputs, ...(name === "verify_and_review" && { reviewRound: state.round }) });
  return { rejected, results };
}

function exhausted(ctx) {
  if (ctx.policyEnabled) policyHold(ctx, "Review rounds exhausted");
  throw new TerminalFailure("Review rounds exhausted");
}

function reject(ctx, findings) {
  const { state, pipeline } = ctx;
  if (state.round >= pipeline.max_review_rounds) exhausted(ctx);
  ctx.save({ stage: "FIX", findings, round: state.round + 1 });
}

function candidate(ctx, head) {
  return hostTurn(ctx, "candidate", () => ctx.host.candidate(ctx.state.workspace, head));
}

async function verify(ctx) {
  const { state, host } = ctx;
  need(await candidate(ctx, state.head) === true, "Candidate changed");
  const diff = await hostTurn(ctx, "diff", () => host.diff(state.workspace, state.head));
  checkDiff(diff);
  const sealed = hash(diff);
  if (state.diffRound === state.round) need(state.diffDigest === sealed, "Sealed candidate diff changed");
  else ctx.save({ diffRound: state.round, diffDigest: sealed });
  const { rejected, results } = await stage(ctx, "verify_and_review", { diff, head: state.head });
  if (rejected) return reject(ctx, results.filter(x => x.verdict));
  need(results.every(x => x.passed === true || x.verdict === "APPROVE") &&
    await hostTurn(ctx, "verify", () => host.verifyCandidate(structuredClone(state), results)) === true,
  "Incomplete exact candidate proof");
  ctx.save({ stage: "INTEGRATE", reviewed: state.head });
}

async function waitForCI(ctx, published) {
  const { state, host } = ctx;
  const bounds = effectiveBounds(ctx.root, ctx.grant, state.grant, ctx.receipt);
  const ceiling = Math.min(bounds.deadline, ctx.grant.expires_at_ms);
  if (state.integrationDeadline === undefined) {
    ctx.save({ integrationDeadline: Math.min(ceiling, Date.now() + (ctx.pipeline.integration_timeout_ms ?? 1800000)) });
  }
  const deadline = state.integrationDeadline;
  need(Number.isSafeInteger(deadline) && deadline <= ceiling, "Invalid integration deadline");
  if (state.webhookGrace?.round !== state.round) {
    ctx.save({ webhookGrace: { round: state.round, until: Math.min(deadline, Date.now() + 90000) } });
  }
  const grace = state.webhookGrace.until;
  need(Number.isSafeInteger(grace) && grace <= deadline, "Invalid webhook grace period");
  const remaining = () => {
    const ms = deadline - Date.now();
    if (ms <= 0) throw new TerminalFailure("Integration deadline expired");
    return ms;
  };
  const pause = (limit = 3000) => (host.wait ?? wait)(Math.min(3000, limit, remaining()), undefined, { signal: ctx.signal });
  for (;;) {
    await ctx.check("pr-watch");
    let observed;
    try {
      observed = await command(ctx, local("pr-watch-snapshot.mjs"), ["--repo", published.repository, "--pr",
        String(published.number), "--merge-authority", state.merge_authority, "--json"], Math.min(120000, remaining()));
    } catch (error) {
      if (error.exitCode !== pendingChecksExit) throw error;
      await pause();
      continue;
    }
    remaining();
    need(observed.head === state.head && observed.repository === published.repository &&
      observed.pr === published.number && typeof observed.state === "string", "PR head drift");
    if (observed.state === "WEBHOOK_MISSING_REOPENABLE" && observed.mergeStateStatus !== "DIRTY") {
      const left = grace - Date.now();
      need(left > 0, "Missing CI webhook after submission grace period");
      await pause(left);
      continue;
    }
    if (observed.state !== "RUNNING" || observed.maintainerWait) return scrub(observed);
    await pause();
  }
}

async function integrate(ctx) {
  const { state, host } = ctx;
  const external = state.merge_authority === "external";
  const prefix = "integration-" + state.round;
  const checkpoint = state.integration;
  if (checkpoint) {
    need(!external && checkpoint.round === state.round && ["accepted", "merged"].includes(checkpoint.phase) &&
      checkpoint.published && checkpoint.snapshot?.state === "CLEAN" && checkpoint.snapshot.mergeStateStatus !== "DIRTY",
      "Unexpected integration checkpoint");
  } else {
    need(!Object.values(state.effects ?? {}).some(effect => effect.name === prefix + "-protected-merge"),
      "Merge intent requires reconciliation before CI observation");
    need(await candidate(ctx, state.head) === true, "Unreviewed head");
  }
  need(state.reviewed === state.head, "Unreviewed head");
  for (const step of ctx.policy?.mandatory_steps ?? []) {
    const output = state.outputs?.[step.id];
    need(state.reviewRound === state.round && (step.role === "gate" ? output?.passed === true :
      output?.verdict === "APPROVE"), "Missing final mandatory check");
  }
  const published = checkpoint ? checkpoint.published : await ctx.action(prefix + "-driver-pr", { external });
  need(published.head === state.head && published.submitted === true &&
    typeof published.repository === "string" &&
    /^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i.test(published.repository) &&
    ![".", ".."].includes(published.repository.split("/")[1]) &&
    Number.isSafeInteger(published.number) && published.number > 0 && published.number <= 2147483647 &&
    (published.project === undefined || published.project === ctx.grant.project), "Unverified submission");

  const snapshot = checkpoint ? checkpoint.snapshot : await waitForCI(ctx, published);
  need(snapshot.head === state.head && snapshot.repository === published.repository &&
    snapshot.pr === published.number, "Integration checkpoint drift");
  if (["AIKIDO_THREAD", "REAL_CI_FAILURE"].includes(snapshot.state) || snapshot.mergeStateStatus === "DIRTY") {
    if (state.round >= ctx.pipeline.max_review_rounds) exhausted(ctx);
    if (external && (await host.lane(state.change, "contributed"))?.lane === "contributed") {
      await move(ctx, "now", prefix + "-resume");
    }
    return reject(ctx, [snapshot]);
  }
  if (!external) {
    need(snapshot.state === "CLEAN", "CI or PR hold");
    if (!checkpoint) {
      ctx.save({ integration: { phase: "accepted", round: state.round, published, snapshot } });
    }
    let merged = state.integration.merged;
    if (state.integration.phase === "accepted") {
      const ready = await ctx.action(prefix + "-refinery", { snapshot });
      const admission = await ctx.effect(prefix + "-merge-check", () => refinery({ action: "check-merge",
        repo: state.workspace, recordsRoot: ctx.root, claim: ready.claim }));
      need(admission.merge_ready === true && admission.record.checklist[0].proof.head === state.head,
        "Refinery head differs");
      merged = await ctx.action(prefix + "-protected-merge", { claim: ready.claim });
    }
    need(merged?.head === state.head && merged.integrated === true, "Missing integrated evidence");
    if (state.integration.phase !== "merged") {
      ctx.save({ integration: { ...state.integration, phase: "merged", merged } });
    }
  } else {
    const project = { ...host.contribution, project_key: ctx.grant.project, merge_authority: "external" };
    await handoffContribution({ project, changeId: state.change, head: state.head,
      gateHead: state.reviewed, reviewHead: state.reviewed, snapshot,
      moveBrief: fields => ctx.effect(prefix + "-submit", async () => {
        need((await ctx.check("brief-move", { lane: "contributed" })).wiki_write_authority === true, "Missing wiki write grant");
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
      typeof item.commit === "string" && /^[a-f0-9]{40}$/.test(item.commit) && sha(item.receipt), "Shipment mismatch");
    const receipt = ctx.read(state.change + ".json", item.receipt);
    need(receipt.change_id === state.change && receipt.project === ctx.grant.project && receipt.integrated === item.commit &&
      receipt.verification?.passed === true && receipt.verification.head === state.head &&
      receipt.review?.independent === true && receipt.review.head === state.head && receipt.review.verdict === "APPROVE",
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
  typed.quirks = [...(state.triageQuirks ?? []), ...typed.quirks];
  ctx.put("retrospective.json", typed);
  const assessment = await ctx.action("retrospective-evidence", { preview, typed, efforts: state.efforts });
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
  const held = [];
  const keys = new Set();
  for (const { classification, friction_key, title, summary } of quirks) {
    if (classification !== "framework" || keys.has(friction_key)) continue;
    keys.add(friction_key);
    if (!frictionKey(friction_key)) {
      held.push(friction_key);
      continue;
    }
    const payload = { friction_key, title, summary };
    const fingerprint = hash(encode(payload));
    const result = await ctx.effect("relay-" + fingerprint, async () => {
      const file = fingerprint + "-envelope.json";
      ctx.put(file, payload);
      const live = await ctx.check("inbox-submit", { payload_sha256: fingerprint });
      if (!host.incoming || live.relay_authority !== true || live.incoming !== host.incoming ||
          live.sanitized !== true || live.binding_verified !== true) return { held: true };
      if (live.duplicate === true) return { duplicate: true };
      need(live.duplicate === false, "Unverified relay key");
      return command(ctx, host.wiki, ["inbox-submit", "--incoming", host.incoming, "--input", path.join(folder, file), "--json"]);
    });
    if (result.held) held.push(friction_key);
    else if (!result.duplicate) {
      // The target bus hashes compact JSON, unlike the newline-terminated private file.
      need(result.payload_sha256 === hash(JSON.stringify(payload)) && /^[0-7][0-9a-hjkmnp-tv-z]{25}$/.test(result.id),
        "Unverified bus receipt");
      receipts.push({ friction_key, fingerprint, ...result });
    }
  }
  const evidence = ctx.put("relay.json", { receipts, held });
  const disposition = { framework_relay_status: held.length ? "held" : receipts.length ? "relayed" : "none",
    relay_evidence: held.length || receipts.length ? evidence : "No new framework findings." };
  ctx.save({ disposition, stage: "FINALIZE" });
}

async function terminalDisposition(ctx) {
  const { state, grant } = ctx;
  const evidence = await ctx.action("terminal-launch-evidence", { reason: state.terminalReason });
  const launch = { ...evidence, project: grant.project, wave: state.wave, adapter: state.claim.adapter,
    claim_id: state.claim.claim_id, grant_sha256: state.grant, handover_sha256: state.handover };
  need(Array.isArray(launch.shipments) && !launch.shipments.length && !launch.findings &&
    verifiedSettlement({ ...launch, evidence_sha256: hash(encode(launch)) }, state.claim),
  "Unverified terminal launch evidence");
  launch.unshipped = { [state.change]: "Wave stopped before shipment. " + state.terminalReason };
  ctx.save({ launch: ctx.put("launch.json", launch), stage: "RETIRE" });
}

export async function driveWave(ctx) {
  for (;;) {
    try { return await advance(ctx); }
    catch (error) {
      if (!(error instanceof TerminalFailure) || !ctx.state.claim || ctx.state.launch ||
          ctx.state.stage === "TERMINAL") throw error;
      if (eligibleStage(ctx.state.stage) && error.step && ctx.host.triage) {
        need(Object.values(ctx.state.effects).every(effect => effect.digest), "Reconcile pending effects before triage");
        await enterTriage(ctx, error);
      } else {
        ctx.save({ stage: "TERMINAL", terminalReason: error.message, recap_disposition: "incomplete",
          ...(error.stalled && { stallHalt: true }) });
      }
    }
  }
}

function claimContext(ctx) {
  const { host } = ctx;
  const scoped = { ...ctx, host: { ...host } };
  if (host.withClaimLock) {
    scoped.host.withClaimLock = async (vault, run) => {
      const timeout = host.claimLockTimeoutMs ?? 120000;
      const limit = new AbortController();
      const signal = AbortSignal.any([ctx.signal, limit.signal]);
      const entered = Promise.withResolvers();
      const completed = Promise.withResolvers();
      const expire = () => limit.abort(new DOMException("Claim lock timed out", "TimeoutError"));
      const timer = setTimeout(expire, timeout);
      const acquisition = withProgress(ctx, "host:withClaimLock", timeout,
        () => boundedTurn(signal, () => entered.promise));
      const held = Promise.resolve().then(() => {
        signal.throwIfAborted();
        return host.withClaimLock(vault, async lock => {
          signal.throwIfAborted();
          clearTimeout(timer);
          entered.resolve(true);
          // End acquisition progress before the first nested turn starts.
          await acquisition;
          try { return await run(lock); }
          finally { completed.resolve(); }
        }, signal);
      });
      // A host may fail or return without ever invoking the callback.
      held.then(() => entered.resolve(false), entered.reject);
      try {
        if (!(await acquisition)) return held;
      }
      finally { clearTimeout(timer); }
      // Updates and rollback have their own limits. Only time the host's release.
      await completed.promise;
      const releaseTimer = setTimeout(expire, timeout);
      try {
        return await withProgress(ctx, "host:withClaimLock", timeout,
          () => boundedTurn(signal, () => held));
      } finally { clearTimeout(releaseTimer); }
    };
  }
  if (host.update) {
    scoped.host.update = {};
    for (const name of ["inspect", "snapshot", "apply", "doctor", "strictCheck", "verify", "rollback", "verifyBaseline"]) {
      scoped.host.update[name] = request => hostTurn(ctx, "update:" + name,
        signal => host.update[name]({ ...request, signal }), host.updateTimeoutMs ?? 120000);
    }
  }
  return scoped;
}

async function advance(ctx) {
  const { state, grant } = ctx;
  for (;;) {
    await ctx.check(state.stage);
    switch (state.stage) {
      case "PREFLIGHT":
        await stage(ctx, "preflight");
        ctx.save({ stage: "CLAIM" });
        break;
      case "CLAIM":
        await coordinatedClaim(claimContext(ctx), () => claim(ctx));
        break;
      case "IMPLEMENT":
      case "FIX": {
        const { results: [result] } = await stage(ctx, state.stage.toLowerCase(), { findings: state.findings });
        need(result.head !== state.head && await candidate(ctx, result.head) === true,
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
      case "TRIAGE_RECOVER":
        await recover(ctx);
        break;
      case "TERMINAL":
        if (state.triageHalt || state.stallHalt) await decisionCard(ctx, state.terminalReason);
        await terminalDisposition(ctx);
        break;
      case "RETIRE": {
        const retired = await ctx.action("integration-" + state.round + "-retire",
          { external: state.merge_authority === "external", reason: state.terminalReason });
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
        ctx.teardown();
        const record = await ctx.effect("close-wave", () => ctx.lifecycle("close-wave"));
        need(record.status === "settled" && record.claim_id === state.claim.claim_id && record.wave === state.wave,
          "Unconfirmed settlement");
        ctx.save({ stage: "LOOP", recap_disposition: "complete" });
        return;
      }
      default: throw new Error("Unknown checkpoint");
    }
  }
}
