import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseDocument } from "yaml";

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

  if (isStep && pin[1].toLowerCase() === "actions/checkout") {
    const inputs = readKeyword(entry, "with", location);
    const persist = readKeyword(inputs ?? {}, "persist-credentials", `${location}.with`);
    assert.equal(persist, false, `${location}: ${uses} must set persist-credentials: false`);
  }
}

function assertMapping(value, location) {
  assert.ok(value && typeof value === "object" && !Array.isArray(value), `${location}: expected a mapping`);
}

function checkWorkflowActions(source, workflowPath) {
  const document = parseDocument(source);
  assert.equal(document.errors.length, 0, `${workflowPath}: ${document.errors.join("\n")}`);

  const workflow = document.toJS();
  assertMapping(workflow, workflowPath);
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

test("all workflow files pin external references and disable checkout credential persistence", async () => {
  await checkWorkflowDirectory(fileURLToPath(new URL("../.github/workflows/", import.meta.url)));
});

const workflowDirectory = new URL("../.github/workflows/", import.meta.url);
const windowsGuard = "matrix.os == 'windows-latest' && runner.os == 'Windows'";
const defenderMutator = /\b(?:Add|Set|Remove)-MpPreference\b/gi;
const nodeRootCheck = String.raw`$nodeVersionPath -notmatch '^22\.\d+\.\d+\\x64\\node\.exe$'`;
const pythonRootCheck = String.raw`$python -notmatch '^C:\\hostedtoolcache\\windows\\Python\\3\.[^\\]+\\x64\\python\.exe$'`;
const defenderGates = [
  ["real-time protection gate", "$status.RealTimeProtectionEnabled -ne $true -or $image.RealTimeProtectionEnabled -ne $true"],
  ["Normal mode gate", "$status.AMRunningMode -ne 'Normal' -or $image.AMRunningMode -ne 'Normal'"],
  ["pre-existing coverage gate", "if ($covered) { throw 'Pre-existing exclusions cover the toolchain or workspace, or coverage is uncertain' }"],
];

function checkDefenderContract(source, filename) {
  const document = parseDocument(source);
  assert.equal(document.errors.length, 0, String(document.errors[0]));
  const { jobs } = document.toJS();
  const steps = filename === "ci.yml" ? jobs["verify-native"].steps : [];
  const setup = steps.find(({ id }) => id === "windows-tools");
  const apply = steps.find(({ id }) => id === "defender-test");
  const cleanup = steps.find(({ name }) => name === "Restore Windows test process exclusions");
  for (const job of Object.values(jobs)) {
    for (const step of job.steps ?? []) {
      if ([setup, apply, cleanup].includes(step)) continue;
      assert.equal([...(step.run ?? "").matchAll(defenderMutator)].length, 0, "unexpected Defender preference mutation");
    }
  }
  if (filename !== "ci.yml") return;

  assert.ok(setup && apply && cleanup, "missing Defender workflow step");
  assert.equal(setup.if, "runner.os == 'Windows'");
  assert.equal(apply.if, windowsGuard, "Windows-only apply guard");
  assert.equal(cleanup.if, "always() && " + windowsGuard, "Windows-only cleanup guard");
  assert.deepEqual([setup.shell, apply.shell, cleanup.shell], ["pwsh", "pwsh", "pwsh"]);
  const testIndex = steps.findIndex(({ run }) => run === "npm test");
  assert.equal(steps.indexOf(apply), steps.findIndex(({ run }) => run === "npm ci") + 1, "apply after npm ci");
  assert.equal(steps.indexOf(apply), testIndex - 1, "apply before npm test");
  assert.equal(steps.indexOf(cleanup), testIndex + 1, "cleanup after npm test");
  assert.deepEqual([setup, apply, cleanup].map(({ run }) => [...run.matchAll(defenderMutator)].map(([cmdlet]) => cmdlet)),
    [["Add-MpPreference"], ["Add-MpPreference", "Remove-MpPreference"], ["Remove-MpPreference"]]);
  assert.match(setup.run, /^\s*Add-MpPreference -ExclusionPath \$env:TEMP, \$env:RUNNER_TEMP, \$env:GITHUB_WORKSPACE -ErrorAction SilentlyContinue$/m,
    "exact setup path exclusions");
  assert.match(setup.run, /^\s*\$gitRoot = Split-Path \(Split-Path \$gitLauncher\)$/m);
  assert.match(setup.run, /Get-Command git\.exe -CommandType Application -TotalCount 1/);
  assert.match(setup.run, /^\s*Join-Path \$gitRoot 'cmd' >> \$env:GITHUB_PATH$/m);
  assert.match(setup.run, /^\s*"git-root=\$gitRoot" >> \$env:GITHUB_OUTPUT$/m);
  assert.match(setup.run, /"AI_SKILLS_CI_PYTHON_EXE=\$\(\$py\.FullName\)" >> \$env:GITHUB_ENV/, "Python path handoff");
  assert.match(apply.run, /^\s*\$python = \$env:AI_SKILLS_CI_PYTHON_EXE$/m, "Python path handoff");
  assert.match(apply.run, /^\s*\$allowed = @\(\$node, \$gitCommand, \$gitWorker, \$python\)$/m, "exact executable allowlist");
  assert.equal([...apply.run.matchAll(/\$allowed\s*=(?!=)/g)].length, 1, "assign the allowlist exactly once");
  assert.doesNotMatch(apply.run, /\$allowed\s*\+=/, "do not append to the allowlist");
  assert.match(apply.run, /Join-Path \$gitRoot 'cmd\\git\.exe'/);
  assert.match(apply.run, /Join-Path \$gitRoot 'mingw64\\bin\\git\.exe'/, "exact Git worker path");

  const addCommand = /^[ \t]*Add-MpPreference -ExclusionProcess \$allowed -ErrorAction Stop$/m.exec(apply.run);
  assert.ok(addCommand, "apply only exact executable allowlist");
  const removeCommand = /^[ \t]*Remove-MpPreference -ExclusionProcess \$exe -ErrorAction Stop$/m;
  assert.match(apply.run, removeCommand, "restore only owned exclusions on apply failure");
  const beforeMutation = apply.run.slice(0, addCommand.index);
  assert.match(beforeMutation, /Get-Command node\.exe -CommandType Application -TotalCount 1/);
  assert.match(beforeMutation, /Get-Command git\.exe -CommandType Application -TotalCount 1/);
  assert.match(beforeMutation, /Get-Command python -CommandType Application -TotalCount 1/);
  assert.match(beforeMutation, /^\s*\$gitRoot = Split-Path \(Split-Path \$gitLauncher\)$/m, "derive Git root before applying exclusions");
  assert.match(beforeMutation, /\$gitLauncher -ne \$gitCommand -or\s+\$gitRoot -ne \$env:DEFENDER_GIT_ROOT/, "verify launcher and setup Git root");
  assert.ok(beforeMutation.includes(nodeRootCheck), "verify Node root before applying exclusions");
  assert.ok(beforeMutation.includes(pythonRootCheck), "verify Python root before applying exclusions");
  assert.match(beforeMutation, /\$python -ne \$resolvedPython\) \{\s+throw 'Hosted toolchain path could not be verified'/, "verify resolved Python before applying exclusions");
  assert.match(beforeMutation, /foreach \(\$exe in \$allowed\) \{\s+if \(-not \[System\.IO\.Path\]::IsPathFullyQualified\(\$exe\).*Test-Path -LiteralPath \$exe -PathType Leaf/,
    "require resolved executable paths before applying exclusions");
  for (const [label, gate] of defenderGates) assert.ok(beforeMutation.includes(gate), label);
  assert.match(beforeMutation, /\$targets = \$allowed \+ \$env:GITHUB_WORKSPACE/);
  assert.match(beforeMutation, /\$image\.ExclusionPath \+ \$before\.ExclusionPath/);
  assert.match(beforeMutation, /\$image\.ExclusionProcess \+ \$before\.ExclusionProcess/);
  assert.match(beforeMutation, /"added=\$added" >> \$env:GITHUB_OUTPUT/);
  assert.equal(cleanup.env.DEFENDER_ADDED, "${{ steps.defender-test.outputs.added }}");
  assert.match(cleanup.run, /foreach \(\$exe in \$added\)/);
  assert.match(cleanup.run, removeCommand, "remove only owned exclusions");
  assert.match(cleanup.run, /DEFENDER_CLEANUP:/);
}

test("committed workflows scope Defender changes to the hosted Windows test job", async () => {
  for (const filename of await readdir(workflowDirectory)) {
    if (/\.ya?ml$/.test(filename)) {
      checkDefenderContract(await readFile(new URL(filename, workflowDirectory), "utf8"), filename);
    }
  }
});

for (const [label, original, replacement, expected] of [
  ["weakened apply guard", "if: " + windowsGuard, "if: runner.os == 'Windows'", /Windows-only apply guard/],
  ["missing always cleanup", "if: always() && " + windowsGuard, "if: " + windowsGuard, /Windows-only cleanup guard/],
  ["moved apply", "      - run: npm ci\n", "      - run: npm ci\n      - run: 'extra step'\n", /apply after npm ci/],
  ["moved cleanup", "      - run: npm test\n", "      - run: npm test\n      - run: 'extra step'\n", /cleanup after npm test/],
  ["bare executable", "$allowed = @($node,", "$allowed = @('node.exe',", /exact executable allowlist/],
  ["fifth executable", "$gitWorker, $python)", "$gitWorker, $python, 'pwsh.exe')", /exact executable allowlist/],
  ["wildcard in Git worker path", "mingw64\\bin\\git.exe", "mingw64\\bin\\*.exe", /exact Git worker path/],
  ["broadened setup exclusion", "$env:GITHUB_WORKSPACE -ErrorAction SilentlyContinue", "$env:GITHUB_WORKSPACE, 'C:\\' -ErrorAction SilentlyContinue", /exact setup path exclusions/],
  ["deleted toolchain verification", /            if \(\$nodeVersionPath[^\n]*\n[^\n]*\n[^\n]*\n              throw 'Hosted toolchain path could not be verified'\n            }\n/,
    "", /verify launcher and setup Git root/],
  ["missing Node root check", nodeRootCheck + " -or ", "", /verify Node root/],
  ["missing Python root check", pythonRootCheck + " -or", "", /verify Python root/],
  ["missing Python handoff", "AI_SKILLS_CI_PYTHON_EXE=$($py.FullName)", "UNUSED=$($py.FullName)", /Python path handoff/],
  ...defenderGates.map(([label, gate]) => ["missing " + label, gate, "$false", new RegExp(label)]),
  ["unrelated exclusion mutation", "      - run: npm run build", "      - run: Add-MpPreference -ExclusionProcess 'other.exe'", /unexpected Defender preference mutation/],
]) {
  test("Defender workflow check rejects " + label, async () => {
    const source = (await readFile(new URL("ci.yml", workflowDirectory), "utf8")).replaceAll("\r\n", "\n");
    const mutated = source.replace(original, () => replacement);
    assert.notEqual(mutated, source);
    assert.throws(() => checkDefenderContract(mutated, "ci.yml"), expected);
  });
}

function checkVerifyPermissions(workflow) {
  assert.deepEqual(readKeyword(workflow, "permissions", "ci.yml"), { contents: "read" });
  for (const [name, job] of Object.entries(workflow.jobs)) {
    assert.equal(readKeyword(job, "permissions", `ci.yml: jobs.${name}`), undefined);
  }
}

test("verification deduplicates pull-request pushes and preserves the required read-only check", async () => {
  const source = await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
  const workflow = parseDocument(source).toJS();
  assert.deepEqual(readKeyword(workflow, "on", "ci.yml"), {
    push: { branches: ["main"] },
    pull_request: null,
  });
  assert.deepEqual(workflow.concurrency, {
    group: "${{ github.workflow }}-${{ github.ref == 'refs/heads/main' && github.run_id || github.ref }}",
    "cancel-in-progress": "${{ github.ref != 'refs/heads/main' }}",
  });
  checkVerifyPermissions(workflow);
  const { "verify-native": native, verify } = workflow.jobs;
  assert.deepEqual(Object.keys(workflow.jobs).sort(), ["verify", "verify-native"]);
  assert.equal(native["runs-on"], "${{ matrix.os }}");
  assert.equal(native["timeout-minutes"], 40);
  assert.deepEqual(native.strategy.matrix, { os: ["ubuntu-latest", "macos-latest", "windows-latest"] });
  assert.equal(native.strategy["fail-fast"], false);
  const setupNode = native.steps.find(({ uses }) => uses?.startsWith("actions/setup-node@"));
  assert.equal(setupNode?.with["node-version"], 22);
  assert.deepEqual(native.steps.filter(({ run }) => run?.startsWith("npm ")), [
    { run: "npm ci" },
    { run: "npm test" },
    { run: "npm run build" },
  ]);
  assert.equal(verify.name, "verify");
  assert.equal(verify.needs, "verify-native");
  assert.equal(verify.if, "${{ always() }}");
  assert.deepEqual(verify.steps, [
    { run: 'test "$NATIVE_RESULT" = success', env: { NATIVE_RESULT: "${{ needs.verify-native.result }}" } },
  ]);
});

test("verification permissions reject a mixed-case job override", () => {
  for (const job of ["verify-native", "verify"]) {
    const workflow = { permissions: { contents: "read" }, jobs: { [job]: { Permissions: { contents: "write" } } } };
    assert.throws(() => checkVerifyPermissions(workflow), /use canonical key permissions instead of Permissions/);
  }
});

test("Pages deploys after a read-only build on main pushes or manual dispatch", async () => {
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
});

const fixtureSha = "0123456789abcdef0123456789abcdef01234567";

function checkoutFixture({ ref = fixtureSha, comment = " # v6", inputs = "\n        with: { persist-credentials: false }" } = {}) {
  return `jobs:
  verify:
    steps:
      - uses: ./actions/build@2
        with: { persist-credentials: false }
      - uses: actions/checkout@${ref}${comment}${inputs}
`;
}

test("workflow check accepts an explicitly configured SHA-pinned checkout", () => {
  checkWorkflowActions(checkoutFixture(), "fixture.yml");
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
  t.after(() => rm(directory, { recursive: true, force: true }));
  await writeFile(path.join(directory, "publish-skills.yml"), checkoutFixture());
  await assert.rejects(checkWorkflowDirectory(directory), /missing required workflow ci\.yml/);
});

for (const filename of ["added.yml", "added.yaml"]) {
  test(`directory check discovers and validates ${filename}`, async (t) => {
    const directory = await mkdtemp(path.join(tmpdir(), "workflow-pins-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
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
