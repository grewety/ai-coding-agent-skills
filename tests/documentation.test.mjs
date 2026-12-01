import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const readme = fileURLToPath(new URL("../README.md", import.meta.url));

function withoutLocalInstaller(source) {
  return source.replace(/### Copy every local package to global agent profiles\n[\s\S]*?(?=### Run the autonomous implementation-review goal)/, "");
}

test("Claude instructions lead with native GUI installation and cite primary sources", async () => {
  const source = await readFile(readme, "utf8");
  const section = source.split("## Install with Claude Desktop\n")[1]?.split("\n## ")[0];
  assert.ok(section, "README needs a simple Claude Desktop installation entry point");
  assert.match(section, /Customize.*Plugins/);
  assert.match(section, /Add marketplace/);
  assert.match(section, /grewety\/ai-coding-agent-skills/);
  assert.match(section, /openspec-development/);
  assert.match(section, /autonomous-orchestration/);
  assert.match(section, /docs\/claude-installation\.md/);
  assert.match(source, /Advanced: native directory installation/);
  const guide = await readFile(new URL("../docs/claude-installation.md", import.meta.url), "utf8");
  for (const url of ["https://claude.com/docs/plugins/overview", "https://support.claude.com/en/articles/12512180-use-skills-in-claude", "https://support.claude.com/en/articles/12512198-creating-custom-skills", "https://code.claude.com/docs/en/plugins/manifest-reference", "https://code.claude.com/docs/en/plugins/marketplace-reference"]) {
    assert.ok(guide.includes(url), `missing primary source ${url}`);
  }
  assert.match(guide, /Upload plugin/);
  assert.match(guide, /Upload a skill/);
  assert.match(guide, /not.*Hermes scanner approval/i);
  assert.match(guide, /Desktop UI upload\s+have not been verified/);
  assert.match(guide, /2\.1\.273/);
  assert.match(guide, /openspec-development:openspec-delivery/);
  assert.match(guide, /No agents, hooks, MCP servers/);
});

test("current installation guidance matches package versions and preserves handoff support", async () => {
  const root = new URL("../", import.meta.url);
  const marketplace = JSON.parse(await readFile(new URL(".claude-plugin/marketplace.json", root), "utf8"));
  const version = async (relative) => (await readFile(new URL(relative, root), "utf8")).match(/^version: (.+)$/m)[1];
  const delivery = await version("skills/software-development/openspec-delivery/SKILL.md");
  const next = await version("skills/software-development/openspec-next/SKILL.md");
  const core = await version("skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md");
  const plugin = (name) => marketplace.plugins.find((p) => p.name === name).version;
  const escaped = (v) => v.replaceAll(".", "\\.");
  for (const relative of ["README.md", "docs/claude-installation.md", "docs/openspec-installation.md", "docs/openspec-workflow.md"]) {
    const source = await readFile(new URL(relative, root), "utf8");
    for (const pattern of [
      new RegExp(`delivery(?:\x60)?\\s+${escaped(delivery)}\\b`, "i"),
      new RegExp(`\x60openspec-next\x60(?: is)?\\s+${escaped(next)}\\b`),
      new RegExp(`core skill ${escaped(core)}\\b`),
      new RegExp(`\x60openspec-development\x60(?: plugin)?\\s+${escaped(plugin("openspec-development"))}\\b`),
      new RegExp(`\x60autonomous-orchestration\x60(?: plugin)?(?: is)?\\s+${escaped(plugin("autonomous-orchestration"))}\\b`),
    ]) assert.match(source, pattern, relative);
    for (const file of ["references/worker-handoff.md", "scripts/worker-handoff.mjs", "references/terminal-adapters.md", "scripts/terminal-adapters.mjs"]) assert.ok(source.includes(file), `${relative} omits ${file}`);
    assert.match(source, /terminal-adapters reference includes profile preparation/i, relative);
  }
});

test("exclusive runtime guides document the observed qualification limits and required operator controls", async () => {
  const root = new URL("../", import.meta.url);
  const guide = await readFile(new URL("docs/worker-runtime.md", root), "utf8");
  const profiles = await readFile(new URL("skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md", root), "utf8");
  for (const [file, qualification] of [
    ["README.md", /exact Direct-CLI reviewer binding/],
    ["docs/openspec-installation.md", /exact Direct-CLI reviewer binding/],
    ["docs/openspec-workflow.md", /Qualification, setup and operator recovery\]\(worker-runtime\.md\)/],
    ["docs/claude-installation.md", /exact Direct-CLI reviewer binding/],
    ["docs/claude-reviewer.md", /native operating systems/],
  ]) {
    const source = await readFile(new URL(file, root), "utf8");
    assert.ok(source.includes(file === "README.md" ? "(docs/worker-runtime.md)" : "(worker-runtime.md)"), file);
    assert.match(source, qualification, file);
  }
  assert.match(guide, /qualified native Codex supervision/);
  assert.match(guide, /exact runtime, host|exact package inventories/);
  for (const field of ["native Codex", "Direct-CLI", "schema 4", "CODEX_HOME",
    "--ignore-user-config", "--enable skip_host_skill_discovery", "no new privileges", "separate single-run grant"]) {
    assert.ok(guide.includes(field), field);
  }
  for (const guard of ["curator lock", "skills.write_approval = true", "skills.creation_nudge_interval = 0",
    "curator.enabled = false", "auxiliary.background_review.enabled = false", "outside skill discovery", "fresh-session discovery"]) {
    assert.ok(profiles.includes(guard), guard);
  }
});

test("next and delivery spellings preserve authority across native host routes", async () => {
  const root = new URL("../", import.meta.url);
  const workflow = await readFile(new URL("docs/openspec-workflow.md", root), "utf8");
  const readmeSource = await readFile(readme, "utf8");
  const codex = ["$openspec-next inspect pin-note", "$openspec-next pin-note", "$openspec-delivery pin-note"];
  const direct = ["/openspec-next inspect pin-note", "/openspec-next pin-note", "/openspec-delivery pin-note"];
  const marketplace = direct.map((example) => example.replace("/", "/openspec-development:"));
  for (const [host, examples] of [
    ["Codex CLI or IDE", codex], ["Hermes CLI", direct],
    ["Claude Code, direct personal or project skill", direct], ["Claude Code, enabled marketplace plugin", marketplace],
  ]) {
    const row = workflow.split("\n").find((line) => line.startsWith(`| ${host} |`));
    assert.ok(row, host);
    for (const example of examples) {
      assert.ok(row.includes(`\`${example}\``), `${host} omits ${example}`);
      assert.ok(readmeSource.includes(`\`${example}\``), `README omits ${example}`);
    }
    assert.ok(row.includes(`\`${examples[2].replace(" pin-note", " finish pin-note")}\``));
  }
  for (const url of [
    "https://learn.chatgpt.com/docs/build-skills#how-chatgpt-and-codex-use-skills",
    "https://hermes-agent.nousresearch.com/docs/reference/slash-commands#dynamic-cli-slash-commands",
    "https://code.claude.com/docs/en/skills#choose-where-skills-load",
  ]) assert.ok(workflow.includes(url), url);
  assert.match(workflow, /inspect` \| Read-only selection/);
  assert.match(workflow, /exact-candidate readiness\s+verifies completed native work and promoted current specs/);
  assert.match(workflow, /deploy preview has its own approval and\s+operator review before protected merge/);
  assert.match(workflow, /Before any separately authorized push, verify the trigger\s+inventory/);
  const contract = await readFile(new URL("AGENTS.md", root), "utf8");
  assert.equal(contract.match(/^<!-- openspec-delivery-mode: goal-first -->$/gm)?.length, 1);
  assert.match(contract, /verified integrated plan parent contains this contract/);
  assert.match(contract, /Existing frozen approvals and authority stay bound to their integrated parent/);
  assert.match(contract, /^<!-- openspec-proposal: propose-to-finish-ready -->$/m);
  assert.match(contract, /^<!-- openspec-low-touch: \{"maxReviews":12,"maxTotalUsd":30,"maxPackets":10,"publicZeroCost":true\} -->$/m);
});

test("all launch examples carry the same bounded operator authorization", async () => {
  const files = [readme,
    fileURLToPath(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md", import.meta.url))];
  const prompts = [];
  for (const file of files) {
    const source = await readFile(file, "utf8");
    const promptsInFile = [...source.matchAll(/^\s*(\/goal draft \/openspec-delivery .+)$/gm)].map((match) => match[1]);
    assert.equal(promptsInFile.length, 1, file);
    const prompt = promptsInFile[0];
    assert.match(prompt, /openspec-delivery/);
    assert.equal(prompt, "/goal draft /openspec-delivery <name>");
    assert.match(source, /short-invocation policy/);
    prompts.push(prompt);
  }
  assert.ok(prompts.every((prompt) => prompt === prompts[0]), "launch contract drift");

  const root = new URL("../", import.meta.url);
  const delivery = "skills/software-development/openspec-delivery/";
  const reviewer = "skills/autonomous-ai-agents/autonomous-implementation-review/";
  const candidate = "--mode candidate --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --admission ADMISSION --output OUTPUT";
  const approach = candidate.replace("candidate", "approach");
  for (const [file, modes] of [
    [delivery + "SKILL.md", [candidate]], [reviewer + "SKILL.md", [candidate]],
    [delivery + "references/operator-workflow.md", [candidate, approach]],
    [reviewer + "references/review-candidate.md", [candidate, approach]],
    ["docs/openspec-operator-runbook.md", [candidate, approach]], ["docs/claude-reviewer.md", [candidate, approach]],
  ]) {
    const source = await readFile(new URL(file, root), "utf8");
    const commands = [...source.matchAll(/^node (?:review-candidate\.mjs|"\$review_cli") (--mode .+)$/gm)].map(([, args]) => args);
    assert.deepEqual(commands, modes, file);
    assert.match(source, /Codex\s+Auto-review/, file);
  }
});

test("normal installer loop documents all generic software-development skills", async () => {
  const source = await readFile(readme, "utf8");
  const withoutRetirementManifest = withoutLocalInstaller(source);
  const loop = source.match(/^for skill in (.+); do$/m)?.[1]?.split(/\s+/);
  assert.ok(loop, "document a normal installer loop");
  assert.equal(loop.length, 4);
  assert.deepEqual(loop, ["openspec-delivery", "openspec-next", "git-commit-message", "capability-wireframes"]);
  assert.match(source, /four-package example/);
  assert.match(source, /collection of \*\*nine\*\* categorized Agent Skills packages/);
  assert.doesNotMatch(withoutRetirementManifest, /phased-plan-next/);
});

test("delivery operations docs retain standalone choices, authority and runtime checks", async () => {
  const root = new URL("../", import.meta.url);
  const paths = ["README.md", "docs/claude-installation.md", "docs/openspec-installation.md", "docs/openspec-workflow.md", "docs/delivery-operations.md"];
  const marketplace = JSON.parse(await readFile(new URL(".claude-plugin/marketplace.json", root), "utf8"));
  const bundleVersion = marketplace.plugins.find(({ name }) => name === "delivery-operations").version;
  const wikiSkill = await readFile(new URL("skills/delivery-operations/wiki-delivery-sync/SKILL.md", root), "utf8");
  const wikiVersion = wikiSkill.match(/^version: ([\d.]+)$/m)[1];
  const versionPattern = (version) => version.replaceAll(".", "\\.");
  for (const file of paths) {
    const source = await readFile(new URL(file, root), "utf8");
    if (file !== "docs/openspec-installation.md") {
      const bundleEntry = file === "docs/delivery-operations.md" ? "bundle is" :
        "(?:`delivery-operations`\\s+(?:bundle\\s+)?is|delivery-operations`\\s+bundle is)";
      assert.match(source, new RegExp(`${bundleEntry}\\s+${versionPattern(bundleVersion)}(?=[,\\s])`), file);
      assert.match(source, new RegExp(`wiki sync\\s+is\\s+${versionPattern(wikiVersion)}(?=[,\\s]|\\.(?:\\s|$))`), file);
    }
    for (const item of ["delivery-operations", "release-train-supervisor", "wiki-delivery-sync"]) {
      assert.ok(source.includes(item), `${file} must name ${item}`);
    }
  }
  const guide = await readFile(new URL("docs/delivery-operations.md", root), "utf8");
  for (const check of [/one-shot/, /same turn/, /separate authority/, /gitignored and untracked/,
    /Node 22\+/, /naming helper/, /receipt SHA-256/, /preserve newer notes/i, /Live adoption/,
    /180–360 second fallback/, /Reconcile\s+live Git and GitHub/, /wiki-check --strict/,
    /briefs\/shipped\/YYYY-MM\//]) {
    assert.match(guide, check);
  }
  assert.doesNotMatch(guide, /\b(?:STATE|SHIPPED|corrections)\.md\b/);
  const claude = await readFile(new URL("docs/claude-installation.md", root), "utf8");
  for (const zip of ["delivery-operations.plugin.zip", "release-train-supervisor.zip", "wiki-delivery-sync.zip"]) {
    assert.ok(claude.includes(zip), zip);
  }
});

test("OpenSpec installation and orchestration use the explicitly selected workflow", async () => {
  const source = await readFile(readme, "utf8");
  assert.equal(source.includes("hermes -p hermes-dev skills install \"well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/openspec-delivery\" --category software-development"), true, "document the independent OpenSpec Hermes install route");
  const marketplace = JSON.parse(await readFile(new URL("../.claude-plugin/marketplace.json", import.meta.url), "utf8"));
  const orchestration = marketplace.plugins.find(({ name }) => name === "autonomous-orchestration");
  for (const workflow of ["openspec-development"]) assert.equal(orchestration.description.includes(workflow), true, workflow);
  assert.equal(orchestration.description.includes("requires the general skills"), false);
  const guide = await readFile(new URL("../docs/claude-installation.md", import.meta.url), "utf8");
  assert.equal(/general-skill prerequisites/.test(guide), false, "role prerequisites must follow workflow selection");
});

test("local installation docs distinguish source, migration, profile scope, and scanning", async () => {
  const source = await readFile(readme, "utf8");
  const section = source.split("### Copy every local package to global agent profiles\n")[1]?.split("### Run the autonomous implementation-review goal")[0];
  assert.ok(section);
  assert.match(section, /#### Choose where updates come from/);
  assert.match(section, /#### Migrate existing local copies to internet updates/);
  assert.match(section, /npm run install:local -- --update --profile hermes-dev --dry-run/);
  assert.match(section, /npm run install:local -- --update --profile hermes-dev\n/);
  assert.match(section, /hermes -p hermes-dev skills update\n/);
  assert.match(section, /all recognized profiles, not just the active profile/);
  assert.match(section, /detected user-global Claude Code and Codex/i);
  assert.match(section, /~\/\.claude\/skills/);
  assert.match(section, /~\/\.agents\/skills/);
  assert.match(section, /--client claude-code/);
  assert.match(section, /never writes a project skill directory/i);
  assert.match(section, /--hermes-home/);
  assert.match(section, /--user-home/);
  assert.match(section, /--update --purge --dry-run/);
  assert.match(section, /application-records/);
  assert.match(section, /phased-plan-refactoring/);
  assert.match(section, /does not remove historical packages by default/i);
  assert.match(section, /retired Hermes registration/i);
  assert.match(section, /skills\/\.hub\/lock\.json/);
  assert.match(section, /unscanned/);
  assert.match(section, /\.skills-backups/);
  assert.match(section, /content hashes, not version ordering/);
  assert.match(section, /does not publish/);
  assert.match(section, /no registration-only mode/i);
  assert.match(section, /test:local-update/);
});

test("directory-discovery instructions separate installation telemetry from authenticated submission", async () => {
  const source = await readFile(readme, "utf8");
  assert.match(source, /## Discovery on skill directories/);
  assert.match(source, /npx skills add grewety\/ai-coding-agent-skills --list/);
  assert.match(source, /--skill openspec-delivery --agent claude-code/);
  assert.match(source, /anonymous installation telemetry/);
  assert.match(source, /DISABLE_TELEMETRY=1/);
  assert.match(source, /https:\/\/skillsllm\.com\/submit/);
  assert.match(source, /GitHub OAuth/);
  assert.match(source, /FAQ.*root.*SKILL\.md/is);
  assert.match(source, /dummy root skill/);
  assert.match(source, /https:\/\/skills\.sh\/docs\/faq/);
});

test("autonomous goal documentation distinguishes orchestration from polling", async () => {
  const source = await readFile(readme, "utf8");
  const withoutRetirementManifest = withoutLocalInstaller(source);
  assert.match(source, /### Run the autonomous implementation-review goal/);
  assert.match(source, /\/goal draft \/openspec-delivery <name>/);
  assert.match(source, /finish <name>`\s*verb separately authorizes the protected PR/);
  assert.match(source, /qualified terminal adapter/);
  assert.match(source, /resolveLegacyRouteRequest/);
  assert.match(source, /retired-route/);
  assert.match(source, /operator sends `\/goal pause`/i);
  assert.match(source, /docs\/openspec-workflow\.md/);
  assert.doesNotMatch(withoutRetirementManifest, /phased-plan-/);
  assert.match(source, /#### Start bounded standalone work/);
  assert.match(source, /#### What persists across sessions and machines/);
  assert.match(source, /Scratch logs, patches, and agent reports are temporary evidence only/);
  assert.match(source, /#### Fresh-session busy-input protection/);
  assert.match(source, /#### Stop an execution deliberately/);
  assert.match(source, /display\.busy_input_mode queue/);
  assert.match(source, /\/stop` is not an immediate foreground-turn/);
  assert.match(source, /Operator commands, not an agent response/);
  assert.match(source, /Do not use `\/loop` for implementation and review/);
  assert.match(source, /Reserve `\/loop` for bounded external polling/);
  assert.match(source, /automatically compresses the orchestrator context.*50% by default/is);
  assert.match(source, /operator—not the\s+running agent/is);
  assert.match(source, /An agent printing a slash command does not execute it/i);
  assert.doesNotMatch(source, /durable handoff record|<handoff-record path>|scratch handoff/i);
});

test("operational documentation has no research dependencies or adoption-history claims", async () => {
  for (const relative of ["README.md", "AGENTS.md", "docs/openspec-workflow.md", "docs/claude-installation.md", "openspec/config.yaml", "scripts/AGENTS.md", "skills/AGENTS.md", "skills/software-development/AGENTS.md", "skills/autonomous-ai-agents/AGENTS.md", "skills/software-development/git-commit-message/references/openspec.md", "skills/software-development/capability-wireframes/references/openspec.md", "skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md"]) {
    const source = await readFile(new URL(`../${relative}`, import.meta.url), "utf8");
    assert.equal(/docs\/research\/|openspec-adoption\.md|adoption branch|predates|subsequently authorized|previous adoption/i.test(source), false, relative);
  }
  for (const relative of ["docs/research", "docs/openspec-adoption.md"]) {
    assert.equal(await stat(new URL(`../${relative}`, import.meta.url)).then(() => true, (error) => { if (error.code !== "ENOENT") throw error; return false; }), false, relative);
  }
  const workflow = await readFile(new URL("../docs/openspec-workflow.md", import.meta.url), "utf8");
  for (const pattern of [/tasks\.md/, /post-merge|integrated/, /documentation/, /parallel/i, /openspec-propose/, /field-notes/, /(?:pull request|PR).*SHA/i, /\/openspec-delivery/, /risk-focused/, /does not\s+establish ISO/, /independent review/]) assert.match(workflow, pattern);
});

test("lifecycle Mermaid separates operator decisions from automatic workspace and delivery work", async () => {
  const workflow = await readFile(new URL("../docs/openspec-workflow.md", import.meta.url), "utf8");
  const section = workflow.split("## Lifecycle picture\n")[1]?.split("\n## Identity and path conventions")[0];
  assert.ok(section, "keep the lifecycle section discoverable");
  assert.doesNotMatch(section, /```text/);
  const diagram = section.match(/```mermaid\n([\s\S]*?)\n```/)?.[1];
  assert.ok(diagram, "publish a Mermaid lifecycle diagram");
  assert.match(diagram, /^flowchart TB/m);
  const operator = diagram.match(/subgraph operator\["Operator actions"\]([\s\S]*?)\n  end/)?.[1];
  const automatic = diagram.match(/subgraph agent\["Agent work - automatic within authority"\]([\s\S]*?)\n  end/)?.[1];
  assert.ok(operator && automatic, "ownership must not rely on colors alone");
  for (const action of [/openspec-propose/, /Approve/, /openspec-next/, /openspec-delivery finish/]) assert.match(operator, action);
  assert.doesNotMatch(operator, /worktree|checkout|bootstrap/i);
  for (const action of [/worktree/, /bootstrap/, /Implement/, /Independent review via \/autonomous-implementation-review/, /receipt/, /archive/, /retire clean/]) assert.match(automatic, action);
  assert.match(diagram, /implement --> review --> groups/);
  assert.match(diagram, /groups -->\|[^\n]*\| next/);
  assert.match(diagram, /groups -->\|[^\n]*\| finish/);
  assert.match(diagram, /finish --> publish --> reviewWait/);
  assert.match(diagram, /reviewWait -->\|Yes: merge the same SHA\| verify --> closure --> cleanup --> done/);
  assert.match(diagram, /Not yet: typical wait/);
  assert.match(diagram, /Same finish, later/);
  assert.match(diagram, /That PR block is cleared/);
  assert.doesNotMatch(diagram, /If human review or permission is needed/);
  assert.match(section, /not a lifecycle phase/i);
  assert.match(section, /operator does not create/i);
  assert.match(section, /closing keyword/i);
  assert.match(section, /next push does not close/i);
  assert.match(section, /Fixes #<issue>/);
  assert.match(section, /default branch/i);
  for (const boundary of [/When the operator acts/, /one task group/, /human PR approvals/, /host\/tool permission/, /resume the interrupted step/]) assert.match(section, boundary);
});

test("change naming is automatic project policy, not a second identity or installed adapter fork", async () => {
  const root = new URL("../", import.meta.url);
  const contract = await readFile(new URL("AGENTS.md", root), "utf8");
  const workflow = await readFile(new URL("docs/openspec-workflow.md", root), "utf8");
  assert.match(contract, /before.*openspec new change/i);
  assert.match(contract, /change-name\.mjs/);
  for (const pattern of [/\/openspec-propose add-dark-mode/, /<slug>-<ulid>/, /change\/<full-name>/, /automatically/, /ambiguous/i, /existing.*names/i, /not.*stock OpenSpec/i]) assert.match(workflow, pattern);
  for (const relative of ["docs/openspec-workflow.md", "skills/software-development/AGENTS.md", "skills/software-development/openspec-delivery/SKILL.md", "skills/software-development/openspec-delivery/references/ticket.md", "skills/software-development/openspec-delivery/references/guard.md"]) {
    const source = await readFile(new URL(relative, root), "utf8");
    assert.doesNotMatch(source, /Do not generate a ULID\.|Do not add a ULID\./, relative);
  }
});

test("operator configuration documentation covers every advertised client and exercises documented configuration examples with synthetic state", async () => {
  const root = new URL("../", import.meta.url);
  const { CANDIDATE_RECORDS, resolveRoleConfiguration, preparePromptTransport } = await import(new URL("skills/autonomous-ai-agents/autonomous-implementation-review/scripts/terminal-adapters.mjs", root));
  const adaptersDoc = await readFile(new URL("skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md", root), "utf8");
  const readmeSource = await readFile(new URL("README.md", root), "utf8");

  for (const [client, record] of Object.entries(CANDIDATE_RECORDS)) {
    assert.ok(adaptersDoc.includes(`\`${client}\``), `terminal-adapters.md must list candidate ${client}`);
    assert.ok(readmeSource.includes(`\`${client}\``), `README.md must list candidate ${client}`);
    if (record.supported) {
      assert.ok(adaptersDoc.includes(`\`${record.versionRange}\``), `terminal-adapters.md must document versionRange for ${client}`);
      assert.ok(readmeSource.includes(record.versionRange), `README.md must document versionRange for ${client}`);
    } else {
      assert.match(adaptersDoc, new RegExp(`\\\`${client}\\\`\\s*\\|\\s*\\\`unsupported\\\`\\s*\\(\\\`supported: false\\\`\\)`));
    }
  }

  const codexTransport = preparePromptTransport({
    client: "codex",
    version: "0.169.0",
    role: "reviewer",
    session: "codex-rev-1",
    workspace: "/synthetic/workspace",
    prompt: "# Synthetic prompt\n",
    captureDir: "/synthetic/capture",
  });
  assert.deepEqual(codexTransport.argv, ["exec", "-", "-C", "/synthetic/workspace", "-s", "read-only", "--json", "-o", "/synthetic/capture/last-message.txt"]);
  assert.match(adaptersDoc, /exec - -C <workspace> -s <read-only\\\|workspace-write> --json -o <captureDir>\/last-message\.txt/);

  for (const requiredPattern of [
    /--profile <verified-profile>/,
    /chat --oneshot/,
    /model\.default/,
    /model\.provider/,
    /display\.busy_input_mode = queue/,
    /autonomous_ai_agents\.implementer/,
    /autonomous_ai_agents\.reviewer/,
    /--permission-mode <plan\\\|manual>/,
    /exec - -C <workspace>/,
    /--prompt-file <captureDir>\/prompt\.md/,
    /HOME=<scratchRoot>/,
    /TMPDIR=<scratchRoot>/,
    /per-run-override/,
    /project-default/,
    /client-default/,
    /Changing or removing an operator selection/i,
    /native-cli/,
    /herdr-fallback/,
    /request\.md/,
    /0400/,
    /0700/,
    /report\.md/,
    /native\.txt/,
    /stderr\.log/,
    /exit\.txt/,
    /<scratchRoot>\/transport\//,
    /result\.json/,
    /lifecycle\.jsonl/,
    /throw in `readHandoff` and\s+are not admitted/,
    /predecessor/,
    /retired-route/,
  ]) {
    assert.match(adaptersDoc, requiredPattern);
  }
  const readmeAdaptersSection = readmeSource.split("#### Configure and verify qualified terminal adapters\n")[1]?.split("\n#### ")[0] ?? "";
  assert.ok(readmeAdaptersSection.length > 0, "README must contain Configure and verify qualified terminal adapters section");
  assert.match(readmeAdaptersSection, /throw in `readHandoff` \(not admitted; preserving the `0700` attempt directory and any sealed `0400` files inside it as evidence\)/);
  for (const forbiddenPattern of [
    /request\.json/,
    /output\.raw/,
    /exit\.json/,
    /transport-<attemptId>/,
    /0444/,
    /0555/,
    /acceptEdits/,
    /--setting-sources/,
    /--hermes-home/,
    /CLAUDE_CONFIG_DIR/,
    /CODEX_HOME/,
    /GROK_BUILD_HOME/,
    /chat --cli/,
    /codex resume/,
    /status:\s*"incomplete"/,
    /sealed attempt directory/i,
  ]) {
    assert.doesNotMatch(adaptersDoc, forbiddenPattern);
    assert.doesNotMatch(readmeAdaptersSection, forbiddenPattern);
  }

  const jsonBlocks = [...adaptersDoc.matchAll(/```json\n([\s\S]*?)\n```/g)].map((m) => JSON.parse(m[1]));
  assert.equal(jsonBlocks.length, 3, "expect three executable role configuration examples in terminal-adapters.md");
  const byExample = Object.fromEntries(jsonBlocks.map((b) => [b.example, b]));
  for (const name of ["one-client-same-model", "one-client-different-model", "mixed-client"]) {
    assert.ok(byExample[name], `missing example ${name}`);
    const resolved = resolveRoleConfiguration(byExample[name]);
    assert.equal(resolved.action, "bound", name);
    assert.equal(resolved.role, byExample[name].role, name);
    assert.equal(resolved.client, byExample[name].effectiveReadback.client, name);
    assert.equal(resolved.model, byExample[name].effectiveReadback.model, name);
    assert.equal(resolved.session, byExample[name].effectiveReadback.session, name);
    assert.equal(resolved.configurationScope, "launch-scoped", name);
    assert.equal(resolved.fallbackUsed, false, name);
  }

  // Verify changing and removing an operator selection without mutating global defaults
  const baseExample = byExample["one-client-same-model"];
  const overridden = resolveRoleConfiguration({
    ...baseExample,
    perRunOverride: { client: "claude-code", provider: "anthropic", model: "claude-opus-4-6" },
    restrictions: { ...baseExample.restrictions, allowedModels: ["claude-sonnet-4-6", "claude-opus-4-6"] },
    effectiveReadback: { ...baseExample.effectiveReadback, model: "claude-opus-4-6" },
  });
  assert.equal(overridden.action, "bound");
  assert.equal(overridden.configurationSource, "per-run-override");
  assert.equal(overridden.model, "claude-opus-4-6");

  const removedOverride = resolveRoleConfiguration({
    ...baseExample,
    perRunOverride: null,
  });
  assert.equal(removedOverride.action, "bound");
  assert.equal(removedOverride.configurationSource, "project-default");
  assert.equal(removedOverride.model, "claude-sonnet-4-6");
});

test("active guides cover prospective review authority, host bindings and factual issue closure", async () => {
  const root = new URL("../", import.meta.url);
  const read = (file) => readFile(new URL(file, root), "utf8");
  const [readme, tutorial, configuration, integration] = await Promise.all([
    read("README.md"), read("docs/openspec-operator-tutorial.md"), read("docs/openspec-review-configuration.md"),
    read("skills/software-development/openspec-delivery/references/integration.md"),
  ]);
  for (const guide of ["openspec-operator-tutorial", "openspec-review-configuration", "openspec-operator-runbook",
    "openspec-workflow", "openspec-metadata", "openspec-installation", "worker-runtime", "claude-reviewer", "claude-installation"]) {
    assert.match(readme.split("## SDLC")[0], new RegExp(`docs/${guide}\\.md`));
  }
  for (const pattern of [/flowchart TB/, /sequenceDiagram/, /approve and run/, /fresh-session/, /openers\.codex\.args/,
    /Role 1/, /Role 2/, /Role 3/, /intent-driven/, /instructions apply/]) assert.match(tutorial, pattern);
  for (const pattern of [/"maxReviews":10/, /"maxTotalUsd":25/, /"planning","execution","finish"/, /explicit/,
    /configurationSha256/, /Deep Review/, /Local Scanner/, /"standingTriggers":/, /"costUsd": 0/]) {
    assert.match(configuration, pattern);
  }
  assert.match(integration, /plain issue link so the issue stays open until finish closes/);
});
