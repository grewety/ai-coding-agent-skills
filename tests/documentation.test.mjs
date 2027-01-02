import limits from "../scripts/limits.json" with { type: "json" };
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { parse } from "yaml";
import { execFixtureSync } from "./test-shards.mjs";
import "./harness-manifests.mjs";
import { exists, gitIn, read, write } from "./delivery-operations-fixture.mjs";

test("standalone advice is separate from sealed candidate review", async () => {
  const guide = await readFile(new URL("../docs/claude-reviewer.md", import.meta.url), "utf8");
  const section = guide.split("## Advisory dispatch")[1].split("\n## ")[0];
  for (const token of ["review-dispatch.mjs", "REVIEW_DISPATCH_QUALIFICATIONS", "commandDenial",
    "--mode brief-dual", "--mode delta", "--prior-findings", "--fallback", "--parallel",
    "advisory: true", "sealed_candidate_eligible: false"]) assert.ok(section.includes(token), token);
});

test("portable Driver guidance preserves custody, stream framing and safe closeout", async () => {
  const base = new URL("../skills/delivery-operations/", import.meta.url);
  const guide = name => readFile(new URL(`release-train-supervisor/references/${name}.md`, base), "utf8");
  const { parseWikiArgs } = await import("../skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs");
  const cli = await guide("cli-efficiency");
  const dispatch = await guide("dispatch");
  const skill = await readFile(new URL("release-train-supervisor/SKILL.md", base), "utf8");
  const envelope = cli.match(/^\{"event":"user".+$/m)?.[0];
  assert.deepEqual(JSON.parse(envelope), { event: "user", message: { content: "<prompt>" } });
  for (const token of ['"type":"user"', '"message":"<string>"', 'event === "result"', "result.error",
    "result.response", "print_timeout", "git diff --stat", "incomplete coverage"]) assert.ok(cli.includes(token), token);
  for (const source of [await guide("driver-safeguards"), dispatch]) {
    assert.match(source, /index\.lock/);
    assert.match(source, /adopting-project policy.*explicit grant.*Supervisor Git writes/);
  }
  for (const source of [cli, dispatch]) {
    const rule = source.split(/\r?\n\r?\n/).find(text => text.includes("REQUEST_CHANGES") && text.includes("host E2E"));
    assert.ok(rule, "Missing superseded host E2E rule");
    assert.match(rule, /review ID.*candidate SHA.*task ID.*owner/s);
    assert.match(rule, /cancel only.*confirm termination before dispatching or awaiting the fix turn/is);
    assert.match(rule, /hold.*uncertain/i);
    assert.match(rule, /rerun E2E only on the updated candidate/i);
  }
  const herdr = await guide("herdr");
  assert.match(herdr, /pushed and verified.*worktree deleted.*immediately retire/);
  const retirement = herdr.split(/^## /m).find(section => section.startsWith("Retire finished Drivers"));
  assert.match(retirement, /hc kill <addr>.*confirm exit.*hc rm <addr>/i);
  assert.match(retirement, /already exited.*only `hc rm <addr>`/i);
  assert.ok(retirement.includes("Core has no stop subcommand."));
  for (const [name, source] of Object.entries({ herdr, cli, dispatch, skill })) {
    assert.doesNotMatch(source, /\bhc\s+stop\b/i, `Unsupported Core command in ${name}`);
  }
  assert.ok(cli.includes("[Driver retirement](herdr.md#retire-finished-drivers)"));

  const wiki = await readFile(new URL("wiki-delivery-sync/references/closeout.md", base), "utf8");
  assert.match(wiki, /For `external`, pass the\s+verified 64-character hexadecimal digest with `--receipt`/);
  assert.match(wiki, /For `operator` or an omitted authority,\s+omit `--receipt` or pass `none` if project policy permits it/);
  assert.match(wiki, /records `receipt_sha256: none`/);
  const closeout = source => {
    const section = source.split(/^## /m).find(text => /^Closeout commands\r?\n/.test(text));
    assert.ok(section, "Missing Closeout commands section");
    return section.trim();
  };
  const commands = closeout(cli);
  assert.equal(commands, closeout(wiki));
  assert.doesNotMatch(commands, /--no-link-node-modules/);
  assert.match(commands, /automatically links.*node_modules/);
  for (const token of [
    "worktree-lifecycle.mjs create --link-node-modules", "archive-change.mjs",
    "worktree-lifecycle.mjs retire --remove-copied-node-modules --force-branch",
    'check-candidate.mjs" --json', "verify-pages-parity.mjs <dir> <url> [retries] [delayMs]",
    "delivery-wiki upgrade --replace-runtime", "--preview-id <id> --confirm", "pnpm run deploy",
  ]) assert.ok(commands.includes(token), token);
  const example = commands.match(/^node scripts\/wiki\.mjs (brief-ship .+)$/m)[1];
  const args = example.match(/"[^"]*"|\S+/g).map(token => token.startsWith('"') ? JSON.parse(token) : token);
  const { values, positionals } = parseWikiArgs(args);
  assert.deepEqual(positionals, ["brief-ship"]);
  assert.equal(values["shipped-commit"], "$SHA");
  assert.equal(values.summary, "Updated guide");
  assert.equal(values.date, "2026-12-26");
  assert.ok(values["dry-run"] && !values.commit);
  assert.equal(parse(commands.match(/next_action: "[^"]+"/)[0]).next_action, "Review #42");
  for (const source of [cli, wiki]) assert.doesNotMatch(source, /--(?:shipped-date|commit-sha)\b/);
});

test("Herdr Core operator guidance binds interactive launches and retirement to the verified space", async () => {
  const herdr = await readFile(new URL("../skills/delivery-operations/release-train-supervisor/references/herdr.md",
    import.meta.url), "utf8");
  const operations = await readFile(new URL("../docs/delivery-operations.md", import.meta.url), "utf8");
  for (const guide of [herdr, operations]) {
    const quiet = guide.split("## Quiet Driver launches")[1].split("\n## ")[0];
    for (const flag of ["--wave-launch", "--batch-grant", "--dry-run", "--json"]) assert.ok(guide.includes(flag));
    for (const phrase of ["herdr-core-launch.mjs", 'hc run --bg --no-parent --no-notify --label "herdr.space=<space_id>"',
      '--label "ovis.workspace=<name>"', '--label "attempt=<uuid>"', "hc ls --json", "hc server status --json",
      'labels["herdr.space"]']) assert.ok(quiet.includes(phrase), phrase);
  }
  for (const phrase of ["--adapter herdr-core", "--outlive-parent", "herdr.space", "ovis.workspace",
    "herdr.tab", "herdr.seen", "first_message.sent", "codex --no-daemon -c tui.notifications=false", "readOnly: true"]) {
    assert.ok(herdr.includes(phrase), "Herdr guidance is missing " + phrase);
  }
  assert.match(operations, /four 15-second readiness checks per\s+selected project plus overhead/);
});

test("milestone hints stay advisory and onboarding shows the same immediate choices", async () => {
  const source = file => readFile(new URL("../" + file, import.meta.url), "utf8");
  const guardrails = text => {
    assert.match(text, /completed milestone/);
    assert.match(text, /Q&A, code reading and debugging/);
    assert.match(text, /one (?:advisory )?line.*1–2/);
    assert.match(text, /why/);
    assert.match(text, /advisory/);
    assert.match(text, /Never auto-invoke a skill or infer Git, GitHub, spend or dispatch authority/);
  };
  const implementation = ["openspec-next", "openspec-delivery", "autonomous-implementation-review", "brief-ship"];
  for (const [skill, transitions] of [
    ["delivery-operations/wiki-delivery-sync", ["brief-new", "capability-wireframes", "brief-move --lane next", "wave-train", "openspec-next", "brief-ship", "wiki.mjs wave-plan"]],
    ["delivery-operations/release-train-supervisor", ["wiki-delivery-sync", "brief-new", "wave-recap"]],
    ["software-development/capability-wireframes", ["openspec-propose", "openspec-delivery", "wiki-delivery-sync"]],
    ["software-development/openspec-delivery", implementation],
    ["software-development/openspec-next", implementation],
    ["autonomous-ai-agents/autonomous-implementation-review", ["zero-finding", "git-commit-message", "openspec-delivery", "archive"]],
  ]) {
    const skillText = await source("skills/" + skill + "/SKILL.md");
    const block = skillText.split("## Next-step hints\n")[1]?.split("\n## ")[0].trim();
    assert.ok(block, skill);
    assert.ok(block.split("\n").length <= 5, skill);
    guardrails(block);
    for (const term of transitions) assert.ok(block.includes(term), skill + " missing " + term);
    if (skill.startsWith("software-development/openspec-")) {
      assert.match(block, /^- After proposal or spec approval, .*`openspec-next`.* or `openspec-delivery`[^`\n]+$/m);
      assert.match(block, /^- After implementation and local gates pass, .*`autonomous-implementation-review` for independent review\.$/m);
    }
  }
  assert.doesNotMatch(await source("skills/software-development/git-commit-message/SKILL.md"), /## Next-step hints/);
  const supervisor = await source("skills/delivery-operations/release-train-supervisor/SKILL.md");
  for (const prefix of ["/", "$"]) assert.ok(supervisor.includes(prefix + "release-train-supervisor next [<project>]"));
  assert.match(supervisor, /Never claim or renew leases, write files, change lanes, launch Drivers or switch to automatic continuation/);
  assert.match(supervisor, /Where you are & how to continue/);
  const hint = "[next [<project>] | revisit [<project>] | wave-train [<project>] [max-waves=<n>] [max-wall-hours=<h>] [auto-promote=true|false]]";
  assert.ok(supervisor.includes(`argument-hint: "${hint}"`));
  for (const term of ["hot.md", "briefs/{now,next,later,parked}/", "wiki.mjs reconcile", "wiki.mjs wave-plan --readiness-lint --json"]) {
    assert.ok(supervisor.includes(term), term);
  }
  const guide = async file => (await source(file)).split("## Stage to skill\n")[1]?.split("\n## ")[0];
  const table = await guide("docs/getting-started.md");
  assert.match(table, /\| Stage \| Skill \| When \/ Why \|/);
  assert.equal(table.match(/^\| /gm).length, 10);
  const operations = await source("docs/delivery-operations.md");
  for (const prefix of ["/", "/delivery-operations:", "$"]) {
    for (const command of ["next", "revisit", "wave-train"]) {
      assert.ok(operations.includes(prefix + "release-train-supervisor " + command + " [<project>]"));
    }
  }
  for (const entry of [table, supervisor, operations, await source("skills/delivery-operations/wiki-delivery-sync/SKILL.md")]) {
    for (const term of ["revisit", "brief-audit", "brief-drop", "brief-reprioritize"]) assert.ok(entry.includes(term), term);
  }
  guardrails(table);
  assert.equal(await guide("docs-lab/start/overview.md"), table);
  assert.match(await source("docs-lab/start/quickstart.md"), /overview\.md#stage-to-skill/);
});

test("Hermes URL installs exclude the multi-file Explore package", async () => {
  const guide = await readFile(new URL("../docs/openspec-installation.md", import.meta.url), "utf8");
  const names = key => guide.match(new RegExp("^" + key + "='([^']+)'", "m"))[1].split(" ");
  const workflows = names("OPENSPEC_WORKFLOW_SKILLS");
  assert.equal(workflows.length, 7);
  assert.ok(workflows.includes("openspec-explore"));
  assert.deepEqual(names("SINGLE_FILE_SKILLS"), workflows.filter(name => name !== "openspec-explore"));
  assert.ok(guide.includes('case " $SINGLE_FILE_SKILLS " in'));
  for (const file of ["create-change.md", "project-recovery.md"]) assert.ok(guide.includes("references/" + file));
});

test("customized vault migration uses a separately confirmed managed replacement", async () => {
  const guide = await readFile(new URL("../skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md", import.meta.url), "utf8");
  const upgrade = guide.split("## Upgrade a customized vault")[1].split("\n## ")[0];
  assert.match(upgrade, /1\.8\.0 to 1\.32\.0\+/);
  assert.match(upgrade, /upgrade --replace-runtime .*--dry-run[\s\S]*upgrade --replace-runtime .*--confirm --preview-id/);
  assert.match(upgrade, /both hooks and .*runtime-manifest\.json/);
  assert.match(upgrade, /Local Overrides/);
  assert.doesNotMatch(upgrade, /default manual route|before a manual merge|(?:cp|Copy-Item) .*scripts\//);
});

const readme = fileURLToPath(new URL("../README.md", import.meta.url));

const guide = file => readFile(new URL("../" + file, import.meta.url), "utf8");

test("Supervisor host OAuth leaves token admission intact", async () => {
  for (const file of ["AGENTS.md", "docs/openspec-review-configuration.md", "docs/claude-reviewer.md"]) {
    const text = (await guide(file)).replace(/\s+/g, " ");
    assert.match(text, /Supervisor.{0,100}scripts\/run-readonly-review\.mjs --host-auth.{0,80}Claude host OAuth/, file);
    assert.match(text, /review-candidate\.mjs.{0,60}budget\.mode: "tokens".{0,80}requires.{0,60}tokenQualification.{0,40}digest/, file);
    if (file !== "AGENTS.md") assert.match(text, /Block token-mode launch on missing or mismatched pins/, file);
  }
});

test("root instructions fit the Codex byte limit and retain both closing sections", async () => {
  const source = await guide("AGENTS.md");
  const bytes = Buffer.byteLength(source, "utf8");
  assert.ok(bytes < limits.agentsRootTargetBytes);
  assert.match(source, /^## Verification$/m);
  assert.match(source, /^## Child DOX Index$/m);
  for (const guidance of [source, await guide("CONTRIBUTING.md")]) {
    assert.ok(guidance.includes("scripts/limits.json"));
    assert.match(guidance, /Never meet byte or file-count caps by dropping invariants/);
    assert.match(guidance, /Split by domain, extract helpers or revise the cap mechanism/);
  }
  for (const file of ["AGENTS.md", "scripts/AGENTS.md", "skills/software-development/AGENTS.md",
    "skills/autonomous-ai-agents/AGENTS.md", "skills/delivery-operations/AGENTS.md"]) {
    const text = await guide(file);
    assert.ok(text.includes(".claude-plugin/marketplace.json"), file);
    assert.ok(text.includes("scripts/limits.json"), file);
    assert.doesNotMatch(text, /\d+ packaged files|[\d,]+ UTF-8 bytes/);
  }
  const contribution = await guide("CONTRIBUTING.md");
  for (const term of ["docs-lab/", "scripts/build-docs-site.mjs", "skip with an explicit reason",
    "300 lines and 16,000 UTF-8 bytes"]) assert.ok(contribution.includes(term), term);
  assert.match(source, /all seven questions after every wave, including manual waves/);
  assert.match(source, /Preview `wave-recap` without write flags/);
});

async function checkLocalLinks(file, source) {
  for (const [, link] of source.matchAll(/\]\(([^\s)]+)\)/g)) {
    const target = new URL(link, file);
    if (target.protocol !== "file:") continue;
    const label = fileURLToPath(file) + " links to " + link;
    const anchor = decodeURIComponent(target.hash.slice(1));
    target.hash = "";
    assert.ok((await stat(target)).isFile(), label);
    if (!anchor) continue;
    const text = await readFile(target, "utf8");
    const headings = [...text.matchAll(/^#{1,6} +(.+)$/gm)].map(([, title]) =>
      title.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/ /g, "-"));
    assert.ok(headings.includes(anchor) || text.includes(`id="${anchor}"`), label);
  }
}

test("contributor instructions and Delivery entry points link to existing local files and sections", async () => {
  const delivery = "skills/software-development/openspec-delivery";
  const guides = ["AGENTS.md", "CONTRIBUTING.md", "scripts/AGENTS.md", "skills/AGENTS.md",
    "skills/software-development/AGENTS.md", "skills/autonomous-ai-agents/AGENTS.md",
    "skills/delivery-operations/AGENTS.md", delivery + "/SKILL.md",
    delivery + "/references/planning.md", delivery + "/references/procedure.md"];
  for (const file of guides) {
    const source = await guide(file);
    await checkLocalLinks(new URL("../" + file, import.meta.url), source);
  }
});

test("published intake and scheduling separate observations from grants", async (t) => {
  await t.test("issue-intake distinguishes the entry lane from readiness", async () => {
    const { subcommandHelp } = await import("../skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs");
    const help = subcommandHelp["issue-intake"];
    assert.match(help, /New issue briefs enter Later/);
    assert.match(help, /Only live approval can mark an actionable issue Ready/);
    assert.doesNotMatch(help, /create Next briefs/i);
  });

  const supervision = await guide("docs-lab/guides/release-train-supervision.md");
  for (const token of ["trusted_approvers", "wave:approved", "/wave-approve", "wave:hold", "/hold",
    "source_issue_sha256", "pull requests", "Decision Gate", "Refinery"]) assert.ok(supervision.includes(token), token);
  const wiki = await guide("docs-lab/multi-repo/delivery-wiki-and-skills.md");
  for (const host of ["Orca AutomationService", "POSIX cron", "systemd", "Windows Task Scheduler", "Hermes cron"])
    assert.ok(wiki.includes(host), host);
  const cli = await guide("docs-lab/reference/cli.md");
  for (const command of ["issue-intake", "heartbeat", "portfolio-digest"])
    assert.ok(cli.includes("node scripts/wiki.mjs " + command + " "), command);
});

test("site explains host isolation, discovery, planning and recovery", async () => {
  for (const [page, terms] of [
    ["customize/reviewer-and-worker-backends", ["Hindsight", "/mcp/<repo-slug>/", "wiki-shared", "HINDSIGHT_API_KEY",
      "auto_recall", "auto_retain", "_meta/local.md", "private records", "memory access and ingestion",
      "Drivers and Reviewers no memory mounts", "external MCP", "node PACKAGE/scripts/detect-agents.mjs",
      "setup.mjs REQUEST.json --confirm PREVIEW_SHA256"]],
    ["customize/project-config", ["githubCopilot", "skillsScope", "presets", "lifecycle", "Dataview", "github_issue"]],
    ["reference/supported-tools", ["skills.sh", "SkillsLLM", "plugin.json", "Kilo", "Pi"]],
    ["start/installation", ["openspec install", "detect-agents.mjs", "setup.mjs"]],
    ["guides/planning-and-delivery", ["propose-to-freeze", "propose-to-finish-ready"]],
    ["help/troubleshooting", ["ADR 005", "prune", "receipt", "timeout"]]
  ]) {
    const source = await guide("docs-lab/" + page + ".md");
    for (const term of terms) assert.ok(source.includes(term), page + " needs " + term);
  }
});

test("repository entry points route walkthroughs to the owning site page", async () => {
  for (const [file, page] of Object.entries({
    "getting-started": "start/quickstart",
    "openspec-operator-tutorial": "guides/planning-and-delivery",
    "claude-installation": "start/installation",
    "package-installation": "reference/supported-tools",
    "openspec-workflow": "guides/planning-and-delivery",
    "delivery-operations": "guides/release-train-supervision",
    "openspec-installation": "customize/project-config",
    "environment-preparation": "start/environment-preparation",
  })) {
    const source = await guide("docs/" + file + ".md");
    assert.ok(source.includes("](../docs-lab/" + page + ".md"), file);
    for (const [, target, anchor] of source.matchAll(/\]\(\.\.\/docs-lab\/([\w/-]+\.md)(?:#([\w-]+))?\)/g)) {
      const owner = await guide("docs-lab/" + target);
      if (anchor) assert.ok(owner.split("\n").some(line => /^#+ /.test(line) &&
        line.replace(/^#+ /, "").trim().toLowerCase().replace(/[^a-z0-9 -]/g, "").replaceAll(" ", "-") === anchor),
      file + " links to " + target + "#" + anchor);
    }
  }
});

function bareWikiInvocation(source) {
  const plain = source
    .replace(/\[([^\]\n]+)\]\([^)\n]*\)/g, "$1")
    .replace(/<\/?(?:code|strong|em|span|b|i)\b[^>]*>/gi, "")
    .replace(/[`*_~]/g, "");
  const globalNote = /\b(?:globally installed|installed (?:the (?:npm )?package |@grewety\/delivery-wiki |it )?globally|(?:after|with) (?:a )?global install(?:ation)?)\b/i;
  return plain.split(/(?<=[.!?])\s+|\r?\n\s*\r?\n/).find(sentence =>
    /(?<![\w/.-])delivery-wiki\s+[\w-]/.test(sentence) && !globalNote.test(sentence));
}

test("wiki invocation scanner distinguishes prose commands from qualified references", () => {
  for (const example of [
    "Run delivery-wiki doctor.", "Try **delivery-wiki** *wave-plan*.",
    "Use `delivery-wiki doctor`.", "Run [delivery-wiki reconcile](cli.md).",
    "<code>delivery-wiki</code>\nproject-add", "Without a global install, run delivery-wiki doctor.",
  ]) assert.ok(bareWikiInvocation(example), example);
  for (const example of [
    "npx @grewety/delivery-wiki doctor", "@grewety/delivery-wiki package",
    "https://example.org/delivery-wiki guide", "delivery-wiki-and-skills.md",
    "After global installation, use `delivery-wiki doctor`.",
    "If you installed @grewety/delivery-wiki globally, run delivery-wiki doctor.",
    "Use bare `delivery-wiki` only if you separately installed the npm package globally.",
  ]) assert.equal(bareWikiInvocation(example), undefined, example);
});

test("wiki command examples work without a global executable", async () => {
  for (const tree of ["docs", "docs-lab"]) {
    const dir = new URL("../" + tree + "/", import.meta.url);
    for (const file of await readdir(dir, { recursive: true })) {
      if (!file.endsWith(".md")) continue;
      const source = await readFile(path.join(fileURLToPath(dir), file), "utf8");
      for (const [, block] of source.matchAll(/^[ \t]*(?:~~~|```).*\n([\s\S]*?)^[ \t]*(?:~~~|```)[ \t]*\r?$/gm)) {
        assert.doesNotMatch(block, /(?:^|[;&|>$(])[\t ]*delivery-wiki(?:\s|$)/m, file);
      }
      assert.equal(bareWikiInvocation(source), undefined, file);
    }
  }
});

test("first project installs skills before initialization and identifies file effects", async () => {
  const page = await guide("docs-lab/start/quickstart.md");
  assert.match(page, /```mermaid\r?\nflowchart (TD|LR)/);
  assert.match(page, /node --version[\s\S]+git --version[\s\S]+openspec --version[\s\S]+openspec-development[\s\S]+openspec init --scope project --tools codex/);
  for (const term of ["autonomous-orchestration", "delivery-operations", "intent-driven-testing",
    "~/.agents/skills/", "openspec/config.yaml", "openspec/changes/", "proposal.md", "design.md",
    "tasks.md", "linked worktree", "projects/acme-notes/PROJECT.md", "briefs/", "_meta/local.md"]) {
    assert.ok(page.includes(term), term);
  }
  const commands = Array.from(page.matchAll(/```sh\r?\n([\s\S]*?)```/g), match => match[1]);
  for (const [command, root] of [
    ["node --version", "/work"], ["openspec init", "/work/acme-notes"],
    ["npx @grewety/delivery-wiki init", "/work"], ["node scripts/wiki.mjs project-add", "/work/delivery-wiki"],
  ]) {
    const matches = commands.filter(block => block.includes(command));
    assert.ok(matches.length, command);
    for (const block of matches) assert.equal(block.split(/\r?\n/)[0], "cd " + root, command);
  }
});

test("private binding and setup prompts cover host checks and live qualification", async () => {
  const wiki = await guide("docs-lab/multi-repo/delivery-wiki-and-skills.md");
  const example = wiki.match(/```yaml\r?\n---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(example);
  assert.deepEqual(parse(example[1]).projects, [{
    repository: "example/acme-notes", project_key: "acme-notes",
    project_path: "projects/acme-notes", repository_root: "/work/acme-notes",
  }]);
  for (const term of ["gitignored", "orca-managed", "external-adr005", "Codex", "Claude", "Antigravity"]) {
    assert.ok(wiki.includes(term), term);
  }
  const host = await guide("docs-lab/start/environment-preparation.md");
  const roles = await guide("docs-lab/customize/reviewer-and-worker-backends.md");
  const prompts = source => Array.from(source.matchAll(/```text\r?\n([\s\S]*?)```/g), match => match[1]);
  for (const term of ["read-only", "OpenSpec", "skills", "delivery-wiki", "--dry-run", "git check-ignore",
    "git ls-files --stage", "_meta/local.md", "explicit approval"]) {
    assert.ok(prompts(host).some(prompt => prompt.includes(term)), term);
  }
  for (const [site, probe] of [["orca.dev", "orca-driver-adapter.mjs resolve"], ["herdr.dev", "herdr pane list"]]) {
    assert.ok(prompts(roles).some(prompt => prompt.includes("https://" + site + "/") &&
      prompt.includes(probe) && prompt.includes("live") && prompt.includes("dispatch")), site);
  }
  const start = await guide("docs/getting-started.md");
  assert.match(wiki, /repository_root: "\/work\/acme-notes"/);
  assert.match(roles, /read-only[\s\S]*https:\/\/orca\.dev\/[\s\S]*https:\/\/herdr\.dev\//);
  for (const file of ["quickstart", "environment-preparation", "delivery-wiki-and-skills", "reviewer-and-worker-backends"]) {
    assert.ok(start.includes(file + ".md"), file);
  }
});

const environment = new URL("../docs/environment-preparation.md", import.meta.url);
const installation = new URL("../docs/package-installation.md", import.meta.url);
const orchestration = new URL("../docs/standalone-orchestration.md", import.meta.url);

test("README security section preserves community, scanning and packaging disclosures", async () => {
  const source = await readFile(readme, "utf8");
  const security = source.split(/^## Security\r?$/m)[1]?.split(/^## /m)[0];
  for (const disclosure of [
    "These are community skills, not Hermes built-in or official skills.",
    "Scanning is not a safety guarantee: review the source and any findings.",
    "This packaging boundary does not establish that arbitrary source content is safe.",
  ]) assert.ok(security?.includes(disclosure), disclosure);
});

test("README navigation and body links resolve to heading anchors", async () => {
  const source = (await readFile(readme, "utf8")).replace(/^```[^\n]*\n[\s\S]*?^```\r?$/gm, "");
  const headings = new Set();
  for (const [, title] of source.matchAll(/^#{1,6} +(.+)$/gm)) {
    // GitHub preserves both spaces surrounding the slash in "Skill / Bundle".
    const slug = title.trim().toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").replaceAll(" ", "-");
    headings.add(slug);
  }
  const links = [...source.matchAll(/\]\(#([^)]*)\)/g)];
  assert.ok(links.length > 0, "README needs internal navigation");
  for (const [, anchor] of links) assert.ok(headings.has(anchor), `Missing README heading for #${anchor}`);
});

test("README quickstart stays concise and routes to technical guides", async () => {
  const source = await readFile(readme, "utf8");
  assert.ok(source.replace(/\r?\n$/, "").split(/\r?\n/).length <= 300);
  assert.ok(Buffer.byteLength(source) <= 16_000);
  for (const heading of ["How It Works", "Install", "Try Your First Change", "Choose a Skill / Bundle", "Security", "Learn More"]) {
    assert.ok(source.includes("## " + heading + "\n"), heading);
  }
  for (const file of [environment, installation, orchestration]) {
    assert.ok(source.includes("](docs/" + path.basename(file.pathname) + ")"));
  }
  const catalog = JSON.parse(await readFile(new URL("../.claude-plugin/marketplace.json", import.meta.url)));
  const pins = await readFile(environment, "utf8");
  const testing = catalog.plugins.find(plugin => plugin.name === "intent-driven-testing");
  assert.ok(pins.includes("`intent-driven-testing` " + testing.version));
  const table = source.split("## Choose a Skill / Bundle")[1].split("\n## ")[0];
  for (const plugin of catalog.plugins) {
    for (const skill of plugin.skills) {
      assert.ok(table.split("\n").some(row => row.includes(plugin.name) &&
        row.includes("(" + skill.replace(/^\.\//, "") + "/SKILL.md)")), skill);
    }
  }
  assert.match(source, /openspec store setup/);
  assert.match(source, /--openspec-store/);
});

test("the README leads to the source map and project Pages site", async () => {
  const intro = await readFile(readme, "utf8");
  assert.ok(intro.includes("](docs-lab/README.md)"));
  assert.ok(intro.includes("](https://grewety.github.io/ai-coding-agent-skills/docs/)"));
});

test("local wiki onboarding links to the packaged protocol and preserves the private write boundary", async () => {
  const [gettingStarted, operations, skill, protocol] = await Promise.all([
    "../docs/getting-started.md", "../docs/delivery-operations.md",
    "../skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "../skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md",
  ].map((file) => readFile(new URL(file, import.meta.url), "utf8")));
  for (const source of [gettingStarted, operations, skill]) assert.match(source, /local-environment-onboarding\.md/);
  assert.match(protocol, /frontmatter verbatim/);
  assert.match(protocol, /approval[\s\S]*check-ignore[\s\S]*ls-files --stage[\s\S]*wiki-check\.mjs[\s\S]*--report/);
});

test("beginner and autonomous guides preserve the navigation and delivery contracts", async () => {
  const docs = new URL("../docs/", import.meta.url);
  const beginner = new URL("getting-started.md", docs);
  const autonomous = new URL("autonomous-workflow-guide.md", docs);
  const [start, train, index] = await Promise.all([
    readFile(beginner, "utf8"), readFile(autonomous, "utf8"), readFile(readme, "utf8"),
  ]);
  const activeGuides = index.split("## Learn More")[1].split("\n## ")[0];
  assert.match(activeGuides, /\]\(docs\/autonomous-workflow-guide\.md\)/);
  assert.match(start.split("## What goes where")[0], /\]\(autonomous-workflow-guide\.md\)/);
  assert.match(train, /\]\(getting-started\.md\)/);

  for (const [source, required] of [
    [start, [
      "## Stage 1: One repository", "## Stage 2: Delivery wiki", "## Stage 3: Optional review",
      "Product repository", "Operational Delivery Wiki", "Local host state", "Independent Reviewer",
      "core.longpaths",
    ]],
    [await guide("docs-lab/start/installation.md"), ["install.sh", "install.ps1"]],
    [await guide("docs-lab/start/quickstart.md"), ["npx @grewety/delivery-wiki init", "project-add"]],
    [await guide("docs-lab/multi-repo/delivery-wiki-and-skills.md"), ["scripts/wiki.mjs doctor", "scripts/wiki.mjs reconcile"]],
    [await guide("docs-lab/guides/planning-and-delivery.md"), ["Freeze the plan", "Merge and archive"]],
    [train, [
      "briefs/next/", "overlap-check", "wave-plan", "check:candidate", "Refinery", "wave-recap", "0% carried context",
      "orchestration worker-start", "phase-brief.md", "500 characters", "worker_done",
      "orchestration reply", "orchestration worker-stop", "tui-idle",
      "set-pane-title", "prior_supervisor_handle", "Orca AutomationService",
      "herdr agent get", "herdr agent wait", "180–360 second fallback", "hc.exe server status",
      "hc.exe wait", "codex --no-daemon", "NTFS ACL", "OPENSPEC_DELIVERY_CACHE_ROOT",
      "after_create", "before_run", "after_run", "before_remove", "Worktrunk",
      "wave-train.pause", "portfolio-digest", "briefs/later/", "trusted_approvers", "wave:approved", "/wave-approve",
    ]],
  ]) {
    for (const phrase of required) assert.ok(source.includes(phrase), `missing guide coverage: ${phrase}`);
  }

  await checkLocalLinks(beginner, start);
  await checkLocalLinks(autonomous, train);
});

test("review and archive docs use the packaged entrypoints", async () => {
  const [delivery, reviewer, integration] = await Promise.all([
    "../skills/software-development/openspec-delivery/SKILL.md",
    "../skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
    "../skills/software-development/openspec-delivery/references/integration.md",
  ].map((file) => readFile(new URL(file, import.meta.url), "utf8")));
  const command = /node "\$worktree_review_cli" --repo WORKTREE --base BASE_SHA --head HEAD_SHA --implementer-family openai --client claude --model claude-opus-5-5 --prompt-file PROMPT/;
  for (const skill of [delivery, reviewer]) assert.match(skill, command);
  assert.match(delivery, /archive-change --input ARCHIVE_INPUT/);
  const archive = integration.split("## Single-change archive")[1];
  assert.match(archive, /--skip-specs/);
  assert.match(archive, /openspec validate --all --strict/);
  assert.match(archive, /npm run validate:openspec -- --require-issue/);
});

test("wave publication guidance converges locally and serializes protected writes", async () => {
  const integration = await readFile(new URL(
    "../skills/software-development/openspec-delivery/references/integration.md", import.meta.url), "utf8");
  const supervisor = await readFile(new URL(
    "../skills/delivery-operations/release-train-supervisor/references/wave-train.md", import.meta.url), "utf8");
  const checklist = integration.split("### Review before push\n")[1]?.split("\n## ")[0]?.replace(/\s+/g, " ");
  assert.ok(checklist, "the push-suppression checklist is discoverable");
  assert.match(checklist, /Before the first `git push` or `gh pr create`.*local gates.*independent read-only review.*exact SHA/);
  assert.match(checklist, /Repeat the required exact-head gates and independent review.*rebase/);
  assert.match(checklist, /hold cosmetic .*runtime verification signal.*acceptance/);
  assert.match(checklist, /hosted-only measurement requires a separate bounded grant.*exact experiment head, events, spend and deadline/);

  const ordering = supervisor.split("## Ordered publication and batched closure\n")[1]?.split("\n## ")[0]?.replace(/\s+/g, " ");
  assert.ok(ordering, "the Supervisor procedure is discoverable");
  assert.match(ordering, /predecessor's protected merge and rebase its unpublished candidate onto verified `origin\/main`/);
  assert.match(ordering, /Union-merge only approved `parallel_companions`.*literal pins.*Gate and independently review the exact rebased SHA before push/);
  assert.match(ordering, /published PR becomes behind or a publication is ambiguous.*reconcile.*before any retry/);
});

test("wave closure keeps exact-head evidence and puts issue writes after verified readback", async () => {
  const integration = await readFile(new URL(
    "../skills/software-development/openspec-delivery/references/integration.md", import.meta.url), "utf8");
  const route = integration.split("## Supervisor-coordinated wave closure\n")[1]?.split("\n## ")[0]?.replace(/\s+/g, " ");
  assert.ok(route, "the authorized batch route is documented");
  assert.match(route, /a wave of at least two members.*single change uses the existing two-PR finish route/);
  assert.match(route, /separate bounded closure grant.*Stop on missing, stale or out-of-scope evidence/);
  assert.match(route, /`openspec archive <id> --yes`.*warning from 45,000 bytes and failure above 100,000 bytes.*one independently pinned factual integration receipt per member/);
  assert.match(route, /strictly `openspec\/\*\*`.*`openspec validate --all --strict`.*`npm run validate:openspec -- --require-issue`.*`npm test`.*`npm run build`/);
  assert.match(route, /fresh independent read-only Direct-CLI worktree review of the exact closure SHA.*covering every member.*partial review.*stops publication/);
  assert.match(route, /factual `Refs #<issue>`.*Keep closing keywords out.*protected `verify`.*Aikido/);
  assert.match(route, /default-branch merge.*promoted specs, archive and receipt before any issue write.*`gh issue close`.*read back its closed disposition/);
  assert.doesNotMatch(route, /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#/i);
});

test("Windows Core documentation keeps implementer qualification independent of Supervisor transport", async () => {
  const runtime = await readFile(new URL("../docs/worker-runtime.md", import.meta.url), "utf8");
  const operations = await readFile(new URL("../docs/delivery-operations.md", import.meta.url), "utf8");
  assert.match(runtime, /## Windows Core implementer/);
  assert.match(runtime, /windowsCoreSha256/);
  assert.match(runtime, /Windows Job\s+Object/);
  assert.match(operations, /worker-runtime\.md#windows-core-implementer/);
});

function withoutLocalInstaller(source) {
  return source.replace(/### Copy every local package to global agent profiles\n[\s\S]*?(?=### GitHub fallback)/, "");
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
  assert.match(await readFile(installation, "utf8"), /Advanced: native directory installation/);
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
  const protocol = await readFile(new URL("skills/software-development/openspec-delivery/references/operator-recovery.md", root), "utf8");
  const runbook = await readFile(new URL("docs/openspec-operator-runbook.md", root), "utf8");
  assert.match(runbook, /assess-control[\s\S]*before inspection[\s\S]*ordinary `assess`[\s\S]*actual\.packets === 0/);
  assert.match(protocol, /initial dispatch[\s\S]*without a `cycles` grant[\s\S]*first implementation candidate[\s\S]*every writer/);
  const delivery = await version("skills/software-development/openspec-delivery/SKILL.md");
  for (const guide of ["claude-installation", "openspec-installation"]) {
    const source = await readFile(new URL(`docs/${guide}.md`, root), "utf8");
    for (const helper of ["skill-specialization", "merge-risk"]) assert.ok(source.includes(`scripts/${helper}.mjs`), guide);
  }
  const next = await version("skills/software-development/openspec-next/SKILL.md");
  const core = await version("skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md");
  const plugin = (name) => marketplace.plugins.find((p) => p.name === name).version;
  const escaped = (v) => v.replaceAll(".", "\\.");
  for (const relative of ["README.md", "docs/worker-runtime.md"]) {
    const source = await readFile(new URL(relative, root), "utf8");
    assert.match(source, new RegExp(`delivery ${escaped(delivery)}\\b`, "i"), relative);
    assert.ok(source.includes(`\`openspec-development\` ${plugin("openspec-development")}`), relative);
  }
  for (const [relative, label] of [
    ["docs/claude-reviewer.md", "core skill"],
    ["docs/worker-runtime.md", "orchestration"],
  ]) {
    const source = await readFile(new URL(relative, root), "utf8");
    assert.match(source, new RegExp(`${label} ${escaped(core)}\\b`), relative);
    assert.ok(source.includes(`\`autonomous-orchestration\` ${plugin("autonomous-orchestration")}`), relative);
  }
  for (const relative of ["docs/environment-preparation.md", "docs/claude-installation.md", "docs/openspec-installation.md", "docs/openspec-workflow.md"]) {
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
    ["docs/environment-preparation.md", /exact Direct-CLI reviewer binding/],
    ["docs/openspec-installation.md", /exact Direct-CLI reviewer binding/],
    ["docs/openspec-workflow.md", /Qualification, setup and operator recovery\]\(worker-runtime\.md\)/],
    ["docs/claude-installation.md", /exact Direct-CLI reviewer binding/],
    ["docs/claude-reviewer.md", /native operating systems/],
  ]) {
    const source = await readFile(new URL(file, root), "utf8");
    assert.ok(source.includes("(worker-runtime.md)"), file);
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
  const launchGuide = await readFile(orchestration, "utf8");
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
      assert.ok(launchGuide.includes(`\`${example}\``), `Launch guide omits ${example}`);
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
  // Check the working copy too. Committed companion discovery cannot catch displaced markers before commit.
  const { integratedContractPolicy } = await import("../skills/software-development/openspec-delivery/scripts/delivery-control.mjs");
  const policy = integratedContractPolicy(contract, true);
  assert.equal(policy.directReviewer, true);
  assert.equal(policy.proofLevel, "receipt-only");
  assert.equal(policy.goalFirstOptIn, true);
  assert.equal(policy.proposeToFinishReady, true);
  assert.equal(policy.intentAdr, true);
  assert.equal(contract.match(/^<!-- openspec-delivery-mode: goal-first -->$/gm)?.length, 1);
  assert.match(contract, /verified integrated plan parent contains this contract/);
  assert.match(contract, /Existing frozen approvals and authority stay bound to their integrated parent/);
  assert.match(contract, /^<!-- openspec-proposal: propose-to-finish-ready -->$/m);
  assert.match(contract, /^<!-- openspec-low-touch: \{"maxReviews":12,"budget":\{"schemaVersion":2,"mode":"tokens","maxInvocationTokens":1000000,"maxRunTokens":10000000,"maxChangeTokens":20000000,"maxPackets":20,"maxRounds":4\},"publicZeroCost":true\} -->$/m);
});

test("all launch examples carry the same bounded operator authorization", async () => {
  const files = [orchestration,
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
    [reviewer + "references/worker-handoff.md", [candidate, approach]],
    ["docs/openspec-operator-runbook.md", [candidate, approach]], ["docs/claude-reviewer.md", [candidate, approach]],
  ]) {
    const source = await readFile(new URL(file, root), "utf8");
    const commands = [...source.matchAll(/^node (?:review-candidate\.mjs|"\$review_cli") (--mode .+)$/gm)].map(([, args]) => args);
    assert.deepEqual(commands, modes, file);
    assert.match(source, /Codex\s+Auto-review/, file);
  }
});

test("normal installer loop documents all generic software-development skills", async () => {
  const source = await readFile(installation, "utf8");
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
  const paths = ["README.md", "docs/environment-preparation.md", "docs/claude-installation.md", "docs/openspec-installation.md", "docs/openspec-workflow.md", "docs/delivery-operations.md"];
  const marketplace = JSON.parse(await readFile(new URL(".claude-plugin/marketplace.json", root), "utf8"));
  const bundleVersion = marketplace.plugins.find(({ name }) => name === "delivery-operations").version;
  const wikiSkill = await readFile(new URL("skills/delivery-operations/wiki-delivery-sync/SKILL.md", root), "utf8");
  assert.match(wikiSkill, /^### Plan a Driver wave$/m);
  assert.ok(wikiSkill.includes("(references/brief-custody.md)"));
  assert.ok(wikiSkill.includes("(references/wave-friction.md#select-a-driver-wave)"));
  const custody = await wiki("references/brief-custody.md");
  for (const term of ["brief-review-hash", "brief-review-record", "brief-claim watch", "--expected-head", "--expected-upstream", "--expected-sha"]) {
    assert.ok(custody.includes(term), term);
  }
  assert.match(await wiki("references/wave-friction.md"), /^## Select a Driver wave$/m);
  const wikiVersion = wikiSkill.match(/^version: ([\d.]+)$/m)[1];
  const openspecInstall = await readFile(new URL("../docs/openspec-installation.md", import.meta.url), "utf8");
  const rootReadme = await readFile(new URL("../README.md", import.meta.url), "utf8");
  assert.match(rootReadme, /\[bootstrap runbook\]\(skills\/delivery-operations\/wiki-delivery-sync\/references\/bootstrap-and-migration\.md\)/);
  const supervisorSkill = await readFile(new URL("skills/delivery-operations/release-train-supervisor/SKILL.md", root), "utf8");
  const supervisorVersion = supervisorSkill.match(/^version: ([\d.]+)$/m)[1];
  const versionPattern = (version) => version.replaceAll(".", "\\.");
  assert.match(openspecInstall, new RegExp(`wiki sync and the npm CLI use version ${versionPattern(wikiVersion)}`));
  for (const file of paths) {
    const source = await readFile(new URL(file, root), "utf8");
    if (file !== "docs/openspec-installation.md") {
      const bundleEntry = file === "docs/delivery-operations.md" ? "bundle is" :
        "(?:`delivery-operations`\\s+(?:bundle\\s+)?is|delivery-operations`\\s+bundle is)";
      assert.match(source, new RegExp(`${bundleEntry}\\s+${versionPattern(bundleVersion)}(?=[,\\s])`), file);
      assert.match(source, new RegExp(`wiki sync\\s+is\\s+${versionPattern(wikiVersion)}(?=[,\\s]|\\.(?:\\s|$))`), file);
      assert.match(source, new RegExp(`Supervisor\\s+is\\s+${versionPattern(supervisorVersion)}(?=[,\\s]|\\.(?:\\s|$))`), file);
    }
    let operations = source;
    if (file === "docs/openspec-installation.md") {
      assert.ok(source.includes("[optional operations packages](openspec-workflow.md#optional-operations-packages)"));
      assert.ok(source.includes("scripts/policy-context.mjs"));
      const workflow = await readFile(new URL("docs/openspec-workflow.md", root), "utf8");
      operations = workflow.split("## Optional operations packages\n")[1]?.split("\n## ")[0];
      assert.match(operations, /delivery-operations\.md#bootstrap-a-new-delivery-wiki/);
    }
    for (const item of ["delivery-operations", "release-train-supervisor", "wiki-delivery-sync"]) {
      assert.ok(operations.includes(item), `${file} must identify ${item} in its operations guidance`);
    }
  }
  const guide = await readFile(new URL("docs/delivery-operations.md", root), "utf8");
  assert.match(guide, /^For shared projects, `brief-new` requires a roster owner and admits only Later, Parked or Contributed\./m);
  assert.match(guide, /^   Create a brief only in Later, Parked or Contributed\./m);
  assert.match(guide, /^   Promotion to Now or Next enforces configured project review gates and intake admission checks\./m);
  assert.match(guide, /^On `brief-new`, the manual origin, reference and evidence options apply only to Later or Parked\.$/m);
  assert.match(guide, /^You cannot combine them with Contributed or any outbound submission field\s+\(`--upstream-pr`, `--contributed-date` or `--contributed-commit`\)\./m);
  assert.match(wikiSkill, /^4\. Create a new brief in Later, Parked or Contributed as `briefs\/<lane>\/<change_id>\.md`/m);
  const waveTrain = await readFile(new URL("skills/delivery-operations/release-train-supervisor/references/wave-train.md", root), "utf8");
  const selfImprovement = await readFile(new URL("skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md", root), "utf8");
  for (const phrase of ["Guardrail Fitness Audit", "not_applicable", "unavailable", "hold_for_evidence",
    "split_by_domain", "propose_cap_revision", "skill-files", "script-bytes", "spec-bytes",
    "README lines", "Claude description characters", "mixed", "external adopter"]) {
    assert.ok(selfImprovement.includes(phrase), phrase);
  }
  assert.match(selfImprovement, /hold_for_evidence` >\s*`split_by_domain` >\s*`propose_cap_revision` >\s*`monitor` >\s*`no_action`/);
  assert.match(selfImprovement, /^   \| Empty near-miss band: README lines.*15,200 bytes.*16,000-byte and 300-line bounds/m);
  assert.doesNotMatch(selfImprovement, /reviewer(?:Skill|Distribution).*Chars/i);
  assert.match(selfImprovement, /\n\n6\. \*\*Unnecessary Human Interruptions\*\*/);
  const audit = selfImprovement.split("5. **Headroom & Cap Pressure**")[1].split("\n6. **")[0];
  for (const line of audit.split("\n").slice(1).filter(Boolean)) assert.match(line, /^   \S/);
  assert.match(audit, /For `no_action`.*`ok: true`[\s\S]*`status: "passed"`/);
  assert.match(audit, /901-line advisory[\s\S]*151-file package[\s\S]*`split_by_domain`[\s\S]*`hold_for_evidence`/);
  const friction = await wiki("references/wave-friction.md");
  assert.match(friction, /final integrated candidate once[\s\S]*last integrated wave member's `change_id`[\s\S]*earlier unarchived members[\s\S]*`archive_projection`/);
  assert.match(waveTrain, /all five\s+candidate headroom kinds/);
  assert.match(guide.replace(/\s+/g, " "), /unique verified live Supervisor\. Only if no Supervisor qualifies.*single live Driver explicitly covered by the notification grant/);
  const held = ["upstream_feedback_relay", "intake", "notification"]
    .map(field => `${field}: held (missing private binding)`);
  assert.ok(supervisorSkill.replaceAll("\r\n", "\n").includes(["continuous: on", "auto_recap: on", ...held].join("\n")));
  for (const source of [guide, waveTrain, supervisorSkill]) {
    const text = source.replace(/\s+/g, " ");
    assert.match(text, /startup and (?:at )?clean halt.*continuous: (?:on|off).*auto_recap: on.*upstream_feedback_relay: held/i);
    assert.ok(text.includes("wave-train.md#wave-closeout-gate") || source === waveTrain);
    assert.doesNotMatch(text, /Relay is off by default|optional upstream framework feedback/i);
  }
  for (const source of [guide, waveTrain]) {
    assert.ok(source.includes("Scan `inbox/` first, then `feedback/`"));
    assert.ok(source.includes("`intake/<project>/<change_id>.json`"));
    assert.match(source, /dirty-or-unverified-wiki-checkout/);
    assert.match(source, /linked vault\s+worktree/);
    assert.match(source, /pending-governance/);
  }

  const tutorial = await readFile(new URL("docs-lab/multi-repo/zero-footprint-fork-contributions.md", root), "utf8");
  for (const term of ["--merge-authority external", "--upstream-repository", "git fetch upstream",
    "gh pr create", "briefs/contributed/", "--lane now", "--lane parked", "brief-ship", "squash", "rebase"]) {
    assert.ok(tutorial.includes(term), term);
  }
  assert.match(guide, /release-train-supervisor\/references\/driver-safeguards\.md/);
  assert.match(guide, /release-train-supervisor\/references\/self-improvement-loop\.md/);
  const reference = "skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md";
  assert.match(supervisorSkill, /\]\(references\/cli-efficiency\.md\)/);
  assert.match(supervisorSkill, /\]\(references\/contribution-analyst\.md\)/);
  for (const file of ["README.md", "docs/delivery-operations.md", "docs/claude-installation.md",
    "docs/openspec-workflow.md", "docs/openspec-operator-runbook.md", "docs/claude-reviewer.md"]) {
    const source = await readFile(new URL(file, root), "utf8");
    const target = file.startsWith("docs/") ? `../${reference}` : reference;
    assert.ok(source.includes(`](${target})`), file);
    if (["README.md", "docs/delivery-operations.md", "docs/claude-installation.md", "docs/openspec-workflow.md"].includes(file)) {
      assert.match(source, /1\.73\.1/);
      if (file === "docs/delivery-operations.md") {
        assert.match(source, /default-uninitialized/);
        assert.match(source, /0700\s+directories and 0600 files/);
      }
      assert.match(source, /Supervisor is 1\.40\.1/);
    }
  }
  for (const check of [/one-shot/, /same turn/, /separate authority/, /gitignored and untracked/,
    /Node 22\+/, /naming helper/, /receipt SHA-256/, /preserve newer notes/i, /Live adoption/,
    /180–360 second fallback/, /Reconcile\s+live Git and GitHub/, /wiki-check --strict/,
    /briefs\/shipped\/YYYY-MM\//]) {
    assert.match(guide, check);
  }
  assert.doesNotMatch(guide, /\b(?:STATE|SHIPPED|corrections)\.md\b/);
  for (const title of ["Bootstrap a New Delivery Wiki", "Upgrade an Existing Delivery Wiki"]) {
    const prompt = guide.split(`## ${title}\n\n`)[1]?.split("\n\n")[0];
    assert.match(prompt, /Displaying this prompt grants no write authority/);
    assert.match(prompt, /preview/i);
    assert.match(prompt, /vault authorization|obtain vault\n> authorization/);
    assert.match(prompt, /separate authorization|obtain authorization for each affected repository/);
  }
  const runbook = await readFile(new URL("skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md", root), "utf8");
  assert.match(wikiSkill, /\]\(references\/bootstrap-and-migration\.md\)/);
  for (const command of ["init --root", "project-add --root", "--confirm-establishment", "--acknowledge-customizations", "doctor --root", "wiki-check.mjs"]) {
    assert.ok(runbook.includes(command), command);
  }
  assert.match(runbook, /git -C "\$VAULT_ROOT" config --local core\.hooksPath \.githooks\n +git -C "\$VAULT_ROOT" config --local --get core\.hooksPath/);
  const claude = await readFile(new URL("docs/claude-installation.md", root), "utf8");
  for (const zip of ["delivery-operations.plugin.zip", "release-train-supervisor.zip", "wiki-delivery-sync.zip"]) {
    assert.ok(claude.includes(zip), zip);
  }
});

test("OpenSpec installation and orchestration use the explicitly selected workflow", async () => {
  const source = await readFile(installation, "utf8");
  assert.equal(source.includes("hermes -p hermes-dev skills install \"well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/openspec-delivery\" --category software-development"), true, "document the independent OpenSpec Hermes install route");
  const marketplace = JSON.parse(await readFile(new URL("../.claude-plugin/marketplace.json", import.meta.url), "utf8"));
  const orchestration = marketplace.plugins.find(({ name }) => name === "autonomous-orchestration");
  for (const workflow of ["openspec-development"]) assert.equal(orchestration.description.includes(workflow), true, workflow);
  assert.equal(orchestration.description.includes("requires the general skills"), false);
  const guide = await readFile(new URL("../docs/claude-installation.md", import.meta.url), "utf8");
  assert.equal(/general-skill prerequisites/.test(guide), false, "role prerequisites must follow workflow selection");
});

test("local installation docs distinguish source, migration, profile scope, and scanning", async () => {
  const source = await readFile(installation, "utf8");
  const section = source.split("### Copy every local package to global agent profiles\n")[1]?.split("### GitHub fallback")[0];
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
  assert.match(section, /detects Codex from `~\/\.codex` alone/);
  assert.match(section, /1\.5\.20[\s\S]*unverified version uses `~\/\.gemini\/config\/skills`/);
  assert.match(section, /Grok reuses each planned portable Claude Code copy/);
  assert.match(section, /metadata\.local-install-client/);
  assert.match(section, /stale off-route[\s\S]*preserves off-route copies/);
  assert.match(section, /physical install and update[\s\S]*duplicate discovery warnings/);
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
  const source = await readFile(installation, "utf8");
  const tools = await guide("docs-lab/reference/supported-tools.md");
  assert.match(source, /## Discovery on skill directories/);
  assert.match(tools, /npx skills add grewety\/ai-coding-agent-skills --list/);
  assert.match(tools, /--skill openspec-delivery --agent claude-code/);
  assert.match(tools, /anonymous installation telemetry/);
  assert.match(tools, /DISABLE_TELEMETRY=1/);
  assert.match(source, /https:\/\/skillsllm\.com\/submit/);
  assert.match(source, /GitHub OAuth/);
  assert.match(source, /FAQ.*root.*SKILL\.md/is);
  assert.match(source, /dummy root skill/);
  assert.match(tools, /https:\/\/skills\.sh\/docs\/faq/);
});

test("autonomous goal documentation distinguishes orchestration from polling", async () => {
  const source = await readFile(orchestration, "utf8");
  assert.match(source, /### Run the autonomous implementation-review goal/);
  assert.match(source, /\/goal draft \/openspec-delivery <name>/);
  assert.match(source, /finish <name>`\s*verb separately authorizes the protected PR/);
  assert.match(source, /qualified terminal adapter/);
  assert.match(source, /resolveLegacyRouteRequest/);
  assert.match(source, /retired-route/);
  assert.match(source, /operator sends `\/goal pause`/i);
  assert.match(source, /openspec-workflow\.md/);
  assert.doesNotMatch(source, /phased-plan-/);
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
  for (const relative of ["README.md", "docs/environment-preparation.md", "docs/package-installation.md", "docs/standalone-orchestration.md", "AGENTS.md", "docs/openspec-workflow.md", "docs/claude-installation.md", "openspec/config.yaml", "scripts/AGENTS.md", "skills/AGENTS.md", "skills/software-development/AGENTS.md", "skills/autonomous-ai-agents/AGENTS.md", "skills/software-development/git-commit-message/references/openspec.md", "skills/software-development/capability-wireframes/references/openspec.md", "skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md"]) {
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
  for (const relative of ["docs/openspec-workflow.md", "skills/software-development/AGENTS.md", "skills/software-development/openspec-delivery/SKILL.md", "skills/software-development/openspec-delivery/references/operator-workflow.md", "skills/software-development/openspec-delivery/references/guard.md"]) {
    const source = await readFile(new URL(relative, root), "utf8");
    assert.doesNotMatch(source, /Do not generate a ULID\.|Do not add a ULID\./, relative);
  }
});

test("operator configuration documentation covers every advertised client and exercises documented configuration examples with synthetic state", async () => {
  const root = new URL("../", import.meta.url);
  const { CANDIDATE_RECORDS, resolveRoleConfiguration, preparePromptTransport } = await import(new URL("skills/autonomous-ai-agents/autonomous-implementation-review/scripts/terminal-adapters.mjs", root));
  const terminalGuide = await readFile(new URL("skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md", root), "utf8");
  const [adaptersDoc, runtimeDoc] = terminalGuide.split("\n# Packaged implementer command\n");
  assert.ok(runtimeDoc, "terminal-adapters.md must include the exclusive implementer contract");
  const launchGuide = await readFile(orchestration, "utf8");

  for (const [client, record] of Object.entries(CANDIDATE_RECORDS)) {
    assert.ok(adaptersDoc.includes(`\`${client}\``), `terminal-adapters.md must list candidate ${client}`);
    assert.ok(launchGuide.includes(`\`${client}\``), `Launch guide must list candidate ${client}`);
    if (record.supported) {
      assert.ok(adaptersDoc.includes(`\`${record.versionRange}\``), `terminal-adapters.md must document versionRange for ${client}`);
      assert.ok(launchGuide.includes(record.versionRange), `Launch guide must document versionRange for ${client}`);
    } else {
      assert.match(adaptersDoc, new RegExp(`\\\`${client}\\\`\\s*\\|\\s*\\\`unsupported\\\`\\s*\\(\\\`supported: false\\\`\\)`));
    }
  }

  const syntheticRoot = process.platform === "win32" ? "C:\\synthetic" : "/synthetic";
  const workspace = path.join(syntheticRoot, "workspace");
  const capture = path.join(syntheticRoot, "capture");
  const codexTransport = preparePromptTransport({
    client: "codex",
    version: "0.169.0",
    role: "reviewer",
    session: "codex-rev-1",
    workspace,
    prompt: "# Synthetic prompt\n",
    captureDir: capture,
  });
  assert.deepEqual(codexTransport.argv, ["exec", "-", "-C", workspace, "-s", "read-only", "--json", "-o", path.join(capture, "last-message.txt")]);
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
  const adapterSection = launchGuide.split("#### Configure and verify qualified terminal adapters\n")[1]?.split("\n#### ")[0] ?? "";
  assert.ok(adapterSection.length > 0, "Launch guide must contain Configure and verify qualified terminal adapters section");
  assert.match(adapterSection, /throw in `readHandoff` \(not admitted; preserving the `0700` attempt directory and any sealed `0400` files inside it as evidence\)/);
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
    assert.doesNotMatch(adapterSection, forbiddenPattern);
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
    assert.match(readme, new RegExp(`docs/${guide}\\.md`));
  }
  for (const pattern of [/flowchart TB/, /sequenceDiagram/, /approve and run/, /fresh-session/, /openers\.codex\.args/,
    /Role 1/, /Role 2/, /Role 3/, /intent-driven/, /instructions apply/]) assert.match(tutorial, pattern);
  for (const pattern of [/"maxReviews":10/, /"maxTotalUsd":25/, /"planning","execution","finish"/, /explicit/,
    /configurationSha256/, /Deep Review/, /Local Scanner/, /"standingTriggers":/, /"costUsd": 0/]) {
    assert.match(configuration, pattern);
  }
  assert.match(integration, /plain issue link so the issue stays open until finish closes/);
});

const skills = new URL("../skills/delivery-operations/", import.meta.url);
const loadWiki = (script) => import(new URL(`wiki-delivery-sync/scripts/${script}.mjs`, skills));
const supervisor = (file) => readFile(new URL("release-train-supervisor/" + file, skills), "utf8");

test("handover reference queries match the packaged contracts", async () => {
  const guide = await supervisor("references/handover.md");
  const file = new URL("release-train-supervisor/scripts/handover-write.mjs", skills);
  const { handoverSchemas, validStructure } = await import(file);
  const commands = [...guide.matchAll(/^node "\$handover_cli" ((?:--schema|--template|describe).*)$/gm)];
  assert.equal(commands.length, 5);
  for (const [, command] of commands) {
    const args = command.split(" ");
    const value = JSON.parse(execFixtureSync(process.execPath, [fileURLToPath(file), ...args]));
    if (args[0] === "--template") assert.ok(validStructure(args[1], value));
    else assert.deepEqual(value, args[0] === "--schema" ? handoverSchemas() : handoverSchemas()[args[2]]);
  }
});
const wiki = (file) => readFile(new URL("wiki-delivery-sync/" + file, skills), "utf8");
const exampleId = "pin-note-01arz3ndektsv4rrffq69g5fav";
const run = (program, args, options = {}) =>
  execFixtureSync(program, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...options }).trim();
function fixtureShell() {
  if (process.platform !== "win32") return "sh";
  const gitExecPath = run("git", ["--exec-path"]);
  const gitShell = path.resolve(gitExecPath, "../../..", "usr", "bin", "sh.exe");
  return existsSync(gitShell) ? gitShell : "sh";
}
let cachedFixtureShell;
const shell = (code, bindings) =>
  run(cachedFixtureShell ??= fixtureShell(), ["-eu", "-c", code], { env: { ...process.env, ...bindings } });
const privateNote = "_meta/local.md";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

const wikiCli = fileURLToPath(new URL("wiki-delivery-sync/scripts/wiki.mjs", skills));

function initializeVault(initVault, root) {
  const { previewId } = initVault(root, { dryRun: true });
  return initVault(root, { confirm: true, previewId });
}

test("baseline canonicalization uses exact UTF-8 bytes and code point order", async () => {
  const { canonicalBaseline } = await loadWiki("scaffold");
  const a = { path: "a.txt", sha256: digest(Buffer.from("alpha\n")) };
  const z = { path: "z.txt", sha256: digest(Buffer.from("zeta\n")) };
  const expected = {
    manifest: [a, z],
    baseline_revision: "8cb41043e24a3c74a0ed7e06e2fdb6af954132fcf5a7770bf7205227f8faa3d5",
  };
  assert.deepEqual(canonicalBaseline([z, a]), expected);
  assert.deepEqual(canonicalBaseline([a, z]), expected);
  assert.deepEqual(canonicalBaseline([{ ...z, path: "\u{10000}" }, { ...z, path: "\uE000" }])
    .manifest.map((entry) => entry.path), ["\uE000", "\u{10000}"]);
  for (const unsafe of ["/tmp/a", "C:/a", "../a", "foo\\bar", "a\0b", "a\nb", "\uD800"]) {
    assert.throws(() => canonicalBaseline([{ ...a, path: unsafe }]), /Invalid/);
  }
  assert.throws(() => canonicalBaseline([a, a]), /duplicate/);
});

test("CLI initializes portable provenance and doctor reports offline drift", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { wikiChildEnv } = await import("./delivery-operations-fixture.mjs");
  const env = wikiChildEnv(await scratch(t));
  const cli = (...args) => spawnSync(process.execPath, [wikiCli, ...args, "--root", root], { encoding: "utf8", env });
  const recordPath = "_meta/baseline/1.json";
  const preview = cli("init", "--dry-run");
  assert.equal(preview.status, 0, preview.stderr);
  const previewed = JSON.parse(preview.stdout);
  assert.match(previewed.previewId, /^[a-f0-9]{64}$/);
  assert.ok(previewed.changes.some((entry) => entry.path === recordPath));
  assert.ok(!await exists(path.join(root, recordPath)));
  assert.equal(cli("init").status, 1);
  const unconfirmed = cli("init", "--preview-id", previewed.previewId);
  assert.equal(unconfirmed.status, 1);
  assert.match(unconfirmed.stderr, /confirm/);
  assert.ok(!await exists(path.join(root, "README.md")));
  assert.ok(!await exists(path.join(root, recordPath)));
  assert.equal(cli("init", "--confirm").status, 1);
  gitIn(root, "config", "--local", "core.hooksPath", ".githooks");
  const stale = cli("init", "--confirm", "--preview-id", previewed.previewId);
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /changed after init preview/);
  assert.ok(!await exists(path.join(root, "README.md")));
  const { previewId } = JSON.parse(cli("init", "--dry-run").stdout);
  assert.notEqual(previewId, previewed.previewId);
  const init = cli("init", "--confirm", "--preview-id", previewId);
  assert.equal(init.status, 0, init.stderr);
  assert.match(init.stdout, /Configuration Overview Report[\s\S]*env-probe --report/);
  assert.match(cli("env-probe", "--help").stdout, /optional Orca and Herdr workspace[\s\S]*Worktrunk and herdr-worktrunk discovery/);
  const raw = await read(root, recordPath);
  const record = JSON.parse(raw);
  assert.equal(record.event, "init");
  const skill = await readFile(new URL("wiki-delivery-sync/SKILL.md", skills), "utf8");
  assert.equal(record.skill_version, skill.match(/^version: (.+)$/m)[1]);
  assert.equal(new Date(record.recorded_at).toISOString(), record.recorded_at);
  const starterInventory = [
    ".gitignore", "README.md", "index.md", "hot.md", "log.md", "GLOSSARY.md", "AGENTS.md", "_meta/voice.md",
    "decisions/index.md", "concepts/delivery.md", "runbooks/agent-dispatch-contract.md",
    "runbooks/supervisor-dispatch.md", "runbooks/pitfalls.md", "runbooks/index.md", "runbooks/adapters/README.md", "projects/wiki/PROJECT.md",
    "projects/wiki/TRAIN.md", "docs/getting-started.md", ".githooks/pre-commit", "assets/pre-commit", "logs/.gitkeep",
    ...["now", "next", "later", "parked", "contributed", "shipped"].map((lane) => `projects/wiki/briefs/${lane}/.gitkeep`),
    ...["bootstrap", "lib", "local-config", "record-io", "scaffold", "scaffold-paths", "session-rotation", "session-rotation-adapters", "wiki", "wiki-briefs", "wiki-check", "wiki-claims", "wiki-context", "wiki-contribution-intake",
      "wiki-brief-grooming", "wiki-review-gates", "wiki-markdown", "wiki-check-hygiene", "wiki-contribution-verify", "wiki-env-probe-host",
      "wiki-env-probe", "wiki-fleet-status", "wiki-heartbeat", "wiki-help", "wiki-issue-intake", "wiki-oss-pr-lifecycle", "wiki-overlap", "wiki-pitfalls", "wiki-portfolio", "wiki-publication-evidence", "wiki-runtime", "wiki-skill-doctor", "wiki-train-control", "wiki-transition", "wiki-vault-lock", "wiki-bus", "wiki-wave",
      "wiki-wave-recap"].map((script) => `scripts/${script}.mjs`),
  ].sort();
  assert.equal(record.schemaVersion, 1);
  assert.deepEqual(record.manifest.map((entry) => entry.path), starterInventory);
  for (const entry of record.manifest) {
    assert.equal(entry.sha256, digest(await readFile(path.join(root, entry.path))), entry.path);
  }
  for (const secret of [root, "private-value", "_meta/local.md", "runtime-manifest.json"]) {
    assert.ok(!raw.includes(secret));
  }
  await write(root, "_meta/voice.md", "# Local voice\n\nprivate-value\n");
  const report = cli("doctor", "--json");
  assert.equal(report.status, 0, report.stderr);
  const { baseline, agyReadiness } = JSON.parse(report.stdout);
  assert.equal(agyReadiness.status, "ready");
  assert.deepEqual(baseline.recorded, record);
  assert.equal(baseline.installed.baseline_revision, record.baseline_revision);
  const voice = baseline.differences.find((entry) => entry.path === "_meta/voice.md");
  assert.equal(voice.ownership, "unmanaged");
  assert.equal(voice.vaultState, "differs from baseline");
  assert.equal(await read(root, recordPath), raw);
  assert.ok(!report.stdout.includes("private-value"));
});

test("init checks baseline trackability before preview and under the write lock", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault } = await loadWiki("scaffold");
  const exclude = path.join(root, ".git/info/exclude");
  const ignoreBaseline = () => appendFileSync(exclude, "\n/_meta/baseline/\n");
  const excludeBefore = await readFile(exclude);
  const preview = initVault(root, { dryRun: true });
  assert.throws(() => initVault(root, { previewId: preview.previewId }), /confirm/);
  ignoreBaseline();
  assert.throws(() => initVault(root, { dryRun: true }), /trackable/);
  await writeFile(exclude, excludeBefore);
  assert.throws(() => initVault(root, { confirm: true, previewId: preview.previewId }, {
    beforeCreate: ignoreBaseline,
  }), /trackable/);
  for (const name of [".gitignore", "README.md", "_meta/baseline"]) {
    assert.ok(!await exists(path.join(root, name)), name);
  }
  assert.equal(await read(root, ".git/wiki-scaffold-generation-1"), "released\n");
  await writeFile(exclude, excludeBefore);
  initializeVault(initVault, root);
});

test("legacy establishment requires an acknowledged and separately confirmed snapshot", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault, upgradeVault, inspectVaultBaseline } = await loadWiki("scaffold");
  initializeVault(initVault, root);
  const baselineDir = path.join(root, "_meta/baseline");
  const recordPath = "_meta/baseline/1.json";
  await rm(baselineDir, { recursive: true, maxRetries: 6, retryDelay: 50 });
  const ownershipPath = "scripts/runtime-manifest.json";
  const ownership = await read(root, ownershipPath);
  const custom = "# A customized README\n";
  await write(root, "README.md", custom);
  await rm(path.join(root, "_meta/voice.md"));
  const ordinary = upgradeVault(root, { dryRun: true });
  assert.equal(ordinary.baseline.status, "legacy");
  assert.match(ordinary.baseline.guidance, /Historical baseline is unknown/);
  assert.ok(!await exists(baselineDir));
  upgradeVault(root, { confirm: true, previewId: ordinary.previewId });
  assert.ok(!await exists(baselineDir));
  assert.throws(() => initVault(root, { confirm: true }), /separate baseline-establishment/);

  const establish = true;
  const preview = upgradeVault(root, { dryRun: true, establish });
  assert.notEqual(preview.previewId, ordinary.previewId);
  const differences = (readme) => [
    { path: "README.md", status: "differs", sha256: digest(readme) },
    { path: "_meta/voice.md", status: "missing" },
  ];
  assert.deepEqual(preview.customizations, differences(custom));
  assert.ok(!await exists(baselineDir));
  const options = { establish, previewId: preview.previewId };
  assert.throws(() => upgradeVault(root, { ...options, confirm: true }), /Confirm/);
  assert.throws(() => upgradeVault(root, { ...options, confirmEstablishment: true }), /Acknowledge/);
  assert.ok(!await exists(path.join(root, recordPath)));

  const accepted = { ...options, confirmEstablishment: true, acknowledgeCustomizations: true };
  const readme = path.join(root, "README.md");
  assert.throws(() => upgradeVault(root, accepted, {
    beforeCreate: () => appendFileSync(readme, "Edited after locking\n"),
  }), /changed after preview/);
  assert.ok(!await exists(baselineDir));
  await write(root, "README.md", custom);
  const runtime = await read(root, "scripts/lib.mjs");
  await write(root, "scripts/lib.mjs", "// Local runtime drift\n");
  const blocked = upgradeVault(root, { dryRun: true, establish });
  assert.equal(blocked.previewId, null);
  assert.match(blocked.conflicts.join(" "), /Locally modified runtime/);
  assert.throws(() => upgradeVault(root, accepted), /Locally modified runtime/);
  assert.ok(!await exists(path.join(root, recordPath)));
  assert.equal(await read(root, ownershipPath), ownership);

  await write(root, "scripts/lib.mjs", runtime);
  const reconciledReadme = custom + "\nRetain this note too.\n";
  await write(root, "README.md", reconciledReadme);
  assert.throws(() => upgradeVault(root, accepted), /changed after preview/);
  const fresh = upgradeVault(root, { dryRun: true, establish });
  assert.notEqual(fresh.previewId, preview.previewId);
  assert.deepEqual(fresh.customizations, differences(reconciledReadme));
  assert.ok(!await exists(baselineDir));
  const result = upgradeVault(root, { ...accepted, previewId: fresh.previewId });
  assert.equal(result.recorded.event, "established");
  assert.deepEqual(result.recorded.customizations, fresh.customizations);
  assert.deepEqual(JSON.parse(await read(root, recordPath)), result.recorded);
  assert.equal(await read(root, "README.md"), reconciledReadme);
  assert.equal(await read(root, ownershipPath), ownership);
  const states = () => Object.fromEntries(inspectVaultBaseline(root).differences.map((entry) => [entry.path, entry.vaultState]));
  assert.equal(states()["README.md"], "preserved difference");
  await write(root, "_meta/voice.md", "# Created after establishment\n");
  await write(root, "README.md", custom);
  const current = states();
  assert.equal(current["README.md"], "differs from baseline");
  assert.equal(current["_meta/voice.md"], "differs from baseline");
});

test("provenance rejects baseline bytes that conflict with Git or unmerged stages", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault, upgradeVault } = await loadWiki("scaffold");
  initializeVault(initVault, root);
  const recordPath = "_meta/baseline/1.json";
  const original = await read(root, recordPath);
  gitIn(root, "add", "--", recordPath);
  gitIn(root, "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "Save baseline");
  const changed = { ...JSON.parse(original), recorded_at: "2026-01-01T00:00:00.000Z" };
  await write(root, recordPath, JSON.stringify(changed, null, 2) + "\n");
  const expectConflict = (message) => {
    const preview = upgradeVault(root, { dryRun: true });
    assert.equal(preview.baseline.status, "invalid");
    assert.equal(preview.previewId, null);
    assert.match(preview.conflicts.join(" "), message);
  };
  expectConflict(/differs from Git/);
  gitIn(root, "add", "--", recordPath);
  expectConflict(/differs from Git/); // The index now matches the worktree, while HEAD differs.
  await write(root, recordPath, original);
  const oid = gitIn(root, "rev-parse", `HEAD:${recordPath}`);
  const stages = spawnSync("git", ["-C", root, "update-index", "--index-info"], {
    encoding: "utf8", input: `0 ${"0".repeat(oid.length)}\t${recordPath}\n100644 ${oid} 2\t${recordPath}\n`,
  });
  assert.equal(stages.status, 0, stages.stderr);
  expectConflict(/unmerged Git baseline generation/);
  gitIn(root, "add", "--", recordPath);
  assert.equal(upgradeVault(root, { dryRun: true }).baseline.status, "recorded");
});

test("missing index or committed baseline records cannot be established again", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault, upgradeVault } = await loadWiki("scaffold");
  initializeVault(initVault, root);
  const recordPath = "_meta/baseline/1.json";
  const baselineDir = path.dirname(path.join(root, recordPath));
  const record = await read(root, recordPath);
  gitIn(root, "add", "--", recordPath);
  const establish = { dryRun: true, establish: true };
  await rm(baselineDir, { recursive: true, maxRetries: 6, retryDelay: 50 });
  const staged = upgradeVault(root, establish);
  assert.equal(staged.baseline.status, "invalid");
  assert.equal(staged.previewId, null);
  assert.match(staged.conflicts.join(" "), /Missing tracked baseline generation/);

  await mkdir(baselineDir);
  await write(root, recordPath, record);
  gitIn(root, "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "Save baseline");
  gitIn(root, "rm", "--", recordPath);
  assert.ok(!await exists(baselineDir));
  const committed = upgradeVault(root, establish);
  assert.equal(committed.baseline.status, "invalid");
  assert.equal(committed.previewId, null);
  assert.match(committed.conflicts.join(" "), /Missing tracked baseline generation/);
  assert.throws(() => upgradeVault(root, { ...establish, dryRun: false, confirmEstablishment: true }),
    /Missing tracked baseline generation/);
  assert.throws(() => initVault(root), /Missing tracked baseline generation/);
  assert.ok(!await exists(baselineDir));
});

test("upgrade records a new generation only after runtime reconciliation and fresh confirmation", async (t) => {
  const root = await scratch(t);
  gitIn(root, "init", "-q");
  const { initVault, upgradeVault, canonicalBaseline } = await loadWiki("scaffold");
  initializeVault(initVault, root);
  const firstPath = "_meta/baseline/1.json";
  const secondPath = "_meta/baseline/2.json";
  const original = JSON.parse(await read(root, firstPath));
  const oldRuntime = "// Previous runtime\n";
  const runtimePath = "scripts/lib.mjs";
  const ownershipPath = "scripts/runtime-manifest.json";
  const addedStarter = "_meta/voice.md";
  const removedStarter = "docs/retired.md";
  const retired = "# Retired starter, still useful locally\n";
  const installedRuntime = await read(root, runtimePath);
  const installedOwnership = await read(root, ownershipPath);
  const previous = {
    ...original, skill_version: "1.5.0",
    ...canonicalBaseline([...original.manifest.filter((entry) => entry.path !== addedStarter)
      .map((entry) => entry.path === runtimePath ? { ...entry, sha256: digest(oldRuntime) } : entry),
    { path: removedStarter, sha256: digest(retired) }]),
  };
  const first = JSON.stringify(previous, null, 2) + "\n";
  await write(root, firstPath, first);
  await write(root, removedStarter, retired);
  await write(root, runtimePath, oldRuntime);
  await write(root, ownershipPath, JSON.stringify({ ...JSON.parse(installedOwnership), [runtimePath]: digest(oldRuntime) }));
  const oldPreview = upgradeVault(root, { dryRun: true });
  assert.equal(oldPreview.baselineAction, "after runtime reconciliation");
  assert.equal(oldPreview.baseline.differences.find((entry) => entry.path === runtimePath).packageChange, "changed");
  assert.equal(oldPreview.baseline.differences.find((entry) => entry.path === addedStarter).packageChange, "added");
  assert.equal(oldPreview.baseline.differences.find((entry) => entry.path === removedStarter).packageChange, "removed");
  assert.throws(() => upgradeVault(root, { confirm: true, previewId: oldPreview.previewId }), /replacement unavailable/);
  assert.equal(await read(root, firstPath), first);
  assert.equal(await read(root, removedStarter), retired);
  assert.ok(!await exists(path.join(root, secondPath)));

  await write(root, runtimePath, installedRuntime);
  await write(root, ownershipPath, installedOwnership);
  assert.throws(() => upgradeVault(root, { confirm: true, previewId: oldPreview.previewId }), /changed after preview/);
  const fresh = upgradeVault(root, { dryRun: true });
  assert.equal(fresh.recordPath, secondPath);
  const result = upgradeVault(root, { confirm: true, previewId: fresh.previewId });
  assert.equal(result.recorded.event, "upgrade");
  assert.equal(result.recorded.previous_sha256, digest(first));
  assert.equal(result.recorded.baseline_revision, original.baseline_revision);
  assert.equal(await read(root, firstPath), first);
  assert.deepEqual(upgradeVault(root, { dryRun: true }).baseline.recorded, result.recorded);

  const second = await read(root, secondPath);
  const extraField = JSON.parse(second);
  extraField.manifest[0].private_value = "synthetic-secret";
  await write(root, secondPath, JSON.stringify(extraField, null, 2) + "\n");
  const malformed = upgradeVault(root, { dryRun: true });
  assert.equal(malformed.baseline.status, "invalid");
  assert.ok(!JSON.stringify(malformed).includes("synthetic-secret"));
  await write(root, secondPath, second.replace(result.recorded.baseline_revision, "f".repeat(64)));
  const invalid = upgradeVault(root, { dryRun: true });
  assert.equal(invalid.baseline.status, "invalid");
  assert.equal(invalid.previewId, null);
  assert.throws(() => upgradeVault(root, { confirm: true, previewId: fresh.previewId }), /Invalid baseline evidence/);
});

function shellBlocks(file) {
  return [...file.matchAll(/^\s*\x60{3}sh\n([\s\S]*?)^\s*\x60{3}$/gm)]
    .map((match) => match[1].trim());
}

function note(source) {
  const match = /^---\n([\s\S]+?)\n---\n([\s\S]*)$/.exec(source);
  assert.ok(match, "expected frontmatter");
  return { data: parse(match[1]), body: match[2] };
}

async function scratch(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "delivery-operations-"));
  t.after(() => rm(directory, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  return realpath(directory);
}

test("Supervisor observes Herdr with a mock and supervises one native-session request to a governance stop", async (t) => {
  const directory = await scratch(t);
  const playbook = await supervisor("SKILL.md");
  const adapter = await supervisor("references/herdr.md");
  const observations = shellBlocks(adapter);
  assert.equal(observations.length, 2);
  const mock = path.join(directory, "mock-herdr.mjs");
  const callsFile = path.join(directory, "calls.jsonl");
  await writeFile(mock, [
    'import { appendFileSync } from "node:fs";',
    'const args = process.argv.slice(2);',
    'appendFileSync(process.env.calls_file, JSON.stringify(args) + "\\n");',
    'const pane = { id: "w1:p2", name: "widget-driver" };',
    'const reads = {',
    '  "workspace list": ["w1"], "pane list": [pane], "agent list": [pane.name],',
    '  "pane get": pane, "pane process-info": { cwd: process.env.worktree }, "pane read": "Driver ready",',
    '};',
    'const key = args.slice(0, 2).join(" ");',
    'if (Object.hasOwn(reads, key)) console.log(JSON.stringify(reads[key]));',
    'else process.exitCode = 64;',
  ].join("\n"));
  const worktree = path.join(directory, "repo with 'quotes'; $(literal)");
  await mkdir(worktree);
  assert.equal(await realpath(worktree), worktree);
  const pane = { id: "w1:p2", name: "widget-driver" };
  const bindings = { worktree, pane_id: pane.id, calls_file: callsFile, mock_script: mock, mock_node: process.execPath };
  const observe = (script) => shell('herdr() { "$mock_node" "$mock_script" "$@"; }\n' + script, bindings)
    .split("\n").map((line) => JSON.parse(line));

  // Exercise the documented startup read sequence and route qualification in the fixture.
  const startup = new Map([
    ["hot.md", await supervisor("templates/hot.md")],
    ["_meta/voice.md", "Use concise observed progress.\n"],
    [privateNote, "Selected terminal and scheduler: fixture.\n"],
    ["PROJECT.md", await wiki("templates/project-index.md")],
    ["briefs/now/", await supervisor("templates/brief-checkpoint.md")],
  ]);
  for (const [file, contents] of startup) {
    assert.ok(playbook.includes(file), file);
    assert.ok(contents.trim(), file);
  }
  const hotTemplate = startup.get("hot.md");
  assert.equal(await wiki("templates/hot.md"), hotTemplate);
  assert.match(hotTemplate, /dataview/);
  assert.match(playbook, /exact `change_id` across `briefs\/\{now,next,later,parked,contributed\}\//);
  assert.match(playbook, /reject duplicate matches/i);
  const briefCheckpoint = note(startup.get("briefs/now/")).data;
  assert.equal(briefCheckpoint.stage, "finish-ready");
  assert.equal(briefCheckpoint.change_id, exampleId);
  assert.match(playbook, /same turn/);
  assert.match(playbook, /verified in-session/);
  assert.match(playbook, /positive evidence proves the action did not take effect/);

  let pending;
  let generation = 0;
  const bind = { change: exampleId, phase: "local delivery", session: "native 'session'; $(literal)", request: "D1" };
  const arm = (nextBinding) => {
    assert.equal(pending, undefined, "only one outstanding check");
    pending = { id: ++generation, binding: nextBinding };
    return pending.id;
  };
  const wake = (id) => {
    if (pending?.id !== id) return null;
    const { binding } = pending;
    pending = undefined;
    return binding;
  };
  assert.deepEqual(wake(arm({ probe: true })), { probe: true });

  const [inventory, inspection] = observations.map(observe);
  assert.deepEqual(inventory, [["w1"], [pane], [pane.name]]);
  assert.deepEqual(inspection, [pane, { cwd: worktree }, "Driver ready"]);

  // The qualified test-only transport gets identity from native readback, outside Herdr.
  const request = {
    identity: bind, text: "Request D1: deliver " + exampleId + " with '$literal' and a semicolon;",
  };
  const grant = { identity: bind, worktree, requestSha256: digest(request.text), remaining: 2 };
  const live = { session: bind.session, process: "launch-01", cwd: worktree, transport: "private-channel-01" };
  const seal = Object.freeze({ ...live });
  const accepted = [];
  const deliver = (target, nativeReadback, phaseRequest) => {
    assert.deepEqual(nativeReadback, target, "native session or bound transport changed");
    assert.equal(nativeReadback.session, grant.identity.session);
    assert.equal(nativeReadback.cwd, grant.worktree);
    assert.ok(grant.remaining > 0);
    assert.deepEqual(phaseRequest.identity, grant.identity);
    assert.equal(digest(phaseRequest.text), grant.requestSha256, "exact request bytes");
    accepted.push({ session: target.session, transport: target.transport, request: phaseRequest });
    return { acknowledgment: "lost" };
  };
  // The same Herdr label and pane can refer to a replaced native session.
  const replacement = { ...live, session: "replacement-session", process: "launch-02" };
  const changedTransport = { ...live, transport: "private-channel-02" };
  assert.throws(() => deliver(seal, replacement, request), /native session or bound transport changed/);
  assert.throws(() => deliver(seal, changedTransport, request), /native session or bound transport changed/);
  assert.throws(() => deliver(seal, live, { ...request, text: request.text + " changed" }), /exact request bytes/);
  assert.deepEqual(accepted, []);
  assert.deepEqual(deliver(seal, live, request), { acknowledgment: "lost" });
  const firstWake = arm(bind); // Uncertain delivery still arms in the launch turn.
  assert.equal(pending.id, firstWake);
  assert.deepEqual(wake(firstWake), bind);
  assert.deepEqual(observe(observations[1]), inspection);
  assert.deepEqual(accepted, [{ session: bind.session, transport: seal.transport, request }]);
  const calls = (await readFile(callsFile, "utf8")).trim().split("\n").map((line) => JSON.parse(line));
  const paneReads = [
    ["pane", "get", pane.id],
    ["pane", "process-info", "--pane", pane.id],
    ["pane", "read", pane.id, "--source", "recent-unwrapped", "--lines", "40"],
  ];
  assert.deepEqual(calls, [["workspace", "list"], ["pane", "list"], ["agent", "list"], ...paneReads, ...paneReads]);

  const routineWake = arm(bind); // Working through a recoverable check failure.
  assert.equal(wake(firstWake), null);
  assert.deepEqual(wake(routineWake), bind);
  const readback = { finishReady: true, candidate: "a".repeat(40), finishGrant: null };
  assert.ok(readback.finishReady && !readback.finishGrant);
  assert.equal(pending, undefined);
  const card = await supervisor("templates/decision-card.md");
  assert.match(card, /^- \*\*A1 \(recommended\)\*\*/m);
  assert.match(card, /^- \*\*A2\*\*/m);
  assert.match(card, /^- Card ID: `card-[0-9a-f-]+`$/m);
  assert.match(card, /^- Project: `sample-widget`$/m);
  assert.match(card, /^- Danger: Door: one-way · Blast radius: /m);
  assert.ok(card.includes(exampleId) && card.includes(readback.candidate));
  assert.match(card, /separate grant/);
  const finishGrant = { change: bind.change, candidate: readback.candidate, phase: "protected finish" };
  assert.equal(finishGrant.candidate, readback.candidate);
  const finishBinding = { ...bind, phase: finishGrant.phase, request: "D2" };
  const unblockWake = arm(finishBinding);
  assert.deepEqual(pending.binding, finishBinding); // Verified in the unblock turn.
  assert.deepEqual(wake(unblockWake), finishBinding);
  assert.equal(pending, undefined);
});

test("foreign fork guides require full review on each renewal and separate shipment evidence", async () => {
  for (const file of ["docs/openspec-operator-tutorial.md", "docs-lab/multi-repo/zero-footprint-fork-contributions.md"]) {
    const source = (await guide(file)).replace(/\s+/g, " ");
    for (const term of ["--integration-mode external-upstream", "renew-contribution", "fresh full independent read-only review",
      "codeHeadSha", "zero waivers", "receipt"]) assert.ok(source.includes(term), file + " lacks " + term);
  }
  const fork = await guide("docs-lab/multi-repo/zero-footprint-fork-contributions.md");
  assert.match(fork, /brief-ship --shipped-commit/);
  assert.match(fork, /leave the brief in Contributed/);
});

test("foreign custody guidance distinguishes writer checks from offline replay", async () => {
  const root = "skills/software-development/openspec-delivery/references/";
  const reference = async name => (await guide(root + name + ".md")).replace(/\s+/g, " ");
  const guard = await reference("guard");
  for (const token of ["--integration-mode external-upstream", "--foreign-input", "--issue null",
    "ancestor(head, integrated)", "whole-tree equality", "verifyLanding", "renew-contribution"]) {
    assert.ok(guard.includes(token), token);
  }
  const integration = await reference("integration");
  for (const source of [guard, integration]) {
    for (const term of ["verifierSha256", "contributionAuthority.handoff", "unique session"]) {
      assert.ok(source.includes(term), term);
    }
  }
  for (const name of ["operator-workflow", "delivery-policy"]) {
    const source = await reference(name);
    assert.ok(source.includes("--integration-mode external-upstream"));
    assert.ok(source.includes("contributed"));
    assert.doesNotMatch(source, /the guard does not support squash\/rebase mapping/i);
  }
  const fork = await guide("docs-lab/multi-repo/zero-footprint-fork-contributions.md");
  for (const source of [integration, fork]) {
    for (const term of ["observedAt", "baseSha", "codeParentSha", "refreeze"]) assert.ok(source.includes(term), term);
  }
  for (const source of [integration, fork, await reference("workspace")]) {
    assert.match(source, /Never merge `upstream\/<default>` into the feature branch/);
    assert.ok(source.includes("submittedPaths"));
  }
});

test("candidate guidance links the annotated rubric and local convention contract", async () => {
  const guide = await readFile(new URL("../docs/claude-reviewer.md", import.meta.url), "utf8");
  const reference = await readFile(new URL("../skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md", import.meta.url), "utf8");
  assert.match(guide, /worker-handoff\.md#annotated-candidate-review/);
  for (const text of [guide, reference]) {
    assert.match(text, /--help.*--version.*250 ms/);
    assert.match(text, /surviving-descendants/);
  }
  for (const phrase of ["## Annotated candidate review", "annotated-diff-v1", "unanchored-defect", "V0 vertical slice",
    "specializes: autonomous-implementation-review", "invalid-review-local"]) assert.ok(reference.includes(phrase));
});

test("Claude failover guides describe qualification, exposure and recovery", async () => {
  const guide = name => readFile(new URL("../docs/" + name + ".md", import.meta.url), "utf8");
  assert.match(await guide("claude-reviewer"), /apiKeyFailover[\s\S]*529 then 429/);
  assert.match(await guide("openspec-review-configuration"), /apiKeyQualification[\s\S]*estimatedFailoverUsd/);
  assert.match(await guide("openspec-operator-runbook"), /failover-anchor-[\s\S]*failoverCommitment/);
});

test("large test review guidance preserves whole-file exclusions", async () => {
  for (const file of ["README.md", "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md"]) {
    const source = await readFile(new URL("../" + file, import.meta.url), "utf8");
    assert.match(source, /top-level `tests\/\*\.mjs`.*128 KiB.*source notices.*targeted fixes, impacted files, attachments and plans/i);
  }
});

test("the integrated charter amendment marker pins the portable verifier scripts", async () => {
  const { amendmentPolicy } = await import("../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs");
  const source = await readFile(new URL("../AGENTS.md", import.meta.url), "utf8");
  amendmentPolicy(source);
  assert.throws(() => amendmentPolicy(source.replace("openspec-charter-amendment: v1", "openspec-charter-amendment: v2")));
});
