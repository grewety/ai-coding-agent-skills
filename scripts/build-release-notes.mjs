#!/usr/bin/env node
import { createHash } from "node:crypto";
import { lstat, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { unzipSync } from "fflate";
import { discoverSkillPackages } from "./build-well-known-skills.mjs";
import { buildWikiInstallers, canonicalSkillVersion, renderPluginReadme } from "./build-distribution.mjs";

const script = fileURLToPath(import.meta.url);
const project = "https://github.com/grewety/ai-coding-agent-skills";
const headings = ["Features", "Fixes", "Documentation", "Operations and governance"];
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const byName = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const code = "\x60";

async function verifyBuiltSources(root, output, packages, marketplace) {
  const contents = new Map();
  for (const { name, directory, files } of packages) {
    contents.set(name, Object.fromEntries(await Promise.all(files.map(async (file) =>
      [file, await readFile(path.join(directory, file))]))));
  }
  async function archive(file, expected) {
    const actual = unzipSync(await readFile(path.join(output, "downloads", file)));
    if (Object.keys(actual).length !== Object.keys(expected).length ||
        Object.entries(expected).some(([name, bytes]) =>
          !actual[name] || !Buffer.from(actual[name]).equals(bytes))) {
      throw new Error(`Built asset differs from canonical source: ${file}`);
    }
  }
  const under = (prefix, files) => Object.entries(files).map(([name, bytes]) => [`${prefix}/${name}`, bytes]);
  for (const { name } of packages) await archive(`${name}.zip`, Object.fromEntries(under(name, contents.get(name))));
  const license = await readFile(path.join(root, "LICENSE"));
  for (const plugin of marketplace.plugins) {
    const selected = plugin.skills.flatMap((directory) => {
      const pkg = packages.find(({ relativePath }) => `./skills/${relativePath.split(path.sep).join("/")}` === directory);
      if (!pkg) throw new Error(`Unknown canonical plugin skill: ${directory}`);
      return under(`skills/${pkg.name}`, contents.get(pkg.name));
    });
    const manifest = { name: plugin.name, version: plugin.version, description: plugin.description, author: marketplace.owner, license: "MIT" };
    await archive(`${plugin.name}.plugin.zip`, { ...Object.fromEntries(selected), LICENSE: license,
      ".claude-plugin/plugin.json": Buffer.from(JSON.stringify(manifest, null, 2) + "\n"),
      "README.md": Buffer.from(renderPluginReadme(plugin)) });
  }
  const wiki = packages.find(({ name }) => name === "wiki-delivery-sync");
  if (!wiki) throw new Error("Missing canonical wiki scaffold");
  const { starterFiles } = await import(pathToFileURL(path.join(wiki.directory, "scripts/scaffold.mjs")).href);
  await archive("delivery-wiki-starter.zip", starterFiles());
  const installers = await buildWikiInstallers(root);
  if (installers.size !== 2) throw new Error("Missing canonical installers");
  for (const [file, bytes] of installers) {
    if (!(await readFile(path.join(output, file))).equals(bytes)) throw new Error(`Built asset differs from canonical source: ${file}`);
  }
}

export async function buildReleaseNotes({ root, output, tag }) {
  if (!/^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(tag ?? "")) throw new Error("Expected an exact vX.Y.Z tag");
  const version = tag.slice(1);
  const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));
  const npm = await readJson(path.join(root, "packages/delivery-wiki-cli/package.json"));
  if (npm.name !== "@grewety/delivery-wiki" || npm.version !== version) throw new Error("Release tag does not match the npm package");
  const changelog = (await readFile(path.join(root, "CHANGELOG.md"), "utf8")).replace(/\r\n/g, "\n");
  const sections = changelog.split(/^## /m).slice(1).filter((entry) => entry.split("\n", 1)[0].trim() === tag);
  if (sections.length !== 1) throw new Error("Expected one changelog section for the release tag");
  const changes = sections[0].slice(tag.length).trim();
  for (const heading of headings) {
    if (changes.split("\n").filter((line) => line === `### ${heading}`).length !== 1) throw new Error(`Missing or duplicate changelog category: ${heading}`);
  }
  const packages = await discoverSkillPackages({ root });
  const skillVersions = new Map(await Promise.all(packages.map(async ({ name, directory }) =>
    [name, await canonicalSkillVersion(directory)])));
  const marketplace = await readJson(path.join(root, ".claude-plugin/marketplace.json"));
  const catalog = await readJson(path.join(output, "downloads/index.json"));
  const categories = {
    skills: new Map(packages.map(({ name }) => [`${name}.zip`, name])),
    plugins: new Map(marketplace.plugins.map(({ name }) => [`${name}.plugin.zip`, name])),
    starters: new Map([["delivery-wiki-starter.zip", "delivery-wiki-starter"]]),
  };
  const expected = new Map([
    ...Object.values(categories).flatMap((category) => [...category.keys()].map((file) => [file, `downloads/${file}`])),
    ["install.sh", "install.sh"], ["install.ps1", "install.ps1"],
  ]);
  const { assets } = await readJson(path.join(output, "checksums.json"));
  if (!Array.isArray(assets) || assets.length !== expected.size || new Set(assets.map(({ file }) => file)).size !== expected.size) {
    throw new Error("Unexpected release asset inventory");
  }
  const assetHashes = new Map(assets.map(({ file, sha256 }) => [file, sha256]));
  for (const [category, expectedFiles] of Object.entries(categories)) {
    const entries = catalog[category];
    if (!Array.isArray(entries) || entries.length !== expectedFiles.size ||
        new Set(entries.map(({ file }) => file)).size !== entries.length ||
        entries.some(({ name, file, sha256 }) => !expectedFiles.has(file) ||
          expectedFiles.get(file) !== name || assetHashes.get(file) !== sha256)) {
      throw new Error(`Download catalog ${category} differs from release inventory`);
    }
  }
  const sortedAssets = [...assets].sort((a, b) => byName(a.file, b.file));
  for (const asset of sortedAssets) {
    if (expected.get(asset.file) !== asset.path || !/^[a-f0-9]{64}$/.test(asset.sha256)) throw new Error("Invalid release asset entry");
    const file = path.join(output, asset.path);
    if (!(await lstat(file)).isFile() || sha256(await readFile(file)) !== asset.sha256) throw new Error(`Release asset digest differs: ${asset.file}`);
  }
  const sums = sortedAssets.map(({ file, sha256 }) => `${sha256}  ${file}\n`).join("");
  if (await readFile(path.join(output, "SHA256SUMS.txt"), "utf8") !== sums) throw new Error("SHA256SUMS.txt differs from verified release assets");
  await verifyBuiltSources(root, output, packages, marketplace);
  const source = `${project}/releases/download/${tag}`;
  const lines = [
    `# ${tag}`, "", "## Highlights and changes", "", changes, "", "## Quick start", "",
    "Use Node 22+ and Git. Review the installer and its preview before authorizing writes.", "",
    `${code.repeat(3)}sh`, `curl -fsSL ${source}/install.sh | sh -s -- --version ${tag}`, code.repeat(3), "",
    `${code.repeat(3)}powershell`, `$env:DELIVERY_WIKI_VERSION = "${tag}"; irm ${source}/install.ps1 | iex`, code.repeat(3), "",
    "When the corresponding npm version has been published, run:", "",
    `${code.repeat(3)}sh`, `npx @grewety/delivery-wiki@${version} init ./delivery-wiki`, code.repeat(3), "",
    `For manual setup, download [the starter ZIP](${source}/delivery-wiki-starter.zip) and [SHA256SUMS.txt](${source}/SHA256SUMS.txt). Compare the ZIP's SHA-256 to its exact entry before extracting in a scratch directory.`, "",
    "## Skill and Claude bundle inventory", "", "| Bundle | Version | Skills |", "| --- | --- | ---: |",
    ...[...marketplace.plugins].sort((a, b) => byName(a.name, b.name)).map(({ name, version, skills }) => `| ${name} | ${version} | ${skills.length} |`),
    "", "| Skill | Version | Package files |", "| --- | --- | ---: |",
    ...[...packages].sort((a, b) => byName(a.name, b.name)).map(({ name, files }) => `| ${name} | ${skillVersions.get(name)} | ${files.length} |`),
    "", "## Upgrade and verification", "",
    "The wiki requires Node 22+ and Git. The repository OpenSpec workflow requires OpenSpec 2.4.2 on Node 22.20.0+.",
    "Before dispatch, Supervisor hosts must pass doctor and wave-plan --readiness-lint against the project OpenSpec minimum.",
    "For an existing vault, use the candidate skill's `wiki.mjs upgrade --root <vault> --dry-run` and follow the packaged bootstrap and migration runbook before applying any changes.",
    "On Linux, use `sha256sum` on a downloaded asset. On macOS, use `shasum -a 256`. In PowerShell, use `Get-FileHash -Algorithm SHA256`. Compare with the published inventory.",
    "A local build verifies these assets. Check GitHub Releases and npm separately for live availability.", "",
    "## Release assets and SHA-256", "", "| Asset | SHA-256 |", "| --- | --- |",
    ...sortedAssets.map(({ file, sha256 }) => `| [${file}](${source}/${file}) | ${code}${sha256}${code} |`),
    "", `[SHA256SUMS.txt](${source}/SHA256SUMS.txt) covers the installers and ZIPs.`, "",
  ];
  return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === script) {
  try {
    const { values } = parseArgs({ options: {
      tag: { type: "string" }, dist: { type: "string", default: "dist" }, out: { type: "string" },
    } });
    const notes = await buildReleaseNotes({ root: path.dirname(path.dirname(script)), output: path.resolve(values.dist), tag: values.tag });
    if (values.out) await writeFile(values.out, notes, { flag: "wx" });
    else process.stdout.write(notes);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
