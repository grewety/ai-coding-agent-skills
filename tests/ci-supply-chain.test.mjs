import { configureFixtureGit } from "./git-fixture-maintenance.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, link, mkdir, mkdtemp, open, readFile, readdir, rename, rm, symlink, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Script, runInNewContext } from "node:vm";
import { parseDocument } from "yaml";

const removeTempDirOptions = { recursive: true, force: true, maxRetries: 6, retryDelay: 50 };

const actionPin = /^([\w.-]+\/[\w.-]+(?:\/[\w.-]+)*)@[0-9a-f]{40}$/;
const localWorkflow = /^(?:\.\/|\$\/)\.github\/workflows\/[^/@\\\r\n]+\.ya?ml$/;

function readKeyword(mapping, keyword, location) {
  const variant = Object.keys(mapping).find((key) => key !== keyword && key.toLowerCase() === keyword);
  assert.equal(variant, undefined, `${location}: use canonical key ${keyword} instead of ${variant}`);
  return mapping[keyword];
}

function isLocalReference(uses, isStep) {
  if (!isStep) return localWorkflow.test(uses);
  if (uses.startsWith("./")) return true;
  if (!uses.startsWith("$/")) return false;
  return uses.slice(2).split("/").every((part) =>
    /^[^@\\\r\n]+$/.test(part) && part !== "." && part !== "..");
}

function checkReference(document, keys, entry, location) {
  const uses = readKeyword(entry, "uses", location);
  if (!Object.hasOwn(entry, "uses")) return;
  assert.equal(typeof uses, "string", `${location}: uses must be a string`);
  const isStep = keys[2] === "steps";
  if (isLocalReference(uses, isStep)) return;

  const pin = actionPin.exec(uses);
  assert.ok(pin, `${location}: ${uses} must use a full 40-character lowercase hexadecimal commit SHA`);

  const usesNode = document.getIn([...keys, "uses"], true);
  assert.match(usesNode?.comment?.trim() ?? "", /^v\d+$/, `${location}: ${uses} must have an inline major-version comment`);

  const requiredInput = {
    "actions/checkout": "persist-credentials",
    "actions/setup-node": "package-manager-cache",
  }[pin[1].toLowerCase()];
  if (isStep && requiredInput) {
    const inputs = readKeyword(entry, "with", location);
    const value = readKeyword(inputs ?? {}, requiredInput, `${location}.with`);
    assert.equal(value, false, `${location}: ${uses} must set ${requiredInput}: false`);
  }
}

function assertMapping(value, location) {
  assert.ok(value && typeof value === "object" && !Array.isArray(value), `${location}: expected a mapping`);
}

function checkInstallScripts(script, location) {
  const install = /\b(?:npm|Invoke-TimedNpm)\s+(?:ci|install-ci-test|install|it|i)(?=\s|$)/i;
  for (const command of script.split(/[\r\n;&|]/)) {
    const match = install.exec(command);
    if (!match) continue;
    const tail = command.slice(match.index + match[0].length);
    const args = tail.split(/\s+#|\s+--(?:\s|$)/)[0].trim().split(/\s+/);
    assert.ok(args.includes("--ignore-scripts") && !args.some(arg => /^--(?:no-ignore-scripts|ignore-scripts=)/.test(arg)),
      location + ": npm installs require --ignore-scripts");
  }
}

function checkWorkflowActions(source, workflowPath) {
  const document = parseDocument(source);
  assert.equal(document.errors.length, 0, `${workflowPath}: ${document.errors.join("\n")}`);

  const workflow = document.toJS();
  assertMapping(workflow, workflowPath);
  assert.doesNotMatch(JSON.stringify(workflow), /NPM_TOKEN|NODE_AUTH_TOKEN/i, workflowPath + ": npm tokens are forbidden");
  const jobs = readKeyword(workflow, "jobs", workflowPath);
  assertMapping(jobs, `${workflowPath}: jobs`);
  for (const [jobId, job] of Object.entries(jobs)) {
    const jobKeys = ["jobs", jobId];
    const location = `${workflowPath}: jobs.${jobId}`;
    assertMapping(job, location);
    checkReference(document, jobKeys, job, location);
    const steps = readKeyword(job, "steps", location);
    if (steps === undefined) continue;
    assert.ok(Array.isArray(steps), `${location}.steps: expected a sequence`);
    for (const [index, step] of steps.entries()) {
      const stepLocation = `${location}.steps[${index}]`;
      assertMapping(step, stepLocation);
      checkInstallScripts(step.run ?? "", stepLocation);
      checkReference(document, [...jobKeys, "steps", index], step, stepLocation);
    }
  }
}

async function checkWorkflowDirectory(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const workflows = entries.filter(({ name }) => /\.ya?ml$/.test(name));
  workflows.sort((a, b) => a.name.localeCompare(b.name, "en"));
  for (const required of ["ci.yml", "publish-skills.yml"]) {
    assert.ok(workflows.some(({ name }) => name === required), `${directory}: missing required workflow ${required}`);
  }
  for (const entry of workflows) {
    const workflowPath = path.join(directory, entry.name);
    assert.ok(entry.isFile(), `${workflowPath}: expected a regular workflow file`);
    checkWorkflowActions(await readFile(workflowPath, "utf8"), workflowPath);
  }
}

test("all workflow files enforce action pins, checkout, cache and npm safeguards", async () => {
  await checkWorkflowDirectory(fileURLToPath(new URL("../.github/workflows/", import.meta.url)));
});

test("the runner benchmark is dispatch-only and inherits read-only contents access", async () => {
  const source = await readFile(new URL("../.github/workflows/ci-runner-benchmark.yml", import.meta.url), "utf8");
  checkWorkflowActions(source, "ci-runner-benchmark.yml");
  const workflow = parseDocument(source).toJS();
  assert.deepEqual(Object.keys(workflow.on), ["workflow_dispatch"]);
  assert.deepEqual(workflow.permissions, { contents: "read" });
  assert.deepEqual(workflow.concurrency, {
    group: "${{ github.workflow }}-${{ inputs.provider }}-${{ github.run_id }}",
    "cancel-in-progress": false,
  });

  const nativeSteps = (await readCi()).jobs["verify-native"].steps;
  const nativeActions = new Map(nativeSteps.filter(step => step.uses).map(step => [step.uses, step.with]));
  const benchmarkActions = new Set();
  for (const [name, job] of Object.entries(workflow.jobs)) {
    for (const key of ["permissions", "uses", "secrets", "environment"]) {
      assert.equal(readKeyword(job, key, name), undefined);
    }
    assert.ok(Number.isInteger(job["timeout-minutes"]) && job["timeout-minutes"] > 0, name);
    assert.notEqual(job.name, "verify");
    assert.notEqual(name, "verify");
    for (const step of job.steps) {
      if (step.uses) {
        assert.ok(nativeActions.has(step.uses), step.uses);
        assert.deepEqual(step.with, nativeActions.get(step.uses));
        benchmarkActions.add(step.uses);
      }
      assert.doesNotMatch(step.run ?? "", /\$\{\{/, step.name);
    }
  }
  assert.deepEqual(benchmarkActions, new Set(nativeActions.keys()));
});

function checkVerifyPermissions(workflow) {
  assert.deepEqual(readKeyword(workflow, "permissions", "ci.yml"), { contents: "read" });
  for (const [name, job] of Object.entries(workflow.jobs)) {
    assert.deepEqual(readKeyword(job, "permissions", `ci.yml: jobs.${name}`), name === "verify" ? { actions: "read" } : undefined);
  }
}

async function readCi() {
  return readWorkflow("ci.yml");
}

async function readWorkflow(file) {
  const source = await readFile(new URL(`../.github/workflows/${file}`, import.meta.url), "utf8");
  return parseDocument(source).toJS();
}

function resolveBash() {
  if (process.platform !== "win32") return "bash";
  // Git for Windows reports <root>/mingw64/libexec/git-core. Avoid WSL stubs on PATH.
  const execPath = execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim();
  const root = path.resolve(execPath, "../../..");
  for (const dir of ["bin", "usr/bin"]) {
    const bash = path.join(root, dir, "bash.exe");
    if (existsSync(bash)) return bash;
  }
  throw new Error("Cannot locate Git for Windows Bash relative to " + execPath);
}

let bash;
function bashStatus(run, cwd, env) {
  bash ??= resolveBash();
  const result = spawnSync(bash, ["--noprofile", "--norc", "-eo", "pipefail", "-c", run], {
    cwd, env: { ...process.env, ...env }, encoding: "utf8",
  });
  if (result.error) throw result.error;
  assert.notEqual(result.status, null, result.stderr);
  return result.status;
}

test("workflow scripts only interpolate the fixed numeric native CI shard pair", async () => {
  const nativeShard = "npm run test:shard -- --shard ${{ matrix.shard }}/${{ matrix.total_shards }}";
  const scripts = [];
  for (const file of ["ci.yml", "ci-runner-benchmark.yml", "publish-skills.yml", "release.yml"]) {
    for (const [job, { steps }] of Object.entries((await readWorkflow(file)).jobs)) {
      for (const step of steps) {
        if (step.run?.includes("${{")) scripts.push([file, job, step.run]);
      }
    }
  }
  assert.deepEqual(scripts, [["ci.yml", "verify-native", nativeShard]]);
});

test("managed benchmarks require an exact upstream main ref before planning runners", async () => {
  const { plan, benchmark } = (await readWorkflow("ci-runner-benchmark.yml")).jobs;
  const [guard] = plan.steps;
  assert.equal(guard.if, "inputs.provider != 'github'");
  assert.equal(benchmark.needs, "plan");
  assert.deepEqual(benchmark.steps.find(({ uses }) => uses?.startsWith("actions/checkout@")).with,
    { "persist-credentials": false }, "checkout uses the dispatch event commit by default");
  const repository = "grewety/ai-coding-agent-skills";
  for (const [repo, ref, expected] of [
    [repository, "refs/heads/main", 0],
    [repository, "refs/heads/Main", 1],
    [repository, "refs/heads/topic", 1],
    [repository, "refs/tags/main", 1],
    ["another/ai-coding-agent-skills", "refs/heads/main", 1],
  ]) {
    assert.equal(bashStatus(guard.run, undefined, { GITHUB_REPOSITORY: repo, GITHUB_REF: ref }), expected, ref);
  }
});

test("verification preserves triggers, permissions and the mutually exclusive job graph", async () => {
  const workflow = await readCi();
  assert.deepEqual(readKeyword(workflow, "on", "ci.yml"), {
    push: { branches: ["main"] },
    pull_request: null,
  });
  assert.deepEqual(workflow.concurrency, {
    group: "${{ github.event_name == 'push' && format('{0}-{1}-{2}', github.workflow, github.ref, github.sha) || format('{0}-{1}', github.workflow, github.ref) }}",
    "cancel-in-progress": "${{ github.event_name == 'pull_request' }}",
  });
  const groupFor = (event_name, ref, sha) => runInNewContext(workflow.concurrency.group.slice(4, -3), {
    github: { event_name, workflow: workflow.name, ref, sha },
    format: (template, ...values) => template.replace(/\{(\d+)\}/g, (_, index) => values[index]),
  });
  const earlier = "a".repeat(40);
  const later = "b".repeat(40);
  assert.notEqual(groupFor("push", "refs/heads/main", earlier), groupFor("push", "refs/heads/main", later));
  assert.equal(groupFor("pull_request", "refs/pull/42/merge", earlier), groupFor("pull_request", "refs/pull/42/merge", later));
  checkVerifyPermissions(workflow);
  const { classify, "verify-fast": fast, "verify-native": native, verify } = workflow.jobs;
  assert.deepEqual(Object.keys(workflow.jobs).sort(), ["classify", "verify", "verify-fast", "verify-native"]);
  assert.equal(classify["runs-on"], "ubuntu-latest");
  assert.equal(classify.needs, undefined);
  assert.equal(classify.if, undefined);
  assert.deepEqual(classify.outputs, {
    fast_path: "${{ steps.paths.outputs.fast_path }}",
    use_blacksmith: "${{ steps.paths.outputs.use_blacksmith }}",
    matrix: "${{ steps.paths.outputs.matrix }}",
    ci_blacksmith_job_max_seconds: "${{ steps.paths.outputs.ci_blacksmith_job_max_seconds }}",
  });
  const [checkout, classifier] = classify.steps;
  assert.match(checkout.uses, /^actions\/checkout@/);
  assert.equal(checkout.id, "checkout");
  assert.equal(checkout.if, undefined);
  assert.equal(checkout["continue-on-error"], true);
  assert.deepEqual(checkout.with, { ref: "${{ github.sha }}", "fetch-depth": 0, "persist-credentials": false });
  assert.equal(classifier.id, "paths");
  assert.equal(classifier.if, "${{ !cancelled() }}");
  const { GITHUB_HOSTED_MATRIX, BLACKSMITH_MATRIX, ...eventEnv } = classifier.env;
  assert.ok(GITHUB_HOSTED_MATRIX && BLACKSMITH_MATRIX);
  assert.doesNotMatch(classifier.run, /\$\{\{\s*github\./);
  assert.deepEqual(eventEnv, {
    EVENT_NAME: "${{ github.event_name }}",
    REPOSITORY: "${{ github.repository }}",
    HEAD_REPOSITORY: "${{ github.event.pull_request.head.repo.full_name }}",
    CHECKOUT_OUTCOME: "${{ steps.checkout.outcome }}",
    BASE_SHA: "${{ github.event.pull_request.base.sha }}",
    HEAD_SHA: "${{ github.event.pull_request.head.sha }}",
    MERGE_SHA: "${{ github.sha }}",
    PUSH_REF: "${{ github.ref }}",
    BEFORE_SHA: "${{ github.event.before }}",
    PUSH_FORCED: "${{ github.event.forced }}",
  });
  assert.equal(fast.needs, "classify");
  assert.equal(fast.if, "${{ needs.classify.result == 'success' && needs.classify.outputs.fast_path == 'true' }}");
  assert.equal(native.needs, "classify");
  assert.equal(native.if,
    "${{ !cancelled() && needs.classify.outputs.matrix != '' && (needs.classify.result != 'success' || needs.classify.outputs.fast_path != 'true') }}");
  const nativeCondition = native.if.slice(4, -3);
  const cancelledRun = {
    cancelled: () => true,
    github: { event_name: "pull_request" },
    needs: { classify: { result: "cancelled", outputs: {} } },
  };
  assert.equal(runInNewContext(nativeCondition, cancelledRun), false);
  for (const [result, fastPath, matrix, expected] of [
    ["failure", "", "", false],
    ["skipped", "", "", false],
    ["success", "true", "{…}", false],
    ["success", "false", "{…}", true],
  ]) {
    for (const event_name of ["pull_request", "push"]) {
      const event = {
        cancelled: () => false,
        github: { event_name },
        needs: { classify: { result, outputs: { fast_path: fastPath, matrix } } },
      };
      assert.equal(runInNewContext(nativeCondition, event), expected,
        `verify-native on ${event_name} for classifier result ${result} and fast_path ${fastPath}`);
      assert.equal(runInNewContext(fast.if.slice(4, -3), event), result === "success" && fastPath === "true");
    }
  }
  assert.equal(native["runs-on"], "${{ matrix.os }}");
  assert.equal(native.name, "Verify skills (${{ matrix.label }})");
  assert.equal(native.strategy.matrix, "${{ fromJSON(needs.classify.outputs.matrix) }}");
  assert.equal(native.strategy["fail-fast"], false);
  for (const job of [native, fast]) {
    const setupNode = job.steps.find(({ uses }) => uses?.startsWith("actions/setup-node@"));
    assert.equal(setupNode?.with["node-version"], 22);
  }
  assert.deepEqual(native.steps.filter(({ run }) => run?.startsWith("npm ")), [
    { run: "npm ci --ignore-scripts" },
    { if: "matrix.total_shards == 1", run: "npm test" },
    { if: "matrix.total_shards > 1", run: "npm run test:shard -- --shard ${{ matrix.shard }}/${{ matrix.total_shards }}" },
    { run: "npm run build" },
  ]);
  assert.equal(fast["runs-on"], "ubuntu-latest");
  assert.deepEqual(fast.steps.flatMap(({ run }) => run?.trimEnd().split("\n") ?? []), [
    "npm ci --ignore-scripts",
    'npm install --prefix "$RUNNER_TEMP/ci-openspec" --no-save --ignore-scripts @fission-ai/openspec@2.4.2',
    'test "$("$RUNNER_TEMP/ci-openspec/node_modules/.bin/openspec" --version)" = 2.4.2',
    '"$RUNNER_TEMP/ci-openspec/node_modules/.bin/openspec" validate --all --strict',
    "npm run validate:openspec -- --require-issue",
    "node --test tests/openspec-metadata.test.mjs tests/openspec-references.test.mjs tests/documentation.test.mjs tests/docs-site.test.mjs tests/openspec-policy-context.test.mjs tests/wave-train-watchdog.test.mjs tests/wave-train-runner-derivation.test.mjs tests/wave-train-runner-tick.test.mjs tests/wave-train-runner-tick-custody.test.mjs tests/wave-train-runner-tick-closeout.test.mjs tests/wave-train-runner-tick-recovery.test.mjs tests/wave-train-runner-tick-guards.test.mjs tests/wave-train-runner-tick-settlement.test.mjs tests/ci-supply-chain.test.mjs tests/skills.test.mjs tests/claude-packaging.test.mjs tests/openspec-delivery.test.mjs tests/change-guard.test.mjs tests/openspec-orchestration-core.test.mjs tests/low-touch-review.test.mjs tests/native-installation.test.mjs tests/terminal-adapters.test.mjs",
    "npm run build",
  ]);
  assert.equal(verify.name, "verify");
  assert.deepEqual(verify.needs, ["classify", "verify-fast", "verify-native"]);
  assert.equal(verify.if, "${{ always() }}");
  assert.equal(verify.steps.length, 2);
  assert.equal(verify["timeout-minutes"], 2);
  assert.equal(native["timeout-minutes"], "${{ needs.classify.outputs.use_blacksmith == 'true' && 15 || 40 }}");
  assert.deepEqual(verify.steps[1].env, {
    CLASSIFY_RESULT: "${{ needs.classify.result }}",
    MATRIX: "${{ needs.classify.outputs.matrix }}",
    GH_TOKEN: "${{ github.token }}",
    EVENT_NAME: "${{ github.event_name }}",
    USE_BLACKSMITH: "${{ needs.classify.outputs.use_blacksmith }}",
    FAST_PATH: "${{ needs.classify.outputs.fast_path }}",
    CI_BLACKSMITH_JOB_MAX_SECONDS: "${{ needs.classify.outputs.ci_blacksmith_job_max_seconds }}",
    RUN_ID: "${{ github.run_id }}",
    REPOSITORY: "${{ github.repository }}",
  });
  assert.equal(verify.steps[1].if, "${{ always() }}");
  assert.equal(verify.steps[1]["continue-on-error"], undefined);
  assert.deepEqual(verify.steps[0].env, {
    CLASSIFY_RESULT: "${{ needs.classify.result }}",
    FAST_PATH: "${{ needs.classify.outputs.fast_path }}",
    FAST_RESULT: "${{ needs.verify-fast.result }}",
    NATIVE_RESULT: "${{ needs.verify-native.result }}",
  });
});

test("verification permissions reject a mixed-case job override", () => {
  for (const job of ["verify-native", "verify"]) {
    const workflow = { permissions: { contents: "read" }, jobs: { [job]: { Permissions: { contents: "write" } } } };
    assert.throws(() => checkVerifyPermissions(workflow), /use canonical key permissions instead of Permissions/);
  }
});

test("Pages deploys only the read-only main build's artifact on push or dispatch", async () => {
  const source = await readFile(new URL("../.github/workflows/publish-skills.yml", import.meta.url), "utf8");
  const workflow = parseDocument(source).toJS();
  assert.deepEqual(readKeyword(workflow, "on", "publish-skills.yml"), { push: { branches: ["main"] }, workflow_dispatch: null });
  assert.deepEqual(readKeyword(workflow, "permissions", "publish-skills.yml"), { contents: "read" });
  const jobs = readKeyword(workflow, "jobs", "publish-skills.yml");
  for (const [name, job] of Object.entries(jobs)) {
    const permissions = readKeyword(job, "permissions", `publish-skills.yml: jobs.${name}`);
    if (name !== "deploy") assert.equal(permissions, undefined, `${name} must inherit read-only permissions`);
    else assert.deepEqual(permissions, { pages: "write", "id-token": "write" });
  }
  assert.equal(readKeyword(jobs.deploy, "needs", "publish-skills.yml: jobs.deploy"), "build");
  assert.equal(jobs.deploy.if,
    "${{ !cancelled() && github.ref == 'refs/heads/main' && needs.build.result == 'success' }}");
  const { build, check_dispatch: checkDispatch } = jobs;
  assert.equal(checkDispatch.if, "github.event_name == 'workflow_dispatch'");
  assert.equal(checkDispatch["runs-on"], "ubuntu-latest");
  assert.equal(build.needs, "check_dispatch");
  assert.equal(build.if,
    "${{ !cancelled() && github.ref == 'refs/heads/main' && (github.event_name == 'push' || needs.check_dispatch.result == 'success') }}");
  const dispatchGuard = checkDispatch.steps[0];
  assert.ok(jobs.build.steps.some(({ run }) => run === "npm ci --ignore-scripts"));
  const [guard, checkout] = jobs.build.steps;
  assert.equal(dispatchGuard.run, guard.run);
  assert.equal(checkout.with.ref, "${{ github.sha }}");
  const buildCondition = build.if.slice(4, -3);
  const buildStarts = (event_name, ref, result, cancelled = false) => runInNewContext(buildCondition, {
    // Actions compares strings without regard to case.
    github: { event_name, ref: ref.toLowerCase() },
    needs: { check_dispatch: { result } },
    cancelled: () => cancelled,
  });
  const deployCondition = jobs.deploy.if.slice(4, -3);
  const deployStarts = (ref, result, cancelled = false) => runInNewContext(deployCondition, {
    github: { ref: ref.toLowerCase() },
    needs: { build: { result } },
    cancelled: () => cancelled,
  });
  const mainRef = "refs/heads/main";
  const pushRunsDispatchCheck = runInNewContext(checkDispatch.if, { github: { event_name: "push" } });
  assert.equal(pushRunsDispatchCheck, false);
  assert.equal(buildStarts("push", mainRef, "skipped"), true);
  assert.equal(deployStarts(mainRef, "success"), true, "a successful push build can deploy after the dispatch check is skipped");
  for (const result of ["failure", "skipped", "cancelled"]) {
    assert.equal(deployStarts(mainRef, result), false, result);
  }
  assert.equal(deployStarts(mainRef, "success", true), false);
  for (const ref of ["refs/heads/topic", "refs/tags/main"]) {
    assert.equal(deployStarts(ref, "success"), false, ref);
  }
  assert.equal(buildStarts("push", "refs/heads/main", "skipped", true), false);
  assert.equal(buildStarts("workflow_dispatch", "refs/heads/main", "skipped"), false);
  for (const ref of ["refs/heads/main", "refs/heads/Main", "refs/heads/topic", "refs/tags/main"]) {
    const status = bashStatus(dispatchGuard.run, undefined, { GITHUB_REF: ref });
    const main = ref === "refs/heads/main";
    assert.equal(status, main ? 0 : 1, ref);
    const buildRuns = buildStarts("workflow_dispatch", ref, status === 0 ? "success" : "failure");
    assert.equal(buildRuns, main, ref);
    assert.equal(deployStarts(ref, buildRuns ? "success" : "skipped"), main, ref);
  }
  assert.equal(build["runs-on"],
    "${{ github.repository == 'grewety/ai-coding-agent-skills' && github.ref == 'refs/heads/main' && 'blacksmith-4vcpu-ubuntu-2404' || 'ubuntu-latest' }}");
  const upload = jobs.build.steps.find(({ uses }) => uses?.startsWith("actions/upload-artifact@"));
  const artifactName = "${{ steps.artifact-name.outputs.name }}";
  assert.equal(upload.with.name, artifactName);
  assert.equal(upload.with.overwrite, undefined);
  assert.equal(jobs.build.outputs.pages_artifact, artifactName);
  assert.deepEqual(jobs.deploy.steps.map(step => step.with), [
    { artifact_name: "${{ needs.build.outputs.pages_artifact }}" },
  ]);
});

test("the Pages archive rejects a hard link before producing an upload", async (t) => {
  const { build } = (await readWorkflow("publish-skills.yml")).jobs;
  const archive = build.steps.find(({ name }) => name === "Archive complete site");
  const cwd = await mkdtemp(path.join(tmpdir(), "pages-links-"));
  t.after(() => rm(cwd, removeTempDirOptions));
  await mkdir(path.join(cwd, "dist"));
  await writeFile(path.join(cwd, "source.txt"), "fixture");
  await link(path.join(cwd, "source.txt"), path.join(cwd, "dist", "linked.txt"));
  assert.equal(bashStatus(archive.run, cwd, { RUNNER_TEMP: "." }), 1);
  await assert.rejects(() => readFile(path.join(cwd, "artifact.tar")), { code: "ENOENT" });
});

test("versioned release checks protection, event identity and actual Git ancestry before install", async (t) => {
  const { verify } = (await readWorkflow("release.yml")).jobs;
  const [tagGuard, checkout, commitGuard] = verify.steps;
  assert.match(tagGuard.run, /GITHUB_REF_TYPE/);
  assert.deepEqual(checkout.with, {
    ref: "${{ github.sha }}", "fetch-depth": 0, "persist-credentials": false,
  });
  assert.equal(commitGuard.id, "verified");
  assert.deepEqual(commitGuard.env, { REF_PROTECTED: "${{ github.ref_protected }}" });
  assert.equal(verify.steps.findIndex(({ run }) => run === "npm ci --ignore-scripts"), 4);

  const cwd = await mkdtemp(path.join(tmpdir(), "release-ancestry-"));
  t.after(() => rm(cwd, removeTempDirOptions));
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=CI fixture", "-c", "user.email=ci@example.invalid", "-c", "commit.gpgsign=false",
    "-c", "tag.gpgsign=false", ...args,
  ], { cwd, encoding: "utf8" }).trim();
  git("init", "--quiet", "--initial-branch=main", "--object-format=sha1");
  configureFixtureGit(cwd);
  git("commit", "--quiet", "--allow-empty", "-m", "integrated");
  const integrated = git("rev-parse", "HEAD");
  git("update-ref", "refs/remotes/origin/main", integrated);
  git("tag", "-a", "v1.2.3", "-m", "fixture");
  const tag = git("rev-parse", "refs/tags/v1.2.3");
  const env = { REF_PROTECTED: "true", GITHUB_OUTPUT: "github-output" };
  assert.equal(bashStatus(commitGuard.run, cwd, { ...env, GITHUB_SHA: tag, REF_PROTECTED: "false" }), 1);
  assert.equal(bashStatus(commitGuard.run, cwd, { ...env, GITHUB_SHA: tag }), 0);
  assert.equal(await readFile(path.join(cwd, env.GITHUB_OUTPUT), "utf8"), `commit=${integrated}\n`);

  git("switch", "--quiet", "-c", "topic");
  git("commit", "--quiet", "--allow-empty", "-m", "unintegrated");
  const topic = git("rev-parse", "HEAD");
  assert.equal(bashStatus(commitGuard.run, cwd, { ...env, GITHUB_SHA: topic }), 1);
  assert.equal(bashStatus(commitGuard.run, cwd, { ...env, GITHUB_SHA: tag }), 1);
  assert.equal(await readFile(path.join(cwd, env.GITHUB_OUTPUT), "utf8"), `commit=${integrated}\n`);
});

test("release publishers consume the verified immutable artifact with strict digest checks", async () => {
  const { jobs } = await readWorkflow("release.yml");
  const { verify } = jobs;
  const assemble = verify.steps.find(({ name }) => name === "Prepare release notes, assets and npm tarball");
  assert.ok(assemble.run.split("\n").includes(
    "npm pack ./packages/delivery-wiki-cli --offline --pack-destination npm-assets"), "read-only packing runs the canonical prepack hook");
  const guard = verify.steps.at(-1);
  assert.deepEqual(guard.env, {
    RELEASE_ARTIFACT_ID: verify.outputs.release_artifact_id,
    NPM_ARTIFACT_ID: verify.outputs.npm_artifact_id,
  });
  for (const [releaseId, npmId, expected] of [["123", "456", 0], ["", "456", 1], ["123", "", 1], ["123", "456,789", 1]]) {
    assert.equal(bashStatus(guard.run, undefined, { RELEASE_ARTIFACT_ID: releaseId, NPM_ARTIFACT_ID: npmId }), expected);
  }
  for (const job of ["github-release", "npm-oidc"]) {
    const publisher = jobs[job];
    const github = job === "github-release";
    const asset = github ? "release" : "npm";
    const upload = verify.steps.find(step => step.id === `${asset}-artifact`);
    const output = `${asset}_artifact_id`;
    assert.match(upload.uses, /^actions\/upload-artifact@/);
    assert.equal(upload.with.name, `${asset}-assets-\${{ github.run_attempt }}`);
    assert.equal(upload.with.overwrite, undefined);
    assert.equal(verify.outputs[output], `\${{ steps.${asset}-artifact.outputs.artifact-id }}`);
    assert.equal(publisher.needs, "verify");
    const [download] = publisher.steps;
    assert.match(download.uses, /^actions\/download-artifact@/);
    assert.deepEqual(download.with, {
      "artifact-ids": `\${{ needs.verify.outputs.${output} }}`,
      "digest-mismatch": "error",
      ...(github ? {} : { path: "npm-assets" }),
    });
    assert.ok(publisher.steps.every(({ uses }) => !uses?.startsWith("actions/checkout@")));
    const publish = publisher.steps.at(-1).run;
    assert.match(publish, /sha256sum --strict --check SHA256SUMS\.txt/);
    if (!github) assert.match(publish, /npm publish "\.\/npm-assets\/.*\.tgz" --access public --ignore-scripts/);
  }
});

const fixtureSha = "0123456789abcdef0123456789abcdef01234567";

function workflowNode(step) {
  assert.equal(step.shell, "bash");
  const source = /^node <<'NODE'\n([\s\S]+)\nNODE\n?$/.exec(step.run);
  assert.ok(source, "expected an inline Node script");
  return new Script(source[1]);
}

async function classifierFixture() {
  const step = (await readCi()).jobs.classify.steps.find(step => step.id === "paths");
  return { script: workflowNode(step), tables: step.env };
}

function runClassifier({ script, tables }, overrides, git, limits = '{"ciBlacksmithJobMaxSeconds":300}') {
  const env = {
    GITHUB_HOSTED_MATRIX: tables.GITHUB_HOSTED_MATRIX,
    BLACKSMITH_MATRIX: tables.BLACKSMITH_MATRIX,
    EVENT_NAME: "pull_request",
    CHECKOUT_OUTCOME: "success",
    BASE_SHA: "a".repeat(40),
    HEAD_SHA: "b".repeat(40),
    MERGE_SHA: "c".repeat(40),
    GITHUB_OUTPUT: "output",
    ...overrides,
  };
  const output = [];
  const modules = {
    "node:child_process": {
      execFileSync(command, args) {
        assert.equal(command, "git");
        return git(args);
      },
    },
    "node:fs": {
      readFileSync(file) {
        assert.equal(file, "scripts/limits.json");
        if (limits === null) throw Error("missing");
        return limits;
      },
      appendFileSync(file, value) {
        assert.equal(file, env.GITHUB_OUTPUT);
        output.push(value);
      },
    },
  };
  script.runInNewContext({
    require: (name) => modules[name],
    process: { env },
    console: { error() {} },
  });
  assert.equal(output.length, 1);
  const match = /^fast_path=(true|false)\nuse_blacksmith=(true|false)\nmatrix=([^\r\n]+)\nci_blacksmith_job_max_seconds=(\d*)\n$/.exec(output[0]);
  assert.ok(match, output[0]);
  const [, fastPath, blacksmith, matrix] = match;
  return { limit: match[4], fastPath: fastPath === "true", blacksmith: blacksmith === "true", matrix: JSON.parse(matrix) };
}

function classifyPaths(fixture, overrides, git) {
  return runClassifier(fixture, overrides, git).fastPath;
}

test("classifier sends only verified owner events to Blacksmith", async () => {
  const fixture = await classifierFixture();
  const owner = "grewety/ai-coding-agent-skills";
  const fork = "contributor/ai-coding-agent-skills";
  const ownerPull = { REPOSITORY: owner, HEAD_REPOSITORY: owner };
  const ownerPush = {
    REPOSITORY: owner, EVENT_NAME: "push", PUSH_REF: "refs/heads/main",
    PUSH_FORCED: "false", BEFORE_SHA: "a".repeat(40),
  };
  const git = ([command, argument]) => {
    if (command === "rev-parse") return Buffer.from(argument === "HEAD" ? `${"c".repeat(40)}\n` : "false\n");
    if (command === "rev-list") return Buffer.from(`${"c".repeat(40)} ${"a".repeat(40)} ${"b".repeat(40)}\n`);
    if (command === "merge-base") return Buffer.from(`${fixtureSha}\n`);
    assert.equal(command, "diff");
    return Buffer.from("scripts/example.mjs\0");
  };
  for (const [label, event, blacksmith, compare = git] of [
    ["owner PR", ownerPull, true],
    ["owner main push", ownerPush, true],
    ["fork PR", { ...ownerPull, HEAD_REPOSITORY: fork }, false],
    ["missing PR head", { ...ownerPull, HEAD_REPOSITORY: "" }, false],
    ["untrusted event text", { ...ownerPull, HEAD_REPOSITORY: owner + "\nuse_blacksmith=true" }, false],
    ["non-owner PR", { REPOSITORY: fork, HEAD_REPOSITORY: fork }, false],
    ["non-owner main push", { ...ownerPush, REPOSITORY: fork }, false],
    ["missing repository", { ...ownerPush, REPOSITORY: "" }, false],
    ["non-main push", { ...ownerPush, PUSH_REF: "refs/heads/topic" }, false],
    ["other event", { ...ownerPull, EVENT_NAME: "pull_request_target" }, false],
    ["checkout failure", { ...ownerPull, CHECKOUT_OUTCOME: "failure" }, false],
    ["uncertain comparison", ownerPull, false, () => { throw new Error("comparison unavailable"); }],
  ]) {
    const table = blacksmith ? fixture.tables.BLACKSMITH_MATRIX : fixture.tables.GITHUB_HOSTED_MATRIX;
    assert.deepEqual(runClassifier(fixture, event, compare), {
      limit: event.CHECKOUT_OUTCOME === "failure" ? "" : "300", fastPath: false, blacksmith, matrix: { include: parseDocument(table).toJS() },
    }, label);
  }
  const docs = runClassifier(fixture, { ...ownerPull, HEAD_REPOSITORY: fork },
    args => args[0] === "diff" ? Buffer.from("docs/guide.md\0") : git(args));
  assert.equal(docs.fastPath, true, "fork documentation retains the existing shortcut");
  assert.equal(docs.blacksmith, false);
});

test("classifier accepts only complete nonempty allowlisted path inventories", async () => {
  const script = await classifierFixture();
  function fixture(diff, mergeBases = `${fixtureSha}\n`, shallow = "false\n") {
    return ([command]) => {
      switch (command) {
        case "rev-parse": return Buffer.from(shallow);
        case "rev-list": return Buffer.from(`${"c".repeat(40)} ${"a".repeat(40)} ${"b".repeat(40)}\n`);
        case "merge-base": return Buffer.from(mergeBases);
        case "diff": return Buffer.from(diff);
        default: throw new Error(`Unexpected Git command: ${command}`);
      }
    };
  }
  for (const name of ["README.md", "AGENTS.md", ".github/AGENTS.md", "docs/topic.md",
    "openspec/changes/archive/example/.openspec.yaml", "docs/with space\tline\nbreak-é.md"]) {
    assert.equal(classifyPaths(script, {}, fixture(`${name}\0`)), true, name);
  }
  for (const diff of ["", "docs/a", "docs/a\0\0", "docs/\0", "docs/./a\0", "docs/../README.md\0",
    "docs//a\0", "docs/\\a\0", "/docs/a\0", "docs/a\0.github/workflows/ci.yml\0",
    "Docs/a\0", "docs-old/a\0", "readme.md\0", ".github/agents.md\0", "README.md.bak\0",
    ".gitignore\0", "skills/example/SKILL.md\0", "scripts/build.mjs\0", "tests/check.test.mjs\0",
    "package.json\0", "package-lock.json\0", ".claude-plugin/marketplace.json\0"]) {
    assert.equal(classifyPaths(script, {}, fixture(diff)), false, JSON.stringify(diff));
  }
  assert.equal(classifyPaths(script, {}, fixture("docs/a\0", `${fixtureSha}\n${"d".repeat(40)}\n`)), false);
  assert.equal(classifyPaths(script, {}, fixture("docs/a\0", undefined, "true\n")), false);
  assert.equal(classifyPaths(script, { MERGE_SHA: "c".repeat(40) + "\n" }, fixture("docs/a\0")), false);
  for (const overrides of [{ EVENT_NAME: "workflow_dispatch" }, { CHECKOUT_OUTCOME: "failure" }, {}]) {
    let gitCalls = 0;
    assert.equal(classifyPaths(script, overrides, () => {
      gitCalls++;
      throw new Error("Git unavailable");
    }), false);
    assert.equal(gitCalls, Object.keys(overrides).length === 0 ? 1 : 0);
  }
});

test("classifier verifies PR and push comparisons and counts deletes and both rename paths", async (t) => {
  const script = await classifierFixture();
  const cwd = await mkdtemp(path.join(tmpdir(), "pr-paths-"));
  t.after(() => rm(cwd, removeTempDirOptions));
  const git = (args, input) => execFileSync("git", [
    "-c", "user.name=CI fixture", "-c", "user.email=ci@example.invalid", "-c", "commit.gpgsign=false", ...args,
  ], { cwd, input, stdio: "pipe" });
  const oid = (args, input) => git(args, input).toString().trim();
  git(["init", "--quiet", "--initial-branch=fixture", "--object-format=sha1"]);
  configureFixtureGit(cwd);
  const blob = oid(["hash-object", "-w", "--stdin"], "fixture content\n");
  const add = (name) => git(["update-index", "--add", "--cacheinfo", `100644,${blob},${name}`]);
  const remove = (name) => git(["update-index", "--force-remove", "--", name]);
  const commit = (message, parents = [], tree = oid(["write-tree"])) =>
    oid(["commit-tree", tree, ...parents.flatMap((parent) => ["-p", parent]), "-m", message]);

  add("docs/old.md");
  add("src/old.js");
  const common = commit("common");
  add("package.json");
  const BASE_SHA = commit("base branch changes package.json", [common]);

  for (const { label, deleted, added, expected } of [
    { label: "empty diff", expected: false },
    { label: "docs addition with diverged base", added: "docs/new.md", expected: true },
    { label: "docs deletion", deleted: "docs/old.md", expected: true },
    { label: "code deletion", deleted: "src/old.js", expected: false },
    { label: "docs rename", deleted: "docs/old.md", added: "docs/new.md", expected: true },
    { label: "rename into docs", deleted: "src/old.js", added: "docs/new.js", expected: false },
    { label: "rename out of docs", deleted: "docs/old.md", added: "src/new.md", expected: false },
  ]) {
    git(["read-tree", common]);
    if (deleted) remove(deleted);
    if (added) add(added);
    const HEAD_SHA = commit(label, [common]);
    const MERGE_SHA = commit("event merge", [BASE_SHA, HEAD_SHA]);
    git(["update-ref", "HEAD", MERGE_SHA]);
    const event = { BASE_SHA, HEAD_SHA, MERGE_SHA };
    assert.equal(classifyPaths(script, event, git), expected, label);
    if (expected) {
      assert.equal(classifyPaths(script, { ...event, HEAD_SHA: "0".repeat(40) }, git), false);
      assert.equal(classifyPaths(script, { ...event, BASE_SHA: HEAD_SHA, HEAD_SHA: BASE_SHA }, git), false);
    }

    git(["update-ref", "HEAD", HEAD_SHA]);
    const push = {
      EVENT_NAME: "push", PUSH_REF: "refs/heads/main", PUSH_FORCED: "false", BEFORE_SHA: common, MERGE_SHA: HEAD_SHA,
    };
    assert.equal(classifyPaths(script, push, git), expected, `main push: ${label}`);
    if (expected) {
      assert.equal(classifyPaths(script, { ...push, BEFORE_SHA: BASE_SHA }, git), false, "diverged before");
      assert.equal(classifyPaths(script, { ...push, BEFORE_SHA: "f".repeat(40) }, git), false, "missing before object");
      assert.equal(classifyPaths(script, { ...push, MERGE_SHA }, git), false, "checkout mismatch");
    }
  }
});

test("main push classification rejects invalid event data and incomplete Git results", async () => {
  const script = await classifierFixture();
  const before = "a".repeat(40);
  const head = "b".repeat(40);
  const push = { EVENT_NAME: "push", PUSH_REF: "refs/heads/main", PUSH_FORCED: "false", BEFORE_SHA: before, MERGE_SHA: head };
  const commands = [
    [["rev-parse", "--is-shallow-repository"], "false\n"],
    [["rev-parse", "HEAD"], `${head}\n`],
    [["merge-base", "--is-ancestor", before, head], ""],
    [["diff", "--no-ext-diff", "--no-renames", "--ignore-submodules=none",
      "--name-only", "-z", `${before}..${head}`, "--"], "openspec/changes/archive/example/spec.md\0"],
  ];
  let commandIndex = 0;
  assert.equal(classifyPaths(script, push, args => {
    const [expected, result] = commands[commandIndex++];
    assert.deepEqual([...args], expected);
    return Buffer.from(result);
  }), true);
  assert.equal(commandIndex, commands.length);

  const git = ([command, arg]) => Buffer.from(
    command === "rev-parse" && arg === "--is-shallow-repository" ? "false\n" : `${head}\n`);
  for (const overrides of [
    { PUSH_REF: "refs/heads/topic" }, { PUSH_FORCED: "true" }, { PUSH_FORCED: "" },
    { BEFORE_SHA: "" }, { BEFORE_SHA: "0".repeat(40) }, { BEFORE_SHA: "--invalid" },
    { MERGE_SHA: "0".repeat(40) }, { MERGE_SHA: "g".repeat(40) }, { CHECKOUT_OUTCOME: "failure" },
  ]) {
    assert.equal(classifyPaths(script, { ...push, ...overrides }, git), false, JSON.stringify(overrides));
  }
  assert.equal(classifyPaths(script, push, () => Buffer.from("true\n")), false, "shallow checkout");
  assert.equal(classifyPaths(script, push, git), false, "truncated diff");
  assert.equal(classifyPaths(script, push, args => {
    if (args[0] === "diff") throw new Error("Git diff failed");
    return git(args);
  }), false, "Git failure");
});

test("aggregate runs the actual gate over every result combination", async () => {
  const script = workflowNode((await readCi()).jobs.verify.steps[0]);
  const results = ["success", "failure", "cancelled", "skipped", undefined];
  const passing = [];
  for (const CLASSIFY_RESULT of results) {
    for (const FAST_PATH of ["true", "false", "", "TRUE", "unexpected", undefined]) {
      for (const FAST_RESULT of results) {
        for (const NATIVE_RESULT of results) {
          const env = { CLASSIFY_RESULT, FAST_PATH, FAST_RESULT, NATIVE_RESULT };
          const process = { env, exitCode: 0 };
          script.runInNewContext({ process, console: { error() {} } });
          if (process.exitCode === 0) passing.push(Object.values(env));
          else assert.equal(process.exitCode, 1);
        }
      }
    }
  }
  assert.deepEqual(passing, [
    ["success", "true", "success", "skipped"],
    ["success", "false", "skipped", "success"],
  ]);
});

function checkoutFixture({ ref = fixtureSha, comment = " # v6", inputs = "\n        with: { persist-credentials: false }" } = {}) {
  return `jobs:
  verify:
    steps:
      - uses: ./actions/build@2
        with: { persist-credentials: false }
      - uses: actions/checkout@${ref}${comment}${inputs}
`;
}

test("workflow checks reject unsafe installs and stored npm credentials", () => {
  const checkRun = run => checkWorkflowActions(JSON.stringify({ jobs: { build: { steps: [{ run }] } } }), "fixture.yml");
  for (const npm of ["npm", "Invoke-TimedNpm"]) {
    for (const command of ["ci", "install", "i", "it", "install-ci-test"]) {
      const install = npm + " " + command;
      assert.throws(() => checkRun(install), /--ignore-scripts/);
      checkRun(install + " --prefix tmp --ignore-scripts example");
    }
  }
  for (const run of ["run_timed npm ci", "npm ci --ignore-scripts=false", "npm i # --ignore-scripts",
    "npm install -- --ignore-scripts", "npm ci --ignore-scripts --no-ignore-scripts",
    "npm install && npm ci --ignore-scripts", "npm ci --ignore-scripts\nnpm install example"]) {
    assert.throws(() => checkRun(run), /--ignore-scripts/);
  }
  for (const value of ["secrets.NPM_TOKEN", "NODE_AUTH_TOKEN"]) {
    assert.throws(() => checkWorkflowActions(JSON.stringify({ env: { AUTH: value }, jobs: {} }), "fixture.yml"),
      /npm tokens are forbidden/);
  }
});

test("workflow check accepts an explicitly configured SHA-pinned checkout", () => {
  checkWorkflowActions(checkoutFixture(), "fixture.yml");
});

test("workflow check requires an explicit setup-node cache opt-out", () => {
  const source = checkoutFixture()
    .replace("actions/checkout@", "actions/setup-node@")
    .replaceAll("persist-credentials", "package-manager-cache");
  checkWorkflowActions(source, "fixture.yml");
  for (const invalid of ["package-manager-cache: true", "node-version: 22"]) {
    assert.throws(() => checkWorkflowActions(source.replaceAll("package-manager-cache: false", invalid), "fixture.yml"),
      /must set package-manager-cache: false/);
  }
});

function reusableWorkflowFixture(ref) {
  return `jobs:
  local:
    uses: ./.github/workflows/local.yml
  external:
    uses: example/shared/.github/workflows/verify.yaml@${ref} # v1
`;
}

test("workflow check rejects mixed-case reusable workflow keywords", () => {
  const source = reusableWorkflowFixture("main").replace("    uses: example", "    UsEs: example");
  assert.throws(() => checkWorkflowActions(source, "fixture.yml"), /use canonical key uses instead of UsEs/);
});

for (const [key, variant] of [["jobs", "Jobs"], ["steps", "Steps"], ["uses", "Uses"], ["with", "With"],
  ["persist-credentials", "Persist-Credentials"]]) {
  test(`workflow check rejects mixed-case step workflow key ${variant}`, () => {
    const source = checkoutFixture().replaceAll(key + ":", variant + ":");
    assert.throws(() => checkWorkflowActions(source, "fixture.yml"), new RegExp(`use canonical key ${key} instead of ${variant}`));
  });
}

test("workflow check rejects invalid same-repository references", () => {
  const invalidStep = checkoutFixture().replace("./actions/build@2", "$/actions/build@2");
  const invalidJob = reusableWorkflowFixture(fixtureSha).replace("./.github/workflows/local.yml", "./local.yml");
  const invalidSelfJob = reusableWorkflowFixture(fixtureSha).replace("./.github/workflows/local.yml", "$/.github/workflows/sub/local.yml");
  for (const source of [invalidStep, invalidJob, invalidSelfJob]) {
    assert.throws(() => checkWorkflowActions(source, "fixture.yml"), /must use a full 40-character lowercase hexadecimal commit SHA/);
  }
});

test("workflow check accepts valid same-repository references", () => {
  const action = checkoutFixture().replace("./actions/build@2", "$/actions/build");
  const workflow = reusableWorkflowFixture(fixtureSha).replace("./.github/workflows/local.yml", "$/.github/workflows/local.yml");
  checkWorkflowActions(action, "fixture.yml");
  checkWorkflowActions(workflow, "fixture.yml");
});

test("directory check requires CI alongside the publishing workflow", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "workflow-pins-"));
  t.after(() => rm(directory, removeTempDirOptions));
  await writeFile(path.join(directory, "publish-skills.yml"), checkoutFixture());
  await assert.rejects(checkWorkflowDirectory(directory), /missing required workflow ci\.yml/);
});

for (const filename of ["added.yml", "added.yaml"]) {
  test(`directory check discovers and validates ${filename}`, async (t) => {
    const directory = await mkdtemp(path.join(tmpdir(), "workflow-pins-"));
    t.after(() => rm(directory, removeTempDirOptions));
    await writeFile(path.join(directory, "ci.yml"), checkoutFixture());
    await writeFile(path.join(directory, "publish-skills.yml"), checkoutFixture());
    await writeFile(path.join(directory, "README.md"), "ignored");
    const workflow = path.join(directory, filename);
    await writeFile(workflow, reusableWorkflowFixture("main"));
    await assert.rejects(checkWorkflowDirectory(directory), {
      message: /added\.ya?ml: jobs\.external: .*must use a full 40-character lowercase hexadecimal commit SHA/,
    });
    await writeFile(workflow, reusableWorkflowFixture(fixtureSha));
    await checkWorkflowDirectory(directory);
  });
}

test("workflow check rejects malformed YAML", () => {
  assert.throws(() => checkWorkflowActions("jobs: [", "fixture.yml"), /fixture\.yml: .*YAMLParseError/);
});

for (const [label, ref] of [
  ["a tag", "v6"],
  ["a branch", "main"],
  ["an abbreviated SHA", fixtureSha.slice(0, 7)],
  ["a non-hex full-length ref", "g" + fixtureSha.slice(1)],
  ["an uppercase SHA", fixtureSha.toUpperCase()],
]) {
  test(`workflow check rejects ${label} in an action reference`, () => {
    assert.throws(() => checkWorkflowActions(checkoutFixture({ ref }), "fixture.yml"), {
      message: /fixture\.yml: jobs\.verify\.steps\[1\].*must use a full 40-character lowercase hexadecimal commit SHA/,
    });
  });
}

test("workflow check rejects a missing major-version comment", () => {
  assert.throws(() => checkWorkflowActions(checkoutFixture({ comment: "" }), "fixture.yml"), {
    message: /fixture\.yml: jobs\.verify\.steps\[1\].*must have an inline major-version comment/,
  });
});

for (const [label, inputs] of [
  ["missing checkout inputs", ""],
  ["an omitted credential setting", "\n        with: { fetch-depth: 1 }"],
  ["enabled credential persistence", "\n        with: { persist-credentials: true }"],
]) {
  test(`workflow check rejects ${label}`, () => {
    assert.throws(() => checkWorkflowActions(checkoutFixture({ inputs }), "fixture.yml"), {
      message: /fixture\.yml: jobs\.verify\.steps\[1\].*must set persist-credentials: false/,
    });
  });
}

test("fixture maintenance settings stay local to working and bare destinations", async t => {
  const cwd = await mkdtemp(path.join(tmpdir(), "fixture-local-"));
  t.after(() => rm(cwd, removeTempDirOptions));
  const global = path.join(cwd, "gitconfig");
  const original = "[maintenance]\n  auto = true\n[gc]\n  auto = 100\n";
  await writeFile(global, original);
  const env = { ...process.env, GIT_CONFIG_GLOBAL: global, GIT_CONFIG_NOSYSTEM: "1" };
  const git = (...args) => execFileSync("git", args, {
    cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
  }).trim();
  const source = path.join(cwd, "source");
  git("init", "-q", source);
  git("init", "-q", "control");
  const configs = ["source", "control"].map(name => path.join(cwd, name, ".git/config"));
  const before = await Promise.all(configs.map(file => readFile(file)));
  const helper = new URL("./git-fixture-maintenance.mjs", import.meta.url);
  for (const command of ["init", "clone"]) {
    for (const bare of [false, true]) {
      const target = path.join(cwd, command + (bare ? "-bare" : "-working"));
      git(command, "-q", ...(bare ? ["--bare"] : []), ...(command === "clone" ? [source] : []), target);
      // Exercise inherited redirects without changing the suite process or its real home.
      execFileSync(process.execPath, ["--input-type=module", "-e",
        'import { configureFixtureGit } from "' + helper.href + '";\n' +
        'configureFixtureGit(process.argv[1], { bare: process.argv[2] === "true" });',
        target, String(bare)], {
        cwd, env: { ...env, HOME: cwd, USERPROFILE: cwd, GIT_DIR: path.join(source, ".git") },
        stdio: ["ignore", "ignore", "pipe"],
      });
      assert.equal(git("-C", target, "config", "--local", "maintenance.auto"), "false");
      assert.equal(git("-C", target, "config", "--local", "gc.auto"), "0");
    }
  }
  const { cloneFixture, gitIn } = await import("./delivery-operations-fixture.mjs");
  const bare = path.join(cwd, "bare.git");
  const mirror = path.join(cwd, "mirror.git");
  await mkdir(bare);
  gitIn(bare, "init", "--bare");
  cloneFixture(cwd, source, mirror, "--mirror");
  for (const target of [bare, mirror]) {
    assert.equal(gitIn(target, "rev-parse", "--is-bare-repository"), "true");
    assert.equal(gitIn(target, "config", "--local", "maintenance.auto"), "false");
    assert.equal(gitIn(target, "config", "--local", "gc.auto"), "0");
  }
  const nested = path.join(source, "uninitialized");
  await mkdir(nested);
  assert.throws(() => configureFixtureGit(nested), /ENOENT/);
  assert.deepEqual(await Promise.all(configs.map(file => readFile(file))), before);
  assert.equal(await readFile(global, "utf8"), original);
});

test("default build and prepack refresh the complete wiki CLI payload after validation", async t => {
  const cwd = await mkdtemp(path.join(tmpdir(), "wiki-build-"));
  t.after(() => rm(cwd, removeTempDirOptions));
  const root = fileURLToPath(new URL("../", import.meta.url));
  const cli = "packages/delivery-wiki-cli";
  for (const name of ["skills", "scripts", "LICENSE", ".claude-plugin", "node_modules/yaml",
    "node_modules/fflate", cli + "/pack.mjs", cli + "/package.json"]) {
    await cp(path.join(root, name), path.join(cwd, name), { recursive: true });
  }
  const run = (...args) => execFileSync(process.execPath, args, {
    cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
  });
  const build = "scripts/build-distribution.mjs";
  const pack = cli + "/pack.mjs";
  const source = path.join(cwd, "skills/delivery-operations/wiki-delivery-sync");
  const dist = path.join(cwd, cli, "dist");
  const output = path.join(dist, "wiki-delivery-sync");
  const manifest = path.join(cwd, cli, "package.json");
  const valid = await readFile(manifest, "utf8");
  const invalid = JSON.stringify({ ...JSON.parse(valid), version: "0.0.0-invalid" });
  async function rejectMismatch(command) {
    const log = path.join(cwd, "rejected.log");
    const errors = await open(log, "w");
    try {
      const result = spawnSync(process.execPath, [command], { cwd, stdio: ["ignore", "ignore", errors.fd] });
      assert.equal(result.status, 1);
    } finally {
      await errors.close();
    }
    assert.match(await readFile(log, "utf8"), /mismatched npm version/);
  }
  await writeFile(manifest, invalid);
  for (const command of [build, pack]) {
    await rejectMismatch(command);
    assert.equal(existsSync(dist), false);
    assert.equal(existsSync(path.join(cwd, "dist")), false);
  }
  run(build, "--out", "preview");
  assert.equal(existsSync(dist), false);
  await writeFile(manifest, valid);
  const inventory = async directory => {
    const files = await readdir(directory, { recursive: true, withFileTypes: true });
    return files.filter(file => !file.isDirectory())
      .map(file => path.relative(directory, path.join(file.parentPath, file.name))).sort();
  };
  const expected = await inventory(source);
  const verify = async () => {
    assert.deepEqual(await inventory(output), expected);
    for (const file of expected) {
      assert.deepEqual(await readFile(path.join(output, file)), await readFile(path.join(source, file)), file);
    }
  };
  run(build);
  await verify();
  const { preparePackage, verifyPackage } = await import("../packages/delivery-wiki-cli/pack.mjs");
  for (const directory of [dist, output]) {
    const saved = directory + "-saved";
    await rename(directory, saved);
    await symlink(saved, directory, process.platform === "win32" ? "junction" : "dir");
    await assert.rejects(verifyPackage(cwd), /must be a regular directory/);
    await assert.rejects(preparePackage(cwd), /must be a regular directory/);
    await unlink(directory);
    await rename(saved, directory);
    await verify();
  }
  const script = "scripts/bootstrap.mjs";
  const reference = expected.find(name => name.startsWith("references" + path.sep));
  for (const command of [build, pack]) {
    await writeFile(path.join(output, script), "stale");
    await assert.rejects(verifyPackage(cwd), /CLI package content mismatch: scripts\/bootstrap\.mjs/);
    await rm(path.join(output, reference));
    await writeFile(path.join(output, "scripts/obsolete.mjs"), "obsolete");
    await writeFile(path.join(source, script), "// same version, changed source\n", { flag: "a" });
    const index = path.join(cwd, "dist/index.html");
    await writeFile(index, "preserve");
    await writeFile(manifest, invalid);
    await rejectMismatch(command);
    assert.equal(await readFile(index, "utf8"), "preserve");
    assert.equal(await readFile(path.join(output, script), "utf8"), "stale");
    await writeFile(manifest, valid);
    run(command);
    await verify();
    run(command);
    await verify();
  }
});

test("classification tolerates missing or unsafe limits without changing routes", async () => {
  const fixture = await classifierFixture();
  const actual = await readFile(new URL("../scripts/limits.json", import.meta.url), "utf8");
  assert.equal(JSON.parse(actual).ciBlacksmithJobMaxSeconds, 300);
  for (const limits of [null, "{", "{}", ...["300", 0, 301].map(ciBlacksmithJobMaxSeconds =>
    JSON.stringify({ ciBlacksmithJobMaxSeconds }))]) {
    const result = runClassifier(fixture, {}, () => { throw Error("unavailable"); }, limits);
    assert.equal(result.limit, "");
    assert.equal(result.blacksmith, false);
    assert.deepEqual(result.matrix.include, parseDocument(fixture.tables.GITHUB_HOSTED_MATRIX).toJS());
  }
});

async function timingFixture() {
  const step = (await readCi()).jobs.verify.steps[1];
  assert.equal(step.shell, "bash");
  assert.equal(step.name, "Enforce Blacksmith job duration limit");
  const source = /^node -e '\n([\s\S]+)\n'\n?$/.exec(step.run);
  assert.ok(source);
  const script = new Script(source[1]);
  const include = parseDocument((await classifierFixture()).tables.BLACKSMITH_MATRIX).toJS();
  assert.equal(include.length, 15);
  const jobs = include.map(({ label }, i) => ({
    id: i + 1, name: "Verify skills (" + label + ")", run_attempt: 1,
    started_at: "2026-01-01T00:00:00Z", completed_at: "2026-01-01T00:05:00Z",
  }));
  async function run(rows = jobs, overrides = {}, status = 200) {
    const env = {
      CLASSIFY_RESULT: "success", EVENT_NAME: "pull_request", FAST_PATH: "false", USE_BLACKSMITH: "true",
      MATRIX: JSON.stringify({ include }), REPOSITORY: "owner/repo", RUN_ID: "42", GH_TOKEN: "synthetic",
      CI_BLACKSMITH_JOB_MAX_SECONDS: "300", GITHUB_STEP_SUMMARY: "summary", ...overrides,
    };
    const calls = [], delays = [], warnings = [];
    const signal = new AbortController().signal;
    let summary = "";
    await script.runInNewContext({
      process: { env },
      console: { log: line => warnings.push(line) },
      AbortSignal: { timeout(ms) { assert.equal(ms, 15000); return signal; } },
      require(name) {
        assert.equal(name, "node:fs");
        return { appendFileSync(file, value) { assert.equal(file, "summary"); summary += value; } };
      },
      setTimeout(resolve, ms) { delays.push(ms); resolve(); },
      async fetch(url, options) {
        assert.equal(options.headers.Authorization, "Bearer synthetic");
        assert.equal(options.signal, signal);
        const page = Number(new URL(url).searchParams.get("page"));
        assert.equal(url, "https://api.github.com/repos/owner/repo/actions/runs/42/jobs?filter=all&per_page=100&page=" + page);
        calls.push(page);
        const all = typeof rows === "function" ? rows(delays.length) : rows;
        return { ok: status === 200, status, json: async () => ({
          total_count: all?.length, jobs: all?.slice((page - 1) * 100, page * 100),
        }) };
      },
    }).catch(error => {
      error.summary = summary;
      throw error;
    });
    return { calls, delays, warnings, summary };
  }
  return { jobs, run };
}

test("timing blocks every overrun after reporting the peak and each offending attempt", async () => {
  const { jobs, run } = await timingFixture();
  const timed = (job, ms) => ({
    ...job, completed_at: new Date(Date.parse(job.started_at) + ms).toISOString(),
  });
  for (const ms of [299000, 300000]) {
    const result = await run([...jobs.map(job => timed(job, ms)),
      { id: 99, name: "verify", completed_at: null, run_attempt: 2 }]);
    assert.deepEqual(result.calls, [1]);
    assert.deepEqual(result.warnings, []);
    assert.ok(result.summary.includes("15 jobs checked. Peak " + ms / 1000 + "s. Limit 300s."));
  }
  for (const ms of [300001, 301000]) {
    const newer = { ...timed(jobs[0], ms), id: 16, run_attempt: 2 };
    await assert.rejects(run([newer, ...jobs]), error => {
      assert.match(error.message, /exceeded 300s/);
      assert.ok(error.summary.includes(newer.name + " attempt 2 took " + ms / 1000 + "s (limit 300s)"));
      return true;
    });
    await run([timed(jobs[0], ms), ...jobs.slice(1), { ...jobs[0], id: 16, run_attempt: 2 }]);
  }
  await assert.rejects(run(jobs, { CI_BLACKSMITH_JOB_MAX_SECONDS: "299" }), error => {
    assert.match(error.message, /exceeded 299s/);
    assert.match(error.summary, /Peak 300s/);
    for (const job of jobs) assert.ok(error.summary.includes(job.name + " attempt 1 took 300s (limit 299s)"));
    return true;
  });
});

test("timing skips ineligible routes before fetching", async () => {
  const { run } = await timingFixture();
  for (const route of [{ FAST_PATH: "true" }, { EVENT_NAME: "push" }, { USE_BLACKSMITH: "false" },
    ...["failure", "cancelled", "skipped", undefined].map(CLASSIFY_RESULT => ({ CLASSIFY_RESULT }))]) {
    const result = await run([], { ...route, MATRIX: "", CI_BLACKSMITH_JOB_MAX_SECONDS: "" });
    assert.deepEqual(result.calls, []);
    assert.equal(result.summary, "");
  }
});

test("timing reconciles pages and partial reruns before bounded polling", async () => {
  const { jobs, run } = await timingFixture();
  const newer = { ...jobs[0], id: 16, run_attempt: 2, completed_at: null };
  const page = [...jobs, ...Array.from({ length: 85 }, (_, i) => ({ id: i + 100, name: "Proof" }))];
  const result = await run(i => [...page, jobs[0], i < 2 ? newer : { ...newer, completed_at: jobs[0].completed_at }]);
  assert.deepEqual(result.calls, [1, 2, 1, 2, 1, 2]);
  assert.deepEqual(result.delays, [3000, 3000]);
  assert.deepEqual((await run([...page, jobs[0]])).calls, [1, 2]);
  let retries = 0;
  await assert.rejects(run(i => { retries = i; return [...jobs, newer]; }), /incomplete/i);
  assert.equal(retries, 5);
  await run([...jobs, { ...jobs[0], id: 17 }, { ...jobs[0], id: 18, run_attempt: 2 }]);
});

test("timing rejects invalid evidence and configuration", async () => {
  const { jobs, run } = await timingFixture();
  for (const CI_BLACKSMITH_JOB_MAX_SECONDS of [undefined, "", "0", "301", "3e2", "1.5"]) {
    await assert.rejects(run(jobs, { CI_BLACKSMITH_JOB_MAX_SECONDS }), /limit/i);
  }
  await assert.rejects(run(jobs, { MATRIX: '{"include":[]}' }), /matrix/i);
  await assert.rejects(run(jobs, {}, 403), /HTTP 403/);
  await assert.rejects(run(null), /response/i);
  await assert.rejects(run(jobs.slice(1)), /missing/i);
  await assert.rejects(run([...jobs, { ...jobs[0], id: 31, name: "Verify skills (extra)" }]), /unexpected/i);
  await assert.rejects(run([...jobs, { ...jobs[0], id: 31 }]), /duplicate/i);
  for (const invalid of [{ started_at: null }, { completed_at: undefined }, { started_at: "bad" },
    { completed_at: "2025-12-31T23:59:59Z" }, { run_attempt: null }, { id: null }]) {
    await assert.rejects(run([{ ...jobs[0], ...invalid }, ...jobs.slice(1)]), /invalid/i);
  }
});
