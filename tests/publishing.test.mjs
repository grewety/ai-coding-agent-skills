import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { lstat, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { runInNewContext } from "node:vm";
import { parse } from "yaml";
import { buildDistribution } from "../scripts/build-distribution.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const execFileAsync = promisify(execFile);

test("publishing workflows use full SHA pins and exclude retired Node.js 20 pins", async () => {
  const retiredPins = new Set([
    "983d7736d9b0ae728b81ab479565c72886d7745b", // configure-pages v5
    "ea165f8d65b6e75b540449e92b4886f43607fa02", // upload-artifact v4
    "d3f86a106a0bac45b974a628896c90dbdf5c8093", // download-artifact v4
    "d6db90164ac5ed86f2b6aed7e0febac5b3c0c03e", // deploy-pages v4
  ]);
  for (const name of ["publish-skills.yml", "release.yml"]) {
    const { jobs } = parse(await readFile(path.join(root, ".github/workflows", name), "utf8"));
    const references = Object.values(jobs)
      .flatMap((job) => [job, ...(job.steps ?? [])])
      .filter((entry) => Object.hasOwn(entry, "uses"));
    assert.ok(references.length, `${name} must reference actions`);
    for (const { uses } of references) {
      assert.match(uses, /^[^@\s]+@[0-9a-f]{40}$/, `${name}: ${uses}`);
      assert.ok(!retiredPins.has(uses.split("@")[1]), `${name}: retired pin ${uses}`);
    }
  }
});

test("Pages artifact includes the hidden endpoint and Claude downloads", async (t) => {
  const manifest = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  assert.equal(manifest.scripts.build, "node scripts/build-distribution.mjs");
  const workflow = parse(await readFile(path.join(root, ".github/workflows/publish-skills.yml"), "utf8"));
  const archive = workflow.jobs.build.steps.find((step) => step.name === "Archive complete site");
  assert.ok(archive, "explicit archive step must preserve dot-directories");
  const scratch = await mkdtemp(path.join(os.tmpdir(), "skills-pages-"));
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  await buildDistribution({ root, output: path.join(scratch, "dist") });
  // Keep the archive path relative to the fixture root. GNU tar interprets
  // drive letters in archive arguments as remote host names.
  await execFileAsync("sh", ["-c", archive.run], { cwd: scratch, env: { ...process.env, RUNNER_TEMP: "." } });
  const { stdout: inventory } = await execFileAsync("tar", ["-tf", "artifact.tar"], { cwd: scratch, encoding: "utf8" });
  assert.match(inventory, /\.well-known\/skills\/index\.json/);
  assert.match(inventory, /downloads\/openspec-development\.plugin\.zip/);
  assert.match(inventory, /downloads\/autonomous-orchestration\.plugin\.zip/);
  assert.match(inventory, /downloads\/delivery-operations\.plugin\.zip/);
  assert.match(inventory, /downloads\/release-train-supervisor\.zip/);
  assert.match(inventory, /downloads\/wiki-delivery-sync\.zip/);
  assert.match(inventory, /\.well-known\/skills\/release-train-supervisor\/references\/herdr\.md/);
  assert.match(inventory, /\.well-known\/skills\/release-train-supervisor\/scripts\/handover-write\.mjs/);
  assert.match(inventory, /\.well-known\/skills\/wiki-delivery-sync\/references\/closeout\.md/);
  assert.match(inventory, /\.well-known\/skills\/wiki-delivery-sync\/templates\/log\.md/);
  for (const script of ["lib", "record-io", "scaffold", "wiki", "wiki-check", "wiki-claims",
    "wiki-help", "wiki-overlap", "wiki-runtime", "wiki-transition"]) {
    assert.ok(inventory.includes(`.well-known/skills/wiki-delivery-sync/scripts/${script}.mjs`));
  }
  assert.match(inventory, /downloads\/openspec-delivery\.zip/);
  assert.match(inventory, /downloads\/index\.html/);
  assert.match(inventory, /(?:^|\/)downloads\/index\.json$/m);
  const entries = new Set(inventory.split(/\r?\n/).map((entry) => entry.replace(/^\.\//, "")));
  for (const asset of ["install.sh", "install.ps1", "SHA256SUMS.txt", "checksums.json"]) {
    assert.ok(entries.has(asset), asset);
  }
  assert.doesNotMatch(inventory, /(?:^|\/)AGENTS\.md$/m);
});

test("the release workflow preserves least privilege across verification and publication jobs", async () => {
  const load = async (name) => parse(await readFile(path.join(root, ".github/workflows", name), "utf8"));
  const [ci, pages, release] = await Promise.all(["ci.yml", "publish-skills.yml", "release.yml"].map(load));
  assert.deepEqual(release.on, { push: { tags: ["v*.*.*"] } });
  assert.match(release.jobs.verify.steps[0].run, /GITHUB_REF_TYPE.*GITHUB_REF_NAME/);
  for (const workflow of [ci, pages, release]) assert.deepEqual(workflow.permissions, { contents: "read" });
  const native = ci.jobs["verify-native"];
  const { GITHUB_HOSTED_MATRIX, BLACKSMITH_MATRIX } = ci.jobs.classify.steps.find(step => step.id === "paths").env;
  const include = parse(GITHUB_HOSTED_MATRIX);
  assert.deepEqual([...new Set(include.map(({ os }) => os))], ["ubuntu-latest", "macos-latest", "windows-latest"]);
  const macosShards = include.filter(({ os }) => os === "macos-latest");
  assert.deepEqual(macosShards.map(({ shard, total_shards }) => [shard, total_shards]), [[1, 1]]);
  const windowsShards = include.filter(({ os }) => os === "windows-latest");
  assert.deepEqual(windowsShards.map(({ shard, total_shards }) => [shard, total_shards]),
    [[1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [6, 8], [7, 8], [8, 8]]);
  assert.deepEqual(parse(BLACKSMITH_MATRIX).map(({ os, shard, total_shards }) => [os, shard, total_shards]), [
    ["blacksmith-4vcpu-ubuntu-2404", 1, 1],
    ["blacksmith-6vcpu-macos-latest", 1, 2],
    ["blacksmith-6vcpu-macos-latest", 2, 2],
    ...Array.from({ length: 6 }, (_, index) => ["blacksmith-4vcpu-windows-2025", index + 1, 6]),
  ]);
  assert.equal(native.strategy.matrix, "${{ fromJSON(needs.classify.outputs.matrix) }}");
  assert.equal(native["runs-on"], "${{ matrix.os }}");
  assert.match(native.steps[0].run, /core\.autocrlf false[\s\S]*core\.longpaths true/);
  for (const command of ["npm ci", "npm test", "npm run test:shard -- --shard ${{ matrix.shard }}/${{ matrix.total_shards }}", "npm run build"]) {
    assert.ok(native.steps.some(({ run }) => run === command), `missing verify-native step: ${command}`);
  }
  assert.equal(ci.jobs.verify.name, "verify");
  assert.deepEqual(ci.jobs.verify.needs, ["classify", "verify-fast", "verify-native"]);
  assert.equal(ci.jobs.verify.if, "${{ always() }}");
  assert.equal(ci.jobs.verify.steps[0].env.NATIVE_RESULT, "${{ needs.verify-native.result }}");
  assert.equal(await readFile(path.join(root, ".gitattributes"), "utf8"), "* text=auto eol=lf\n");
  for (const job of Object.values(ci.jobs)) assert.equal(job.permissions, undefined);
  assert.equal(pages.jobs.build.permissions, undefined);
  const runnerFor = (repository, ref) => runInNewContext(pages.jobs.build["runs-on"].slice(4, -3), {
    github: { repository, ref },
  });
  const upstream = "grewety/ai-coding-agent-skills";
  assert.equal(runnerFor(upstream, "refs/heads/main"), "blacksmith-4vcpu-ubuntu-2404");
  assert.equal(runnerFor("fork/ai-coding-agent-skills", "refs/heads/main"), "ubuntu-latest");
  assert.equal(runnerFor(upstream, "refs/heads/topic"), "ubuntu-latest");
  assert.equal(runnerFor(upstream, "refs/tags/main"), "ubuntu-latest");
  assert.equal(pages.jobs.deploy["runs-on"], "ubuntu-latest");
  assert.deepEqual(pages.jobs.deploy.permissions, { pages: "write", "id-token": "write" });
  const { verify, "github-release": github, "npm-oidc": oidc, "npm-token": token } = release.jobs;
  assert.deepEqual(Object.keys(release.jobs).sort(), ["github-release", "npm-oidc", "npm-token", "verify"]);
  assert.equal(verify.permissions, undefined);
  assert.deepEqual(github.permissions, { contents: "write" });
  assert.deepEqual(oidc.permissions, { contents: "read", "id-token": "write" });
  assert.deepEqual(token.permissions, { contents: "read" });
  for (const job of [github, oidc, token]) assert.equal(job.needs, "verify");
  assert.equal(oidc.if, "vars.DELIVERY_WIKI_NPM_MODE == 'oidc'");
  assert.equal(token.if, "vars.DELIVERY_WIKI_NPM_MODE == 'token'");
  assert.doesNotMatch(JSON.stringify(oidc), /NPM_TOKEN|NODE_AUTH_TOKEN/);
  assert.match(JSON.stringify(token), /secrets\.NPM_TOKEN/);
  assert.match(token.steps.at(-1).run, /NPM_TOKEN is missing/);
  for (const job of [github, oidc, token]) {
    assert.equal(job.steps.at(-2).name, "Require the verified tag target");
    assert.equal(job.steps.at(-2).run, github.steps.at(-2).run);
  }
  assert.ok(verify.steps.some(({ run }) => run === "npm test"));
  assert.ok(verify.steps.some(({ run }) => run === "npm run build"));
  for (const workflow of [ci, pages, release]) {
    for (const { steps } of Object.values(workflow.jobs)) {
      for (const step of steps.filter(({ uses }) => uses?.startsWith("actions/checkout@"))) {
        assert.equal(step.with["persist-credentials"], false);
      }
    }
  }
});

test("the publishing tag guards reject wrong ref types, malformed tags and moved annotated tags", async () => {
  const { jobs } = parse(await readFile(path.join(root, ".github/workflows/release.yml"), "utf8"));
  const { run: check } = jobs.verify.steps[0];
  const execute = async (command, env) => {
    try { await execFileAsync("bash", ["-e", "-o", "pipefail", "-c", command], { env: { ...process.env, ...env } }); return 0; }
    catch (error) { if (typeof error.code === "number") return error.code; throw error; }
  };
  assert.equal(await execute(check, { GITHUB_REF_TYPE: "tag", GITHUB_REF_NAME: "v1.2.3" }), 0);
  assert.equal(await execute(check, { GITHUB_REF_TYPE: "tag", GITHUB_REF_NAME: "v1.2.preview" }), 1);
  assert.equal(await execute(check, { GITHUB_REF_TYPE: "branch", GITHUB_REF_NAME: "v1.2.3" }), 1);
  const commit = "a".repeat(40);
  const tagObject = "b".repeat(40);
  const moved = "c".repeat(40);
  const remoteCheck = jobs["github-release"].steps.at(-2).run;
  const mockRemote = 'git() { printf "%s\\n" "$MOCK_TAGS"; }\n' + remoteCheck;
  const env = { GITHUB_REF_NAME: "v1.2.3", VERIFIED_COMMIT: commit };
  assert.equal(await execute(mockRemote, { ...env, MOCK_TAGS: `${commit}\trefs/tags/v1.2.3` }), 0);
  assert.equal(await execute(mockRemote, { ...env, MOCK_TAGS: `${tagObject}\trefs/tags/v1.2.3\n${commit}\trefs/tags/v1.2.3^{}` }), 0);
  assert.equal(await execute(mockRemote, { ...env, MOCK_TAGS: `${commit}\trefs/tags/v1.2.3\n${moved}\trefs/tags/v1.2.3^{}` }), 1);
});

test("the explicit token publishing step reports a missing secret without invoking npm", {skip: process.platform !== "linux"}, async (t) => {
  const { jobs } = parse(await readFile(path.join(root, ".github/workflows/release.yml"), "utf8"));
  const scratch = await mkdtemp(path.join(os.tmpdir(), "wiki-token-fixture-"));
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const { stdout } = await execFileAsync("sh", ["-c", "command -v bash"]);
  const marker = path.join(scratch, "npm-called");
  await writeFile(path.join(scratch, "npm"), '#!/bin/sh\nprintf "called\\n" >> "$NPM_CALLS"\n', { mode: 0o700 });
  await assert.rejects(() => execFileAsync(stdout.trim(), ["-e", "-o", "pipefail", "-c", jobs["npm-token"].steps.at(-1).run], {
    cwd: scratch, env: { PATH: scratch, NODE_AUTH_TOKEN: "", NPM_CALLS: marker },
  }), (error) => {
    assert.equal(error.code, 1);
    assert.match(error.stdout, /Token publishing is selected, but NPM_TOKEN is missing/);
    return true;
  });
  await assert.rejects(() => lstat(marker), { code: "ENOENT" });
});
