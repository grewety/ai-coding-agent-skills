import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { parse } from "yaml";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const json = path => JSON.parse(read(path));
const source = ".claude-plugin/marketplace.json";
const catalog = json(source);
const [core] = catalog.plugins;
const catalogs = [".agents/plugins/marketplace.json", ".cursor-plugin/marketplace.json"];
const roots = ["plugin.json", ".codex-plugin/plugin.json", ".cursor-plugin/plugin.json"];
const paths = catalog.plugins.flatMap(plugin => plugin.skills.map(dir => dir.slice(2) + "/SKILL.md"));
const workflows = ["openspec-delivery", "openspec-next", "release-train-supervisor"];
const pointers = new Map([
  [".cursor-plugin/rules/openspec-skills.mdc", paths],
  [".windsurf/rules/openspec-skills.md", paths],
]);
for (const name of workflows) {
  const target = paths.filter(path => path.endsWith("/" + name + "/SKILL.md"));
  pointers.set(".windsurf/workflows/" + name + ".md", target);
  if (name !== "openspec-next") pointers.set("com.github.copilot/agents/" + name + ".agent.md", target);
}

test("marketplaces mirror all Claude bundles and root plugins select the core", () => {
  assert.deepEqual(catalog.plugins.map(p => p.name), [
    "openspec-development", "autonomous-orchestration", "delivery-operations", "intent-driven-testing",
  ]);
  assert.equal(new Set(paths).size, paths.length);
  assert.equal(existsSync(new URL("../.claude-plugin/plugin.json", import.meta.url)), false);
  for (const file of catalogs) {
    const { name, plugins } = json(file);
    assert.equal(name, catalog.name);
    const expected = catalog.plugins.map(plugin => {
      const { strict, ...entry } = plugin;
      return file.startsWith(".agents") ? {
        ...entry,
        source: { source: "local", path: "./" },
        policy: { installation: "AVAILABLE", authentication: "ON_INSTALL" },
        category: "Developer Tools",
      } : entry;
    });
    assert.deepEqual(plugins, expected, file);
  }
});

test("root manifests select core only and declare the appropriate interface", () => {
  const { name, version, description, skills } = core;
  for (const file of roots) {
    const manifest = json(file);
    const extra = {};
    if (file.startsWith(".codex")) {
      extra.interface = manifest.interface;
      for (const key of ["displayName", "shortDescription", "category"]) {
        assert.match(manifest.interface[key], /\S/);
      }
      assert.ok(Array.isArray(manifest.interface.capabilities) && manifest.interface.capabilities.length);
    } else if (file.startsWith(".cursor")) {
      extra.rules = "./.cursor-plugin/rules";
    } else {
      assert.ok(!("$schema" in manifest));
      extra.displayName = "OpenSpec Development";
    }
    assert.deepEqual(manifest, { name, version, description, author: catalog.owner, license: "MIT", skills, ...extra }, file);
  }
});

test("workspace routes contain only short references to their intended packages", () => {
  for (const dir of [".windsurf/workflows", ".windsurf/rules", "com.github.copilot/agents", ".cursor-plugin/rules"]) {
    const actual = readdirSync(new URL("../" + dir, import.meta.url)).map(name => dir + "/" + name);
    assert.deepEqual(actual.sort(), [...pointers.keys()].filter(path => path.startsWith(dir + "/")).sort());
  }
  for (const [file, targets] of pointers) {
    const text = read(file);
    assert.ok(Buffer.byteLength(text) < 4000, file);
    const [, header, body] = text.split(/^---\s*$/m);
    const meta = parse(header);
    assert.match(meta.description, /\S/);
    if (file.endsWith(".mdc")) assert.equal(meta.alwaysApply, false);
    if (file.endsWith(".agent.md")) assert.equal(meta.name + ".agent.md", file.split("/").pop());
    assert.doesNotMatch(body, /^#|^```/m, file);
    assert.ok(targets.length);
    assert.deepEqual([...text.matchAll(/`([^`]*SKILL\.md)`/g)].map(match => match[1]), targets, file);
    if (text.includes("release-train-supervisor")) assert.match(body, /opt-in/i);
    for (const target of targets) {
      const canonical = read(target);
      for (const line of canonical.split(/\r?\n/)) {
        if (line.trim().length >= 60) assert.ok(!body.includes(line.trim()), file);
      }
    }
  }
});

test("the harness guide covers discovery, installation and review isolation", () => {
  const guide = read("docs/harnesses.md");
  assert.match(guide, /Codex and Cursor catalogs advertise only `openspec-development`/);
  assert.match(guide, /24,000 bytes/);
  assert.doesNotMatch(guide, /elephant-goldfish-model|Local evidence\./);
  for (const term of [
    source, ...catalogs, ...roots, ...pointers.keys(), ...catalog.plugins.map(p => p.name),
    "Antigravity CLI", "Antigravity App", "Antigravity for IDEs", "VS Code", "Claude Code",
    "Claude Cowork", "Codex CLI", "Codex Desktop", "ChatGPT Desktop", "ChatGPT Work", "Cursor",
    "Windsurf", "Devin Desktop", "Devin CLI", "GitHub Copilot", "omp", "Muse", "Hermes", "Kilo", "Pi",
    "ZCode", "skill://", "review-candidate.mjs", "review-direct-worktree.mjs", "Direct-CLI",
    "code.claude.com/", "developers.openai.com/codex/skills", "developers.openai.com/plugins/",
    "cursor.com/docs/", "docs.windsurf.com/", "docs.github.com/en/copilot/", "scratch profile",
    "agy plugin install https://github.com/grewety/ai-coding-agent-skills",
    "codex plugin marketplace add grewety/ai-coding-agent-skills",
    "codex plugin add " + core.name + "@" + catalog.name,
    "omp plugin install " + core.name + "@" + catalog.name, "muse plugins approve",
  ]) assert.ok(guide.includes(term), term);
  assert.match(read("README.md"), /\]\(docs\/harnesses\.md\)/);
  assert.match(read("docs/claude-installation.md"), /\]\(harnesses\.md\)/);
});
