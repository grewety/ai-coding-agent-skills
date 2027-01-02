import limits from "../scripts/limits.json" with { type: "json" };
import { test } from "node:test";
import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import os from "node:os";
import { unzipSync } from "fflate";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverSkillPackages } from "../scripts/build-well-known-skills.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const marketplacePath = path.join(root, ".claude-plugin/marketplace.json");

const expectedBundles = {
  "openspec-development": {
    skills: ["openspec-delivery", "openspec-next", "git-commit-message", "capability-wireframes"],
  },
  "autonomous-orchestration": {
    skills: ["autonomous-implementation-review"],
  },
  "delivery-operations": {
    skills: ["release-train-supervisor", "wiki-delivery-sync"],
  },
  "intent-driven-testing": {
    skills: ["openspec-spec-as-source", "test-driven-development"],
  },
};
const sharedSkills = [];
const operationsFiles = {
  "release-train-supervisor": [
    "SKILL.md", "references/cli-efficiency.md", "references/contribution-analyst.md", "references/dispatch.md", "references/driver-safeguards.md", "references/handover.md", "references/herdr.md", "references/hermes-orchestrator.md", "references/orca.md", "references/self-improvement-loop.md", "references/wave-train.md",
    "scripts/agent-adapters.mjs",
    "scripts/between-wave-update.mjs",
    "scripts/companion-preflight.mjs", "scripts/contribution-admission.mjs", "scripts/contribution-analyst.mjs", "scripts/decision-gate-bridge.mjs", "scripts/driver-closeout.mjs", "scripts/driver-prompt.mjs",
    "scripts/driver-retirement.mjs", "scripts/effort-profiles.mjs", "scripts/evaluate-contribution.mjs", "scripts/feedback-loop.mjs", "scripts/handover-write.mjs", "scripts/harness-usage.mjs", "scripts/herdr-core-launch.mjs",
    "scripts/herdr-windows-run.mjs",
    "scripts/orca-driver-adapter.mjs", "scripts/pipeline-resolve.mjs", "scripts/pipeline-schema.mjs", "scripts/pr-watch-snapshot.mjs", "scripts/record-io.mjs",
    "scripts/runner-custody.mjs", "scripts/runner-derivation.mjs", "scripts/runner-integration.mjs", "scripts/runner-tick.mjs", "scripts/runner-wrapper.mjs", "scripts/triage-recovery.mjs", "scripts/wave-close.mjs", "scripts/wave-live.mjs", "scripts/wave-recap-proof.mjs",
      "scripts/wave-train-extensions.mjs", "scripts/wave-train-lifecycle.mjs", "scripts/wave-train-pipeline.mjs", "scripts/wave-train-runner.mjs", "scripts/wave-train-watchdog.mjs", "scripts/wave-train.mjs", "templates/brief-checkpoint.md",
    "templates/decision-card.md", "templates/hot.md",
  ],
  "wiki-delivery-sync": [
    "SKILL.md", "assets/pre-commit", "references/bootstrap-and-migration.md", "references/brief-custody.md", "references/closeout.md",
    "references/local-environment-onboarding.md", "references/oss-pr-lifecycle.md", "references/runtime-provenance.md", "references/skill-doctor.md", "references/wave-friction.md",
    "references/workspace-multiplexer-onboarding.md",
    "scripts/bootstrap.mjs", "scripts/lib.mjs", "scripts/record-io.mjs", "scripts/scaffold-paths.mjs", "scripts/scaffold.mjs", "scripts/session-rotation-adapters.mjs", "scripts/session-rotation.mjs", "scripts/wiki-briefs.mjs", "scripts/wiki-check.mjs", "scripts/wiki-claims.mjs", "scripts/wiki-env-probe.mjs", "scripts/wiki-fleet-status.mjs", "scripts/local-config.mjs", "scripts/wiki-context.mjs", "scripts/wiki-pitfalls.mjs", "scripts/wiki-train-control.mjs", "scripts/wiki-help.mjs", "scripts/wiki-oss-pr-lifecycle.mjs", "scripts/wiki-overlap.mjs",
    "scripts/wiki-env-probe-host.mjs", "scripts/wiki-check-hygiene.mjs", "scripts/wiki-contribution-verify.mjs",
    "scripts/wiki-brief-grooming.mjs", "scripts/wiki-markdown.mjs",
    "scripts/wiki-publication-evidence.mjs", "scripts/wiki-review-gates.mjs", "scripts/wiki-runtime.mjs", "scripts/wiki-skill-doctor.mjs", "scripts/wiki-transition.mjs", "scripts/wiki-vault-lock.mjs", "scripts/wiki-bus.mjs",
    "scripts/wiki-heartbeat.mjs", "scripts/wiki-issue-intake.mjs", "scripts/wiki-contribution-intake.mjs", "scripts/wiki-portfolio.mjs", "scripts/wiki-wave-recap.mjs", "scripts/wiki-wave.mjs", "scripts/wiki.mjs", "templates/change-brief.md", "templates/decisions.md",
    "templates/hot.md", "templates/log.md", "templates/project-index.md", "templates/release-train.md",
    "templates/repository-agents.md", "templates/repository-local.md",
    "templates/vault-agents.md", "templates/vault-local.md",
  ],
};

test("Claude marketplace selects exact canonical packages for four isolated bundles", async () => {
  const source = await readFile(marketplacePath, "utf8").catch(() => null);
  assert.ok(source, "repository must provide .claude-plugin/marketplace.json");
  const marketplace = JSON.parse(source);
  assert.equal(marketplace.plugins.find(({ name }) => name === "delivery-operations").version, "1.73.1");
  assert.equal(marketplace.name, "ai-coding-agent-skills");
  assert.equal(marketplace.owner.name, "Raphael (forgegod)");
  assert.deepEqual(marketplace.plugins.map(({ name }) => name), Object.keys(expectedBundles));
  const mirrorProjection = plugins => plugins.map(({ name, version, skills }) => ({ name, version, skills }));
  for (const mirror of [".agents/plugins/marketplace.json", ".cursor-plugin/marketplace.json"]) {
    const value = JSON.parse(await readFile(path.join(root, mirror), "utf8"));
    assert.deepEqual(mirrorProjection(value.plugins), mirrorProjection(marketplace.plugins), mirror);
  }
  const codexPlugin = JSON.parse(await readFile(path.join(root, ".codex-plugin/plugin.json"), "utf8"));
  const corePlugin = marketplace.plugins.find(({ name }) => name === "openspec-development");
  assert.equal(codexPlugin.version, corePlugin.version);
  assert.deepEqual(codexPlugin.skills, corePlugin.skills);
  const packages = await discoverSkillPackages({ root });
  const delivery = packages.find(({ name }) => name === "openspec-delivery");
  assert.ok(delivery);
  assert.match(await readFile(path.join(delivery.directory, "SKILL.md"), "utf8"), /^version: \d+\.\d+\.\d+$/m);
  const next = packages.find(({ name }) => name === "openspec-next");
  assert.ok(next);
  assert.match(await readFile(path.join(next.directory, "SKILL.md"), "utf8"), /^version: \d+\.\d+\.\d+$/m);
  assert.deepEqual([...next.files].sort(), ["SKILL.md", "references/routing.md", "scripts/next.mjs"]);
  const selected = new Map();
  for (const plugin of marketplace.plugins) {
    assert.equal(plugin.source, "./");
    assert.equal(plugin.strict, false);
    assert.match(plugin.version, /^\d+\.\d+\.\d+$/);
    assert.ok(plugin.description);
    assert.deepEqual(Object.keys(plugin).sort(), ["description", "name", "skills", "source", "strict", "version"]);
    const names = plugin.skills.map((directory) => {
      const pkg = packages.find((entry) => `./skills/${entry.relativePath.split(path.sep).join("/")}` === directory);
      assert.ok(pkg, `unknown canonical package: ${directory}`);
      return pkg.name;
    });
    assert.deepEqual(names, expectedBundles[plugin.name].skills, `${plugin.name} must not gain or lose packages`);
    for (const name of names) {
      const bundles = selected.get(name) ?? [];
      assert.ok(
        bundles.length === 0 || sharedSkills.includes(name),
        `${name} may only be shared between the workflow bundles`,
      );
      selected.set(name, [...bundles, plugin.name]);
    }
  }
  assert.deepEqual([...selected.keys()].sort(), packages.map(({ name }) => name).sort());
  assert.equal(sharedSkills.length, 0);
  assert.deepEqual(selected.get("openspec-delivery"), ["openspec-development"]);
  assert.deepEqual(selected.get("autonomous-implementation-review"), ["autonomous-orchestration"]);
  assert.equal(marketplace.plugins[0].skills.length, 4);
  assert.equal(marketplace.plugins[1].skills.length, 1);
  assert.equal(marketplace.plugins[2].skills.length, 2);
});

test("distribution builds complete skill and plugin ZIPs from canonical bytes", async (t) => {
  const script = await readFile(path.join(root, "scripts/build-distribution.mjs"), "utf8").catch(() => null);
  assert.ok(script, "distribution builder must generate Claude upload packages");
  const { buildDistribution } = await import("../scripts/build-distribution.mjs");
  const output = await mkdtemp(path.join(os.tmpdir(), "claude-packages-"));
  t.after(() => rm(output, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  await buildDistribution({ root, output });
  const packages = await discoverSkillPackages({ root });
  const catalog = JSON.parse(await readFile(path.join(output, "downloads/index.json"), "utf8"));
  const starter = catalog.starters.find(({ name }) => name === "delivery-wiki-starter");
  assert.ok(starter);
  const { starterFiles } = await import(new URL("../skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs", import.meta.url));
  const starterArchive = unzipSync(await readFile(path.join(output, "downloads", starter.file)));
  const starterSource = starterFiles();
  assert.deepEqual(Object.keys(starterArchive).sort(), Object.keys(starterSource).sort());
  for (const [name, bytes] of Object.entries(starterSource)) assert.deepEqual(Buffer.from(starterArchive[name]), bytes);
  assert.match(Buffer.from(starterArchive["scripts/wiki-check.mjs"]).toString("utf8"), /Skipped offline\. Use --online/);
  assert.equal(starterArchive["_meta/local.md"], undefined);
  assert.deepEqual(catalog.skills.map(({ name }) => name), packages.map(({ name }) => name));
  assert.equal(catalog.skills.length, 9);
  const endpoint = path.join(output, ".well-known/skills");
  const { skills } = JSON.parse(await readFile(path.join(endpoint, "index.json"), "utf8"));
  assert.deepEqual(skills.map(({ name }) => name), catalog.skills.map(({ name }) => name));
  for (const [name, files] of Object.entries(operationsFiles)) {
    assert.deepEqual(skills.find((skill) => skill.name === name).files.slice().sort(), files.slice().sort());
    for (const file of files) {
      assert.deepEqual(await readFile(path.join(endpoint, name, file)),
        await readFile(path.join(root, "skills/delivery-operations", name, file)));
    }
  }
  for (const pkg of packages) {
    const entry = catalog.skills.find(({ name }) => name === pkg.name);
    const archive = unzipSync(await readFile(path.join(output, "downloads", entry.file)));
    if (pkg.name === "wiki-delivery-sync") assert.ok(Object.keys(archive).length <= limits.packageFileMax);
    assert.deepEqual(Object.keys(archive).sort(), pkg.files.map((file) => `${pkg.name}/${file}`).sort());
    for (const file of pkg.files) {
      assert.deepEqual(Buffer.from(archive[`${pkg.name}/${file}`]), await readFile(path.join(pkg.directory, file)));
    }
  }
  const marketplace = JSON.parse(await readFile(marketplacePath, "utf8"));
  assert.deepEqual(catalog.plugins.map(({ name }) => name), marketplace.plugins.map(({ name }) => name));
  for (const entry of catalog.plugins) {
    const archive = unzipSync(await readFile(path.join(output, "downloads", entry.file)));
    const manifest = JSON.parse(Buffer.from(archive[".claude-plugin/plugin.json"]).toString());
    const configured = marketplace.plugins.find(({ name }) => name === entry.name);
    if (entry.name === "autonomous-orchestration") {
      const instructions = Buffer.from(archive["README.md"]).toString();
      assert.equal(instructions.includes("openspec-development"), true, "orchestration must name its workflow bundle");
      assert.equal(/requires the software-development bundle/.test(instructions), false);
    }
    assert.equal(manifest.name, entry.name);
    assert.equal(manifest.version, configured.version);
    assert.deepEqual(Object.keys(manifest).sort(), ["author", "description", "license", "name", "version"]);
    const selected = packages.filter((pkg) => configured.skills.includes(`./skills/${pkg.relativePath.split(path.sep).join("/")}`));
    assert.ok(archive["README.md"], "plugin ZIP needs standalone installation and safety guidance");
    assert.match(Buffer.from(archive["README.md"]).toString(), /does not grant execution authority/);
    assert.ok(Buffer.from(archive["README.md"]).toString().includes("https://github.com/grewety/ai-coding-agent-skills#install-with-claude-desktop"));
    assert.ok(!Buffer.from(archive["README.md"]).toString().includes("https://github.com/forgegod/"));
    assert.deepEqual(Buffer.from(archive.LICENSE), await readFile(path.join(root, "LICENSE")));
    const expected = [".claude-plugin/plugin.json", "README.md", "LICENSE"];
    for (const pkg of selected) {
      for (const file of pkg.files) {
        const key = `skills/${pkg.name}/${file}`;
        expected.push(key);
        assert.deepEqual(Buffer.from(archive[key]), await readFile(path.join(pkg.directory, file)));
      }
    }
    assert.deepEqual(Object.keys(archive).sort(), expected.sort());
  }
  const pluginPackages = async (entry) => {
    const archive = unzipSync(await readFile(path.join(output, "downloads", entry.file)));
    return [...new Set(Object.keys(archive)
      .filter((key) => key.startsWith("skills/"))
      .map((key) => key.split("/")[1]))].sort();
  };
  assert.deepEqual(await pluginPackages(catalog.plugins[0]), expectedBundles["openspec-development"].skills.slice().sort());
  assert.deepEqual(await pluginPackages(catalog.plugins[1]), ["autonomous-implementation-review"]);
  assert.deepEqual(await pluginPackages(catalog.plugins[2]), expectedBundles["delivery-operations"].skills);
  assert.deepEqual(await pluginPackages(catalog.plugins[3]), expectedBundles["intent-driven-testing"].skills.slice().sort());
  const testing = unzipSync(await readFile(path.join(output, "downloads", catalog.plugins[3].file)));
  assert.ok(testing["skills/openspec-spec-as-source/assets/.gherkin-lintrc"]);
  assert.ok(testing["skills/openspec-spec-as-source/references/LICENSE.md"]);
  assert.ok(testing["skills/test-driven-development/references/LICENSE.md"]);
  const operations = unzipSync(await readFile(path.join(output, "downloads", catalog.plugins[2].file)));
  const instructions = Buffer.from(operations["README.md"]).toString();
  assert.match(instructions, /one-shot monitoring route/);
  assert.match(instructions, /trusted OpenSpec delivery naming helper/);
  const reviewPackage = packages.find(({ name }) => name === "autonomous-implementation-review");
  const reviewEntry = catalog.skills.find(({ name }) => name === reviewPackage.name);
  assert.ok(reviewEntry, "individual reviewer ZIP must be advertised");
  const reviewArchive = unzipSync(await readFile(path.join(output, "downloads", reviewEntry.file)));
  assert.match(Buffer.from(reviewArchive[`${reviewPackage.name}/SKILL.md`]).toString(), /^version: \d+\.\d+\.\d+$/m);
  const orchestrationArchive = unzipSync(await readFile(path.join(output, "downloads", catalog.plugins[1].file)));
  const reviewFiles = [
    "references/worker-handoff.md",
    "references/terminal-adapters.md",
    "scripts/implementer-runtime.mjs",
    "scripts/implementer-sandbox.mjs",
    "scripts/worker-runtime-policy.mjs",
    "scripts/run-implementer.mjs",
    "scripts/review-candidate.mjs",
    "scripts/review-cross-critique.mjs",
    "scripts/review-direct-adapters.mjs",
    "scripts/review-direct-receipt.mjs",
    "scripts/review-direct-supervisor.mjs",
    "scripts/review-direct-supervisor.py",
    "scripts/review-direct-worktree.mjs",
    "scripts/review-dispatch.mjs",
    "scripts/review-schemas.mjs",
    "scripts/operator-recovery.mjs",
    "scripts/review-stream-audit.mjs",
    "scripts/harness-result.mjs",
    "scripts/detect-agents.mjs",
    "scripts/setup.mjs",
    "scripts/agent-role-config.mjs",
    "scripts/adapter-qualification.mjs",
    "scripts/low-touch-policy.mjs",
    "scripts/planning-inventory.mjs",
    "scripts/review-inputs.mjs",
    "scripts/review-preflight.mjs",
    "scripts/review-runtime.mjs",
    "scripts/review-spend.mjs",
    "scripts/bounded-worker.py",
  ];
  for (const file of reviewFiles) {
    const canonical = await readFile(path.join(reviewPackage.directory, file));
    const key = `${reviewPackage.name}/${file}`;
    assert.deepEqual(Buffer.from(reviewArchive[key]), canonical, key);
    assert.deepEqual(Buffer.from(orchestrationArchive[`skills/${key}`]), canonical, key);
  }
  assert.ok(Object.keys(reviewArchive).filter((key) => !key.endsWith("/")).length <= limits.packageFileMax);
  const deliveryVersion = /^version: (.+)$/m.exec(await readFile(path.join(packages.find(({ name }) => name === "openspec-delivery").directory, "SKILL.md"), "utf8"))[1];
  const nextVersion = /^version: (.+)$/m.exec(await readFile(path.join(packages.find(({ name }) => name === "openspec-next").directory, "SKILL.md"), "utf8"))[1];
  const developmentVersion = marketplace.plugins.find(({ name }) => name === "openspec-development").version;
  const reviewerVersion = /^version: (.+)$/m.exec(await readFile(path.join(reviewPackage.directory, "SKILL.md"), "utf8"))[1];
  const orchestrationVersion = marketplace.plugins.find(({ name }) => name === "autonomous-orchestration").version;
  assert.deepEqual([deliveryVersion, developmentVersion, reviewerVersion, orchestrationVersion], ["1.34.4", "1.34.4", "0.44.6", "1.34.6"]);
  const companionPins = [
    ["openspec-delivery", "(?:openspec-delivery|delivery)", deliveryVersion],
    ["openspec-next", "(?:openspec-next|next)(?:\\s+is)?", nextVersion],
    ["openspec-development", "openspec-development(?:\\s+plugin)?", developmentVersion],
  ];
  const reviewPins = [
    ["autonomous-implementation-review", "(?:core skill|orchestration)", reviewerVersion],
    ["autonomous-orchestration", "autonomous-orchestration(?:\\s+plugin)?(?:\\s+is)?", orchestrationVersion],
  ];
  function assertGuidePins(file, guide, pins) {
    const text = guide.replaceAll("`", "");
    for (const [label, pattern, version] of pins) {
      const matcher = new RegExp(`(?<![\\w-])${pattern}\\s+(\\d+\\.\\d+\\.\\d+)(?![\\w-]|\\.\\d)`, "gi");
      const versions = [...text.matchAll(matcher)].map(([, observed]) => observed);
      assert.deepEqual([...new Set(versions)], [version], `${file} pins ${label}`);
    }
  }
  const companionGuides = ["docs/environment-preparation.md", "docs/claude-installation.md", "docs/openspec-installation.md",
    "docs/openspec-workflow.md", "docs/worker-runtime.md"];
  const reviewerGuidePath = "docs/claude-reviewer.md";
  const contributorContract = await readFile(path.join(root, "AGENTS.md"), "utf8");
  const declarations = [...contributorContract.matchAll(/^<!-- openspec-mechanical-companions: (.+) -->$/gm)];
  assert.equal(declarations.length, 1, "expected one mechanical companion declaration");
  const { packages: mechanicalCompanions } = JSON.parse(declarations[0][1]);
  const supervisorScope = "skills/delivery-operations/release-train-supervisor";
  const supervisorCompanions = mechanicalCompanions[supervisorScope];
  for (const otherScope of [".claude-plugin/marketplace.json", "docs/delivery-operations.md",
    "docs/claude-installation.md", "docs/openspec-workflow.md", "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs"]) {
    assert.ok(supervisorCompanions?.includes(otherScope), `Supervisor-only changes overlap ${otherScope}`);
  }
  for (const [skill, guides] of [
    ["skills/software-development/openspec-delivery", companionGuides],
    ["skills/autonomous-ai-agents/autonomous-implementation-review", [...companionGuides, reviewerGuidePath]],
  ]) {
    assert.ok(Array.isArray(mechanicalCompanions[skill]), `missing mechanical companion list for ${skill}`);
    for (const guide of guides) {
      assert.ok(mechanicalCompanions[skill].includes(guide), `${skill} is missing the packaging-checked guide ${guide}`);
    }
  }
  for (const file of companionGuides) {
    const guide = await readFile(path.join(root, file), "utf8");
    const reviewerLink = "(claude-reviewer.md)";
    assert.ok(guide.includes(reviewerLink), `${file} links to reviewer setup`);
    assertGuidePins(file, guide, [...companionPins, ...reviewPins]);
  }
  const staleBundleFixture = "Install delivery 1.2.3 and next 2.3.4 from the `openspec-development` 1.2.2 bundle.";
  const fixtureVersions = ["1.2.3", "2.3.4", "1.2.3"];
  assert.throws(() => assertGuidePins("stale bundle fixture", staleBundleFixture,
    companionPins.map(([label, pattern], index) => [label, pattern, fixtureVersions[index]])), /pins openspec-development/);
  assert.ok(packages.every(({ name }) => name !== "openspec"), "The upstream router is installed separately");
  const reviewerGuide = await readFile(path.join(root, reviewerGuidePath), "utf8");
  assertGuidePins(reviewerGuidePath, reviewerGuide, reviewPins);
  const reviewerReference = (await readFile(path.join(reviewPackage.directory, "references/worker-handoff.md"), "utf8"))
    .split("## Direct-CLI candidate and approach review\n")[1]?.split("## Artifact-first worker handoff\n")[0];
  assert.ok(reviewerReference, "the guide must include the Direct-CLI review section");
  const commandForms = (guide) => guide.split("\n")
    .filter((line) => /^(?:node "\$review_cli"|node review-candidate\.mjs) --/.test(line))
    .map((line) => line.split(" ").slice(2).join(" "));
  assert.equal(commandForms(reviewerReference).length, 8);
  assert.deepEqual(commandForms(reviewerGuide), commandForms(reviewerReference));
  const integrationArchive = unzipSync(await readFile(path.join(output, "downloads", catalog.plugins[0].file)));
  const deliveryEntry = catalog.skills.find(({ name }) => name === "openspec-delivery");
  assert.ok(deliveryEntry, "individual delivery ZIP must be advertised");
  const deliveryArchive = unzipSync(await readFile(path.join(output, "downloads", deliveryEntry.file)));
  // Explicit pair checks must not depend on the generator's discovery inventory.
  for (const file of ["references/integration.md", "scripts/evidence-retention.mjs", "scripts/delegated-delivery.mjs",
    "references/delivery-policy.md", "scripts/adr-guard.mjs", "scripts/gate-capture.mjs", "scripts/records-maintenance.mjs",
    "scripts/agent-discovery.mjs"]) {
    const canonical = await readFile(path.join(root, "skills/software-development/openspec-delivery", file));
    for (const [archive, key] of [[deliveryArchive, `openspec-delivery/${file}`], [integrationArchive, `skills/openspec-delivery/${file}`]]) {
      assert.ok(Object.hasOwn(archive, key), `ZIP omits ${key}`);
      assert.deepEqual(Buffer.from(archive[key]), canonical, key);
    }
  }
  assert.ok(Object.keys(deliveryArchive).filter((key) => !key.endsWith("/")).length <= limits.packageFileMax);
  assert.ok(integrationArchive["skills/openspec-delivery/scripts/change-guard.mjs"], "OpenSpec ZIP must ship its guard");
  assert.ok(integrationArchive["skills/openspec-delivery/scripts/git-environment.mjs"], "OpenSpec ZIP must ship the shared Git environment constructor");
  assert.ok(integrationArchive["skills/openspec-delivery/references/workspace.md"], "OpenSpec ZIP must ship the environment contract");
  assert.ok(integrationArchive["skills/openspec-delivery/scripts/change-name.mjs"], "OpenSpec ZIP must ship its naming helper");
  assert.match(Buffer.from(integrationArchive["skills/openspec-delivery/references/workspace.md"]).toString(), /## Change names and branches/, "OpenSpec ZIP must ship its naming procedure");
  assert.deepEqual(
    Buffer.from(integrationArchive["skills/git-commit-message/SKILL.md"]),
    await readFile(path.join(root, "skills/software-development/git-commit-message/SKILL.md")),
    "shared package bytes must match canonical source",
  );
  assert.ok(!("skills/phased-plan-next/SKILL.md" in integrationArchive));
  const html = await readFile(path.join(output, "downloads/index.html"), "utf8");
  assert.ok(html.includes("https://github.com/grewety/ai-coding-agent-skills#install-with-claude-desktop"));
  assert.ok(!html.includes("https://github.com/forgegod/"));
  for (const entry of [...catalog.plugins, ...catalog.skills]) assert.ok(html.includes(`href="${entry.file}"`));
  assert.match(html, /operator review/i);
  for (const name of ["intent-driven-testing", "openspec-spec-as-source", "test-driven-development"]) {
    assert.match(html, new RegExp(`>${name}</a> — optional; operator review required`));
  }
  assert.match(await readFile(path.join(output, "index.html"), "utf8"), /downloads\/index.html/);
});

async function fixture(t) {
  const scratch = await mkdtemp(path.join(os.tmpdir(), "claude-validation-"));
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const source = path.join(scratch, "source");
  await mkdir(source);
  await cp(path.join(root, "LICENSE"), path.join(source, "LICENSE"));
  await cp(path.join(root, "skills"), path.join(source, "skills"), { recursive: true });
  await cp(path.join(root, ".claude-plugin"), path.join(source, ".claude-plugin"), { recursive: true });
  return { scratch, source, output: path.join(scratch, "site") };
}

test("distribution ZIPs are reproducible and stale downloads are removed", async (t) => {
  const { buildDistribution } = await import("../scripts/build-distribution.mjs");
  const { source, output } = await fixture(t);
  const first = await buildDistribution({ root: source, output });
  await writeFile(path.join(output, "downloads/stale.zip"), "old");
  const second = await buildDistribution({ root: source, output });
  assert.deepEqual(second.catalog, first.catalog);
  for (const entry of [...second.catalog.skills, ...second.catalog.plugins]) {
    const bytes = await readFile(path.join(output, "downloads", entry.file));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), entry.sha256);
  }
  await assert.rejects(readFile(path.join(output, "downloads/stale.zip")), { code: "ENOENT" });
});

test("distribution refuses source overlap and unsafe support files before replacement", async (t) => {
  const { buildDistribution } = await import("../scripts/build-distribution.mjs");
  const { source, output } = await fixture(t);
  for (const destination of [source, path.join(source, "skills"), path.join(source, "skills/output")]) {
    await assert.rejects(buildDistribution({ root: source, output: destination }), /overlap/);
  }
  await buildDistribution({ root: source, output });
  const original = await readFile(path.join(output, "downloads/index.json"));
  const forbidden = path.join(source, "skills/software-development/openspec-delivery/references/AGENTS.md");
  await mkdir(path.dirname(forbidden), { recursive: true });
  await writeFile(forbidden, "not distributable");
  await assert.rejects(buildDistribution({ root: source, output }), /forbidden/);
  assert.deepEqual(await readFile(path.join(output, "downloads/index.json")), original);
});

test("distribution permits only the named lint dotfile", async (t) => {
  const { buildDistribution } = await import("../scripts/build-distribution.mjs");
  const { source, output } = await fixture(t);
  const assets = path.join(source, "skills/software-development/openspec-spec-as-source/assets");
  await writeFile(path.join(assets, ".other"), "not distributable");
  await assert.rejects(buildDistribution({ root: source, output }), /forbidden/);
});

test("distribution rejects symlink output paths without touching their targets", async (t) => {
  const { buildDistribution } = await import("../scripts/build-distribution.mjs");
  for (const relative of [".", "downloads", ".well-known", "index.html", ".nojekyll"]) {
    await t.test(relative, async (t) => {
      const { scratch, source, output } = await fixture(t);
      const outside = path.join(scratch, "outside");
      await mkdir(outside);
      await writeFile(path.join(outside, "sentinel"), "untouched");
      if (relative !== ".") await mkdir(output);
      await symlink(outside, path.join(output, relative));
      await assert.rejects(buildDistribution({ root: source, output }), /symlink/i);
      assert.equal(await readFile(path.join(outside, "sentinel"), "utf8"), "untouched");
    });
  }
});

async function snapshot(directory) {
  return (await readdir(directory, { recursive: true })).sort();
}

test("distribution accepts a symlinked checkout and aliased output ancestors", async (t) => {
  const { buildDistribution } = await import("../scripts/build-distribution.mjs");
  const { scratch, source } = await fixture(t);
  const checkout = path.join(scratch, "checkout");
  await symlink(source, checkout);
  const scratchAlias = path.join(scratch, "scratch-alias");
  await symlink(scratch, scratchAlias);
  const nestedAlias = path.join(scratchAlias, "link");
  await symlink(scratch, nestedAlias);
  const output = path.join(nestedAlias, "site");
  const result = await buildDistribution({ root: checkout, output });
  const packages = await discoverSkillPackages({ root: source });
  assert.deepEqual(result.skills.map(({ name }) => name), packages.map(({ name }) => name));
  const catalog = JSON.parse(await readFile(path.join(scratch, "site/downloads/index.json"), "utf8"));
  assert.deepEqual(catalog.skills.map(({ name }) => name), packages.map(({ name }) => name));
  assert.match(await readFile(path.join(scratch, "site/index.html"), "utf8"), /downloads\/index.html/);
});

test("output aliased into canonical skill source is refused without mutation", async (t) => {
  const { buildDistribution } = await import("../scripts/build-distribution.mjs");
  const { scratch, source } = await fixture(t);
  const alias = path.join(scratch, "skills-alias");
  await symlink(path.join(source, "skills"), alias);
  const before = await snapshot(path.join(source, "skills"));
  await assert.rejects(buildDistribution({ root: source, output: path.join(alias, "published") }), /overlap/);
  assert.deepEqual(await snapshot(path.join(source, "skills")), before);
});

test("source boundary symlinks cannot redirect package reads", async (t) => {
  const { buildDistribution } = await import("../scripts/build-distribution.mjs");
  await t.test("skills", async (t) => {
    const { scratch, source, output } = await fixture(t);
    const external = path.join(scratch, "external-skills");
    await cp(path.join(source, "skills"), external, { recursive: true });
    await rm(path.join(source, "skills"), { recursive: true, maxRetries: 6, retryDelay: 50 });
    await symlink(external, path.join(source, "skills"));
    await assert.rejects(buildDistribution({ root: source, output }), /symlink/i);
  });
  await t.test("LICENSE", async (t) => {
    const { scratch, source, output } = await fixture(t);
    const external = path.join(scratch, "external-license");
    await cp(path.join(source, "LICENSE"), external);
    await rm(path.join(source, "LICENSE"));
    await symlink(external, path.join(source, "LICENSE"));
    await assert.rejects(buildDistribution({ root: source, output }), /symlink/i);
  });
  await t.test(".claude-plugin", async (t) => {
    const { scratch, source, output } = await fixture(t);
    const external = path.join(scratch, "external-catalog");
    await cp(path.join(source, ".claude-plugin"), external, { recursive: true });
    await rm(path.join(source, ".claude-plugin"), { recursive: true, maxRetries: 6, retryDelay: 50 });
    await symlink(external, path.join(source, ".claude-plugin"));
    const before = await readFile(path.join(external, "marketplace.json"), "utf8");
    await assert.rejects(buildDistribution({ root: source, output }), /symlink/i);
    assert.equal(await readFile(path.join(external, "marketplace.json"), "utf8"), before);
  });
});

test("source symlinks and root plugin manifests cannot bypass package isolation", async (t) => {
  const { buildDistribution } = await import("../scripts/build-distribution.mjs");
  const { source, output } = await fixture(t);
  await writeFile(path.join(source, ".claude-plugin/plugin.json"), "{}");
  await assert.rejects(buildDistribution({ root: source, output }), /root plugin manifest/i);
  await rm(path.join(source, ".claude-plugin/plugin.json"));
  const manifest = path.join(source, ".claude-plugin/marketplace.json");
  const bytes = await readFile(manifest);
  await writeFile(path.join(source, "external.json"), bytes);
  await rm(manifest);
  await symlink(path.join(source, "external.json"), manifest);
  await assert.rejects(buildDistribution({ root: source, output }), /symlink/i);
});

test("invalid marketplace cannot replace a previous distribution", async (t) => {
  const { buildDistribution } = await import("../scripts/build-distribution.mjs");
  const { source, output } = await fixture(t);
  await buildDistribution({ root: source, output });
  const original = await readFile(path.join(output, "downloads/openspec-development.plugin.zip"));
  const file = path.join(source, ".claude-plugin/marketplace.json");
  const valid = JSON.parse(await readFile(file, "utf8"));
  const mutations = [
    ["traversal", (m) => { m.plugins[0].name = "../escape"; }],
    ["missing skill", (m) => { m.plugins[0].skills[0] = "./skills/missing"; }],
    ["omitted skill", (m) => { m.plugins[0].skills.pop(); }],
    ["duplicate skill", (m) => { m.plugins[0].skills.push(m.plugins[0].skills[0]); }],
    ["implicit orchestration", (m) => { m.plugins[0].skills.push(...m.plugins[1].skills); m.plugins[1].skills = []; }],
    ["missing OpenSpec bundle", (m) => { m.plugins.shift(); }],
    ["unexpected OpenSpec skill", (m) => { m.plugins[0].skills.push("./skills/software-development/missing-skill"); }],
    ["duplicate OpenSpec package", (m) => { m.plugins[0].skills.push(m.plugins[0].skills[1]); }],
    ["integration leaked into orchestration", (m) => { m.plugins[1].skills.push(m.plugins[0].skills[0]); }],
    ["workflow skill duplicated across bundles", (m) => { m.plugins[1].skills.push(m.plugins[0].skills[1]); }],
    ["workflow skill removed", (m) => { m.plugins[0].skills.shift(); }],
    ["delivery operations missing", (m) => { m.plugins.pop(); }],
    ["delivery operations folded into workflow", (m) => { m.plugins[0].skills.push(m.plugins[2].skills.shift()); }],
    ["delivery operations folded into orchestration", (m) => { m.plugins[1].skills.push(m.plugins[2].skills.pop()); }],
    ["delivery operations gains workflow prerequisite", (m) => { m.plugins[2].skills.push(m.plugins[0].skills[1]); }],
    ["remote source", (m) => { m.plugins[0].source = "https://example.org"; }],
    ["active hooks", (m) => { m.plugins[0].hooks = {}; }],
    ["missing version", (m) => { delete m.plugins[0].version; }],
  ];
  for (const [name, mutate] of mutations) {
    await t.test(name, async () => {
      const invalid = structuredClone(valid);
      mutate(invalid);
      await writeFile(file, JSON.stringify(invalid));
      await assert.rejects(buildDistribution({ root: source, output }), /marketplace/i);
      assert.deepEqual(await readFile(path.join(output, "downloads/openspec-development.plugin.zip")), original);
    });
  }
});
