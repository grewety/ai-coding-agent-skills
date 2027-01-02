import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { appendFile, cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { unzipSync, zipSync } from "fflate";
import { buildDistribution } from "../scripts/build-distribution.mjs";
import { buildReleaseNotes } from "../scripts/build-release-notes.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const tag = "v1.52.1";

test("large test review release names the reviewer and bundle versions", async () => {
  const notes = await readFile(path.join(root, "CHANGELOG.md"), "utf8");
  assert.match(notes, /every changed hunk.*autonomous-implementation-review. 0\.44\.4.*autonomous-orchestration. 1\.34\.4.*#1322/);
});

test("Wave-Train tick release records both package versions", async () => {
  const notes = await readFile(path.join(root, "CHANGELOG.md"), "utf8");
  assert.match(notes, /tick --once.*release-train-supervisor. 1\.34\.0 .*delivery-operations. 1\.61\.0.*#1244/);
});

async function releaseSource(directory, source = root) {
  await mkdir(directory);
  for (const relative of ["skills", ".claude-plugin", "packages", "scripts/installers", "LICENSE", "CHANGELOG.md"]) {
    await cp(path.join(source, relative), path.join(directory, relative), { recursive: true,
      filter: (file) => path.basename(file) !== "dist" });
  }
  if (source !== root) return directory;
  const file = path.join(directory, "CHANGELOG.md");
  const contents = await readFile(file, "utf8");
  const sections = contents.replace(/\r\n/g, "\n").split(/^## /m);
  if (sections.some((section) => section.split("\n", 1)[0] === tag)) return directory;
  const unreleased = sections.find((section) => section.startsWith("Unreleased\n"));
  const pagination = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1211)"));
  assert.match(pagination ?? "", /1\.42\.3[\s\S]*1\.56\.2/u);
  const recovery = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1330)"));
  assert.match(unreleased, /0\.44\.3.*1\.34\.2.*1\.34\.3.*1\.34\.2.*#1301/u);
  assert.match(contents, /1\.42\.0.*1\.52\.0.*#1173/u);
  assert.match(contents, /1\.39\.0.*1\.29\.0.*#1042/u);
  const guardrail = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1329, #1335)"));
  assert.match(guardrail ?? "", /guardrail.*1\.52\.1.*1\.73\.1/iu);
  const fleet = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1228)"));
  assert.match(fleet ?? "", /1\.42\.4[\s\S]*1\.56\.4/u);
  const roles = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1235)"));
  assert.match(roles ?? "", /1\.43\.0[\s\S]*1\.58\.0/u);
  const context = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1245)"));
  const handover = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1263)"));
  const stall = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1288)"));
  assert.match(stall ?? "", /stall.*1\.37\.0.*1\.68\.0/u);
  const guard = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1270)"));
  assert.match(guard ?? "", /tick\.guard.*1\.36\.1.*1\.64\.1/u);
  assert.match(handover ?? "", /--schema.*1\.36\.0.*1\.64\.0/u);
  const rotation = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1292)"));
  assert.match(rotation ?? "", /private rotation documents.*1\.49\.0.*1\.67\.0/u);
  const controls = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1318)"));
  const push = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1336)"));
  assert.match(push ?? "", /webhook.*Hermes.*1\.40\.0.*1\.73\.0/u);
  const waves = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1317)"));
  assert.match(waves ?? "", /--wave-launch.*--batch-grant.*1\.39\.0.*1\.72\.0/u);
  assert.match(controls ?? "", /Pause and resume.*1\.52\.0.*1\.71\.0/u);
  const pitfalls = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1296)"));
  assert.match(pitfalls ?? "", /candidate headroom.*1\.50\.0.*1\.69\.0/u);
  const promotion = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1287)"));
  assert.match(promotion ?? "", /next_promotion_policy: after-wave.*1\.48\.0.*1\.66\.0/u);
  const dual = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1262)"));
  assert.match(dual ?? "", /brief-review-record.*1\.46\.0.*1\.63\.0/u);
  const acl = unreleased?.split("\n\n").find(paragraph => paragraph.includes("(#1252)"));
  assert.match(acl ?? "", /1\.35\.0.*1\.45\.0.*1\.62\.0/u);
  assert.match(context ?? "", /1\.44\.0.*1\.60\.0/u);
  // Exercise the future tagged release without changing the source changelog.
  await appendFile(file, `\n## ${tag}\n\n### Features\n\n${controls}\n\n${pitfalls}\n\n${stall}\n\n${handover}\n\n${dual}\n\n${acl}\n\n${context}\n\n${roles}\n\n### Fixes\n\n${guardrail}\n\n${recovery}\n\n${fleet}\n\n${pagination}\n\n### Documentation\n\n### Operations and governance\n`);
  return directory;
}

test("release notes are deterministic, complete and bind the actual assets", async (t) => {
  const scratch = await mkdtemp(path.join(tmpdir(), "wiki-release-fixture-"));
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const output = path.join(scratch, "dist");
  const config = { root: await releaseSource(path.join(scratch, "source")), output, tag };
  const { catalog } = await buildDistribution({ root, output });
  const first = await buildReleaseNotes(config);
  assert.equal(first, await buildReleaseNotes(config));
  assert.match(first, /assess-control.*1\.34\.3.*1\.34\.3.*0\.44\.5.*1\.34\.5.*#1330/);
  assert.match(first, /Pause and resume.*1\.52\.0.*1\.71\.0/u);
  assert.match(first, /guardrail.*1\.52\.1.*1\.73\.1/iu);
  assert.match(first, /candidate headroom.*1\.50\.0.*1\.69\.0/u);
  assert.match(first, /stalled Herdr Core and Orca Supervisors.*1\.37\.0.*1\.68\.0/u);
  assert.match(first, /OpenSpec 2\.4\.2 on Node 22\.20\.0\+/);
  assert.match(first, /\| capability-wireframes \| 1\.5\.2 \|/);
  assert.match(first, /\| openspec-next \| 0\.11\.6 \|/);
  assert.match(first, /\| release-train-supervisor \| 1\.40\.1 \| 50 \|/);
  assert.match(first, /\| delivery-operations \| 1\.73\.1 \| 2 \|/);
  assert.match(first, /\| wiki-delivery-sync \| 1\.52\.1 \| 59 \|/);
  assert.match(first, /\| openspec-delivery \| 1\.34\.4 \| 53 \|/);
  assert.match(first, /\| openspec-development \| 1\.34\.4 \| 4 \|/);
  assert.match(first, /\| autonomous-implementation-review \| 0\.44\.6 \| 47 \|/);
  assert.match(first, /\| autonomous-orchestration \| 1\.34\.6 \| 1 \|/);
  for (const expectation of ["### Documentation",
    "https://github.com/grewety/ai-coding-agent-skills/releases/download/v1.52.1/install.sh",
    'DELIVERY_WIKI_VERSION = "v1.52.1"', "@grewety/delivery-wiki@1.52.1 init",
    "wiki.mjs upgrade --root <vault> --dry-run", "Get-FileHash -Algorithm SHA256"]) {
    assert.ok(first.includes(expectation), expectation);
  }
  const rows = [...first.matchAll(/^\| \[([^\]]+)\]\([^\n]+\) \| `([a-f0-9]{64})` \|$/gm)];
  const checksumMap = new Map(rows.map(([, file, sha256]) => [file, sha256]));
  const files = [...catalog.skills, ...catalog.plugins, ...catalog.starters].map(({ file }) => [file, `downloads/${file}`]);
  files.push(["install.sh", "install.sh"], ["install.ps1", "install.ps1"]);
  assert.equal(rows.length, files.length);
  assert.equal(checksumMap.size, files.length);
  for (const [file, relative] of files) {
    const bytes = await readFile(path.join(output, relative));
    assert.equal(checksumMap.get(file), createHash("sha256").update(bytes).digest("hex"), file);
  }
  assert.equal((await readFile(path.join(output, "SHA256SUMS.txt"), "utf8")).split("\n").filter(Boolean).length,
    catalog.skills.length + catalog.plugins.length + catalog.starters.length + 2);
  await assert.rejects(() => buildReleaseNotes({ ...config, tag: "v01.8.1" }), /exact vX.Y.Z tag/);
  await assert.rejects(() => buildReleaseNotes({ ...config, tag: "v1.8.2" }), /does not match/);
  const changedSource = await releaseSource(path.join(scratch, "changed-source"), config.root);
  // Retain the previous installer tag fixture independently of the current source pins.
  const manifest = path.join(changedSource, "packages/delivery-wiki-cli/package.json");
  const current = await readFile(manifest, "utf8");
  await writeFile(manifest, JSON.stringify({ ...JSON.parse(current), version: "1.30.0" }));
  const changelog = path.join(changedSource, "CHANGELOG.md");
  await writeFile(changelog, (await readFile(changelog, "utf8")).replace("## " + tag, "## v1.30.0"));
  const previous = await buildReleaseNotes({ root: changedSource, output, tag: "v1.30.0" });
  for (const expectation of ["https://github.com/grewety/ai-coding-agent-skills/releases/download/v1.30.0/install.sh",
    'DELIVERY_WIKI_VERSION = "v1.30.0"', "@grewety/delivery-wiki@1.30.0 init"]) {
    assert.ok(previous.includes(expectation), expectation);
  }
  await writeFile(manifest, current);
  await cp(path.join(config.root, "CHANGELOG.md"), changelog);
  const skill = path.join(changedSource, "skills/delivery-operations/release-train-supervisor/SKILL.md");
  await writeFile(skill, (await readFile(skill, "utf8")).replace(/^version: .+$/m, "version: 9.9.9"));
  await assert.rejects(() => buildReleaseNotes({ ...config, root: changedSource }), /canonical source: release-train-supervisor\.zip/);
  await appendFile(path.join(output, "install.sh"), "# changed\n");
  await assert.rejects(() => buildReleaseNotes(config), /asset digest differs: install.sh/);
});

test("distribution refuses direct and aliased installer-source overlap without changing templates", {
  skip: process.platform === "win32",
}, async (t) => {
  const scratch = await mkdtemp(path.join(tmpdir(), "wiki-installer-overlap-"));
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const source = path.join(scratch, "source");
  const installers = path.join(source, "scripts/installers");
  const alias = path.join(scratch, "alias");
  await mkdir(installers, { recursive: true });
  await cp(path.join(root, "scripts/installers"), installers, { recursive: true });
  await symlink(installers, alias, "dir");
  const names = ["install.sh", "install.ps1", "stage.mjs"];
  const snapshot = () => Promise.all(names.map((name) => readFile(path.join(installers, name))));
  const before = await snapshot();
  for (const output of [installers, path.join(alias, "nested")]) {
    await assert.rejects(() => buildDistribution({ root: source, output }), /overlap installer source/);
    assert.deepEqual(await snapshot(), before);
  }
});

test("release notes reject cross-category entries and plugin README drift with matching checksums", async (t) => {
  const scratch = await mkdtemp(path.join(tmpdir(), "wiki-release-catalog-"));
  t.after(() => rm(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
  const output = path.join(scratch, "dist");
  const config = { root: await releaseSource(path.join(scratch, "source")), output, tag };
  const { catalog } = await buildDistribution({ root, output });
  const catalogPath = path.join(output, "downloads", "index.json");
  const swapped = structuredClone(catalog);
  [swapped.skills[0], swapped.plugins[0]] = [swapped.plugins[0], swapped.skills[0]];
  await writeFile(catalogPath, JSON.stringify(swapped));
  await assert.rejects(() => buildReleaseNotes(config), /Download catalog skills differs/);
  const renamed = structuredClone(catalog);
  renamed.starters[0].name = "renamed-starter";
  await writeFile(catalogPath, JSON.stringify(renamed));
  await assert.rejects(() => buildReleaseNotes(config), /Download catalog starters differs/);

  const plugin = catalog.plugins[0];
  const pluginFile = path.join(output, "downloads", plugin.file);
  const files = unzipSync(await readFile(pluginFile));
  files["README.md"] = Buffer.from("Different wrapper guidance\n");
  const archive = zipSync(files);
  const sum = createHash("sha256").update(archive).digest("hex");
  await writeFile(pluginFile, archive);
  const sumsPath = path.join(output, "SHA256SUMS.txt");
  const checksumsPath = path.join(output, "checksums.json");
  const checksums = JSON.parse(await readFile(checksumsPath, "utf8"));
  checksums.assets.find(({ file }) => file === plugin.file).sha256 = sum;
  await writeFile(sumsPath, (await readFile(sumsPath, "utf8")).replace(`${plugin.sha256}  ${plugin.file}`, `${sum}  ${plugin.file}`));
  await writeFile(checksumsPath, JSON.stringify(checksums));
  plugin.sha256 = sum;
  await writeFile(catalogPath, JSON.stringify(catalog));
  await assert.rejects(() => buildReleaseNotes(config), /Built asset differs from canonical source: .*\.plugin\.zip/);
});
