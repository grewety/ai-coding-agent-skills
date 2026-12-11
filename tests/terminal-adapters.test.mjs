import { test } from "node:test";
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import fs from "node:fs/promises";
import { chmod, mkdir, mkdtemp, realpath, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { registerHooks, syncBuiltinESMExports } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import * as core from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs";

const syntheticWorkspace = path.join(os.tmpdir(), "synthetic", "worktree");
const transportCaptures = path.join(os.tmpdir(), "transport-captures");
const workerScratch = path.join(os.tmpdir(), "worker-scratch");

const resolveChangeEvidenceUrl = async (
  change,
  relativePath,
  changesDirUrl = new URL("../openspec/changes/", import.meta.url),
) => {
  const activeUrl = new URL(`${change}/${relativePath}`, changesDirUrl);
  try {
    await stat(activeUrl);
    return activeUrl;
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  const archiveDirUrl = new URL("archive/", changesDirUrl);
  const archivePattern = new RegExp(`^\\d{4}-\\d{2}-\\d{2}-${change}$`);
  const entries = (await readdir(archiveDirUrl)).filter((entry) => archivePattern.test(entry));
  assert.equal(entries.length, 1, `expected active or single archived change for ${change}`);
  return new URL(`${entries[0]}/${relativePath}`, archiveDirUrl);
};

const validProbe = (overrides = {}) => ({
  client: "hermes",
  variant: "default",
  version: "0.23.2",
  versionRange: ">=0.23.0 <1.0.0",
  firstPartyDocsVerified: true,
  scratchStateRoot: "/tmp/isolated-probe-scratch",
  excludedRoots: ["/workspace/repo", "/home/operator/.hermes"],
  credentialsMetadataOnly: true,
  writesRealHome: false,
  roles: ["implementer", "reviewer", "approach-reviewer"],
  controls: {
    prohibitMultiplexers: true,
    prohibitImplementerSubagents: true,
    prohibitReviewerSubagents: true,
    prohibitReviewerWrites: true,
    nonArgvTransport: "query-file",
    terminalFirstLaunch: true,
    effectiveIdentityVerified: true,
    nativeFinalOutputCapture: true,
    adapterOnlyPublication: true,
    atomicResultVisibility: true,
    safeEvidencePaths: true,
    noPaneScrapingFallback: true,
    excludesBackgroundAutoRespawn: true,
  },
  interaction: {
    route: "native-cli",
    nativeSameSessionVerified: true,
    preservesHumanWait: true,
  },
  ...overrides,
});

test("candidate qualification records cover all eight design candidates plus chat-only grok-bot", async () => {
  assert.deepEqual(
    core.DESIGN_CANDIDATES,
    ["hermes", "claude-code", "codex", "grok-build", "opencode", "kilo-modern", "kilo-legacy", "pi"],
  );
  const readiness = core.replacementReadiness();
  assert.equal(readiness.ready, true);
  assert.deepEqual(readiness.qualifiedAdapters, ["hermes", "claude-code", "codex", "grok-build"]);
  assert.deepEqual(
    readiness.unsupportedCandidates.sort(),
    ["grok-bot", "kilo-legacy", "kilo-modern", "opencode", "pi"].sort(),
  );
  assert.equal(readiness.retireLegacyRoutes, true);
  assert.equal(readiness.shipHermesProfilePreparation, true);
  assert.equal(readiness.bootstrapExceptionExpired, true);

  const changeName = "profile-oriented-autonomous-orchestration-01m7d0f7jvv3wyg9ng26fq2w99";
  const evidenceRelPath = "evidence/group-3-candidate-qualification-20261119.json";
  const evidenceRaw = await readFile(await resolveChangeEvidenceUrl(changeName, evidenceRelPath), "utf8");
  const evidence = JSON.parse(evidenceRaw);
  for (const name of [...core.DESIGN_CANDIDATES, "grok-bot"]) {
    assert.ok(evidence.candidates[name], `missing candidate evidence for ${name}`);
    assert.equal(evidence.candidates[name].status, core.CANDIDATE_RECORDS[name].status, name);
    assert.equal(evidence.candidates[name].supported, core.CANDIDATE_RECORDS[name].supported, name);
  }

  const scratchChanges = await mkdtemp(path.join(await realpath(os.tmpdir()), "qual-archive-resolve-"));
  try {
    const archivedEvidencePath = path.join(
      scratchChanges,
      "archive",
      `2026-11-20-${changeName}`,
      evidenceRelPath,
    );
    await mkdir(path.dirname(archivedEvidencePath), { recursive: true });
    await writeFile(archivedEvidencePath, evidenceRaw, "utf8");
    const resolvedArchivedUrl = await resolveChangeEvidenceUrl(
      changeName,
      evidenceRelPath,
      pathToFileURL(`${scratchChanges}/`),
    );
    assert.equal(await readFile(resolvedArchivedUrl, "utf8"), evidenceRaw);
  } finally {
    await rm(scratchChanges, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  }
});

test("qualifyCandidateAdapter enforces scratch isolation, Kilo variant separation, and native vs Herdr interaction proof", () => {
  const nativePass = core.qualifyCandidateAdapter(validProbe());
  assert.equal(nativePass.qualified, true);
  assert.equal(nativePass.herdrRequired, false);
  assert.equal(nativePass.profilePreparationAllowed, true);

  const claudePass = core.qualifyCandidateAdapter(
    validProbe({
      client: "claude-code",
      variant: "standalone-cli",
      version: "2.1.327",
      versionRange: ">=2.1.273 <3.0.0",
      controls: { ...validProbe().controls, nonArgvTransport: "stdin", excludesBackgroundAutoRespawn: true },
    }),
  );
  assert.equal(claudePass.qualified, true);
  assert.equal(claudePass.profilePreparationAllowed, false);

  const claudeBgFail = core.qualifyCandidateAdapter(
    validProbe({
      client: "claude-code",
      variant: "standalone-cli",
      version: "2.1.327",
      versionRange: ">=2.1.273 <3.0.0",
      controls: { ...validProbe().controls, excludesBackgroundAutoRespawn: false },
    }),
  );
  assert.equal(claudeBgFail.qualified, false);

  // Separate Kilo variants: modern pass does not qualify legacy and vice versa
  const kiloModernPass = core.qualifyCandidateAdapter(
    validProbe({ client: "kilo-modern", variant: "modern", version: "1.0.0", versionRange: ">=1.0.0 <2.0.0" }),
  );
  assert.equal(kiloModernPass.qualified, true);
  assert.equal(
    core.qualifyCandidateAdapter(
      validProbe({ client: "kilo-modern", variant: "legacy", version: "1.0.0", versionRange: ">=1.0.0 <2.0.0" }),
    ).qualified,
    false,
  );
  assert.equal(
    core.qualifyCandidateAdapter(
      validProbe({ client: "kilo-legacy", variant: "modern", version: "1.0.0", versionRange: ">=1.0.0 <2.0.0" }),
    ).qualified,
    false,
  );

  // Herdr fallback requires full orchestrator fresh-pane and old-process stop proof
  const herdrPass = core.qualifyCandidateAdapter(
    validProbe({
      interaction: {
        route: "herdr-fallback",
        herdrAvailable: true,
        orchestratorCreatedFreshPane: true,
        perPaneApprovalRequired: false,
        operatorSetupRequired: false,
        sameSessionAttachmentOrResumeVerified: true,
        oldProcessStoppedBeforeResume: true,
        noDuplicateWorkerOrReplay: true,
        preservesOnFailure: true,
      },
    }),
  );
  assert.equal(herdrPass.qualified, true);
  assert.equal(herdrPass.herdrRequired, true);

  for (const badOverride of [
    { operationalReadinessOnly: true },
    { surface: "chat-only" },
    { client: "grok-bot" },
    { version: "0.20.0" },
    { firstPartyDocsVerified: false },
    { credentialsMetadataOnly: false },
    { writesRealHome: true },
    { scratchStateRoot: "/workspace/repo/scratch" },
    { roles: ["implementer"] },
    { controls: { ...validProbe().controls, prohibitMultiplexers: false } },
    { controls: { ...validProbe().controls, prohibitReviewerWrites: false } },
    { controls: { ...validProbe().controls, paneScrapingFallback: true } },
    { controls: { ...validProbe().controls, reviewerWriteEscalation: true } },
    { interaction: { route: "native-cli", nativeSameSessionVerified: false, preservesHumanWait: true } },
    { interaction: { route: "herdr-fallback", herdrAvailable: true, orchestratorCreatedFreshPane: false } },
  ]) {
    assert.equal(core.qualifyCandidateAdapter(validProbe(badOverride)).qualified, false);
  }
});

test("replacementReadiness stops for operator disposition if no candidate qualifies for both implementation and review", () => {
  const allUnsupported = Object.fromEntries(
    core.DESIGN_CANDIDATES.map((c) => [
      c,
      {
        client: c,
        variant: c === "kilo-modern" ? "modern" : c === "kilo-legacy" ? "legacy" : "default",
        status: "unsupported",
        supported: false,
        roles: [],
      },
    ]),
  );
  const unready = core.replacementReadiness({ records: allUnsupported });
  assert.equal(unready.ready, false);
  assert.equal(unready.action, "operator-disposition");
  assert.equal(unready.retireLegacyRoutes, false);
  assert.equal(unready.shipHermesProfilePreparation, false);
  assert.equal(unready.bootstrapExceptionExpired, false);
});

test("bootstrapSupervisorDecision admits only initial task 3.1 with an independent supervisor and expires once an adapter qualifies", () => {
  const allUnsupported = Object.fromEntries(
    core.DESIGN_CANDIDATES.map((c) => [
      c,
      {
        client: c,
        variant: c === "kilo-modern" ? "modern" : c === "kilo-legacy" ? "legacy" : "default",
        status: "unsupported",
        supported: false,
        roles: [],
      },
    ]),
  );
  const base = {
    task: "3.1",
    role: "implementer",
    authority: {
      freshPlanReviewVerified: true,
      planApproved: true,
      plan: "a".repeat(40),
      planDigest: "b".repeat(64),
      task3ExecutionReference: "retained:task-3-grant",
    },
    supervisor: {
      id: "bootstrap-supervisor-1",
      independentOfCandidateCode: true,
      usesCandidateCode: false,
      selfAttested: false,
      reusesHistoricalGroup2Session: false,
      budget: { maxAttempts: 2, timeoutSeconds: 600, stopCondition: "Stop on any failed control or gate" },
    },
    request: {
      requestSha256: "c".repeat(64),
      workspace: syntheticWorkspace,
      client: "claude-code",
      version: "2.1.327",
      provider: "anthropic",
      model: "claude-sonnet-4-6",
      session: "bootstrap-impl-1",
      implementerSession: null,
    },
    floor: {
      nonArgvTransport: "stdin",
      implementerScopeEnforced: true,
      reviewerReadOnly: true,
      supervisorOnlyPublication: true,
      coreVerificationRequired: true,
      freshLiteralVerdictRequired: true,
      interactionRoute: "native-cli",
    },
    records: allUnsupported,
  };

  // Expires by default when called against CANDIDATE_RECORDS (even without qualifiedAdapters)
  const defaultExpired = core.bootstrapSupervisorDecision({ ...base, records: undefined });
  assert.equal(defaultExpired.allowed, false);
  assert.equal(defaultExpired.expired, true);

  const admitted = core.bootstrapSupervisorDecision(base);
  assert.equal(admitted.allowed, true);
  assert.equal(admitted.expired, false);
  assert.equal(admitted.advertisedAsSupported, false);
  assert.equal(admitted.establishesQualification, false);

  // Expires immediately when at least one adapter qualifies
  const expired = core.bootstrapSupervisorDecision({ ...base, qualifiedAdapters: ["hermes"] });
  assert.equal(expired.allowed, false);
  assert.equal(expired.expired, true);

  // Refuses other tasks, candidate-code self-attestation, omitted boolean flags, historical session reuse, and missing floor controls
  for (const override of [
    { task: "2.1" },
    { task: "4.1" },
    { role: "orchestrator" },
    { authority: { ...base.authority, task3ExecutionReference: "" } },
    { supervisor: { ...base.supervisor, independentOfCandidateCode: false } },
    { supervisor: { ...base.supervisor, usesCandidateCode: true } },
    { supervisor: { ...base.supervisor, usesCandidateCode: undefined } },
    { supervisor: { ...base.supervisor, selfAttested: true } },
    { supervisor: { ...base.supervisor, selfAttested: undefined } },
    { supervisor: { ...base.supervisor, reusesHistoricalGroup2Session: true } },
    { supervisor: { ...base.supervisor, reusesHistoricalGroup2Session: undefined } },
    { request: { ...base.request, client: "grok-cli" } },
    { request: { ...base.request, client: "grok-bot" } },
    { role: "reviewer", request: { ...base.request, implementerSession: "bootstrap-impl-1", session: "bootstrap-impl-1" } },
    { floor: { ...base.floor, supervisorOnlyPublication: false } },
    { floor: { ...base.floor, nonArgvTransport: "argv" } },
  ]) {
    assert.equal(core.bootstrapSupervisorDecision({ ...base, ...override }).allowed, false);
  }
});

test("resolveRoleConfiguration enforces precedence, one-client sequential sessions, model-diversity options, and Hermes vs external CLI boundaries", () => {
  const readback = (overrides = {}) => ({
    verified: true,
    credentialsRead: false,
    aliasOnly: false,
    entitlementOnly: false,
    globalDefaultsModified: false,
    client: "codex",
    version: "0.169.0",
    provider: "openai",
    model: "gpt-5.4",
    session: "worker-session-1",
    usesHermesProfile: false,
    ...overrides,
  });

  // Precedence: per-run override beats project default and client default
  const resolved = core.resolveRoleConfiguration({
    role: "implementer",
    orchestratorSession: "orch-1",
    session: "worker-session-1",
    perRunOverride: { client: "codex", provider: "openai", model: "gpt-5.4" },
    projectDefault: { client: "claude-code", provider: "anthropic", model: "claude-sonnet-4-6" },
    clientDefault: { client: "hermes", provider: "nous", model: "gemini-4-argon", profile: "hermes-dev-exec", cliMode: "cli" },
    effectiveReadback: readback(),
  });
  assert.equal(resolved.action, "bound");
  assert.equal(resolved.configurationSource, "per-run-override");
  assert.equal(resolved.configurationScope, "launch-scoped");
  assert.equal(resolved.usesHermesProfile, false);
  assert.equal(resolved.herdrRequired, false);

  // One-client sequential workflow with same model allowed by default, refused only if project requires distinct models
  const sameModelReview = core.resolveRoleConfiguration({
    role: "reviewer",
    orchestratorSession: "orch-1",
    implementerSession: "worker-session-1",
    session: "reviewer-session-2",
    projectDefault: { client: "codex", provider: "openai", model: "gpt-5.4" },
    effectiveReadback: readback({ session: "reviewer-session-2" }),
  });
  assert.equal(sameModelReview.action, "bound");
  assert.equal(sameModelReview.readOnly, true);

  const distinctRequired = core.resolveRoleConfiguration({
    role: "reviewer",
    orchestratorSession: "orch-1",
    implementerSession: "worker-session-1",
    session: "reviewer-session-2",
    projectDefault: { client: "codex", provider: "openai", model: "gpt-5.4" },
    restrictions: { requireDistinctModels: true, implementerModel: "gpt-5.4" },
    effectiveReadback: readback({ session: "reviewer-session-2" }),
  });
  assert.equal(distinctRequired.action, "stop");

  // External CLI claiming Hermes profile is rejected; unqualified client is rejected without fallback
  assert.equal(
    core.resolveRoleConfiguration({
      role: "implementer",
      orchestratorSession: "orch-1",
      session: "worker-session-1",
      projectDefault: { client: "codex", provider: "openai", model: "gpt-5.4", usesHermesProfile: true },
      effectiveReadback: readback(),
    }).action,
    "stop",
  );
  assert.equal(
    core.resolveRoleConfiguration({
      role: "implementer",
      orchestratorSession: "orch-1",
      session: "worker-session-1",
      projectDefault: { client: "opencode", provider: "openai", model: "gpt-5.4" },
      effectiveReadback: readback({ client: "opencode" }),
    }).action,
    "stop",
  );

  // Hermes declarative frontmatter cannot select profile implicitly
  assert.equal(
    core.resolveRoleConfiguration({
      role: "implementer",
      orchestratorSession: "orch-1",
      session: "worker-session-1",
      projectDefault: { client: "hermes", provider: "nous", model: "gemini-4-argon", profile: "hermes-dev-exec", cliMode: "cli" },
      hermesFrontmatter: { selectsProfileImplicitly: true },
      effectiveReadback: readback({ client: "hermes", version: "0.23.2", provider: "nous", model: "gemini-4-argon" }),
    }).action,
    "stop",
  );

  // Omitting credentialsRead, aliasOnly, entitlementOnly, or globalDefaultsModified fails closed
  for (const omittedKey of ["credentialsRead", "aliasOnly", "entitlementOnly", "globalDefaultsModified"]) {
    const partialReadback = readback();
    delete partialReadback[omittedKey];
    assert.equal(
      core.resolveRoleConfiguration({
        role: "implementer",
        orchestratorSession: "orch-1",
        session: "worker-session-1",
        projectDefault: { client: "codex", provider: "openai", model: "gpt-5.4" },
        effectiveReadback: partialReadback,
      }).action,
      "stop",
      omittedKey,
    );
  }

  // Unbound status flag without probe hash/version/interface bindings is rejected
  const unboundRecords = {
    ...core.CANDIDATE_RECORDS,
    codex: { client: "codex", status: "qualified", supported: true, roles: ["implementer", "reviewer"] },
  };
  assert.equal(
    core.resolveRoleConfiguration({
      role: "implementer",
      orchestratorSession: "orch-1",
      session: "worker-session-1",
      projectDefault: { client: "codex", provider: "openai", model: "gpt-5.4" },
      records: unboundRecords,
      effectiveReadback: readback(),
    }).action,
    "stop",
  );
  assert.throws(() => core.replacementReadiness({ records: unboundRecords }), /probe hash|version|binding/);
});

test("verifyHermesProfilePreparation ships only when Hermes qualifies and two-process readbacks match", () => {
  const readbacks = {
    "auxiliary.background_review.enabled": { json: false, raw: false },
    "curator.enabled": { json: false, raw: false },
    "curator.consolidate": { json: false, raw: false },
    "skills.write_approval": { json: true, raw: true },
    "memory.write_approval": { json: true, raw: true },
    "display.busy_input_mode": { json: "queue", raw: "queue" },
    "model.default": { json: "grok-4.7", raw: "grok-4.7" },
    "model.provider": { json: "xai-oauth", raw: "xai-oauth" },
  };
  const ok = core.verifyHermesProfilePreparation({
    hermesQualified: true,
    grantReference: "retained:profile-prep-grant",
    profile: "hermes-dev-review",
    readbacks,
  });
  assert.equal(ok.verified, true);
  assert.throws(() =>
    core.verifyHermesProfilePreparation({
      hermesQualified: false,
      grantReference: "retained:profile-prep-grant",
      profile: "hermes-dev-review",
      readbacks,
    }),
  );
  assert.throws(() =>
    core.verifyHermesProfilePreparation({
      hermesQualified: true,
      records: { ...core.CANDIDATE_RECORDS, hermes: { ...core.CANDIDATE_RECORDS.hermes, status: "unsupported", supported: false } },
      grantReference: "retained:profile-prep-grant",
      profile: "hermes-dev-review",
      readbacks,
    }),
  );
  assert.throws(() =>
    core.verifyHermesProfilePreparation({
      hermesQualified: true,
      grantReference: "retained:profile-prep-grant",
      profile: "hermes-dev-review",
      readbacks,
      livePaneSlashInjected: true,
    }),
  );
});

test("preparePromptTransport uses non-argv routes for all four qualified clients, never retries oversized payloads, and retries transient failures at most once", () => {
  const prompt = "A".repeat(8192);
  for (const [client, version, expectedRoute] of [
    ["hermes", "0.23.2", "query-file"],
    ["claude-code", "2.1.327", "stdin"],
    ["codex", "0.169.0", "stdin"],
    ["grok-build", "1.0.89", "prompt-file"],
  ]) {
    const t = core.preparePromptTransport({
      client,
      version,
      role: "reviewer",
      session: "rev-1",
      workspace: syntheticWorkspace,
      profile: client === "hermes" ? "hermes-dev-review" : null,
      prompt,
      captureDir: transportCaptures,
    });
    assert.equal(t.action, "ready");
    assert.equal(t.route, expectedRoute);
    assert.equal(t.exceededSafeArgv, true);
    assert.ok(!t.argv.includes(prompt), `${client} leaked prompt into argv`);
    if (client === "hermes") {
      assert.equal(t.profile, "hermes-dev-review");
      assert.equal(t.argv[0], "--profile");
      assert.equal(t.argv[1], "hermes-dev-review");
    }
    if (expectedRoute === "stdin") {
      assert.equal(t.promptFilePath, null);
      assert.ok(Buffer.isBuffer(t.stdinBytes) && t.stdinBytes.length === prompt.length);
    } else {
      assert.ok(t.argv.includes(t.promptFilePath));
    }
  }
  assert.throws(
    () =>
      core.preparePromptTransport({
        client: "hermes",
        version: "0.23.2",
        role: "reviewer",
        session: "rev-1",
        workspace: syntheticWorkspace,
        prompt,
        captureDir: transportCaptures,
      }),
    /verified profile/,
  );
  assert.throws(() =>
    core.preparePromptTransport({
      client: "claude-code",
      version: "2.1.327",
      role: "reviewer",
      session: "rev-1",
      workspace: syntheticWorkspace,
      prompt,
      captureDir: transportCaptures,
      preferredRoute: "prompt-file",
    }),
  );

  const oversized = core.preparePromptTransport({
    client: "claude-code",
    version: "2.1.327",
    role: "reviewer",
    session: "rev-1",
    workspace: syntheticWorkspace,
    prompt,
    captureDir: transportCaptures,
    maxPayloadBytes: 1024,
  });
  assert.equal(oversized.action, "stop");
  assert.equal(oversized.retryAllowed, false);

  const retryOnce = core.preparePromptTransport({
    client: "codex",
    version: "0.169.0",
    role: "implementer",
    session: "impl-1",
    workspace: syntheticWorkspace,
    prompt: "Short assignment",
    captureDir: transportCaptures,
    failure: { transient: true, priorRetries: 0 },
  });
  assert.equal(retryOnce.action, "retry-once");
  assert.equal(retryOnce.retryAllowed, true);

  const exhausted = core.preparePromptTransport({
    client: "codex",
    version: "0.169.0",
    role: "implementer",
    session: "impl-1",
    workspace: syntheticWorkspace,
    prompt: "Short assignment",
    captureDir: transportCaptures,
    failure: { transient: true, priorRetries: 1 },
  });
  assert.equal(exhausted.action, "stop");
  assert.equal(exhausted.retryAllowed, false);
});

test("supervision, process-boundary violations, interaction exposure, view cleanup, and legacy route retirement obey all safety guards", () => {
  const proc = { session: "w-1", pid: 4242, startIdentity: "boot-1", treeIdentity: "tree-4242" };
  const launched = core.superviseWorkerLaunch({
    adapter: "hermes",
    role: "implementer",
    workspace: syntheticWorkspace,
    ...proc,
    scratchRoot: workerScratch,
    herdrEnvPresent: true,
  });
  assert.equal(launched.terminalFirst, true);
  assert.equal(launched.herdrForcedByEnv, false);

  // Violation with verified readback stops process tree and preserves scratchRoot as evidence
  const violation = core.handleWorkerStopOrViolation({
    role: "reviewer",
    reason: "violation",
    violation: "reviewer-write-escalation",
    process: proc,
    scratchRoot: workerScratch,
    identityReadback: { verified: true, immediate: true, process: proc },
  });
  assert.equal(violation.action, "violation-stopped");
  assert.equal(violation.stoppedProcessTree, true);
  assert.equal(violation.cleanedScratchRoot, false);
  assert.equal(violation.preserveScratchRoot, true);
  assert.equal(violation.verdictAccepted, false);

  // Failed identity readback preserves both process tree and scratchRoot
  const unverified = core.handleWorkerStopOrViolation({
    role: "implementer",
    reason: "budget-exhausted",
    process: proc,
    scratchRoot: workerScratch,
    identityReadback: { verified: false, immediate: true, process: proc },
  });
  assert.equal(unverified.action, "preserve-unverified");
  assert.equal(unverified.stoppedProcessTree, false);
  assert.equal(unverified.cleanedScratchRoot, false);

  // Automatic same-session interaction exposure (native-cli and herdr-fallback resume)
  const nativeWait = core.exposeOperatorInteraction({
    attempt: "att-1",
    session: "w-1",
    role: "implementer",
    boundRoute: "native-cli",
    nativeSurface: { available: true, sameSessionVerified: true, session: "w-1", viewId: "tty-1" },
    decision: "pending",
  });
  assert.equal(nativeWait.action, "wait-for-operator");
  assert.equal(nativeWait.chatNotificationSent, false);
  assert.equal(nativeWait.cardAnsweredByAdapter, false);

  const herdrResumeApproved = core.exposeOperatorInteraction({
    attempt: "att-1",
    session: "w-1",
    role: "implementer",
    boundRoute: "herdr-fallback",
    herdrFallback: {
      herdrAvailable: true,
      freshPaneCreated: true,
      perPaneApprovalRequired: false,
      operatorSetupRequired: false,
      paneId: "w1G:p9",
      mode: "resume",
      previousProcessStopped: true,
      oldPid: 4242,
      newPid: 4343,
      sameLogicalSessionVerified: true,
      pendingDecisionPreserved: true,
      concurrentWorker: false,
      taskReplayed: false,
      historicalPaneReused: false,
      session: "w-1",
    },
    decision: "approved",
  });
  assert.equal(herdrResumeApproved.action, "resume-attempt");
  assert.equal(herdrResumeApproved.lifecycleEvents.length, 2);

  // Owned interaction view cleanup
  assert.equal(
    core.cleanupInteractionView({
      viewId: "w1G:p9",
      orchestratorViewId: "w1G:p2",
      ownedByAdapter: true,
      preExistingView: false,
      activeWorkerSession: false,
      identityVerified: true,
      immediate: true,
      operatorInputPresent: false,
    }).removed,
    true,
  );
  assert.equal(
    core.cleanupInteractionView({
      viewId: "w1G:p2",
      orchestratorViewId: "w1G:p2",
      ownedByAdapter: true,
      identityVerified: true,
      immediate: true,
    }).removed,
    false,
  );

  // Retired routes
  const retiredClaude = core.resolveLegacyRouteRequest({ route: "code-tab-phase-roles" });
  assert.equal(retiredClaude.status, "retired-route");
  assert.equal(retiredClaude.redirectAdapter, "claude-code");
  assert.equal(retiredClaude.modifiedInstalledAgents, false);

  const withoutClaude = { ...core.CANDIDATE_RECORDS, "claude-code": { ...core.CANDIDATE_RECORDS["claude-code"], status: "unsupported", supported: false, roles: [] } };
  const retiredNoClaude = core.resolveLegacyRouteRequest({ route: "code-tab-phase-roles", records: withoutClaude });
  assert.equal(retiredNoClaude.claudeCodeSupported, false);
  assert.equal(retiredNoClaude.redirectAdapter, null);

  const retiredHerdr = core.resolveLegacyRouteRequest({ route: "herdr-pane-dispatch", herdrEnvPresent: true });
  assert.equal(retiredHerdr.status, "retired-route");
  assert.equal(retiredHerdr.herdrRole, "interaction-fallback-only");
  assert.equal(retiredHerdr.herdrForcedByEnv, false);
});

test("terminal adapter refuses unsupported hosts before capture, supervision, or handoff", async (t) => {
  const platform = Object.getOwnPropertyDescriptor(process, "platform");
  const launch = t.mock.method(childProcess, "execFile", () => assert.fail("Unexpected launch"));
  const capture = t.mock.method(fs, "open", () => assert.fail("Unexpected capture or handoff read"));
  const publish = t.mock.method(fs, "link", () => assert.fail("Unexpected publication"));
  syncBuiltinESMExports();
  try {
    for (const value of ["darwin", "win32"]) {
      Object.defineProperty(process, "platform", { ...platform, value });
      await assert.rejects(core.executeTerminalAdapterAttempt({
        directory: path.join(os.tmpdir(), "unsupported-attempt"),
        request: { identity: { workspace: syntheticWorkspace } },
        excludedRoots: [],
        runtime: { adapter: "grok-build", client: "grok-build" },
        scratchRoot: workerScratch,
      }), /Stable transport capture binding unavailable/);
    }
    for (const spy of [launch, capture, publish]) assert.equal(spy.mock.callCount(), 0);
  } finally {
    Object.defineProperty(process, "platform", platform);
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
});

test("terminal adapter requires positive quiescence before publication and admission on any host", async () => {
  const scripts = new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/", import.meta.url);
  const adapter = new URL("terminal-adapters.mjs?settlement-test", scripts).href;
  const stub = "data:text/javascript," + encodeURIComponent(`
    export * from ${JSON.stringify(new URL("worker-handoff.mjs", scripts).href)};
    export const fixture = {};
    export const withTransportCapture = (...args) => fixture.capture(...args);
    export const createAttempt = (...args) => fixture.create(...args);
    export const runBoundedWorker = (...args) => fixture.run(...args);
    export const publishResult = (...args) => fixture.publish(...args);
    export const readHandoff = (...args) => fixture.read(...args);
  `);
  const { fixture } = await import(stub);
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (context.parentURL === adapter && specifier === "./worker-handoff.mjs") {
        return { url: stub, shortCircuit: true };
      }
      return nextResolve(specifier, context);
    },
  });
  let execute;
  try {
    ({ executeTerminalAdapterAttempt: execute } = await import(adapter));
  } finally {
    hooks.deregister();
  }

  const directory = path.join(os.tmpdir(), "synthetic-attempt");
  const options = {
    directory,
    request: { identity: { attempt: "attempt-review", role: "reviewer", workspace: syntheticWorkspace }, outcome: "Review" },
    excludedRoots: [],
    runtime: { adapter: "grok-build", client: "grok-build", version: "1.0.89", session: "review-session" },
    scratchRoot: workerScratch,
    transportRoute: "prompt-file",
  };
  const events = [];
  fixture.capture = (_root, _protected, callback) => callback({
    directory: transportCaptures,
    async verify() {},
    async write(target) { events.push(path.basename(target)); },
  });
  fixture.create = async () => ({ requestSha256: "a".repeat(64) });
  fixture.publish = async ({ result }) => events.push(`publish:${result.status}`);
  fixture.read = async () => events.push("read");
  const exit = { outcome: "exit", code: 0, signal: null, stdout: Buffer.from("Verdict: No findings\n"), stderr: Buffer.alloc(0) };
  for (const outcome of ["exit", "surviving-descendants", "timeout", "stdout-quota", "stderr-quota"]) {
    for (const quiescent of [undefined, false, "true"]) {
      events.length = 0;
      fixture.run = async () => ({ ...exit, outcome, quiescent });
      await assert.rejects(execute(options), /no verified quiescence/);
      assert.deepEqual(events, ["prompt.md"]);
    }
  }
  events.length = 0;
  fixture.run = async () => { throw new Error("Worker supervisor failed without quiescence proof"); };
  await assert.rejects(execute(options), /supervisor failed without quiescence proof/);
  assert.deepEqual(events, ["prompt.md"]);

  for (const outcome of ["exit", "surviving-descendants", "timeout", "stdout-quota", "stderr-quota"]) {
    events.length = 0;
    fixture.run = async () => {
      assert.deepEqual(events, ["prompt.md"]);
      events.push("settled");
      return { ...exit, outcome, quiescent: true };
    };
    await execute(options);
    const status = outcome === "exit" ? "completed" : "failed";
    assert.deepEqual(events, ["prompt.md", "settled", "stdout.log", "stderr.log", "exit.txt", `publish:${status}`, "read"]);
  }
});

test("bounded worker settles the original tree after a post-launch capture exception",
  { skip: process.platform !== "linux" && "bounded-worker requires Linux" }, async () => {
    const helper = fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/bounded-worker.py", import.meta.url));
    await promisify(childProcess.execFile)("/usr/bin/python3", ["-I", "-B", "-c", `
import importlib.util
import sys
from unittest.mock import MagicMock, patch

module = importlib.util.spec_from_file_location("bounded_worker", sys.argv[1])
bounded = importlib.util.module_from_spec(module)
module.loader.exec_module(bounded)
worker = MagicMock()
spec = dict(argv=["unused"], cwd="/", env={}, timeoutMs=1000)
failure = OSError("capture registration failed")

with patch.object(bounded.subprocess, "Popen", return_value=worker), \\
     patch.object(bounded.os, "set_blocking", side_effect=failure), \\
     patch.object(bounded, "reap", side_effect=[(False, False), (True, False)]) as reap, \\
     patch.object(bounded, "kill_children") as kill:
    try:
        bounded.run(spec)
    except OSError as error:
        assert error is failure
    else:
        raise AssertionError("capture failure must be propagated")
    assert [call.args for call in reap.call_args_list] == [(worker,), (worker,)]
    assert kill.call_count == 2  # Preflight probe and post-launch cleanup.
`, helper]);
  });

test("executeTerminalAdapterAttempt proves non-argv delivery, protected request/evidence files, persistent turn-end, and resolved native waits",
  { skip: process.platform !== "linux" && "bounded-worker requires Linux" }, async (t) => {
  const root = await mkdtemp(path.join(await realpath(os.tmpdir()), "terminal-adapter-exec-"));
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const workspace = path.join(root, "worktree");
  const profile = path.join(root, "profile");
  const scratchRoot = path.join(root, "scratch");
  await Promise.all([workspace, profile, scratchRoot].map((p) => mkdir(p, { recursive: true })));

  const inputs = Object.fromEntries(
    ["openspec/config.yaml", ...[".openspec.yaml", "proposal.md", "tasks.md", "specs/a/spec.md"].map((p) => `openspec/changes/fixture-change/${p}`)].map((p) => [p, "a".repeat(64)]),
  );
  const request = {
    schemaVersion: 1,
    identity: {
      attempt: "attempt-review-1",
      predecessor: null,
      role: "reviewer",
      change: "fixture-change",
      group: "3",
      task: "3.1",
      action: "3.1",
      workspace,
      plan: "a".repeat(40),
      planDigest: "b".repeat(64),
      candidate: "c".repeat(40),
      inputs,
      implementerSession: "impl-session-1",
    },
    outcome: "Review terminal worker adapters",
    acceptance: ["Focused adapter tests pass"],
    scope: ["skills/autonomous-ai-agents/autonomous-implementation-review/scripts/terminal-adapters.mjs"],
    nonGoals: ["remote publication"],
    authority: {
      orchestrator: "orch-1",
      writer: "orch-1",
      authorSession: "author-1",
      approvalReference: "retained:approval",
      executionReference: "retained:exec",
    },
    restrictions: ["no Git writes", "no tasks.md writes", "no profile writes", "no subagents", "no multiplexers", "read-only"],
    budget: { limit: 2, unit: "cycles" },
    stop: "Stop on failed gate",
    evidenceRoots: [path.join(root, "attempt-1")],
    requiredEvidence: ["native.txt", "stderr.log", "exit.txt", "lifecycle.jsonl", "turn.json"],
    mutablePaths: [],
  };
  const runtime = {
    adapter: "grok-build",
    client: "grok-build",
    version: "1.0.89",
    session: "rev-session-1",
    provider: "xai",
    model: "grok-4.7",
    configurationSource: "per-run-override",
    configurationScope: "launch-scoped",
    readOnly: true,
  };

  // Worker script verifies it received the prompt via prompt-file (not argv), confirms request.md is read-only (0400), and emits Verdict: No findings
  const workerScript = path.join(scratchRoot, "synthetic-worker.mjs");
  await writeFile(
    workerScript,
    [
      'import { readFileSync, writeFileSync } from "node:fs";',
      'import path from "node:path";',
      'const reqPath = path.join(process.env.WORKER_ATTEMPT_DIR, "request.md");',
      'let blockedWrite = false;',
      'try { writeFileSync(reqPath, "tamper"); } catch { blockedWrite = true; }',
      'if (!blockedWrite) process.exit(2);',
      'const prompt = readFileSync(process.env.WORKER_PROMPT_FILE, "utf8");',
      'if (!prompt.includes("Assignment attempt-review-1")) process.exit(3);',
      'process.stderr.write("worker-stderr-trace\\n");',
      'process.stdout.write("Reviewed candidate.\\nVerdict: No findings\\n");',
    ].join("\n"),
  );

  // Rejects custom args that omit transport.argv
  await assert.rejects(
    core.executeTerminalAdapterAttempt({
      directory: path.join(root, "attempt-bad-argv"),
      request: { ...request, evidenceRoots: [path.join(root, "attempt-bad-argv")] },
      excludedRoots: [workspace, profile],
      runtime,
      scratchRoot,
      command: process.execPath,
      args: [workerScript],
      transportRoute: "prompt-file",
    }),
    /transport\.argv/,
  );

  const run = await core.executeTerminalAdapterAttempt({
    directory: path.join(root, "attempt-1"),
    request,
    excludedRoots: [workspace, profile],
    runtime,
    scratchRoot,
    command: process.execPath,
    runnerPrefixArgs: [workerScript],
    transportRoute: "prompt-file",
    completionKind: "turn-end",
    turnId: "turn-42",
    humanWait: {
      boundRoute: "native-cli",
      promptKind: "approval",
      nativeSurface: { available: true, sameSessionVerified: true, session: "rev-session-1", viewId: "tty-rev-1" },
      decision: "approved",
    },
  });

  assert.equal(run.admitted.executionCompleted, true);
  assert.equal(run.admitted.result.verdict, "no_findings");
  assert.equal(run.admitted.result.nativeVerdict, "Verdict: No findings");
  assert.equal(run.admitted.result.completion.kind, "turn-end");
  assert.equal(await readFile(run.transport.captures.stderrPath, "utf8"), "worker-stderr-trace\n");
  assert.equal(await readFile(run.transport.captures.exitPath, "utf8"), "0\n");
  for (const f of ["request.md", "report.md", "native.txt", "stderr.log", "exit.txt", "lifecycle.jsonl", "turn.json", "result.json"]) {
    const st = await stat(path.join(root, "attempt-1", f));
    assert.equal(st.mode & 0o222, 0, `${f} must be sealed 0400`);
    await chmod(path.join(root, "attempt-1", f), 0o400);
  }

  // Empty or non-verdict reviewer stdout never fabricates a completed native review or phantom finding
  const emptyScript = path.join(scratchRoot, "empty-worker.mjs");
  await writeFile(emptyScript, "process.exit(0);\n");
  const emptyRun = await core.executeTerminalAdapterAttempt({
    directory: path.join(root, "attempt-empty"),
    request: {
      ...request,
      identity: { ...request.identity, attempt: "attempt-empty" },
      evidenceRoots: [path.join(root, "attempt-empty")],
      requiredEvidence: ["native.txt", "stderr.log", "exit.txt", "lifecycle.jsonl"],
    },
    excludedRoots: [workspace, profile],
    runtime,
    scratchRoot,
    command: process.execPath,
    runnerPrefixArgs: [emptyScript],
    transportRoute: "prompt-file",
  });
  assert.equal(emptyRun.admitted.executionCompleted, false);
  assert.equal(emptyRun.admitted.result.status, "failed");
  assert.equal(emptyRun.admitted.result.verdict, "unavailable");
  assert.equal(emptyRun.admitted.result.reportKind, "adapter-diagnostic");
  assert.deepEqual(emptyRun.admitted.result.findings, []);

  const mockedAttempt = async (test, name, response, check = () => {}) => {
    const directory = path.join(root, name);
    const execute = (options = {}) => core.executeTerminalAdapterAttempt({
      directory,
      request: {
        ...request,
        identity: { ...request.identity, attempt: name },
        evidenceRoots: [directory],
        requiredEvidence: ["native.txt", "stderr.log", "exit.txt", "lifecycle.jsonl"],
      },
      excludedRoots: [workspace, profile],
      runtime,
      scratchRoot,
      transportRoute: "prompt-file",
      ...options,
    });
    const nativeOpen = fs.open;
    const opens = test.mock.method(fs, "open", (...args) => nativeOpen(...args));
    const launch = response && test.mock.method(childProcess, "execFile", (_cmd, _args, options, done) => ({
      stdin: {
        on() {},
        end(input) {
          const spec = JSON.parse(input);
          assert.equal(spec.stdoutLimit, 4 * 1024 * 1024);
          assert.equal(spec.stderrLimit, 1024 * 1024);
          assert.ok(options.maxBuffer < 8 * 1024 * 1024);
          const { stdout, stderr, ...settlement } = response(spec);
          done(null, JSON.stringify({
            stdout: Buffer.from(stdout ?? "Verdict: No findings\n").toString("base64"),
            stderr: Buffer.from(stderr ?? "").toString("base64"),
            ...settlement,
          }));
        },
      },
    }));
    syncBuiltinESMExports();
    const verifyNoHandoff = async () => {
      await assert.rejects(stat(path.join(directory, "result.json")), { code: "ENOENT" });
      assert.equal(opens.mock.calls.filter(({ arguments: [p] }) => p === path.join(directory, "request.md")).length, 1);
    };
    try {
      await check({ execute, launch, opens, verifyNoHandoff });
    } finally {
      test.mock.restoreAll();
      syncBuiltinESMExports();
    }
  };
  const settled = { quiescent: true, outcome: "exit", code: 0, signal: null };
  await t.test("empty group without verified descendant coverage blocks both handoff operations", async (test) => {
    await mockedAttempt(test, "uncertain-coverage", () => ({
      ...settled, quiescent: false, groupEmpty: true, descendantCoverage: "unknown",
    }), async ({ execute, verifyNoHandoff }) => {
      await assert.rejects(execute(), /no verified quiescence/);
      await verifyNoHandoff();
    });
  });
  for (const outcome of ["surviving-descendants", "timeout"]) {
    await t.test(`verified ${outcome} retains only a failed handoff with bounded captures`, async (test) => {
      await mockedAttempt(test, outcome, () => ({ ...settled, outcome }), async ({ execute }) => {
        const { admitted } = await execute();
        assert.equal(admitted.executionCompleted, false);
        assert.equal(admitted.result.status, "failed");
      });
    });
  }
  await t.test("Linux subreaper settles a detached child before retaining the failed handoff", async (test) => {
    const fixture = path.join(scratchRoot, "detached-worker.mjs");
    await writeFile(fixture, `
import { spawn } from "node:child_process";
const child = spawn(process.execPath, ["-e", "setTimeout(() => {}, 5000)"], {
  detached: true,
  stdio: "ignore",
});
child.once("spawn", () => {
  console.log("Verdict: No findings");
  child.unref();
});
`);
    await mockedAttempt(test, "real-detached", null, async ({ execute }) => {
      const { admitted, expected } = await execute({ runnerPrefixArgs: [fixture] });
      assert.equal(admitted.executionCompleted, false);
      assert.equal(admitted.result.reportKind, "adapter-diagnostic");
      assert.equal(admitted.result.verdict, "unavailable");
      const lines = (await readFile(path.join(expected.directory, "lifecycle.jsonl"), "utf8")).trimEnd().split("\n");
      assert.deepEqual(JSON.parse(lines.at(-1)).supervisor, { outcome: "surviving-descendants", quiescent: true });
    });
  });
  for (const [stream, fd, cap] of [["stdout", 1, 4 * 1024 * 1024], ["stderr", 2, 1024 * 1024]]) {
    await t.test(`production capture retains only ${stream}'s capped prefix`, async (test) => {
      const fixture = path.join(scratchRoot, stream + "-chunks.mjs");
      await writeFile(fixture, [
        'import { writeSync } from "node:fs";',
        `const chunk = Buffer.alloc(8192, 97);
        for (let remaining = ${cap - 2}; remaining > 0;) {
          remaining -= writeSync(${fd}, chunk, 0, Math.min(remaining, chunk.length));
        }
        writeSync(${fd}, "WXYZ");`,
      ].join("\n"));
      await mockedAttempt(test, stream + "-quota", null, async ({ execute }) => {
        const { admitted, transport } = await execute({ runnerPrefixArgs: [fixture] });
        const capturePath = transport.captures[stream + "Path"];
        const fixtureCapture = path.join(scratchRoot, path.basename(path.dirname(capturePath)), stream + ".log");
        assert.equal(capturePath, fixtureCapture);
        const bytes = await readFile(fixtureCapture);
        assert.equal(bytes.length, cap);
        assert.equal(bytes.subarray(-4).toString(), "aaWX");
        const lifecycle = (await readFile(path.join(root, stream + "-quota", "lifecycle.jsonl"), "utf8")).trim().split("\n");
        assert.deepEqual(JSON.parse(lifecycle.at(-1)).supervisor, { outcome: stream + "-quota", quiescent: true });
        assert.equal(admitted.executionCompleted, false);
      });
    });
  }
  await t.test("invalid stream size blocks handoff and writes no stream capture", async (test) => {
    await mockedAttempt(test, "unverified-quota", ({ stderrLimit }) => ({
      ...settled, stderr: Buffer.alloc(stderrLimit + 1),
    }), async ({ execute, opens, verifyNoHandoff }) => {
      await assert.rejects(execute(), /capture limit unverifiable/);
      assert.ok(!opens.mock.calls.some(({ arguments: [p] }) => p.endsWith("/stdout.log")));
      await verifyNoHandoff();
    });
  });
  await t.test("losing the stable capture binding blocks creation and handoff", async (test) => {
    let launched = false;
    await mockedAttempt(test, "lost-binding", () => {
      launched = true;
      return settled;
    }, async ({ execute, opens, verifyNoHandoff }) => {
      const nativeRealpath = fs.realpath;
      test.mock.method(fs, "realpath", async (p) => {
        const resolved = await nativeRealpath(p);
        return launched && p.startsWith("/proc/self/fd/") ? path.join(root, "unbound") : resolved;
      });
      syncBuiltinESMExports();
      await assert.rejects(execute(), /binding lost/);
      const captureWrites = opens.mock.calls.filter(({ arguments: [p, flags] }) =>
        p.startsWith("/proc/self/fd/") && (flags & constants.O_CREAT) !== 0);
      assert.deepEqual(captureWrites.map(({ arguments: [p] }) => path.basename(p)), ["prompt.md"]);
      assert.ok((captureWrites[0].arguments[1] & (constants.O_EXCL | constants.O_NOFOLLOW)) ===
        (constants.O_EXCL | constants.O_NOFOLLOW));
      await verifyNoHandoff();
    });
  });
  await t.test("a lost parent binding before the prompt write prevents all capture file creation", async (test) => {
    await mockedAttempt(test, "lost-before-prompt", () => assert.fail("Unexpected native launch"), async ({ execute, opens, launch, verifyNoHandoff }) => {
      const nativeRealpath = fs.realpath;
      const transportNames = new Set(["prompt.md", "stdout.log", "stderr.log", "exit.txt", "last-message.txt"]);
      const isTransport = (p) => typeof p === "string" &&
        (p.startsWith("/proc/self/fd/") || p.startsWith(scratchRoot + path.sep) || transportNames.has(path.basename(p)));
      const fileMutators = ["writeFile", "appendFile", "truncate", "copyFile", "rename", "link", "symlink"].map((method) => {
        const native = fs[method];
        return test.mock.method(fs, method, (...args) => native(...args));
      });
      let verifiedCapture = false;
      test.mock.method(fs, "realpath", async (p) => {
        const resolved = await nativeRealpath(p);
        if (path.basename(resolved).startsWith("transport-")) {
          if (verifiedCapture) return path.join(root, "unbound");
          verifiedCapture = true;
        }
        return resolved;
      });
      syncBuiltinESMExports();
      await assert.rejects(execute(), /binding lost/);
      assert.equal(launch.mock.callCount(), 0);
      const mutatingOpens = opens.mock.calls.filter(({ arguments: [p, flags] }) =>
        isTransport(p) &&
        (typeof flags === "number" ? (flags & (constants.O_CREAT | constants.O_TRUNC | constants.O_WRONLY | constants.O_RDWR)) !== 0 :
          /[wa+]/.test(flags)));
      assert.deepEqual(mutatingOpens, []);
      for (const mutation of fileMutators) {
        assert.deepEqual(mutation.mock.calls.filter(({ arguments: args }) => args.slice(0, 2).some(isTransport)), []);
      }
      await verifyNoHandoff();
    });
  });
  await t.test("unavailable binding stops before launch or attempt creation", async (test) => {
    await mockedAttempt(test, "missing-binding", () => assert.fail("Unexpected native launch"), async ({ execute, opens, launch }) => {
      test.mock.method(fs, "statfs", async () => ({ type: 0 }));
      syncBuiltinESMExports();
      await assert.rejects(execute(), /binding unavailable/);
      assert.equal(launch.mock.callCount(), 0);
      assert.equal(opens.mock.callCount(), 0);
    });
  });
  await t.test("a no-follow refusal on the anchored target blocks handoff", async (test) => {
    await mockedAttempt(test, "unsafe-target", () => settled, async ({ execute, opens, verifyNoHandoff }) => {
      const original = fs.open;
      test.mock.method(fs, "open", (p, flags, ...rest) => {
        if (p.endsWith("/stdout.log")) {
          assert.match(p, /^\/proc\/self\/fd\/\d+\/stdout\.log$/);
          assert.equal(flags & (constants.O_EXCL | constants.O_NOFOLLOW | constants.O_TRUNC),
            constants.O_EXCL | constants.O_NOFOLLOW);
          throw Object.assign(new Error("Target exists"), { code: "EEXIST" });
        }
        return original(p, flags, ...rest);
      });
      syncBuiltinESMExports();
      await assert.rejects(execute(), { code: "EEXIST" });
      assert.ok(!opens.mock.calls.some(({ arguments: [p] }) => p.endsWith("/stderr.log")));
      await verifyNoHandoff();
    });
  });
  const hermesCommand = path.join(root, "hermes");
  const hermesRuntime = { ...runtime, adapter: "hermes", client: "hermes", version: "0.23.2", profile: "test-profile" };
  const hermesWorker = `#!/bin/sh
[ "$1" = --profile ] && [ "$2" = test-profile ] && [ "$3" = chat ] &&
  [ "$4" = --query-file ] && [ "$6" = --oneshot ] || exit 2
if [ "$5" = - ]; then
  IFS= read -r assignment
else
  IFS= read -r assignment < "$5"
fi
[ "$assignment" = '# Assignment hermes-local' ] || exit 3
echo 'Verdict: No findings'
`;
  await writeFile(hermesCommand, hermesWorker, { mode: 0o700 });
  const localCli = {
    route: "in-tree", profile: hermesRuntime.profile, version: hermesRuntime.version,
    transport: "stdin", role: "reviewer", scratchRoot,
    executable: { path: hermesCommand, sha256: createHash("sha256").update(hermesWorker).digest("hex") },
  };
  const hermesRecords = (qualification) => ({
    ...core.CANDIDATE_RECORDS,
    hermes: { ...core.CANDIDATE_RECORDS.hermes, localCli: qualification },
  });
  const hermesOptions = { runtime: hermesRuntime, command: hermesCommand, transportRoute: "stdin" };
  await t.test("Hermes refuses gateway and unverified routes before capture or launch", async (test) => {
    await mockedAttempt(test, "hermes-gateway", () => assert.fail("Unexpected native launch"), async ({ execute, launch }) => {
      const mkdirs = test.mock.method(fs, "mkdtemp", () => assert.fail("Unexpected capture creation"));
      syncBuiltinESMExports();
      for (const overrides of [
        {},
        { transportRoute: "query-file" },
        { records: hermesRecords({ ...localCli, route: "gateway" }) },
        { records: hermesRecords({ ...localCli, profile: "other-profile" }) },
        { records: hermesRecords(localCli), transportRoute: "query-file" },
        { records: hermesRecords(localCli), args: ["gateway"] },
        { records: hermesRecords(localCli), runnerPrefixArgs: ["gateway"] },
      ]) {
        await assert.rejects(execute({ ...hermesOptions, ...overrides }), /Hermes requires qualified in-tree execution/);
      }
      const stalePin = { ...localCli, executable: { ...localCli.executable, sha256: "0".repeat(64) } };
      await assert.rejects(execute({ ...hermesOptions, records: hermesRecords(stalePin) }), /Executable SHA-256 pin mismatch/);
      assert.equal(launch.mock.callCount(), 0);
      assert.equal(mkdirs.mock.callCount(), 0);
    });
  });
  await t.test("a qualified profile-bound Hermes CLI completes through the real supervisor", async (test) => {
    await mockedAttempt(test, "hermes-local", null, async ({ execute }) => {
      const run = await execute({ ...hermesOptions, records: hermesRecords(localCli) });
      assert.equal(run.transport.profile, hermesRuntime.profile);
      assert.equal(run.admitted.executionCompleted, true);
      assert.equal(run.admitted.result.nativeVerdict, "Verdict: No findings");
      const lifecycle = await readFile(path.join(run.expected.directory, "lifecycle.jsonl"), "utf8");
      assert.deepEqual(JSON.parse(lifecycle.trim().split("\n").at(-1)).supervisor, { outcome: "exit", quiescent: true });
    });
  });
  await t.test("overlapping scratch refuses before creating any directory", async (test) => {
    await mockedAttempt(test, "overlap", () => assert.fail("Unexpected native launch"), async ({ execute, launch }) => {
      const alias = path.join(root, "profile-alias");
      await fs.symlink(scratchRoot, alias);
      const mkdirs = ["mkdir", "mkdtemp"].map((method) =>
        test.mock.method(fs, method, () => assert.fail("Unexpected directory creation")));
      syncBuiltinESMExports();
      for (const options of [
        { scratchRoot: workspace },
        { directory: path.join(scratchRoot, "nested-attempt") },
        { excludedRoots: [workspace, scratchRoot] },
        { excludedRoots: [workspace, alias] },
      ]) await assert.rejects(execute(options), /scratch overlaps a protected root/);
      assert.equal(launch.mock.callCount(), 0);
      assert.ok(mkdirs.every((spy) => spy.mock.callCount() === 0));
    });
  });
  const codexRuntime = { ...runtime, adapter: "codex", client: "codex", version: "0.169.0" };
  const transcript = (...items) => [
    { type: "thread.started", thread_id: "native-codex-session" }, { type: "turn.started" },
    ...items.map((item) => ({ type: "item.completed", item })),
    { type: "turn.completed", usage: { input_tokens: 10, output_tokens: 5 } },
  ].map((event) => JSON.stringify(event)).join("\n") + "\n";
  await t.test("Codex admits the final assistant verdict and retains raw JSONL separately", async (test) => {
    const answer = "Reviewed the candidate.\nVerdict: No findings";
    const stdout = transcript(
      { type: "agent_message", id: "item_0", text: "Working." },
      { type: "reasoning", id: "item_1", text: "Checking evidence." },
      { type: "agent_message", id: "item_2", text: answer },
    );
    await mockedAttempt(test, "codex-stdout", (spec) => {
      assert.equal(spec.argv.at(-1), "--json");
      assert.ok(!spec.argv.includes("-o"));
      return { ...settled, stdout };
    }, async ({ execute }) => {
      const { admitted, transport } = await execute({
        runtime: codexRuntime,
        transportRoute: "stdin",
      });
      assert.equal(admitted.executionCompleted, true);
      assert.equal(admitted.result.nativeVerdict, "Verdict: No findings");
      assert.equal(await readFile(path.join(root, "codex-stdout", "report.md"), "utf8"), answer);
      assert.equal(await readFile(path.join(root, "codex-stdout", "stdout.jsonl"), "utf8"), stdout);
      assert.ok(!transport.argv.includes("-o"));
    });
  });
  await t.test("Codex refuses a verdict outside a completed assistant message", async (test) => {
    const stdout = transcript({ type: "reasoning", id: "item_0", text: "Verdict: No findings" });
    await mockedAttempt(test, "codex-no-final-message", () => ({ ...settled, stdout }), async ({ execute }) => {
      const { admitted } = await execute({ runtime: codexRuntime, transportRoute: "stdin" });
      assert.equal(admitted.executionCompleted, false);
      assert.equal(admitted.result.nativeVerdict, null);
      assert.equal(admitted.result.reportKind, "adapter-diagnostic");
    });
  });
});
