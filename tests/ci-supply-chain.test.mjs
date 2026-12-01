import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseDocument } from "yaml";

const actionPin = /^([\w.-]+\/[\w.-]+(?:\/[\w.-]+)*)@[0-9a-f]{40}$/;

function checkReference(document, keys, entry, location) {
  const { uses } = entry;
  assert.equal(typeof uses, "string", `${location}: uses must be a string`);
  if (/^(?:\.\/|\$\/)[^@]+$/.test(uses)) return;

  const pin = actionPin.exec(uses);
  assert.ok(pin, `${location}: ${uses} must use a full 40-character lowercase hexadecimal commit SHA`);

  const usesNode = document.getIn([...keys, "uses"], true);
  assert.match(usesNode?.comment?.trim() ?? "", /^v\d+$/, `${location}: ${uses} must have an inline major-version comment`);

  if (keys[2] === "steps" && pin[1].toLowerCase() === "actions/checkout") {
    assert.equal(entry.with?.["persist-credentials"], false, `${location}: ${uses} must set persist-credentials: false`);
  }
}

function assertMapping(value, location) {
  assert.ok(value && typeof value === "object" && !Array.isArray(value), `${location}: expected a mapping`);
}

function checkWorkflowActions(source, workflowPath) {
  const document = parseDocument(source);
  assert.equal(document.errors.length, 0, `${workflowPath}: ${document.errors.join("\n")}`);

  const jobs = document.toJS()?.jobs;
  assertMapping(jobs, `${workflowPath}: jobs`);
  for (const [jobId, job] of Object.entries(jobs)) {
    const jobKeys = ["jobs", jobId];
    const location = `${workflowPath}: jobs.${jobId}`;
    assertMapping(job, location);
    if (Object.hasOwn(job, "uses")) checkReference(document, jobKeys, job, location);
    const { steps = [] } = job;
    assert.ok(Array.isArray(steps), `${location}.steps: expected a sequence`);
    for (const [index, step] of steps.entries()) {
      const stepLocation = `${location}.steps[${index}]`;
      assertMapping(step, stepLocation);
      if (Object.hasOwn(step, "uses")) checkReference(document, [...jobKeys, "steps", index], step, stepLocation);
    }
  }
}

async function checkWorkflowDirectory(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const workflows = entries.filter(({ name }) => /\.ya?ml$/.test(name));
  workflows.sort((a, b) => a.name.localeCompare(b.name, "en"));
  assert.ok(workflows.length > 0, `${directory}: no workflow files found`);
  for (const entry of workflows) {
    const workflowPath = path.join(directory, entry.name);
    assert.ok(entry.isFile(), `${workflowPath}: expected a regular workflow file`);
    checkWorkflowActions(await readFile(workflowPath, "utf8"), workflowPath);
  }
}

test("all workflow files pin external references and disable checkout credential persistence", async () => {
  await checkWorkflowDirectory(fileURLToPath(new URL("../.github/workflows/", import.meta.url)));
});

test("Pages deploys after a read-only build on main pushes or manual dispatch", async () => {
  const source = await readFile(new URL("../.github/workflows/publish-skills.yml", import.meta.url), "utf8");
  const workflow = parseDocument(source).toJS();
  assert.deepEqual(workflow.on, { push: { branches: ["main"] }, workflow_dispatch: null });
  assert.deepEqual(workflow.permissions, { contents: "read" });
  for (const [name, job] of Object.entries(workflow.jobs)) {
    if (name !== "deploy") assert.equal(job.permissions, undefined, `${name} must inherit read-only permissions`);
  }
  assert.deepEqual(workflow.jobs.deploy.permissions, { pages: "write", "id-token": "write" });
  assert.equal(workflow.jobs.deploy.needs, "build");
});

const fixtureSha = "0123456789abcdef0123456789abcdef01234567";

function checkoutFixture({ ref = fixtureSha, comment = " # v6", inputs = "\n        with: { persist-credentials: false }" } = {}) {
  return `jobs:
  verify:
    steps:
      - uses: ./local-action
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

for (const filename of ["added.yml", "added.yaml"]) {
  test(`directory check discovers and validates ${filename}`, async (t) => {
    const directory = await mkdtemp(path.join(tmpdir(), "workflow-pins-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    await writeFile(path.join(directory, "baseline.yml"), checkoutFixture());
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
