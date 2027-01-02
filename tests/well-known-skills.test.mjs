import limits from "../scripts/limits.json" with { type: "json" };
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildWellKnownSkills } from "../scripts/build-well-known-skills.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const expectedSkillNames = [
  "autonomous-implementation-review",
  "capability-wireframes",
  "git-commit-message",
  "openspec-delivery",
  "openspec-next",
  "openspec-spec-as-source",
  "release-train-supervisor",
  "test-driven-development",
  "wiki-delivery-sync",
];

const categoryBySkillName = {
  "autonomous-implementation-review": "autonomous-ai-agents",
  "release-train-supervisor": "delivery-operations",
  "wiki-delivery-sync": "delivery-operations",
};

function frontmatterField(source, name) {
  return source.match(new RegExp(`^${name}:\\s*(.+)$`, "m"))?.[1]?.trim() ?? null;
}

test("well-known build publishes every skill and all advertised files", async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), "ai-blueprint-well-known-"));
  try {
    const result = await buildWellKnownSkills({ root, output });
    assert.deepEqual(result.skills.map((skill) => skill.name), expectedSkillNames);
    const html = await readFile(path.join(output, "index.html"), "utf8");
    assert.ok(html.includes("https://github.com/grewety/ai-coding-agent-skills#install-with-hermes"));
    assert.ok(!html.includes("https://github.com/forgegod/"));

    const endpoint = path.join(output, ".well-known", "skills");
    const index = JSON.parse(await readFile(path.join(endpoint, "index.json"), "utf8"));
    assert.deepEqual(index.skills, result.skills);

    for (const skill of index.skills) {
      assert.ok(skill.description, `${skill.name} has no public description`);
      assert.ok(skill.files.includes("SKILL.md"), `${skill.name} omits SKILL.md`);
      if (skill.name === "openspec-delivery") {
        assert.ok(skill.files.includes("scripts/waived-receipt.mjs"));
        assert.ok(skill.files.length <= limits.packageFileMax);
      }
      if (skill.name === "autonomous-implementation-review") assert.equal(skill.files.length, 47);
      if (skill.name === "wiki-delivery-sync") assert.ok(skill.files.length <= limits.packageFileMax);
      for (const file of skill.files) {
        assert.notEqual(path.basename(file), "AGENTS.md", skill.name);
        const info = await stat(path.join(endpoint, skill.name, file));
        assert.ok(info.isFile(), `${skill.name} advertises a missing ${file}`);
        if (file.startsWith("scripts/")) {
          assert.ok(info.size <= limits.scriptMaxBytes, `${skill.name}/${file} is ${info.size} bytes (limit ${limits.scriptMaxBytes})`);
        }
      }
      const source = await readFile(path.join(endpoint, skill.name, "SKILL.md"), "utf8");
      const lines = source ? source.split(/\r\n?|\n/).length - Number(/[\r\n]$/.test(source)) : 0;
      assert.ok(Buffer.byteLength(source, "utf8") <= limits.skillMdMaxBytes, skill.name);
      assert.ok(lines <= limits.skillMdMaxLines, skill.name);
      assert.equal(frontmatterField(source, "name"), skill.name);
      assert.equal(frontmatterField(source, "description"), skill.description);
      if (skill.name === "openspec-delivery") assert.equal(frontmatterField(source, "version"), "1.34.4");
      if (skill.name === "openspec-next") assert.equal(frontmatterField(source, "version"), "0.11.6");
      if (skill.name === "autonomous-implementation-review") assert.equal(frontmatterField(source, "version"), "0.44.6");
      const category = categoryBySkillName[skill.name] ?? "software-development";
      for (const file of skill.files) {
        assert.deepEqual(await readFile(path.join(endpoint, skill.name, file)), await readFile(path.join(root, "skills", category, skill.name, file)));
      }
    }

    const next = index.skills.find(({ name }) => name === "openspec-next");
    assert.deepEqual([...next.files].sort(), ["SKILL.md", "references/routing.md", "scripts/next.mjs"]);
    assert.ok(index.skills.every(({ name }) => name !== "openspec"), "The upstream router stays outside the companion catalog");

    const marketplace = JSON.parse(await readFile(path.join(root, ".claude-plugin/marketplace.json"), "utf8"));
    assert.equal(marketplace.plugins.find(plugin => plugin.name === "delivery-operations").version, "1.73.1");
    const supervisor = index.skills.find(({ name }) => name === "release-train-supervisor");
    const supervisorSkill = await readFile(path.join(endpoint, supervisor.name, "SKILL.md"), "utf8");
    assert.equal(frontmatterField(supervisorSkill, "version"), "1.40.1");
    assert.equal(supervisor.files.length, 50);
    assert.deepEqual([...supervisor.files].sort(), [
      "SKILL.md",
      "references/cli-efficiency.md",
      "references/contribution-analyst.md",
      "references/dispatch.md",
      "references/driver-safeguards.md",
      "references/handover.md",
      "references/herdr.md",
      "references/hermes-orchestrator.md",
      "references/orca.md",
      "references/self-improvement-loop.md",
      "references/wave-train.md",
      "scripts/agent-adapters.mjs",
      "scripts/between-wave-update.mjs",
      "scripts/companion-preflight.mjs",
      "scripts/contribution-admission.mjs",
      "scripts/contribution-analyst.mjs",
      "scripts/decision-gate-bridge.mjs",
      "scripts/driver-closeout.mjs",
      "scripts/driver-prompt.mjs",
      "scripts/driver-retirement.mjs",
      "scripts/effort-profiles.mjs",
      "scripts/evaluate-contribution.mjs",
      "scripts/feedback-loop.mjs",
      "scripts/handover-write.mjs",
      "scripts/harness-usage.mjs",
      "scripts/herdr-core-launch.mjs",
      "scripts/herdr-windows-run.mjs",
      "scripts/orca-driver-adapter.mjs",
      "scripts/pipeline-resolve.mjs",
      "scripts/pipeline-schema.mjs",
      "scripts/pr-watch-snapshot.mjs",
      "scripts/record-io.mjs",
      "scripts/runner-custody.mjs", "scripts/runner-derivation.mjs", "scripts/runner-integration.mjs", "scripts/runner-tick.mjs", "scripts/runner-wrapper.mjs",
      "scripts/triage-recovery.mjs",
      "scripts/wave-close.mjs", "scripts/wave-live.mjs", "scripts/wave-recap-proof.mjs",
      "scripts/wave-train-extensions.mjs", "scripts/wave-train-lifecycle.mjs", "scripts/wave-train-pipeline.mjs",
      "scripts/wave-train-runner.mjs",
      "scripts/wave-train-watchdog.mjs", "scripts/wave-train.mjs",
      "templates/brief-checkpoint.md",
      "templates/decision-card.md",
      "templates/hot.md",
    ]);

    const wiki = index.skills.find(({ name }) => name === "wiki-delivery-sync");
    const wikiSkill = await readFile(path.join(endpoint, wiki.name, "SKILL.md"), "utf8");
    assert.equal(frontmatterField(wikiSkill, "version"), "1.52.1");
    assert.ok(Buffer.byteLength(wikiSkill) < 20_400);
    assert.equal(wiki.files.length, 59);
    for (const reference of ["brief-custody.md", "wave-friction.md"]) {
      const file = path.join(wiki.name, "references", reference);
      assert.equal(await readFile(path.join(endpoint, file), "utf8"),
        await readFile(path.join(root, "skills", "delivery-operations", file), "utf8"));
    }
    assert.deepEqual([...wiki.files].sort(), [
      "SKILL.md",
      "assets/pre-commit",
      "references/bootstrap-and-migration.md",
      "references/brief-custody.md",
      "references/closeout.md",
      "references/local-environment-onboarding.md",
      "references/oss-pr-lifecycle.md",
      "references/runtime-provenance.md", "references/skill-doctor.md",
      "references/wave-friction.md",
      "references/workspace-multiplexer-onboarding.md",
      "scripts/bootstrap.mjs",
      "scripts/lib.mjs",
      "scripts/local-config.mjs",
      "scripts/record-io.mjs",
      "scripts/scaffold-paths.mjs",
      "scripts/scaffold.mjs", "scripts/session-rotation-adapters.mjs", "scripts/session-rotation.mjs",
      "scripts/wiki-brief-grooming.mjs",
      "scripts/wiki-briefs.mjs",
      "scripts/wiki-bus.mjs",
      "scripts/wiki-check-hygiene.mjs",
      "scripts/wiki-check.mjs",
      "scripts/wiki-claims.mjs",
      "scripts/wiki-context.mjs",
      "scripts/wiki-contribution-intake.mjs",
      "scripts/wiki-contribution-verify.mjs",
      "scripts/wiki-env-probe-host.mjs",
      "scripts/wiki-env-probe.mjs",
      "scripts/wiki-fleet-status.mjs",
      "scripts/wiki-heartbeat.mjs",
      "scripts/wiki-help.mjs",
      "scripts/wiki-issue-intake.mjs",
      "scripts/wiki-markdown.mjs",
      "scripts/wiki-oss-pr-lifecycle.mjs",
      "scripts/wiki-overlap.mjs",
      "scripts/wiki-pitfalls.mjs",
      "scripts/wiki-portfolio.mjs",
      "scripts/wiki-publication-evidence.mjs",
      "scripts/wiki-review-gates.mjs", "scripts/wiki-runtime.mjs", "scripts/wiki-skill-doctor.mjs",
      "scripts/wiki-train-control.mjs",
      "scripts/wiki-transition.mjs", "scripts/wiki-vault-lock.mjs",
      "scripts/wiki-wave-recap.mjs",
      "scripts/wiki-wave.mjs",
      "scripts/wiki.mjs",
      "templates/change-brief.md",
      "templates/decisions.md",
      "templates/hot.md",
      "templates/log.md",
      "templates/project-index.md",
      "templates/release-train.md",
      "templates/repository-agents.md",
      "templates/repository-local.md",
      "templates/vault-agents.md",
      "templates/vault-local.md",
    ]);

    const autonomous = index.skills.find((skill) => skill.name === "autonomous-implementation-review");
    const contract = await readFile(path.join(root, "skills/autonomous-ai-agents/AGENTS.md"), "utf8");
    const generatedList = contract.split("Confirm the generated package advertises")[1]?.split("Parent contract:")[0];
    assert.ok(generatedList, "category contract owns the complete generated-package list");
    const declaredFiles = [...generatedList.matchAll(/`((?:references|scripts|templates)\/[^`]+|SKILL\.md)`/g)].map((m) => m[1]);
    const reviewerFiles = [
      "scripts/bounded-worker.py",
      "scripts/harness-result.mjs",
      "scripts/low-touch-policy.mjs",
      "scripts/planning-inventory.mjs",
      "scripts/review-candidate.mjs",
      "scripts/review-cross-critique.mjs",
      "scripts/review-direct-adapters.mjs",
      "scripts/review-direct-receipt.mjs",
      "scripts/review-direct-supervisor.mjs",
      "scripts/review-direct-supervisor.py",
      "scripts/review-direct-worktree.mjs",
      "scripts/review-dispatch.mjs",
      "scripts/operator-recovery.mjs",
      "scripts/review-schemas.mjs",
      "scripts/review-stream-audit.mjs",
      "scripts/review-inputs.mjs",
      "scripts/review-preflight.mjs",
      "scripts/review-runtime.mjs",
      "scripts/review-spend.mjs",
    ];
    const implementerFiles = [
      "scripts/implementer-bindings.mjs",
      "scripts/implementer-recovery.mjs",
      "scripts/implementer-runtime.mjs",
      "scripts/implementer-sandbox.mjs",
      "scripts/implementer-state.mjs",
      "scripts/implementer-supervisor.mjs",
      "scripts/implementer-supervisor.py",
      "scripts/run-implementer.mjs",
      "scripts/worker-runtime-policy.mjs",
    ];
    const roleFiles = ["adapter-qualification", "agent-configuration", "agent-discovery",
      "agent-role-adapters", "agent-role-config", "agent-setup", "detect-agents",
      "role-config", "runtime-version", "setup"]
      .map((name) => "scripts/" + name + ".mjs");
    assert.deepEqual(
      [...declaredFiles, ...reviewerFiles, ...implementerFiles].sort(),
      [...autonomous.files].sort(),
      "generated package must include exactly the declared files and worker support files",
    );
    assert.ok(autonomous.files.length <= limits.packageFileMax);
    assert.deepEqual(autonomous?.files, [
      ...reviewerFiles,
      ...implementerFiles,
      ...roleFiles,
      "references/worker-handoff.md",
      "references/terminal-adapters.md",
      "scripts/herdr_lifecycle_watch.mjs",
      "scripts/herdr_panes.py",
      "scripts/herdr-pane-state.mjs",
      "scripts/orchestration-core.mjs",
      "scripts/terminal-adapters.mjs",
      "scripts/worker-handoff.mjs",
      "SKILL.md",
    ].sort((left, right) => left.localeCompare(right)));
    const integration = index.skills.find((skill) => skill.name === "openspec-delivery");
    assert.deepEqual(integration?.files, [
      ...roleFiles,
      "references/delivery-policy.md",
      "references/guard.md",
      "references/integration.md",
      "references/operator-workflow.md",
      "references/operator-recovery.md",
      "scripts/recovery-custody.mjs",
      "scripts/operator-recovery.mjs",
      "references/planning.md",
      "references/procedure.md",
      "references/workspace.md",
      "scripts/adr-guard.mjs",
      "scripts/change-guard.mjs",
      "scripts/change-name.mjs",
      "scripts/change-workspace.mjs",
      "scripts/delegated-delivery.mjs",
      "scripts/delivery-cli.mjs",
      "scripts/policy-context.mjs",
      "scripts/delivery-preflight.mjs",
      "scripts/delivery-control.mjs",
      "scripts/delivery-evaluation.mjs",
      "scripts/delivery-policy.mjs",
      "scripts/delivery-status.mjs",
      "scripts/evidence-cli.mjs",
      "scripts/evidence-retention.mjs",
      "scripts/external-verification.mjs",
      "scripts/finish-readiness.mjs",
      "scripts/finish-trigger-credits.mjs",
      "scripts/gate-capture.mjs",
      "scripts/git-environment.mjs",
      "scripts/harness-result.mjs",
      "scripts/local-harness.mjs",
      "scripts/low-touch-policy.mjs",
      "scripts/merge-risk.mjs",
      "scripts/operator-planning.mjs",
      "scripts/operator-records.mjs",
      "scripts/operator-status.mjs",
      "scripts/planning-inventory.mjs",
      "scripts/pr-fix-lineage.mjs",
      "scripts/protected-finish.mjs",
      "scripts/records-maintenance.mjs",
      "scripts/skill-specialization.mjs",
      "scripts/waived-receipt.mjs",
      "SKILL.md",
    ].sort((left, right) => left.localeCompare(right)));
    assert.ok(integration.files.length <= limits.packageFileMax, "delivery package exceeds its file budget");
    const preparation = await readFile(path.join(root, "docs/environment-preparation.md"), "utf8");
    assert.ok(preparation.includes("Keep all " + integration.files.length + " delivery files together"));
    // Independent of dynamic package discovery: both representation files are required.
    for (const file of roleFiles) {
      assert.deepEqual(await readFile(path.join(endpoint, "openspec-delivery", file)),
        await readFile(path.join(endpoint, "autonomous-implementation-review", file)));
    }
    const supervisorSource = await readFile(path.join(endpoint, "autonomous-implementation-review", "scripts", "review-direct-supervisor.py"), "utf8");
    const agentDiscovery = await readFile(path.join(endpoint, "openspec-delivery", "scripts", "agent-discovery.mjs"), "utf8");
    assert.ok(agentDiscovery.includes("String.raw`" + supervisorSource + "`;"), "Windows shim supervision uses the exact shared source");
    for (const file of ["references/integration.md", "scripts/evidence-retention.mjs", "references/delivery-policy.md", "scripts/delivery-policy.mjs"]) {
      assert.ok(integration.files.includes(file), `delivery inventory omits ${file}`);
      assert.ok((await stat(path.join(endpoint, "openspec-delivery", file))).isFile());
      assert.deepEqual(await readFile(path.join(endpoint, "openspec-delivery", file)), await readFile(path.join(root, "skills/software-development/openspec-delivery", file)));
    }
    for (const file of ["references/worker-handoff.md", "scripts/orchestration-core.mjs", "scripts/worker-handoff.mjs", "references/terminal-adapters.md", "scripts/terminal-adapters.mjs"]) {
      assert.deepEqual(await readFile(path.join(endpoint, "autonomous-implementation-review", file)), await readFile(path.join(root, "skills/autonomous-ai-agents/autonomous-implementation-review", file)));
    }
  } finally {
    await rm(output, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  }
});
