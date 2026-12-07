import { test } from "node:test";
import assert from "node:assert/strict";
import { execFixtureSync } from "./test-shards.mjs";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const packages = {
  "autonomous-implementation-review": "autonomous-ai-agents/autonomous-implementation-review",
  "capability-wireframes": "software-development/capability-wireframes",
  "git-commit-message": "software-development/git-commit-message",
  "openspec-delivery": "software-development/openspec-delivery",
  "openspec-next": "software-development/openspec-next",
  "openspec-spec-as-source": "software-development/openspec-spec-as-source",
  "test-driven-development": "software-development/test-driven-development",
  "release-train-supervisor": "delivery-operations/release-train-supervisor",
  "wiki-delivery-sync": "delivery-operations/wiki-delivery-sync",
};
const names = Object.keys(packages);

async function setup(t) {
  const readme = await readFile(path.join(root, "README.md"), "utf8");
  const helper = readme.match(/```sh\n(# Native installation helper\n[\s\S]*?)\n```/)?.[1];
  assert.ok(helper, "README must provide an executable native installation helper");
  const scratch = await mkdtemp(path.join(os.tmpdir(), "native-skill-install-"));
  t.after(() => rm(scratch, { recursive: true, force: true }));
  await cp(path.join(root, "skills"), path.join(scratch, "ai-coding-agent-skills-review", "skills"), { recursive: true });
  const home = path.join(scratch, "home");
  await mkdir(home);
  return { readme, helper, scratch, home, env: { ...process.env, HOME: home, PI_CODING_AGENT_DIR: "" } };
}

test("documented recipes copy nine complete packages to each native user location", async (t) => {
  const f = await setup(t);
  for (const [heading, directory] of [["Claude Code", ".claude/skills"], ["Codex", ".agents/skills"], ["Kilo", ".kilo/skills"], ["Pi", ".agents/skills"]]) {
    const section = f.readme.split(`### ${heading}\n`)[1]?.split(/\n### |\n## /)[0];
    assert.ok(section, `missing ${heading} installation section`);
    const command = section.match(/```sh\n([\s\S]*?)\n```/)?.[1];
    assert.ok(command, `missing ${heading} executable recipe`);
    const home = path.join(f.home, heading);
    await mkdir(home);
    execFixtureSync("sh", ["-c", f.helper + "\n" + command], { cwd: f.scratch, env: { ...f.env, HOME: home } });
    const destination = path.join(home, directory);
    assert.deepEqual((await readdir(destination)).sort(), [...names].sort());
    for (const name of names) {
      assert.deepEqual(await readFile(path.join(destination, name, "SKILL.md")), await readFile(path.join(root, "skills", packages[name], "SKILL.md")));
    }
    for (const [name, file] of [["autonomous-implementation-review", "references/terminal-adapters.md"], ["autonomous-implementation-review", "references/portable-core.md"], ["autonomous-implementation-review", "references/review-candidate.md"], ["autonomous-implementation-review", "references/run-implementer.md"], ["autonomous-implementation-review", "scripts/herdr_lifecycle_watch.mjs"], ["openspec-delivery", "scripts/change-guard.mjs"], ["autonomous-implementation-review", "templates/phase-implementer.md"]]) {
      assert.deepEqual(await readFile(path.join(destination, name, file)), await readFile(path.join(root, "skills", packages[name], file)));
    }
    for (const name of ["release-train-supervisor", "wiki-delivery-sync", "openspec-spec-as-source", "test-driven-development"]) {
      const canonical = path.join(root, "skills", packages[name]);
      const installed = path.join(destination, name);
      const files = async (directory) => (await readdir(directory, { recursive: true, withFileTypes: true }))
        .filter((entry) => entry.isFile())
        .map((entry) => path.relative(directory, path.join(entry.parentPath, entry.name))).sort();
      assert.deepEqual(await files(installed), await files(canonical));
      for (const file of await files(canonical)) {
        assert.deepEqual(await readFile(path.join(installed, file)), await readFile(path.join(canonical, file)));
      }
    }
    assert.ok((await readFile(path.join(destination, "release-train-supervisor", "scripts/handover-write.mjs"))).length <= 65_536);
    assert.match(await readFile(path.join(destination, "wiki-delivery-sync", "templates/log.md"), "utf8"), /dataview/);
    for (const name of ["autonomous-implementation-review"]) {
      const script = "scripts/herdr-pane-state.mjs";
      assert.deepEqual(await readFile(path.join(destination, name, script)), await readFile(path.join(root, "skills", packages[name], script)));
      const url = new URL(`file://${path.join(destination, name, script)}`);
      const { parsePaneOutput } = await import(url);
      assert.equal(parsePaneOutput("unrecognized UI").status, "unknown");
    }
    // Every existing isolated destination must contain the complete representation pair.
    // These are copy-recipe assertions, not client discovery or scanner approval.
    for (const file of ["scripts/git-environment.mjs", "references/workspace.md", "references/evidence-retention.md", "scripts/evidence-retention.mjs"]) {
      assert.deepEqual(await readFile(path.join(destination, "openspec-delivery", file)), await readFile(path.join(root, "skills", packages["openspec-delivery"], file)));
    }
  }
});

test("the documented Pi-specific recipe respects an isolated configured directory", async (t) => {
  const f = await setup(t);
  const section = f.readme.split("### Pi\n")[1]?.split(/\n### |\n## /)[0];
  assert.ok(section);
  const [, dedicated] = [...section.matchAll(/```sh\n([\s\S]*?)\n```/g)];
  assert.ok(dedicated);
  const pi = path.join(f.home, "custom-pi");
  execFixtureSync("sh", ["-c", f.helper + "\n" + dedicated[1]], { cwd: f.scratch, env: { ...f.env, PI_CODING_AGENT_DIR: pi } });
  assert.deepEqual((await readdir(path.join(pi, "skills"))).sort(), [...names].sort());
  assert.deepEqual(await readdir(f.home), ["custom-pi"]);
});

test("native helper refuses collisions before copying any other skill", async (t) => {
  const f = await setup(t);
  const destination = path.join(f.home, ".agents/skills");
  const existing = path.join(destination, "git-commit-message");
  await mkdir(existing, { recursive: true });
  await writeFile(path.join(existing, "SKILL.md"), "Operator edits.\n");
  assert.throws(() => execFixtureSync("sh", ["-c", f.helper + '\ninstall_reviewed_skills "$HOME/.agents/skills"'], { cwd: f.scratch, env: f.env, stdio: "pipe" }));
  assert.deepEqual(await readdir(destination), ["git-commit-message"]);
  assert.equal(await readFile(path.join(existing, "SKILL.md"), "utf8"), "Operator edits.\n");
});

test("native instructions retain support-file and host-tool caveats", async () => {
  const source = await readFile(path.join(root, "README.md"), "utf8");
  assert.match(source, /native installs do not run the Hermes security scanner/i);
  assert.match(source, /Hermes-specific tool names/);
  assert.match(source, /\.claude\/skills/);
  assert.match(source, /\.agents\/skills/);
  assert.match(source, /\.kilo\/skills/);
  assert.match(source, /\.kilocode\/skills/);
  assert.match(source, /\.pi\/agent\/skills/);

  assert.match(source, /code\.claude\.com\/docs\/en\/skills/);
  assert.match(source, /learn\.chatgpt\.com\/docs\/build-skills/);
  assert.match(source, /Kilo-Org\/kilocode/);
  assert.match(source, /earendil-works\/pi/);
});
