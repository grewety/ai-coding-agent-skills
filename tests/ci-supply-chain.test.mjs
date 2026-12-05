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
  assert.deepEqual(native.strategy.matrix, { os: ["ubuntu-latest", "macos-latest", "windows-latest"] });
  assert.equal(native.strategy["fail-fast"], false);
  const setupNode = native.steps.find(({ uses }) => uses?.startsWith("actions/setup-node@"));
  assert.equal(setupNode?.with["node-version"], 22);
  assert.deepEqual(native.steps.filter(({ run }) => run?.startsWith("npm ")), [
    { run: "npm ci" },
    { if: "matrix.os == 'ubuntu-latest'", run: "npm test" },
    { if: "matrix.os == 'macos-latest' || matrix.os == 'windows-latest'", run: "npm test -- --portable" },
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
