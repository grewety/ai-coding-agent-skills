#!/usr/bin/env node
/** Build the well-known endpoint and Claude upload packages from canonical source. */
import { chmod, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from "node:fs/promises";
import { readClosed, writeClosed } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";
import { buildDocsSite, pageOrder } from "./build-docs-site.mjs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { zipSync } from "fflate";
import { parse } from "yaml";
import { buildWellKnownSkills, discoverSkillPackages } from "./build-well-known-skills.mjs";

const scriptRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const escapeHtml = (value) => value.replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);

// Every canonical package belongs to exactly one bundle.
const sharedSkillNames = new Set();
const expectedBundleSkills = {
  "openspec-development": ["openspec-delivery", "openspec-next", "git-commit-message", "capability-wireframes"],
  "autonomous-orchestration": ["autonomous-implementation-review"],
  "delivery-operations": ["release-train-supervisor", "wiki-delivery-sync"],
  "intent-driven-testing": ["openspec-spec-as-source", "test-driven-development"],
};
const pluginNames = Object.keys(expectedBundleSkills);
const bundleScope = {
  "openspec-development": "This bundle supports OpenSpec changes. It does not install OpenSpec, its CLI, or its native skills, and it does not write GitHub state.",
  "autonomous-orchestration": "Orchestration is a separate opt-in and requires the openspec-development bundle plus separately reviewed project role configuration.",
  "delivery-operations": "Delivery operations is a separate opt-in for Supervisor dispatch and Markdown wiki coordination. The adopting project supplies its delivery policy and authority. Driver dispatch needs a verified terminal and one-shot monitoring route. Minting new Change Briefs needs the trusted OpenSpec delivery naming helper.",
  "intent-driven-testing": "Executable specifications and test-driven development are optional and require explicit adoption by the target project.",
};

function validateMarketplace(marketplace, packages) {
  const fail = (message) => { throw new Error(`Invalid Claude marketplace: ${message}`); };
  const keys = (value, expected) => value && typeof value === "object" &&
    JSON.stringify(Object.keys(value).sort()) === JSON.stringify(expected.sort());
  if (!keys(marketplace, ["name", "owner", "description", "plugins"]) ||
      marketplace.name !== "ai-coding-agent-skills" ||
      !keys(marketplace.owner, ["name"]) || typeof marketplace.owner.name !== "string" ||
      !marketplace.owner.name.trim() || typeof marketplace.description !== "string" ||
      !marketplace.description.trim() || !Array.isArray(marketplace.plugins) ||
      marketplace.plugins.length !== pluginNames.length) {
    fail(`expected a named, skills-only catalog with ${pluginNames.length} plugins`);
  }
  const selected = new Set();
  const bundlesByName = new Map();
  for (const [index, plugin] of marketplace.plugins.entries()) {
    if (!keys(plugin, ["name", "version", "description", "source", "strict", "skills"]) ||
        plugin.name !== pluginNames[index] ||
        typeof plugin.version !== "string" || !/^\d+\.\d+\.\d+$/.test(plugin.version) ||
        typeof plugin.description !== "string" || !plugin.description.trim() ||
        plugin.source !== "./" || plugin.strict !== false ||
        !Array.isArray(plugin.skills) || !plugin.skills.length) fail("invalid plugin metadata or components");
    const bundle = [];
    for (const directory of plugin.skills) {
      const pkg = packages.find((entry) => `./skills/${entry.relativePath.split(path.sep).join("/")}` === directory);
      if (!pkg) fail(`unknown skill: ${directory}`);
      if (bundle.includes(pkg.name)) fail(`duplicate skill within ${plugin.name}: ${directory}`);
      if ((pkg.name === "autonomous-implementation-review") !== (plugin.name === "autonomous-orchestration")) {
        fail("orchestration must remain a separate opt-in");
      }
      if (pkg.name === "openspec-delivery" && plugin.name !== "openspec-development") {
        fail("the OpenSpec integration must remain a separate opt-in");
      }
      if (pkg.description.length > 200) fail(`${pkg.name} exceeds Claude's 200-character description limit`);
      selected.add(pkg.name);
      bundle.push(pkg.name);
    }
    const expected = expectedBundleSkills[plugin.name];
    if (bundle.length !== expected.length ||
        !bundle.every((name) => expected.includes(name))) {
      fail(`${plugin.name} must select exactly: ${expected.join(", ")}`);
    }
    for (const name of bundle) bundlesByName.set(name, [...(bundlesByName.get(name) ?? []), plugin.name]);
  }
  if (selected.size !== packages.length) fail("every canonical skill must be selected by a bundle");
  for (const [name, names] of bundlesByName) {
    if (names.length > 1 && !sharedSkillNames.has(name)) fail(`${name} may not appear in multiple bundles`);
  }
}

async function info(file) {
  return lstat(file).catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
}

// Only owned paths are checked: symlinked ancestors (e.g. macOS /var, a checkout alias)
// are portable aliases, but a symlink at the owned path itself could redirect writes.
async function rejectSymlink(file) {
  if ((await info(file))?.isSymbolicLink()) throw new Error(`${file} is a symlink`);
}

// Resolve aliased ancestors of a path whose leaf may not exist yet.
async function canonicalize(target) {
  const absolute = path.resolve(target);
  const missing = [];
  for (let current = absolute; ; current = path.dirname(current)) {
    try {
      return path.join(await realpath(current), ...missing.reverse());
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      if (current === path.dirname(current)) throw error;
      missing.push(path.basename(current));
    }
  }
}

function assertOutsideSource(source, destination, label = "canonical skill source") {
  if (source === destination || source.startsWith(`${destination}${path.sep}`) ||
      destination.startsWith(`${source}${path.sep}`)) {
    throw new Error(`Output directory must not overlap ${label}`);
  }
}

export async function buildWikiInstallers(root) {
  const installers = new Map();
  const installerRoot = path.join(root, "scripts/installers");
  if (!(await info(installerRoot))) return installers;
  await rejectSymlink(installerRoot);
  const stageFile = path.join(installerRoot, "stage.mjs");
  await rejectSymlink(stageFile);
  const stage = await readFile(stageFile, "utf8");
  for (const file of ["install.sh", "install.ps1"]) {
    const source = path.join(installerRoot, file);
    await rejectSymlink(source);
    const template = await readFile(source, "utf8");
    const marker = "__DELIVERY_WIKI_STAGE__";
    if (template.split(marker).length !== 2) throw new Error(`Expected one embedded stage in ${file}`);
    const escapedStage = stage.replaceAll("'", file.endsWith(".sh") ? "'\\''" : "''");
    installers.set(file, Buffer.from(template.replace(marker, () => escapedStage)));
  }
  return installers;
}

export async function canonicalSkillVersion(directory) {
  const skill = await readFile(path.join(directory, "SKILL.md"), "utf8");
  return parse(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(skill)[1]).version;
}

export function renderPluginReadme(plugin) {
  return `# ${plugin.name}\n\n${plugin.description}\n\n` +
    "Upload this ZIP through Claude's Customize → Plugins → Add → Upload plugin. Review the bundled instructions and scripts before enabling. Installation does not grant execution authority or Hermes scanner approval.\n\n" +
    "These are community engineering workflows. Chat, Cowork, and Claude Code do not have equivalent execution capabilities. Git workflows require a project checkout, Git, Node 22+ for packaged guards, and the target project's tooling and permissions. Hermes-specific tool names must be mapped to available host tools.\n\n" +
    `${bundleScope[plugin.name]}\n\n` +
    "No agents, hooks, connectors, or permission changes are installed by this package.\n\n" +
    "Instructions: https://github.com/grewety/ai-coding-agent-skills#install-with-claude-desktop\n" +
    "Upstream: https://claude.com/docs/plugins/overview\n\nMIT; see LICENSE. Canonical skill authors and metadata are preserved.\n";
}

async function documentation(source, destination) {
  await rejectSymlink(source);
  if (!(await info(source))) return null;
  assertOutsideSource(source, destination, "documentation source");
  const sources = new Map();
  async function visit(directory, prefix) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      const name = prefix + entry.name;
      await rejectSymlink(file);
      if (entry.isDirectory() && pageOrder.some(page => page.startsWith(name + "/"))) {
        await visit(file, name + "/");
      } else if (entry.isFile() && pageOrder.includes(name)) {
        sources.set(name, await readClosed(file));
      } else {
        throw Error("Unexpected documentation source: " + name);
      }
    }
  }
  await visit(source, "");
  for (const page of pageOrder) {
    if (!sources.has(page)) throw Error("Missing documentation page: " + page);
  }
  return buildDocsSite(sources);
}

async function publishDocumentation(destination, files) {
  // Keep the rollback copy on the same filesystem but outside the Pages tree.
  const stage = await mkdtemp(path.join(path.dirname(destination), ".docs-"));
  const current = path.join(destination, "docs");
  const backup = path.join(stage, "previous");
  try {
    for (const [name, bytes] of files) {
      const file = path.resolve(stage, name);
      if (!file.startsWith(stage + path.sep)) throw Error("Unsafe documentation output");
      await mkdir(path.dirname(file), { recursive: true });
      await writeClosed(file, bytes);
      await chmod(file, 0o644);
    }
    const previous = await info(current);
    if (previous) await rename(current, backup);
    try {
      await rename(path.join(stage, "docs"), current);
      await rename(path.join(stage, "llms.txt"), path.join(destination, "llms.txt"));
    } catch (error) {
      if (await info(current)) await rename(current, path.join(stage, "docs"));
      if (previous) await rename(backup, current);
      throw error;
    }
    if (previous) await rm(backup, { recursive: true, force: true, maxRetries: 5 });
  } finally {
    if (!(await info(backup))) await rm(stage, { recursive: true, force: true, maxRetries: 5 });
  }
}

export async function buildDistribution({ root = scriptRoot, output }) {
  if (!output) throw new Error("An output directory is required");
  const requested = path.resolve(output);
  await rejectSymlink(requested);
  for (const entry of ["docs", "llms.txt", "downloads", ".well-known", "index.html", ".nojekyll", "install.sh", "install.ps1", "checksums.json", "SHA256SUMS.txt"]) {
    await rejectSymlink(path.join(requested, entry));
  }
  const canonicalRoot = await canonicalize(root);
  // Aliased output ancestors must be resolved before the overlap check, or a link
  // into the canonical source subtree would pass the lexical comparison.
  const destination = await canonicalize(requested);
  assertOutsideSource(path.join(canonicalRoot, "skills"), destination);
  const docs = await documentation(path.join(canonicalRoot, "docs-lab"), destination);
  assertOutsideSource(await canonicalize(path.join(canonicalRoot, "scripts/installers")), destination, "installer source");
  // The owned catalog directory is source too: a link there would redirect metadata
  // reads. Resolve through canonicalRoot so aliases above the project root stay allowed.
  await rejectSymlink(path.join(canonicalRoot, ".claude-plugin"));
  await rejectSymlink(path.join(root, "skills"));
  await rejectSymlink(path.join(root, ".claude-plugin/marketplace.json"));
  if (await info(path.join(root, ".claude-plugin/plugin.json"))) {
    throw new Error("A root plugin manifest would override marketplace skill isolation");
  }
  const packages = await discoverSkillPackages({ root: canonicalRoot });
  const marketplace = JSON.parse(await readFile(path.join(root, ".claude-plugin/marketplace.json"), "utf8"));
  validateMarketplace(marketplace, packages);
  await rejectSymlink(path.join(root, "LICENSE"));
  const license = await readFile(path.join(root, "LICENSE"));
  const contents = new Map();
  for (const pkg of packages) {
    const files = {};
    for (const file of pkg.files) files[file] = await readFile(path.join(pkg.directory, file));
    contents.set(pkg.name, files);
  }
  const archives = new Map();
  function archive(name, file, files) {
    const bytes = zipSync(files, { level: 9, mtime: new Date(1980, 0, 1) });
    archives.set(file, bytes);
    return { name, file, sha256: createHash("sha256").update(bytes).digest("hex") };
  }
  const skills = packages.map((pkg) => archive(pkg.name, `${pkg.name}.zip`,
    Object.fromEntries(Object.entries(contents.get(pkg.name)).map(([file, bytes]) => [`${pkg.name}/${file}`, bytes]))));
  const plugins = marketplace.plugins.map((plugin) => {
    const manifest = { name: plugin.name, version: plugin.version, description: plugin.description,
      author: marketplace.owner, license: "MIT" };
    const files = { ".claude-plugin/plugin.json": Buffer.from(json(manifest)), "README.md": Buffer.from(renderPluginReadme(plugin)), LICENSE: license };
    for (const directory of plugin.skills) {
      const pkg = packages.find((entry) => `./skills/${entry.relativePath.split(path.sep).join("/")}` === directory);
      for (const [file, bytes] of Object.entries(contents.get(pkg.name))) files[`skills/${pkg.name}/${file}`] = bytes;
    }
    return archive(plugin.name, `${plugin.name}.plugin.zip`, files);
  });
  const scaffold = path.join(canonicalRoot, "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs");
  const starters = [];
  const installers = await buildWikiInstallers(canonicalRoot);
  if (await info(scaffold)) {
    await rejectSymlink(scaffold);
    const { starterFiles } = await import(pathToFileURL(scaffold).href);
    const files = starterFiles();
    files[".githooks/pre-commit"] = [files[".githooks/pre-commit"], { os: 3, attrs: 0o100755 << 16 }];
    starters.push(archive("delivery-wiki-starter", "delivery-wiki-starter.zip", files));
  }
  const catalog = { plugins, skills, starters };
  const result = await buildWellKnownSkills({ root: canonicalRoot, output: destination });
  const downloads = path.join(destination, "downloads");
  await rm(downloads, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  await mkdir(downloads, { recursive: true });
  for (const [file, bytes] of archives) await writeFile(path.join(downloads, file), bytes);
  for (const [file, bytes] of installers) await writeFile(path.join(destination, file), bytes, { mode: 0o755 });
  const assets = [...archives, ...installers].map(([file, bytes]) => ({
    file, path: archives.has(file) ? `downloads/${file}` : file, sha256: createHash("sha256").update(bytes).digest("hex"),
  })).sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : 0);
  await writeFile(path.join(destination, "checksums.json"), json({ assets }));
  await writeFile(path.join(destination, "SHA256SUMS.txt"), assets.map(({ file, sha256 }) => `${sha256}  ${file}\n`).join(""));
  await writeFile(path.join(downloads, "index.json"), json(catalog));
  const optional = new Set([
    "autonomous-orchestration", "autonomous-implementation-review",
    "delivery-operations", "release-train-supervisor", "wiki-delivery-sync",
    "intent-driven-testing", "openspec-spec-as-source", "test-driven-development",
  ]);
  const adoption = new Set(["openspec-development", "openspec-delivery"]);
  const list = (entries) => entries.map(({ name, file }) => `<li><a href="${escapeHtml(file)}" download>${escapeHtml(name)}</a>${optional.has(name) ? " — optional; operator review required" : adoption.has(name) ? " — optional OpenSpec workflow; operator review required" : ""}</li>`).join("\n");
  await writeFile(path.join(downloads, "index.html"), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Claude skill downloads</title></head>
<body><h1>Claude skill downloads</h1>
<p>Community packages, not official Anthropic skills or Hermes scanner-approved installations. Review before enabling. Installation does not grant execution authority.</p>
<p><a href="https://github.com/grewety/ai-coding-agent-skills#install-with-claude-desktop">Installation instructions and execution requirements</a></p>
<h2>Plugin bundles</h2><p>Upload through Customize → Plugins → Add → Upload plugin. Choose openspec-development for OpenSpec changes. Select orchestration or delivery operations separately when you adopt those workflows. Install OpenSpec and qualify the actual execution host separately.</p><ul>${list(plugins)}</ul>
<h2>Individual skills</h2><p>Upload one ZIP through Customize → Skills → + → Create skill → Upload a skill. Do not unzip it. Related workflows may require other skills.</p><ul>${list(skills)}</ul>
<h2>Starter vault</h2><p>Extract this vault into a scratch directory and follow its setup guide.</p><ul>${list(starters)}</ul>
<p><a href="index.json">Download inventory and SHA-256 checksums</a> · <a href="../index.html">Home</a></p>
</body></html>\n`);
  let landing = (await readClosed(path.join(destination, "index.html"))).toString("utf8");
  if (docs) {
    await publishDocumentation(destination, docs);
    landing = landing.replace("</h1>", '</h1><p><a href="docs/index.html">Documentation and quickstart</a> · <a href="llms.txt">llms.txt</a></p>');
  } else {
    await rm(path.join(destination, "docs"), { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    await rm(path.join(destination, "llms.txt"), { force: true });
  }
  await writeFile(path.join(destination, "index.html"), landing.replace("</body>", '<p><a href="downloads/index.html">Claude plugin and skill ZIP downloads</a></p>\n</body>'));
  return { ...result, downloads, catalog };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 0 && (args.length !== 2 || args[0] !== "--out" || !args[1])) {
    throw new Error("Usage: node scripts/build-distribution.mjs [--out <directory>]");
  }
  // Scratch builds must not modify the checkout's npm package.
  const cli = args.length === 0 ? await import("../packages/delivery-wiki-cli/pack.mjs") : null;
  if (cli) await cli.validatePackage(scriptRoot);
  const result = await buildDistribution({ output: args[1] ?? "dist" });
  if (cli) await cli.preparePackage(scriptRoot);
  console.log(`Built ${result.skills.length} skills and ${result.catalog.plugins.length} Claude plugins at ${path.resolve(args[1] ?? "dist")}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
