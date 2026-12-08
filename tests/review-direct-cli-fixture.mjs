import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { directReviewHost, reviewerEnvironmentDigest, reviewerEnvironmentRoots, reviewerHelp, reviewerProvider } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs";
import { resolveInstalledExecutable } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-discovery.mjs";
import { reviewBackends } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs";
import { hash, jsonBytes, prepareExport } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs";
import { session } from "./review-direct-fixture.mjs";
import { reviewFixtureCommand } from "./review-command-fixture.mjs";

export const grokHelp = { args: ["--no-auto-update", "--help"],
  flags: ["--single", "--session-id", "--tools", "--allow", "--no-subagents", "--disable-web-search"] };

export async function runFixture(f, ...args) {
  const offlinePath = process.platform === "win32" ? f.gitDirs : f.file("empty-path");
  const env = args[0] === "--verify" ? { ...f.env, PATH: offlinePath } : f.env;
  return f.withDiscovery(() => reviewFixtureCommand(env, args));
}

export async function prepareFixture(f) {
  const prep = (await runFixture(f, "--prepare", ...f.flags, ...f.hostFlags));
  assert.match(prep.runtime?.supervisor.executableSha256 ?? "", /^[a-f0-9]{64}$/, JSON.stringify(prep));
  Object.assign(f.expect, prep);
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  return prep;
}

// Bind expectations to the synthetic fixture's known executable and help.
// The actual mode still performs full runtime and supervisor observation and
// rejects this expectation if any installed bytes or capabilities differ.
export async function seedPreparedExport(f) {
  const config = directReviewHost(JSON.parse(await readFile(f.file("host.json"), "utf8")));
  const versions = { claude: "2.1.332", codex: "0.130.0", grok: "0.2.0", pi: "1.5.2", agy: "1.6.0" };
  if (!versions[config.client]) return prepareFixture(f);
  const executable = resolveInstalledExecutable(config.client, { searchPath: f.env.PATH });
  const python = resolveInstalledExecutable(process.platform === "win32" ? "python" : "python3", { searchPath: f.env.PATH });
  const version = versions[config.client];
  const runtime = { ...config.reviewer, provider: reviewerProvider(config.reviewer), version,
    executableSha256: hash(await readFile(executable)),
    environmentRootsSha256: reviewerEnvironmentDigest(reviewerEnvironmentRoots(executable, python), config),
    capabilitySha256: hash(jsonBytes(reviewerHelp(config.reviewer, version, config.proofLevel))),
    supervisor: { backend: reviewBackends[process.platform], executableSha256: hash(await readFile(python)) } };
  Object.assign(f.expect, { exportSha256: await prepareExport(f.file("export"), f.request, null), runtime,
    maxBudgetUsd: config.maxBudgetUsd, ...(config.proofLevel ? { proofLevel: config.proofLevel } : {}) });
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  return f.expect;
}

export async function replayFixture(f, phase) {
  const launch = (await runFixture(f, "--mode", f.request.mode, ...f.flags, ...f.hostFlags, ...f.admissionFlags, ...f.evidenceFlags));
  assert.equal(launch.phase, phase, JSON.stringify(launch));
  f.expect.statusSha256 = launch.statusSha256;
  await writeFile(f.file("expect.json"), jsonBytes(f.expect));
  const verified = (await runFixture(f, "--verify", ...f.flags, ...f.evidenceFlags));
  assert.equal(verified.phase, phase);
  assert.equal(verified.deliveryAccepted, false);
  return { launch, verified };
}

export async function qualifyFixture(f, prep) {
  const filename = f.file("admission.json");
  const admission = JSON.parse(await readFile(filename, "utf8"));
  const nativeQualification = { schemaVersion: 1, kind: "native-reviewer-qualification", reference: "fixture-qualification",
    accountReference: "fixture-account", verified: true, runtimeSha256: hash(jsonBytes(prep.runtime)),
    configurationSha256: f.expect.configurationSha256, proofLevel: prep.proofLevel };
  await writeFile(filename, jsonBytes({ ...admission, nativeQualification }));
}
