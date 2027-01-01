import { conditionalReview, checkCharterBinding } from "./operator-recovery.mjs";
import { lstatSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { readBounded, separate, sha256, stableJson } from "./evidence-retention.mjs";
import { need, observed, privateRecords, same, sealedObservation, text } from "./operator-records.mjs";
import { planningLayout } from "./planning-inventory.mjs";
import { chargedTokens, reviewAuthority, reviewBudget, reviewLedgerAnchor, reviewLedgerIdentity, reviewPacketCount, reviewProofMatches, reviewTokenReservation } from "./low-touch-policy.mjs";
import { ancestor, commit, integratedPolicyContext, planningWorktree } from "./change-guard.mjs";
import { git } from "./git-environment.mjs";
import { privatePath } from "./agent-configuration.mjs";
import { withinScope } from "./delivery-control.mjs";

function grantMatches(grant, context, workspace) {
  return observed(grant) && grant.change === context.change && grant.policyRevision === context.parent &&
    grant.workspace === workspace && grant.write === true && grant.validate === true &&
    Number.isFinite(grant.minutes) && grant.minutes > 0 && Number.isFinite(grant.minutesUsed) &&
    grant.minutesUsed >= 0 && grant.minutesUsed < grant.minutes && Number.isSafeInteger(grant.corrections) &&
    grant.corrections >= 0 && grant.corrections <= 3 && text(grant.stop) && grant.stopReached === false;
}

export function proposalInput(input, parent) {
  const request = input.proposal;
  need(observed(request) && ["short-proposal", "goal-draft"].includes(request.kind) &&
    [request.goal, request.note].filter(text).length === 1, "Expected one authorized inline goal or readable note");
  const goal = request.note ? new TextDecoder("utf-8", { fatal: true }).decode(readBounded(request.note, 128 * 1024)).trim() : request.goal.trim();
  need(text(goal), "Proposal goal is empty");
  return { goal, policyRevision: parent.parent, proposeToFreeze: parent.proposeToFreeze,
    draftOnly: request.draftOnly === true || input.restrictions?.noCommits === true,
    reviewRequested: request.kind === "goal-draft" || request.review === true };
}

const fingerprint = value => sha256(stableJson(value) + "\n");

function qualifiedAmendment(input, context, workspace) {
  const root = privateRecords(input.briefRecords ?? input.amendmentRecords, [input.repo, workspace]);
  need(path.dirname(input.amendment.file) === root && path.dirname(input.charter.reviewEvidence.expect) === root && privatePath(input.amendment.file) &&
    lstatSync(input.amendment.file).nlink === 1, "Missing independent amendment custody");
  const admission = sealedObservation(input.amendment);
  const { decision, originalGrant } = admission;
  const { parent, target } = decision;
  const policy = integratedPolicyContext(workspace, parent, target);
  commit(workspace, originalGrant.policyRevision);
  ancestor(workspace, originalGrant.policyRevision, parent);
  const scripts = path.dirname(input.charter.verifier);
  const packageFiles = ["orchestration-core", "review-schemas", "review-inputs", "review-candidate"];
  const packageDigest = fingerprint(packageFiles.map(name => sha256(readBounded(path.join(scripts, name + ".mjs"), 1024 * 1024))));
  const markers = policy.contractMarkers.filter(line => line.startsWith("<!-- openspec-charter-amendment:"));
  const limits = policy.lowTouch;
  need(limits?.phases.includes("planning") && admission.usage.limit <= limits.maxReviews &&
    policy.directReviewer && policy.proofLevel === context.proofLevel &&
    same(markers, ["<!-- openspec-charter-amendment: v1 " + packageDigest + " -->"]),
    "Unintegrated charter amendment package");
  return admission;
}

async function amendmentEvidence(input, context, workspace, retained, proof, reviewer, revision, admission) {
  const { request, expect } = await reviewer.loadDirectInputs(proof.request, proof.expect);
  const { decision, originalGrant, planningGrant } = admission;
  need(context.lowTouch && context.directReviewer && context.proofLevel && request.mode === "approach" &&
    same(expect.amendmentAdmission, admission) && admission.verifierSha256 === input.charter.verifierSha256 &&
    admission.reviewerSha256 === proof.verifierSha256 && same(request.snapshot.record, retained.record) &&
    same(request.worker.identity.inputs, context.inputs) && request.worker.identity.workspace === workspace &&
    same(admission.modes, context.modes) && same(input.planningGrant, planningGrant) &&
    observed(originalGrant) && originalGrant.write === true && originalGrant.validate === true &&
    planningGrant.paths.every(file => planningLayout(context.change, true).includes(file) &&
      (!context.intentDriven || file.startsWith(planningLayout(context.change, true).directory + "/"))),
  "Amendment differs from independent grant, record, usage or reviewer");
  const { parent, target } = decision;
  const validation = validatedDraft({ ...input, workspace }, context);
  const correction = request.snapshot.correction;
  const before = correction?.beforeInputs ?? context.inputs;
  const paths = new Set([...Object.keys(before), ...Object.keys(context.inputs)]);
  need(validation && (!correction || correction.reference === validation.reference) &&
    [...paths].every(file => before[file] === context.inputs[file] &&
      (!correction || admission.beforeModes[file] === context.modes[file]) || planningGrant.paths.includes(file)),
  "Amendment needs exact validated authorized inputs");
  const live = async transition => {
    const head = git(workspace, "rev-parse", "--verify", "HEAD^{commit}").trim();
    const draft = planningWorktree(workspace, context.change, true);
    const base = revision ? git(workspace, "rev-list", "--parents", "-n", "1", head).trim().split(" ") : [head];
    need((revision ? same(base, [revision.plan, parent]) : head === parent) && context.parent === parent && context.target === target &&
      same(draft.inputs, context.inputs) && same(draft.modes, context.modes) &&
      same(sealedObservation(input.amendment), admission) && fingerprint(expect) === proof.expectSha256 &&
      sha256(readBounded(proof.expect, 1024 * 1024)) === proof.expectSha256 &&
      sha256(readBounded(proof.request, 1024 * 1024)) === proof.requestSha256,
    "Amendment workspace, policy or proof drift");
    await reviewer.currentAmendment(request, proof.expect, admission, transition);
  };
  return { request, expect, admission, live };
}

export async function charterObservation(input, context, proposal, workspace) {
  const selected = input.charter;
  need(selected && [input.repo, input.workspace].filter(Boolean).every((root) => separate(root, selected.verifier)) &&
    path.basename(selected.verifier) === "orchestration-core.mjs" &&
    sha256(readBounded(selected.verifier, 1024 * 1024)) === selected.verifierSha256,
  "Selected charter package is missing, overlaps the checkout or has drifted");
  // The entire package inventory is verified by the orchestrator at P8.
  need(observed(selected.inventory) && selected.inventory.match === true &&
    selected.inventory.verifierSha256 === selected.verifierSha256, "Missing matching qualified charter package inventory");
  const custody = input.amendment && qualifiedAmendment(input, context, workspace.workspace);
  const core = await import(pathToFileURL(selected.verifier).href);
  const retained = sealedObservation(selected.observation);
  need(retained.record?.change === context.change && retained.record.goal === proposal.goal &&
    retained.record.budget <= input.planningGrant?.corrections &&
    grantMatches(input.planningGrant, context, workspace.workspace) && input.planningGrant.review === true &&
    same(retained.record.binding, input.planningGrant.reviewBinding) &&
    (!context.lowTouch || same(retained.planningModes, context.modes)), "Charter differs from the fixed grant, goal or qualified reviewer");
  checkCharterBinding(input.operatorRecovery, retained.record, context.inputs, true);
  const amended = Boolean(input.amendment);
  need(!input.correction?.amendmentRequest && !retained.admission &&
    (amended ? context.directReviewer && !input.operatorRecovery : !retained.packet?.identity?.correction?.amendment &&
      (retained.record.recoveryBinding || retained.record.cumulativeCycles !== 4)), "Missing independent amendment evidence");
  let amendment;
  let reviewProof;
  if (context.directReviewer) {
    const proof = selected.reviewEvidence;
    need(proof && ["request", "expect", "exportDirectory", "output", "verifier"].every((name) =>
      typeof proof[name] === "string" && [input.repo, workspace.workspace].every((root) => separate(root, proof[name]))) &&
      path.basename(proof.verifier) === "review-candidate.mjs" && path.dirname(proof.verifier) === path.dirname(selected.verifier) &&
      sha256(readBounded(proof.verifier, 1024 * 1024)) === proof.verifierSha256 &&
      sha256(readBounded(proof.request, 1024 * 1024)) === proof.requestSha256 &&
      sha256(readBounded(proof.expect, 1024 * 1024)) === proof.expectSha256, "Missing exact Direct-CLI charter evidence");
    const reviewer = await import(pathToFileURL(proof.verifier).href);
    const { reviewCommand } = reviewer;
    if (amended) {
      amendment = await amendmentEvidence(input, context, workspace.workspace, retained, proof, reviewer, proposal.revision, custody);
      if (input.proposal.phase === "correct") {
        const { request, expect, live } = amendment;
        need(!expect.statusSha256 && !retained.review, "Already reviewed amendment");
        if (request.snapshot.priorLaunches.length) {
          await reviewer.verifyAmendmentRetry(request, expect, proof.exportDirectory);
        }
        await live();
        return core.convergenceDecision({ ...input.correction, record: request.snapshot.record,
          authority: input.planningGrant, currentInputs: context.inputs });
      }
    }
    const replay = await reviewCommand(["--verify", "--request", proof.request, "--expect", proof.expect,
      "--export", proof.exportDirectory, "--output", proof.output]);
    need(replay.phase === "complete" && reviewProofMatches(context, replay) &&
      replay.sessions[0] === retained.review?.identity?.reviewerSession && same(replay.result.native, retained.review),
    "Direct-CLI charter receipt differs from the retained planning observation");
    if (context.proofLevel) {
      const request = JSON.parse(readBounded(proof.request, 1024 * 1024));
      const expect = JSON.parse(readBounded(proof.expect, 1024 * 1024));
      need(request.mode === "approach" && request.policy?.parent === context.parent && request.policy.target === (amendment?.admission.decision.target ?? context.target) &&
        request.worker.identity.change === context.change && same(request.worker.identity.inputs, context.inputs) &&
        same(request.policy.planningModes, context.modes) && same(request.snapshot.record, retained.record) &&
        expect.proofLevel === context.proofLevel && /^[a-f0-9]{64}$/.test(expect.statusSha256 ?? "") &&
        sha256(readBounded(proof.request, 1024 * 1024)) === proof.requestSha256 &&
        sha256(readBounded(proof.expect, 1024 * 1024)) === proof.expectSha256,
      "Direct-CLI planning proof does not bind the current integrated parent and full raw planning identity");
      if (amendment) {
        const entry = replay.approach.record.entries.at(-1);
        need(same(entry.receipt.identity, retained.packet?.identity) &&
          same(retained.currentPacketHashes, entry.receipt.identity.packetHashes),
        "Amended packet differs from the full replayed identity");
      }
      reviewProof = { proofLevel: replay.proofLevel, coverage: replay.coverage, reviewedPlan: replay.result.native.identity,
        statusSha256: expect.statusSha256, reference: replay.result.native.reference, session: replay.sessions[0],
        zeroWaiver: (amendment ? replay.approach.historicalAction : replay.approach?.action) === "freeze-ready" && replay.result.native.findings.length === 0 &&
          replay.result.native.coverageLimitations.every(({ class: kind }) =>
            ["declared-deferral", "containment-boundary"].includes(kind)) &&
          !replay.approach.record.ledger.some(({ scope, status }) => scope === "in-scope" && status === "open") };
    }
  }
  let review = retained.review;
  if (review?.identity?.receiptSchemaVersion === 2) {
    need(retained.packet?.identity && !Object.hasOwn(review.identity, "correction") &&
      review.identity.correctionSha256 === sha256(`${stableJson(retained.packet.identity.correction)}\n`),
    "Compact correction binding differs");
    review = { ...review, identity: { ...retained.packet.identity } };
  }
  const accepted = core.acceptConvergenceReview({ ...retained, review, currentInputs: context.inputs,
    admission: amendment?.admission });
  if (amendment) {
    try {
      await amendment.live(accepted.record);
      accepted.action = accepted.historicalAction === "freeze-ready" && !reviewProof.zeroWaiver ?
        "blocked" : accepted.historicalAction;
    }
    catch (error) {
      return { ...accepted, action: "blocked", reason: error.message, transition: fingerprint(accepted.record) };
    }
  }
  if (input.proposal.phase !== "correct" && input.operatorRecovery && accepted.action === "freeze-ready") {
    const open = accepted.record.ledger.some(item => item.scope === "in-scope" && item.status === "open");
    if (!context.proofLevel) {
      reviewProof = { zeroWaiver: false, reviewedPlan: review.identity,
        statusSha256: sha256(stableJson(retained.review) + "\n") };
    }
    const result = { ...accepted, ...(context.lowTouch && { planningModes: context.modes }), reviewProof };
    return open ? conditionalReview(input.operatorRecovery, result) : result;
  }
  if (input.proposal.phase !== "correct") return context.lowTouch ?
    { ...accepted, planningModes: context.modes, ...(reviewProof ? { reviewProof } : {}) } : accepted;
  need(accepted.action !== "freeze-ready" || input.operatorRecovery && accepted.record.ledger.some(
    item => item.scope === "in-scope" && item.status === "open" && item.severity === "Low"), "Accepted charter requires no correction");
  const correction = input.correction;
  const layout = planningLayout(context.change, Boolean(context.lowTouch));
  const paths = input.planningGrant.paths;
  need(validatedDraft({ ...input, workspace: workspace.workspace }, context) && Array.isArray(paths) &&
    paths.every((file) => layout.includes(file) && (!context.intentDriven || file.startsWith(`${layout.directory}/`))) &&
    (correction?.launchFailures === 1 || accepted.record.ledger.some((finding) =>
      finding.id === correction?.finding?.id && finding.scope === "in-scope" && finding.status === "open" &&
      (finding.severity !== "Low" || input.operatorRecovery))), "Missing validated authorized draft paths or grounded open finding");
  return core.convergenceDecision({ ...correction, operatorRecovery: input.operatorRecovery, authority: input.planningGrant, record: accepted.record,
    currentInputs: context.inputs, authorizedPaths: paths });
}

export function nativeClosure(validation, context, workspace, paths = path) {
  const { status, instructions } = validation ?? {};
  const root = paths.join(workspace, planningLayout(context.change).directory);
  const nativePath = (absolute) => {
    if (typeof absolute !== "string" || !paths.isAbsolute(absolute)) return null;
    const spelling = paths === path.win32 ? absolute.replaceAll("/", "\\").replace(/^[a-z](?=:)/, (drive) => drive.toUpperCase()) : absolute;
    if (paths === path.win32 && !/^(?:[A-Za-z]:\\|\\\\[^\\]+\\[^\\]+\\)/.test(spelling)) return null;
    return !spelling.endsWith(paths.sep) && paths.normalize(spelling) === spelling ? spelling : null;
  };
  const exactRoot = nativePath(root);
  const atRoot = (absolute) => exactRoot !== null && nativePath(absolute) === exactRoot;
  if (status?.changeName !== context.change || !atRoot(status.changeRoot) || status.isPlanningComplete !== true ||
      context.intentAdr && (status.schemaName === "intent-driven") !== Boolean(context.intentDriven) ||
      instructions?.changeName !== context.change || !atRoot(instructions.changeDir) || instructions.state !== "ready" ||
      !Array.isArray(status.artifacts) || !status.artifacts.length || status.artifacts.length > 256 ||
      !status.artifactPaths || !instructions.contextFiles || !same(validation.modes, context.modes)) return false;
  const covered = (absolute) => {
    const normalized = nativePath(absolute);
    if (normalized === null || !normalized.startsWith(exactRoot + paths.sep)) return null;
    const key = planningLayout(context.change).directory + "/" + normalized.slice(exactRoot.length + 1).split(paths.sep).join("/");
    return Object.hasOwn(context.inputs, key) ? key : null;
  };
  const ids = status.artifacts.map(({ id }) => id);
  const outputs = (files) => {
    if (!Array.isArray(files) || !files.length || files.length > 256) return null;
    const keys = files.map(covered);
    return keys.includes(null) || new Set(keys).size !== keys.length ? null : keys.sort();
  };
  const contexts = Object.entries(instructions.contextFiles);
  return new Set(ids).size === ids.length && status.artifacts.every(({ id, status: state }) =>
    typeof id === "string" && state === "done" && outputs(status.artifactPaths[id]?.existingOutputPaths)) &&
    contexts.length > 0 && contexts.every(([id, files]) => {
      const keys = outputs(files);
      return ids.includes(id) && keys !== null && same(keys, outputs(status.artifactPaths[id].existingOutputPaths));
    });
}

function validatedDraft(input, context) {
  const validation = input.validation && sealedObservation(input.validation);
  return observed(validation) && validation.change === context.change && validation.policyRevision === context.parent &&
    validation.nativeReady === true && validation.strictExitCode === 0 && validation.metadataExitCode === 0 &&
    same(validation.inputs, context.inputs) && (!context.lowTouch ||
      nativeClosure(validation, context, input.workspace)) ? validation : null;
}

export function proposalFreeze({ input, context, policy, proposal, workspace, charter }) {
  const stop = (reason) => ({ action: "stop", reason, proposal, workspace, policy,
    ...(charter?.transition ? { transition: charter.transition, record: charter.record } : {}),
    ...(charter?.reviewProof ? { reviewProof: charter.reviewProof } : {}), planApproved: false, executionAuthorized: false });
  const validation = validatedDraft({ ...input, workspace: workspace.workspace }, context);
  if (!validation) return stop("NATIVE_VALIDATION_PENDING");
  const review = charter ?? input.reviewAcceptance;
  const proof = review?.reviewProof;
  const conditional = charter?.action === "conditional-local" && charter.conditions?.open?.length > 0;
  const matchingProof = context.proofLevel && proof?.zeroWaiver === !conditional &&
    reviewProofMatches(context, { ...proof, transport: "direct-cli", proofComplete: true }) &&
    typeof proof.statusSha256 === "string" && /^[a-f0-9]{64}$/.test(proof.statusSha256) &&
    proof.reference === review.reference && text(proof.session) &&
    same(proof.reviewedPlan?.inputs, context.inputs);
  const matchingPolicy = policy.approachPolicy === "charter-v1" ? review?.policy === "charter-v1" :
    review?.policy === undefined || review.policy === "strict";
  if ((proposal.reviewRequested || policy.requireApproachReview) &&
      (!matchingPolicy || (!conditional && review?.action !== "freeze-ready") || !same(review.inputs, context.inputs) || !text(review.reference) ||
        context.lowTouch && !same(review.planningModes, context.modes) ||
        context.proofLevel && !matchingProof)) {
    return stop("APPROACH_REVIEW_PENDING");
  }
  if (!proposal.proposeToFreeze || !(policy.proposeToFreeze || policy.proposeToFinishReady) || proposal.draftOnly) return stop("UNCOMMITTED_DRAFT_BOUNDARY");
  if (proposal.revision && same(proposal.revision.inputs, context.inputs)) return stop("PLANNING_FEEDBACK_NOT_APPLIED");
  const grant = input.planningGrant;
  if (!grantMatches(grant, context, workspace.workspace) || grant.commits !== true ||
      (proposal.revision && (grant.refreezeFrom !== proposal.revision.plan || grant.predecessorUnpublished !== true))) {
    return stop("PLAN_COMMIT_AUTHORITY_PENDING");
  }
  const issue = input.issue;
  const issueVerified = observed(issue) && issue.change === context.change &&
    (issue.bound === true && validation.issueReference === issue.reference ||
      issue.required === false && issue.bound === false && validation.issueReference === null);
  if (!observed(input.baseline) || input.baseline.head !== context.parent || input.baseline.upstreamVerified !== true || !issueVerified) {
    return stop("PLANNING_BASELINE_OR_ISSUE_UNVERIFIED");
  }
  if (!context.changedPaths.length || !context.changedPaths.every((file) => Object.hasOwn(context.inputs, file))) {
    return stop("PLAN_ONLY_SCOPE_UNVERIFIED");
  }
  return { ...stop(null), action: conditional ? "conditional-local" : "freeze-ready",
    ...(conditional ? { conditions: charter.conditions } : {}), change: context.change, inputs: context.inputs,
    policyRevision: context.parent, ...(context.lowTouch ? { modes: context.modes } : {}), grantReference: grant.reference,
    validationReference: validation.reference, reviewReference: review?.reference ?? null,
    ...(matchingProof ? { reviewProof: proof } : {}) };
}

function verifyPlanningCharges(spend, context, workspace) {
  const root = privateRecords(spend.ledger, [workspace.workspace]);
  const directory = privateRecords(path.join(root, context.change), [workspace.workspace]);
  const read = (file, limit) => {
    const stat = lstatSync(file);
    const raw = readBounded(file, limit);
    const record = JSON.parse(raw.toString("utf8"));
    need(stat.nlink === 1 && (process.getuid === undefined || stat.uid === process.getuid() &&
      (stat.mode & 0o077) === 0) && raw.toString("utf8") === stableJson(record) + "\n", "Unverified planning ledger record");
    return record;
  };
  const identity = () => reviewLedgerIdentity(directory, lstatSync(directory, { bigint: true }));
  const anchor = reviewLedgerAnchor(root, context.change);
  const pin = identity();
  need(pin === spend.ledgerIdentity && same(read(anchor, 1024), { change: context.change, identity: pin }),
    "Planning review ledger identity changed");
  const entries = () => readdirSync(directory).sort();
  const names = entries();
  need(names.length < 1024 && names.every((name) => /^(?:(?:extension|settlement)-)?[a-f0-9]{64}\.json$/.test(name)),
    "Planning review ledger is busy or incomplete");
  const namesSet = new Set(names);
  let tokens = 0;
  let planningRuns = 0;
  for (const name of names.filter((file) => /^[a-f0-9]{64}\.json$/.test(file))) {
    const entry = read(path.join(directory, name), 4096);
    if (entry.phase !== "planning") continue;
    const budget = reviewBudget(entry.budget);
    const expected = sha256(stableJson([entry.change, entry.attempt]) + "\n") + ".json";
    need(entry.change === context.change && name === expected && entry.schemaVersion === 2 &&
      entry.purpose === "approach" && budget.mode === "tokens" &&
      reviewTokenReservation(budget, entry.invocations, reviewPacketCount(entry)) === entry.upperTokens,
    "Planning review reservation differs from the original charge");
    const settlementName = "settlement-" + name;
    let charged = entry.upperTokens;
    if (entry.tokenInvocations && namesSet.has(settlementName)) {
      const settled = read(path.join(directory, settlementName), 4096 + 65 * 512);
      need(settled.schemaVersion === 2 && settled.attempt === entry.attempt && settled.requestSha256 === entry.requestSha256 &&
        /^[a-f0-9]{64}$/.test(settled.statusSha256) && settled.openCitations === false && settled.citationResolved === false &&
        chargedTokens(entry, settled.telemetry, settled.launches) === settled.chargedTokens, "Unverified planning token settlement");
      charged = settled.chargedTokens;
    }
    tokens += charged;
    planningRuns++;
  }
  need(planningRuns > 0 && Number.isSafeInteger(tokens) && tokens === spend.tokensUsed &&
    identity() === pin && same(entries(), names) && same(read(anchor, 1024), { change: context.change, identity: pin }),
  "Planning charges or outstanding holds differ from the retained ledger");
  return pin;
}

export function verifyBriefContinuation({ brief, briefSha256, freeze, freezeSha256, context, policy, goal, workspace, spend }) {
  const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
  need(policy.proposeToFinishReady === true && policy.mode === "goal-first" && policy.approachPolicy === "charter-v1" &&
    policy.requireApproachReview === true && context.ok === true && context.plan && goal &&
    workspace?.dirty === false && workspace.head === context.plan && digest(briefSha256) && digest(freezeSha256),
  "Brief continuation lacks integrated policy or exact clean freeze");
  need(brief?.schemaVersion === 1 && brief.kind === "proposal-brief" && brief.change === context.change &&
    brief.policyRevision === context.parent && brief.workspace === workspace.workspace &&
    freeze?.action === "freeze-ready" && freeze.change === context.change && freeze.policyRevision === context.parent &&
    freeze.proposal?.briefSha256 === briefSha256 && freeze.proposal.goal === brief.goal && freeze.proposal.draftOnly === false &&
    freeze.policy?.mode === "goal-first" && freeze.policy.approachPolicy === "charter-v1" && freeze.policy.requireApproachReview === true &&
    text(freeze.validationReference) && text(freeze.reviewReference) && same(freeze.inputs, context.inputs) &&
    (!context.lowTouch || same(freeze.modes, context.modes)) && freeze.workspace?.workspace === workspace.workspace &&
    freeze.workspace?.branch === workspace.branch && freeze.workspace?.head === context.parent &&
    context.changedPaths.length > 0 && context.changedPaths.every((file) => Object.hasOwn(context.inputs, file)),
  "Brief continuation lacks matching validated and reviewed freeze");
  const contract = goal.contract;
  need(contract.outcome === brief.goal && Array.isArray(brief.scope) && Array.isArray(brief.invariants) && Array.isArray(brief.nonGoals) &&
    contract.scope.every((file) => withinScope(file, brief.scope)) &&
    brief.invariants.every((item) => contract.invariants.includes(item)) &&
    brief.nonGoals.every((item) => contract.nonGoals.includes(item)) &&
    Number.isFinite(brief.maxMinutes) && brief.maxMinutes > 0 &&
    contract.budgets.minutes <= brief.maxMinutes, "Frozen Goal Contract exceeds the sealed brief");
  need(observed(spend) && spend.change === context.change && spend.briefSha256 === briefSha256 && spend.plan === context.plan &&
    Number.isFinite(spend.minutesUsed) && spend.minutesUsed >= 0 && spend.minutesUsed < brief.maxMinutes,
  "Brief budget use is unverified or exhausted");
  const remainingMinutes = Math.floor(Math.min(contract.budgets.minutes, brief.maxMinutes - spend.minutesUsed));
  need(remainingMinutes > 0, "Brief budget exhausted");
  let accounting, ledgerSuffix = "";
  if (policy.lowTouch?.budget) {
    need(Object.hasOwn(brief, "reviewBudget") && !Object.hasOwn(brief, "maxTotalUsd") && !Object.hasOwn(spend, "totalUsd"),
      "Versioned brief and review accounting are required");
    const { budget } = reviewAuthority(policy.lowTouch, { phase: "execution", budget: brief.reviewBudget });
    if (budget.mode === "tokens") {
      const pin = verifyPlanningCharges(spend, context, workspace);
      ledgerSuffix = `:ledger:${pin}:tokens:${spend.tokensUsed}:${budget.maxRunTokens}:${budget.maxChangeTokens}`;
      need(Number.isSafeInteger(spend.tokensUsed) && spend.tokensUsed >= 0 &&
        budget.maxChangeTokens - spend.tokensUsed >= budget.maxInvocationTokens, "Brief token budget is exhausted or unverified");
    } else need(!Object.hasOwn(spend, "tokensUsed"), "Unlimited brief cannot contain token charges");
    accounting = { reviewBudget: budget };
  } else {
    need(!Object.hasOwn(brief, "reviewBudget") && Number.isFinite(brief.maxTotalUsd) && brief.maxTotalUsd > 0 &&
      Number.isFinite(spend.totalUsd) && spend.totalUsd >= 0 && spend.totalUsd < brief.maxTotalUsd &&
      /^\d+(?:\.\d{1,6})?$/.test(String(spend.totalUsd)), "Brief budget use is unverified or exhausted");
    const limitMicros = Math.round(brief.maxTotalUsd * 1_000_000) - Math.round(spend.totalUsd * 1_000_000);
    need(Number.isSafeInteger(limitMicros) && limitMicros > 0, "Brief budget exhausted");
    accounting = { maxTotalUsd: limitMicros / 1_000_000 };
  }
  const reference = `brief:${briefSha256}:${freezeSha256}`;
  const binding = { schemaVersion: 1, change: context.change, workspace: workspace.workspace, plan: context.plan,
    planDigest: goal.digest, mode: "goal-first", policyRevision: context.parent, verified: true,
    briefSha256, freezeSha256 };
  const approval = { ...binding, kind: "exact-goal-approval", approved: true, reference: `${reference}:approval` };
  const grant = { ...binding, kind: "local-execution-grant", localOnly: true, reference: `${reference}:grant${ledgerSuffix}`,
    approvalReference: approval.reference, budgets: { minutes: remainingMinutes, corrections: contract.budgets.corrections },
    stop: contract.localAuthority.stop, commits: contract.localAuthority.commits, ...accounting };
  return { approval, grant, executionAuthorized: true, finishAuthorized: false };
}

export function approvalSummary(input, { context, goal, policy }, identity, workspace, freeze) {
  need((policy.conditions ? freeze.action === "conditional-local" && same(freeze.conditions, policy.conditions) :
    freeze.action === "freeze-ready") && freeze.change === context.change && freeze.policyRevision === context.parent &&
    freeze.policy?.mode === policy.mode && freeze.workspace?.workspace === workspace.workspace &&
    freeze.workspace?.branch === workspace.branch && freeze.workspace?.head === (freeze.proposal?.revision?.plan ?? context.parent) &&
    freeze.proposal?.draftOnly === false && same(freeze.inputs, context.inputs) && (!context.lowTouch || same(freeze.modes, context.modes)) &&
    context.changedPaths.length > 0 && context.changedPaths.every((file) => Object.hasOwn(context.inputs, file)),
  "Frozen commit differs from the validated plan-only freeze observation");
  const summary = input.cardSummary;
  if (goal) {
    need(summary.outcome === goal.contract.outcome && same(summary.gates, goal.contract.gates) &&
      same(summary.exclusions, goal.contract.nonGoals), "Displayed summary differs from the frozen Goal Contract");
    if (summary.local) need(summary.local.budgets?.minutes <= goal.contract.budgets.minutes &&
      summary.local.budgets?.corrections <= goal.contract.budgets.corrections &&
      summary.local.stop === goal.contract.localAuthority.stop && (!summary.local.commits || goal.contract.localAuthority.commits),
    "Displayed grant exceeds the frozen Goal Contract");
  } else {
    need(observed(input.cardScope) && input.cardScope.planDigest === identity.planDigest &&
      same(input.cardScope.summary, summary), "Missing verified frozen Task-Guided scope and gate readback");
  }
  return summary;
}

const fenceMark = /^( {0,3})(`{3,}|~{3,})(.*)$/;
const indentedCode = /^(?: {4,}|\t)/;
const bulletList = /^(?:[-*+]|\d{1,9}[.)])[ \t]+\[/;

// Strict task grammar excludes code and comments and rejects ambiguity.
export function taskLines(source) {
  const bom = source.startsWith("\ufeff") ? "\ufeff" : "";
  source = source.slice(bom.length);
  const tasks = [];
  let fence = null;
  let comment = false;
  let offset = bom.length;
  const normalized = (source.match(/[^\n]*\n|[^\n]+$/g) ?? []).map((line) => {
    const start = offset;
    offset += line.length;
    const body = line.replace(/\r?\n$/, "");
    const eol = line.slice(body.length);
    const quote = /^(?: {0,3}> ?)*/.exec(body)[0];
    const content = body.slice(quote.length);
    if (fence) {
      const close = fenceMark.exec(content);
      if (close && close[2][0] === fence[0] && close[2].length >= fence.length && !close[3].trim()) fence = null;
      return line;
    }
    const mark = fenceMark.exec(content);
    if (mark && !(mark[2][0] === "`" && mark[3].includes("`"))) { fence = mark[2]; return line; }
    if (comment) { if (content.includes("-->")) comment = false; return line; }
    if (content.startsWith("<!--")) { comment = !content.slice(4).includes("-->"); return line; }
    need(!(indentedCode.test(content) && bulletList.test(content.trimStart())), "Ambiguous indented task line; task items must start at no more than three spaces");
    const task = /^( {0,3})([-*+]|\d{1,9}[.)])([ \t]+)\[([^\]]*)\](.*)$/.exec(content);
    if (!task) return line;
    const state = task[4];
    const rest = task[5];
    if (!/^[ xX]$/.test(state)) {
      // Explicit Markdown links are ordinary list text, not task checkboxes.
      if (state.trim().length > 1 && /^[([]/.test(rest)) return line;
      throw new Error("Unknown task checkbox state");
    }
    need(rest === "" || /^[ \t]/.test(rest), "Task text requires whitespace after the checkbox");
    const id = /^[ \t]+(\d+\.\d+)(?:[ \t]|$)/.exec(rest)?.[1] ?? null;
    tasks.push({ id, checked: state.toLowerCase() === "x", state, offset: start + quote.length + task[1].length + task[2].length + task[3].length + 1 });
    return `${quote}${task[1]}${task[2]}${task[3]}[ ]${rest}${eol}`;
  }).join("");
  need(!fence, "Unclosed Markdown fence in task file");
  need(!comment, "Unclosed HTML comment in task file");
  need(tasks.length > 0, "Expected at least one real OpenSpec task");
  return { normalized: bom + normalized, complete: tasks.every(({ checked }) => checked), count: tasks.length, states: tasks };
}

export function companionChanges(file, diff) {
  const removed = [], added = [];
  let oldLine = 0, newLine = 0, hunkNumber = 0;
  for (const line of diff.split('\n')) {
    if (line.startsWith('--- ') || line.startsWith('+++ ')) continue;
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (hunk) { oldLine = Number(hunk[1]); newLine = Number(hunk[2]); hunkNumber++; continue; }
    if (line.startsWith('-')) removed.push({ line: line.slice(1), number: oldLine++, hunk: hunkNumber });
    if (line.startsWith('+')) added.push({ line: line.slice(1), number: newLine++, hunk: hunkNumber });
  }
  need(removed.length && removed.length === added.length, `Non-mechanical companion edit: ${file}`);
  return { removed, added };
}

export function verifyCompanionChanges(file, { removed, added }, exactAssertions, versions, counts) {
  const normalize = (line) => {
    const versioned = /\b(?:version|v\d|plugin|skill|bundle)\b/i.test(line);
    const counted = file.endsWith('.md') ? /\b(?:count|files|packages|skills|bundles|inventory)\b/i.test(line) :
      /^\s*assert\.(?:strictEqual|equal|deepEqual)\([^\n]*\.length\s*,\s*\d+\s*\)\s*;?\s*$/.test(line);
    let output = line;
    if (versioned) output = output.replace(/\b\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?\b/g, '<VERSION>');
    if (counted) output = file.endsWith('.md') ? output.replace(/\b\d+(?=\s+(?:files|packages|skills|bundles)\b)/gi, '<COUNT>') :
      output.replace(/(\.length\s*,\s*)\d+/, '$1<COUNT>');
    return output;
  };
  const matches = (line, pattern) => [...line.matchAll(pattern)].map((match) => match[1] ?? match[2] ?? match[0]);
  const substitutions = (beforeValues, afterValues, allowed) => beforeValues.length === afterValues.length &&
    beforeValues.every((value, i) => value === afterValues[i] ||
      allowed.some(([oldValue, newValue]) => oldValue === value && newValue === afterValues[i]));
  const versionPattern = /\b\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?\b/g;
  const countPattern = /\b(\d+)(?=\s+(?:files|packages|skills|bundles)\b)|\.length\s*,\s*(\d+)/gi;
  const validLine = ({ line, number, hunk }, index) => {
    const next = added[index];
    if (hunk !== next.hunk || number !== next.number || line === next.line || normalize(line) !== normalize(next.line)) return false;
    const skillsAtLine = exactAssertions.filter((entry) => entry.line === number && entry.text === line).map(({ skill }) => skill);
    return skillsAtLine.length > 0 &&
      substitutions(matches(line, versionPattern), matches(next.line, versionPattern), skillsAtLine.flatMap((skill) => versions.get(skill))) &&
      substitutions(matches(line, countPattern), matches(next.line, countPattern), skillsAtLine.map((skill) => counts.get(skill)));
  };
  need(removed.every(validLine), 'Non-mechanical companion edit: ' + file);
}
