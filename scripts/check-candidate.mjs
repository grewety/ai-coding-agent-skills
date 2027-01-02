import { physicalLines } from "./instruction-headroom.mjs";
import limits from "./limits.json" with { type: "json" };
import {
  constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync,
} from "node:fs";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { unzipSync } from "fflate";
import { parse as parseYaml } from "yaml";
import { buildWellKnownSkills, discoverSkillPackages } from "./build-well-known-skills.mjs";
import { canonicalSkillVersion } from "./build-distribution.mjs";
import {
  adviseScriptLength, packagedScriptPath, scriptExtension,
  checkArchiveProjection as checkProjectedArchive, checkByteCaps as checkSizes, checkDocTestPaths as checkGuideTestPaths,
  checkStaticContracts as checkContracts, companionGuides, filesBelow, inside, packageFileMaximum, safePath,
} from "./check-candidate-contracts.mjs";
import { firstUndeclaredIdentifier } from "./script-static-scope.mjs";
import { checkModifiedSpecSemantics } from "./spec-semantic-lint.mjs";
import { projectSpec } from "./project-openspec-spec.mjs";
import { checkHostPaths, run } from "./candidate-subprocess.mjs";
import { checkFixtureDurationParity } from "./fixture-duration-parity.mjs";
import { createMatrixParity } from "./matrix-parity.mjs";
import { checkRecursiveCleanupRetries as scanRecursiveCleanup } from "./recursive-cleanup-check.mjs";
import { checkScriptSinks, rootScript } from "./check-candidate-sinks.mjs";
import { readClosed, safePath as safeArtifactPath, writeClosed }
  from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";
import { gitEnvironment } from "../skills/software-development/openspec-delivery/scripts/git-environment.mjs";
import { validCapabilityPath } from "../skills/software-development/openspec-delivery/scripts/planning-inventory.mjs";

export { checkModifiedSpecSemantics };
export { lintScriptSinks } from "./check-candidate-sinks.mjs";
export { checkHostPaths, probeHostPaths } from "./candidate-subprocess.mjs";

const reviewer = "autonomous-implementation-review";
const sharedScripts = ["agent-discovery.mjs", "agent-configuration.mjs", "low-touch-policy.mjs", "record-io.mjs"];
const version = "(\\d+\\.\\d+\\.\\d+)";
const guidePins = {
  "openspec-delivery": "(?:openspec-delivery|delivery)",
  "openspec-next": "(?:openspec-next|next)(?:\\s+is)?",
  "openspec-development": "openspec-development(?:\\s+plugin)?",
  [reviewer]: "(?:autonomous-implementation-review|core skill|orchestration)",
  "autonomous-orchestration": "autonomous-orchestration(?:\\s+plugin)?(?:\\s+is)?",
};
const endpointPath = path.join(".well-known", "skills");
const posix = (file) => file.split(path.sep).join("/");
const list = (output) => output.toString("utf8").split("\0").filter(Boolean);

function git(repo, args, timeout) {
  return run("git", args, { cwd: repo, env: gitEnvironment(process.env), timeout });
}

function read(repo, name, encoding = "utf8") {
  return readFileSync(regularRepositoryFile(repo, name), encoding);
}

function regularRepositoryFile(repo, name) {
  const file = safePath(repo, name);
  if (!inside(repo, realpathSync(file)) || !lstatSync(file).isFile()) {
    throw new Error(`Expected a regular repository file: ${name}`);
  }
  return file;
}

export const checkMatrixParity = createMatrixParity({
  exists: (repo, name) => lstatSync(safePath(repo, name), { throwIfNoEntry: false }) !== undefined,
  read,
  parseYaml,
});

export function checkShardInventory(repo, { fail }) {
  const tests = safePath(repo, "tests");
  if (!lstatSync(tests).isDirectory()) throw Error("Expected a tests directory");
  const suites = new Set(readdirSync(tests).filter(name => name.endsWith(".test.mjs")).sort());
  const weights = JSON.parse(read(repo, "scripts/shard-weights.json"));
  const platforms = {};
  for (const platform of ["win32", "darwin"]) {
    const table = weights[platform];
    if (!table || typeof table !== "object" || Array.isArray(table)) {
      throw Error(`Invalid ${platform} table in scripts/shard-weights.json`);
    }
    const uncalibrated = [...suites].filter(name => !Object.hasOwn(table, name));
    const stale = Object.keys(table).filter(name => !suites.has(name)).sort();
    platforms[platform] = { uncalibrated, stale };
    const issues = Object.entries(platforms[platform]).flatMap(([kind, names]) =>
      names.map(name => `${kind} tests/${name}`));
    if (issues.length) fail(`${platform}: ${issues.join(", ")}. Recalibrate scripts/shard-weights.json.`);
    for (const [file, ms] of Object.entries(table)) {
      if (!Number.isSafeInteger(ms) || ms < 100) fail(`${platform}: invalid weight for tests/${file} (minimum 100 ms)`);
    }
  }
  return { platforms };
}

// Estimate the largest indivisible suite per shard. Whole-file spans can
// overlap, and a fixture worker peak already accounts for parallel execution.
export function checkBlacksmithWall(files, calibration, partition, workers, { warn }) {
  const rows = [];
  for (const [platform, total, capacity] of [["win32", 12, 4], ["darwin", 2, 6]]) {
    const layout = platform + "/" + total;
    const { spansMs, provisionalMs = {} } = calibration[layout];
    for (const [name, ms] of Object.entries(provisionalMs)) {
      if (!Number.isSafeInteger(ms) || ms < 100) throw Error("Invalid provisional calibration for " + name);
      if (Object.hasOwn(spansMs, name)) throw Error("Conflicting measured and provisional calibration for " + name);
    }
    const active = { ...spansMs, ...provisionalMs };
    if (Object.keys(active).length !== files.length || files.some(file =>
      !Object.hasOwn(active, file) || !Number.isFinite(active[file]) || active[file] <= 0)) {
      throw Error("Missing, stale or invalid Blacksmith calibration for " + layout);
    }
    const shards = partition(files, total, platform);
    for (const [index, names] of shards.entries()) {
      const estimates = names.map(file => {
        const jobs = workers([file], platform, capacity);
        const parallel = jobs.length > 1;
        if (!jobs.length || (parallel && jobs.some(job => !Number.isFinite(job.duration) || job.duration <= 0))) {
          throw Error("Invalid worker calibration for " + file);
        }
        if (!parallel) {
          const source = Object.hasOwn(provisionalMs, file) ? "provisional" : "file span";
          return { file, source, peakMs: active[file] };
        }
        // Historical worker weights may come from another runner. A measured
        // file spans every worker from first start to last exit on this OS.
        const workerPeakMs = Math.max(...jobs.map(job => job.duration));
        const peakMs = Math.min(workerPeakMs, spansMs[file] ?? Infinity);
        const source = peakMs < workerPeakMs ? "file span" : "worker peak";
        return { file, source, peakMs };
      });
      const peak = estimates.reduce((a, b) => a.peakMs >= b.peakMs ? a : b);
      const shard = index + 1;
      rows.push({ platform, shard, total, ...peak });
      if (peak.peakMs > limits.ciBlacksmithWallWarnMs) {
        const level = peak.peakMs > limits.ciBlacksmithWallMaxMs ? "over target" : "headroom";
        warn(`${platform} ${shard}/${total} ${peak.file}: ${peak.source} ${peak.peakMs} ms (${level})`);
      }
    }
  }
  return rows;
}

function scriptReader(repo) {
  // Share one promise for the raw bytes per path and per candidate run.
  // Consumers decode for analysis and keep the original bytes for export.
  const cache = new Map();
  const flag = constants.O_RDONLY | constants.O_NONBLOCK | (constants.O_NOFOLLOW ?? 0);
  const load = async name => {
    const target = regularRepositoryFile(repo, name);
    return rootScript.test(name) ? readClosed(target) : readFile(target, { flag });
  };
  return name => {
    if (!cache.has(name)) cache.set(name, load(name));
    return cache.get(name);
  };
}

export function checkRecursiveCleanupRetries(repo, report, now, readScript = scriptReader(repo)) {
  return scanRecursiveCleanup(repo, report, async name => (await readScript(name)).toString("utf8"), now);
}

export async function inspectPackages(repo, packages, { record, fail, warn, deferLineWarnings = false }, readScript = scriptReader(repo)) {
  const copies = new Map();
  const inventories = new Map();
  // These documented commands explicitly select a separate installed companion.
  const companions = {
    "openspec-delivery/scripts/review-direct-worktree.mjs": reviewer,
    "openspec-delivery/scripts/review-candidate.mjs": reviewer,
    "openspec-delivery/scripts/run-implementer.mjs": reviewer,
    "openspec-delivery/scripts/handover-write.mjs": "release-train-supervisor",
    "openspec-next/../openspec-delivery/scripts/delivery-cli.mjs": "openspec-delivery",
    "release-train-supervisor/scripts/wiki.mjs": "wiki-delivery-sync",
    "wiki-delivery-sync/scripts/change-name.mjs": "openspec-delivery",
  };
  for (const { name, directory } of packages) inventories.set(name, new Set(filesBelow(directory)));
  for (const { name, directory } of packages) {
    const files = inventories.get(name);
    const prefix = posix(path.relative(repo, directory));
    const label = file => `${prefix}/${file}`;
    const cap = (file, size, maximum, headroom, unit) => {
      const message = `${file}: ${size}/${maximum} ${unit}`;
      if (size > maximum) fail(message);
      else if (size >= headroom) warn(unit === "files" || file.includes("/scripts/")
        ? `${message} (headroom warning at ${headroom}; consider splitting by domain)` : message);
    };
    const skillBytes = read(repo, label("SKILL.md"), null);
    const skill = skillBytes.toString("utf8");
    const skillMdLines = physicalLines(skill);
    record({ skill: name, files: files.size, skillChars: skill.length, skillBytes: skillBytes.length, skillMdLines });
    cap(label("SKILL.md"), skillBytes.length, limits.skillMdMaxBytes, limits.skillMdWarnBytes, "bytes");
    cap(label("SKILL.md"), skillMdLines, limits.skillMdMaxLines, limits.skillMdMaxLines, "lines");
    cap(prefix, files.size, packageFileMaximum(name), limits.packageFileWarn, "files");
    if (name === reviewer) {
      const adapters = read(repo, label("references/terminal-adapters.md"));
      const herdr = /<a id="herdr"><\/a>([\s\S]*?)<a id="openspec"><\/a>/.exec(adapters);
      if (!herdr) fail(`${prefix}: missing bounded Herdr section`);
    }
    for (const file of files) {
      const script = scriptExtension.test(file);
      const packagedScript = packagedScriptPath.test(file);
      if (packagedScript) {
        const info = lstatSync(path.join(directory, file));
        if (!info.isFile()) { fail(label(file) + ": expected a regular file"); continue; }
        cap(label(file), info.size, limits.scriptMaxBytes, limits.scriptWarnBytes, "bytes");
      }
      const guide = file === "SKILL.md" || /^references\/.*\.md$/.test(file);
      if (!script && !guide) continue;
      let bytes;
      if (script) {
        try { bytes = await readScript(label(file)); } catch { fail(`${label(file)}: unable to read script`); continue; }
        if (bytes === null || bytes === undefined) { fail(`${label(file)}: unable to read script`); continue; }
      }
      const source = bytes?.toString("utf8") ?? (file === "SKILL.md" ? skill : read(repo, label(file)));
      if (!deferLineWarnings && script && packagedScript) adviseScriptLength(label(file), source, warn);
      const references = guide
        ? [...source.matchAll(/(?<![\w/.-])((?:\.{1,2}\/)*scripts\/[\w./-]+\.mjs)\b/g)]
          .map(([, target]) => target.startsWith(".") ? path.posix.normalize(path.posix.join(path.posix.dirname(file), target)) : target)
        : [...source.matchAll(/(?:\b(?:import|export)\s*[^;]*?\bfrom\s*|\bimport\s*(?:\(\s*)?|\bnew URL\(\s*)["'](\.{1,2}\/[\w./-]+\.mjs)["']/g)]
          .map(([, target]) => path.posix.normalize(path.posix.join(path.posix.dirname(file), target)));
      for (const target of new Set(references)) {
        const owner = companions[`${name}/${target}`] ?? name;
        const companionTarget = target.startsWith(`../${owner}/`) ? target.slice(owner.length + 4) : target;
        if (!inventories.get(owner)?.has(companionTarget)) fail(`${label(file)} references missing package script ${target}`);
      }
      if (!file.startsWith("scripts/") || !file.endsWith(".mjs")) continue;
      const basename = path.posix.basename(file);
      if (!sharedScripts.includes(basename)) continue;
      const first = copies.get(basename);
      if (!first) copies.set(basename, { file: label(file), bytes });
      else if (!first.bytes.equals(bytes)) fail(`${label(file)} differs byte-for-byte from ${first.file}`);
    }
  }
}

export async function checkVersions(repo, packages, fail) {
  const catalog = JSON.parse(read(repo, ".claude-plugin/marketplace.json"));
  const versions = new Map(await Promise.all(packages.map(async ({ name, directory }) => [name, await canonicalSkillVersion(directory)])));
  const pin = (file, name, actual) => {
    if (!versions.has(name) || actual !== versions.get(name)) {
      fail(`${file} pins ${name} to ${actual ?? "no version"}, expected ${versions.get(name) ?? "a catalog entry"}`);
    }
  };
  const wikiManifest = "packages/delivery-wiki-cli/package.json";
  pin(wikiManifest, "wiki-delivery-sync", JSON.parse(read(repo, wikiManifest)).version);
  for (const plugin of catalog.plugins) versions.set(plugin.name, plugin.version);
  const packaging = "tests/claude-packaging.test.mjs";
  const tuple = /assert\.deepEqual\(\[deliveryVersion, developmentVersion, reviewerVersion, orchestrationVersion\], (\[[^\n]+?\])\);/.exec(read(repo, packaging));
  const pins = tuple ? JSON.parse(tuple[1]) : [];
  ["openspec-delivery", "openspec-development", reviewer, "autonomous-orchestration"]
    .forEach((name, index) => pin(packaging, name, pins[index]));
  pin(packaging, "delivery-operations",
    new RegExp(`name === "delivery-operations"\\)\\.version, "${version}"`).exec(read(repo, packaging))?.[1]);
  const wellKnown = "tests/well-known-skills.test.mjs";
  const wellKnownSource = read(repo, wellKnown);
  for (const [name, variable] of [["openspec-delivery"], ["openspec-next"], [reviewer],
    ["release-train-supervisor", "supervisorSkill"], ["wiki-delivery-sync", "wikiSkill"]]) {
    const assertion = variable ? `frontmatterField\\(${variable}` : `if \\(skill.name === "${name}"\\) assert.equal\\(frontmatterField\\(source`;
    pin(wellKnown, name, new RegExp(`${assertion}, "version"\\), "${version}"\\)`).exec(wellKnownSource)?.[1]);
  }
  const releaseNotes = "tests/release-notes.test.mjs";
  const releaseRows = read(repo, releaseNotes).replaceAll("\\|", "|").replaceAll("\\.", ".");
  const fileCounts = new Map(packages.map(({ name, files }) => [name, files.length]));
  for (const name of ["wiki-delivery-sync", "openspec-delivery", reviewer]) {
    const row = new RegExp(`\\| ${name} \\| ${version} \\| (\\d+) \\|`).exec(releaseRows);
    pin(releaseNotes, name, row?.[1]);
    if (Number(row?.[2]) !== fileCounts.get(name)) {
      fail(`${releaseNotes} pins ${name} to ${row?.[2] ?? "no count"} files, expected ${fileCounts.get(name)}`);
    }
  }
  const observe = (file, patterns) => {
    const source = read(repo, file).replaceAll("`", "");
    for (const [name, pattern] of Object.entries(patterns)) {
      const matches = [...source.matchAll(new RegExp(`(?<![\\w-])${pattern}\\s+${version}(?![\\w-]|\\.\\d)`, "gi"))];
      for (const actual of new Set(matches.map(match => match[1]))) pin(file, name, actual);
      if (!matches.length) pin(file, name);
    }
  };
  for (const file of companionGuides) observe(file, guidePins);
  observe("docs/claude-reviewer.md", {
    [reviewer]: guidePins[reviewer], "autonomous-orchestration": guidePins["autonomous-orchestration"],
  });
  observe("docs/delivery-operations.md", {
    "delivery-operations": "version of the bundle is", "release-train-supervisor": "Supervisor is",
    "wiki-delivery-sync": "wiki sync\\s+is",
  });
  observe("README.md", {
    "delivery-operations": "bundle is", "release-train-supervisor": "Supervisor is",
    "wiki-delivery-sync": "wiki sync\\s+is", "intent-driven-testing": "intent-driven-testing",
  });
  observe("docs/claude-installation.md", {
    "delivery-operations": "delivery-operations is", "release-train-supervisor": "Supervisor is",
    "wiki-delivery-sync": "wiki sync\\s+is",
  });
  observe("docs/openspec-workflow.md", {
    "delivery-operations": "delivery-operations\\s+bundle\\s+is",
    "release-train-supervisor": "Supervisor\\s+is", "wiki-delivery-sync": "wiki sync\\s+is",
  });
  const documentation = "tests/documentation.test.mjs";
  const documentationSource = read(repo, documentation).replaceAll("\\.", ".");
  pin(documentation, "delivery-operations",
    new RegExp('assert\\.match\\(source, /' + version + '/\\)').exec(documentationSource)?.[1]);
  pin(documentation, "release-train-supervisor",
    new RegExp('assert\\.match\\(source, /Supervisor is ' + version + '/\\)').exec(documentationSource)?.[1]);
}

function resolveBase(repo, base, timeout) {
  const selected = base ?? "origin/main";
  if (!selected || selected.startsWith("-") || /[\x00-\x1f]/u.test(selected)) throw new Error("Invalid base ref");
  const sha = git(repo, ["rev-parse", "--verify", "--end-of-options", `${selected}^{commit}`], timeout).toString().trim();
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(sha)) throw new Error("Invalid base commit");
  return sha;
}

async function checkScriptStaticScope(repo, packages, fail, readScript) {
  const start = performance.now();
  let files = 0;
  const rootScripts = path.join(repo, "scripts");
  const rootInventory = lstatSync(rootScripts, { throwIfNoEntry: false })?.isDirectory() ? filesBelow(rootScripts) : [];
  for (const file of rootInventory.filter(file => /\.(?:mjs|cjs|js)$/i.test(file))) {
    const name = `scripts/${file}`;
    files++;
    try {
      const found = firstUndeclaredIdentifier((await readScript(name)).toString("utf8"));
      if (found) fail(`${name}:${found.line}: Undeclared identifier '${found.name}'`);
    } catch (error) {
      fail(`${name}: ${error.message}`);
    }
  }
  for (const { relativePath, files: inventory } of packages) {
    for (const file of inventory) {
      if (!file.startsWith("scripts/") || !/\.(?:mjs|cjs|js)$/i.test(file)) continue;
      const name = `skills/${posix(relativePath)}/${file}`;
      files++;
      try {
        const found = firstUndeclaredIdentifier((await readScript(name)).toString("utf8"));
        if (!found) continue;
        fail(`${name}:${found.line}: Undeclared identifier '${found.name}'`);
      } catch (error) {
        fail(`${name}: ${error.message}`);
      }
    }
  }
  return { files, durationMs: Math.round(performance.now() - start) };
}

function candidatePaths(repo, base, timeout) {
  const untracked = new Set(list(git(repo, ["ls-files", "--others", "--exclude-standard", "-z"], timeout)));
  const paths = new Set([
    ...list(git(repo, ["diff", "--no-ext-diff", "--no-renames", "--name-only", "-z", base, "--"], timeout)),
    ...untracked,
  ]);
  return { paths, untracked };
}

export function collectExportFiles(repo, base, timeout, readBytes = name => read(repo, name, null),
  changed = candidatePaths(repo, base, timeout).paths) {
  const tracked = new Set(list(git(repo, ["ls-files", "-z", "--", "tests"], timeout)));
  const files = new Map();
  for (const name of [...new Set([...changed, ...tracked])].sort()) {
    const file = safePath(repo, name);
    const info = lstatSync(file, { throwIfNoEntry: false });
    if (!info) continue; // A removal has no working-tree postimage.
    if (!info.isFile() || !inside(repo, realpathSync(file))) throw new Error(`Unsafe export input: ${name}`);
    const tree = name.startsWith("tests/") && !tracked.has(name) ? "context" : "target";
    files.set(`${tree}/${name}`, name);
  }
  return new Map([...files].map(([key, name]) => [key, readBytes(name)]));
}

// Only the simple, canonical ADDED form qualifies. Other forms use archive.
function promotionBytes(source, capability) {
  const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(source);
  if (!text.endsWith("\n") || /[\x00-\x09\x0b-\x1f\x7f]| \n|<!--|\x60{3}|~~~/.test(text)) return null;
  const [title, purposeHeading, purpose, operation, ...blocks] = text.slice(0, -1).split("\n\n");
  if (title !== "# Spec Delta" || purposeHeading !== "## Purpose" || operation !== "## ADDED Requirements" ||
      !/^[\p{L}\p{N}].* [\p{L}\p{N}].*$/u.test(purpose) ||
      /\b(?:TBD|TODO|FIXME|placeholder)\b/i.test(purpose)) return null;

  const requirements = new Set();
  let scenarios;
  for (let i = 0; i < blocks.length; i++) {
    const requirement = /^### Requirement: (\S.*)$/.exec(blocks[i]);
    if (requirement) {
      if (scenarios?.size === 0 || requirements.has(requirement[1]) || / #+$/.test(requirement[1])) return null;
      requirements.add(requirement[1]);
      scenarios = new Set();
      const statement = blocks[++i];
      if (!statement || !/^[\p{L}\p{N}].*\b(?:SHALL|MUST) \S.+$/u.test(statement)) return null;
      continue;
    }
    const [heading, when, then, ...rest] = blocks[i].split("\n");
    const scenario = /^#### Scenario: (\S.*)$/.exec(heading);
    if (!scenarios || !scenario || scenarios.has(scenario[1]) || / #+$/.test(heading) ||
        !/^- \*\*WHEN\*\* \S/.test(when) || !/^- \*\*THEN\*\* \S/.test(then) ||
        !rest.every(line => /^- \*\*AND\*\* \S/.test(line))) return null;
    scenarios.add(scenario[1]);
  }
  if (!scenarios?.size) return null;
  return Buffer.from([
    "---", "metadata_version: 1", "artifact: spec", `capability: ${capability}`, "---",
    `# ${capability} Specification`, "", purposeHeading, "", purpose, "", "## Requirements", "",
    blocks.join("\n\n"), "",
  ].join("\n"));
}

function promotionPath(repo, name, directory = false) {
  let file = repo;
  const parts = name.split("/");
  for (const [index, part] of parts.entries()) {
    file = safePath(file, part);
    const info = lstatSync(file, { throwIfNoEntry: false });
    if (!info) return false;
    const folder = directory || index < parts.length - 1;
    if (folder ? !info.isDirectory() : !info.isFile() || info.nlink !== 1 || info.size > limits.specMaxBytes) {
      throw new Error(`Unsafe promotion path: ${name}`);
    }
  }
  return true;
}

// A Git link can look like an ordinary file on a core.symlinks=false checkout.
function promotionInventory(repo, base, timeout) {
  function entries(revision) {
    const args = revision ? ["ls-tree", "-rtz", revision] : ["ls-files", "--stage", "-z"];
    const files = new Map();
    for (const record of list(git(repo, [...args, "--", "openspec"], timeout))) {
      const tab = record.indexOf("\t");
      const [mode, second, third] = record.slice(0, tab).split(" ");
      const name = record.slice(tab + 1);
      if (tab < 0 || (!revision && third !== "0") || files.has(name)) {
        throw new Error("Ambiguous Git spec inventory");
      }
      files.set(name, { mode, oid: revision ? third : second });
    }
    return files;
  }
  const original = entries(base);
  const head = entries("HEAD");
  const index = entries();
  function verify(name, directory = false) {
    for (const files of [original, head, index]) {
      for (let part = name; part !== "."; part = path.posix.dirname(part)) {
        const entry = files.get(part);
        if (!entry) continue;
        const allowed = part !== name || directory === true ? ["040000"] :
          directory === "either" ? ["040000", "100644", "100755"] : ["100644", "100755"];
        if (!allowed.includes(entry.mode)) throw new Error(`Unsafe Git mode at ${part}`);
      }
    }
  }
  function matches(name, bytes) {
    for (const files of [head, index]) {
      const entry = files.get(name);
      if (!entry || entry.oid === original.get(name)?.oid) continue;
      if (!bytes || !bytes.equals(git(repo, ["cat-file", "blob", entry.oid], timeout))) return false;
    }
    return true;
  }
  return { original, head, index, verify, matches };
}

async function verifiedArchive(repo, inventory, changed, current, capability, sources, from, timeout) {
  const { original, head, index, verify } = inventory;
  const suffix = `/specs/${capability}/spec.md`;
  if (!original.has(from) || sources.some(name => changed.has(name) || !original.has(name))) return false;
  const blob = name => git(repo, ["cat-file", "blob", original.get(name).oid], timeout);
  for (const sibling of sources) {
    const before = original.get(sibling);
    // Git's diff can normalize line endings and hide a byte change.
    const bytes = await readClosed(safePath(repo, sibling), limits.specMaxBytes);
    if (!bytes.equals(blob(sibling))) return false;
    for (const files of [head, index]) {
      const entry = files.get(sibling);
      if (entry?.oid !== before.oid || entry.mode !== before.mode) return false;
    }
  }
  const change = from.split("/")[2];
  const archives = [...changed].filter(name => name.startsWith("openspec/changes/archive/") && name.endsWith(suffix));
  if (!changed.has(from) || archives.length !== 1) return false;
  const [to] = archives;
  const entry = to.split("/")[3];
  if (!/^\d{4}-\d{2}-\d{2}-/.test(entry) || entry.slice(11) !== change ||
      to !== `openspec/changes/archive/${entry}${suffix}` || original.has(to)) return false;
  verify(from);
  verify(to);
  if (promotionPath(repo, from) || !promotionPath(repo, to)) return false;
  const delta = await readClosed(safePath(repo, to), limits.specMaxBytes);
  if (!delta.equals(blob(from)) || !inventory.matches(to, delta)) return false;
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const expected = original.has(current)
    ? Buffer.from(projectSpec(decoder.decode(blob(current)), decoder.decode(delta), change, capability))
    : promotionBytes(delta, capability);
  return expected && inventory.matches(current, expected) &&
    expected.equals(await readClosed(safePath(repo, current), limits.specMaxBytes));
}

async function checkMainSpecEdits(repo, changed, base, timeout, fail) {
  let inventory;
  for (const current of changed) {
    // Git lists the link itself when it replaces a directory, hiding its children.
    if (/^openspec(?:\/specs(?:\/[^/]+)?)?$/.test(current)) {
      inventory ??= promotionInventory(repo, base, timeout);
      const info = lstatSync(safePath(repo, current), { throwIfNoEntry: false });
      const spec = `${current}/spec.md`;
      const directory = current === "openspec" || current === "openspec/specs" ||
        [inventory.original, inventory.head, inventory.index].some(files => files.has(spec)) ||
        (info?.isDirectory() && lstatSync(safePath(repo, spec), { throwIfNoEntry: false }));
      inventory.verify(current, directory ? true : "either");
      if (info?.isSymbolicLink() || (directory && info && !info.isDirectory())) {
        fail(`Unsafe promotion path: ${current}`);
      }
      continue;
    }
    const match = /^openspec\/specs\/([^/]+)\/spec\.md$/.exec(current);
    if (!match) continue;
    inventory ??= promotionInventory(repo, base, timeout);
    inventory.verify(current);
    inventory.verify("openspec/changes", true);
    const hasChanges = promotionPath(repo, "openspec/changes", true);
    const capability = match[1];
    // Include unchanged sources. A second active change makes attribution ambiguous.
    const sources = [];
    const changes = hasChanges ? readdirSync(safePath(repo, "openspec/changes"), { withFileTypes: true }) : [];
    for (const change of changes) {
      if (change.name === "archive") continue;
      const root = `openspec/changes/${change.name}`;
      inventory.verify(root, !change.isFile());
      if (change.isFile()) continue;
      const delta = `${root}/specs/${capability}/spec.md`;
      inventory.verify(delta);
      if (promotionPath(repo, delta)) sources.push(delta);
    }
    // A missing worktree source may be an unstaged archive of a base delta.
    // A new or modified Git-only source can never be part of that move.
    const missing = new Set();
    for (const files of [inventory.original, inventory.head, inventory.index]) {
      for (const name of files.keys()) {
        if (/^openspec\/changes\/(?!archive\/)[^/]+\/specs\/[^/]+\/spec\.md$/.test(name) &&
            name.endsWith(`/specs/${capability}/spec.md`) && !sources.includes(name)) missing.add(name);
      }
    }
    for (const name of missing) {
      inventory.verify(name);
      if (!inventory.matches(name, null)) fail(`Conflicting active delta: ${name}`);
    }
    if (!sources.length) continue;
    const [delta] = sources;
    if (validCapabilityPath(capability) && promotionPath(repo, current)) {
      if (missing.size) {
        const [from] = missing;
        if (missing.size === 1 &&
            await verifiedArchive(repo, inventory, changed, current, capability, sources, from, timeout)) continue;
      } else if (!inventory.original.has(current) && sources.length === 1) {
        const source = await readClosed(safePath(repo, delta), limits.specMaxBytes);
        const expected = promotionBytes(source, capability);
        if (expected && inventory.matches(delta, source) && inventory.matches(current, expected) &&
            expected.equals(await readClosed(safePath(repo, current), limits.specMaxBytes))) continue;
      }
    }
    fail(`${current} was edited alongside active delta ${delta}. Apply active deltas through OpenSpec archive.`);
  }
}

function runOpenSpec(repo, timeout) {
  const args = ["validate", "--all", "--strict"];
  const opts = { cwd: repo, env: { ...process.env, OPENSPEC_TELEMETRY: "0" }, optional: true, timeout };
  if (process.platform !== "win32") return run("openspec", args, opts);
  return runWindowsTool("openspec", "node_modules/@fission-ai/openspec/bin/openspec.js", args, opts);
}

function runWindowsTool(name, entry, args, opts) {
  // npm-generated Windows shims need a shell. Run their Node entry point directly.
  const isFile = (file) => statSync(file, { throwIfNoEntry: false })?.isFile();
  for (const directory of (process.env.PATH ?? "").split(path.delimiter).filter(path.isAbsolute)) {
    const executable = path.join(directory, `${name}.exe`);
    if (isFile(executable)) return run(executable, args, opts);
    if (![".cmd", ".ps1"].some(ext => isFile(path.join(directory, name + ext)))) continue;
    const script = path.basename(directory).toLowerCase() === ".bin"
      ? path.join(path.dirname(directory), entry.slice("node_modules/".length))
      : path.join(directory, entry);
    if (isFile(script)) return run(process.execPath, [script, ...args], opts);
    // Unknown shims may invoke arbitrary shell code or point outside the npm layout.
  }
  return null;
}

async function buildBaseline(repo, base, scratch, timeout) {
  const baseline = path.join(scratch, "baseline-source");
  const archive = unzipSync(git(repo, ["archive", "--format=zip", base, "skills"], timeout));
  for (const [name, bytes] of Object.entries(archive)) {
    if (name.endsWith("/")) continue;
    if (!name.startsWith("skills/")) throw new Error("Unexpected baseline archive entry");
    const file = safePath(baseline, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, bytes, { flag: "wx" });
  }
  return (await buildWellKnownSkills({ root: baseline, output: path.join(scratch, "baseline") })).endpoint;
}

async function checkHermes(repo, base, scratch, output, built, timeout) {
  const scanner = "scripts/check-skill-security.py";
  const localScanner = lstatSync(path.join(repo, scanner), { throwIfNoEntry: false });
  const parityScript = JSON.parse(read(repo, "package.json")).scripts?.["test:hermes:parity"];
  if (!localScanner && !parityScript) return { status: "skipped", reason: "No Hermes parity runner configured" };
  const baseline = await buildBaseline(repo, base, scratch, timeout);
  const candidate = built ? path.join(output, endpointPath) : (await buildWellKnownSkills({ root: repo, output })).endpoint;
  const env = { ...process.env, HERMES_SOURCE: realpathSync(path.resolve(process.env.HERMES_SOURCE)) };
  let report;
  if (localScanner) {
    if (!localScanner.isFile() || !inside(repo, realpathSync(path.join(repo, scanner)))) {
      throw new Error("Hermes scanner entry must be a regular repository file");
    }
    const args = ["-B", path.join(repo, scanner), "--baseline-endpoint", baseline, "--endpoint", candidate];
    const opts = { cwd: scratch, env, optional: true, timeout: timeout ?? 120_000 };
    // Execute the candidate repository's scanner with the trusted Hermes source and scratch endpoints.
    const python = process.platform === "win32" ? ["python", "python3"] : ["python3", "python"];
    const stdout = run(python[0], args, opts) ?? run(python[1], args, opts);
    if (!stdout) throw new Error("Hermes parity requires Python");
    report = JSON.parse(stdout.toString("utf8"));
  } else {
    const cwd = path.join(scratch, "parity-runner");
    for (const name of new Set(list(git(repo, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], timeout)))) {
      const source = safePath(repo, name);
      const info = lstatSync(source, { throwIfNoEntry: false });
      if (!info) continue;
      if (!info.isFile() || !inside(repo, realpathSync(source))) throw new Error(`Unsafe parity runner input: ${name}`);
      const target = safePath(cwd, name);
      mkdirSync(path.dirname(target), { recursive: true });
      copyFileSync(source, target, constants.COPYFILE_EXCL);
    }
    const opts = { cwd, env: { ...env, npm_config_cache: path.join(scratch, "npm-cache"), npm_config_offline: "true" },
      timeout: timeout ?? 120_000 };
    const args = ["--silent", "run", "test:hermes:parity", "--", "--baseline-endpoint", baseline, "--endpoint", candidate];
    const stdout = process.platform === "win32" ? runWindowsTool("npm", "node_modules/npm/bin/npm-cli.js", args, opts) : run("npm", args, opts);
    if (!stdout) throw new Error("Hermes parity runner requires npm");
    report = JSON.parse(stdout.toString("utf8"));
  }
  if (report.addedFindings !== 0 || report.ok === false) throw new Error("Hermes parity requires zero added findings");
  return { addedFindings: 0 };
}

export function checkByteCaps(repo, report, readImpl = read, packagesInspected = false,
  readScript = async name => readImpl(repo, name, null)) {
  return checkSizes(repo, report, readImpl, packagesInspected, readScript);
}

export function checkStaticContracts(repo, fail) {
  return checkContracts(repo, fail, read);
}

export function checkArchiveProjection(repo, report) {
  return checkProjectedArchive(repo, report, read);
}

export function checkDocTestPaths(repo, report) {
  return checkGuideTestPaths(repo, report, read);
}

export async function checkCandidate({
  repo = fileURLToPath(new URL("..", import.meta.url)),
  base, skipBuild = false, skipOpenspec = false, skipHermes = false, timeoutMs, recursiveCleanupNow,
} = {}) {
  const start = performance.now();
  const checks = [];
  const failures = [];
  const warnings = [];
  const check = async (name, action) => {
    const initial = failures.length;
    const details = [];
    const fail = message => failures.push({ check: name, message });
    const warn = message => warnings.push({ check: name, message });
    try {
      const result = await action({ record: info => details.push(info), fail, warn });
      checks.push({ name, status: failures.length > initial ? "failed" : "passed", ...result,
        ...(details.length ? { details } : {}) });
    } catch (error) {
      fail(error.message);
      checks.push({ name, status: "failed" });
    }
  };
  const skip = reason => ({ status: "skipped", reason });
  const result = () => ({
    ok: !failures.length, durationMs: Math.round(performance.now() - start), checks, failures, warnings,
    headroomAlerts: warnings.filter(({ check }) =>
      ["packages", "byte_caps", "archive_projection", "recursive_cleanup_retries", "blacksmith_wall"].includes(check)),
  });
  let revision;
  await check("repository", () => {
    if (timeoutMs !== undefined && (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2_147_483_647)) {
      throw new Error("--timeout-ms must be an integer from 1 to 2147483647");
    }
    if (!repo || !statSync(repo, { throwIfNoEntry: false })?.isDirectory()) {
      throw new Error("--repo must name an existing directory");
    }
    repo = realpathSync(repo);
    if (path.relative(repo, realpathSync(git(repo, ["rev-parse", "--show-toplevel"], timeoutMs).toString().trim()))) {
      throw new Error("--repo must name a Git worktree root");
    }
    revision = resolveBase(repo, base, timeoutMs);
    return { base: revision };
  });
  if (revision) {
    const readScript = scriptReader(repo);
    let paths;
    const changed = () => paths ??= candidatePaths(repo, revision, timeoutMs);
    await check("recursive_cleanup_retries", report => checkRecursiveCleanupRetries(repo, report, recursiveCleanupNow, readScript));
    let packages;
    let packagesInspected = false;
    await check("packages", async (report) => {
      packages = await discoverSkillPackages({ root: repo });
      // The full gate attributes line advisories to byte_caps for both root and packaged scripts.
      await inspectPackages(repo, packages, { ...report, deferLineWarnings: true }, readScript);
      packagesInspected = true;
    });
    if (packages) {
      await check("script_static_scope", ({ fail }) => checkScriptStaticScope(repo, packages, fail, readScript));
      if (checks.at(-1).status === "failed") return result();
      await check("versions", ({ fail }) => checkVersions(repo, packages, fail));
    }
    await check("static_contracts", ({ fail }) => checkStaticContracts(repo, fail));
    await check("doc_test_paths", report => checkDocTestPaths(repo, report));
    await check("script_sast_sinks", report =>
      checkScriptSinks(repo, revision, timeoutMs, report, { readScript, git, list }, changed()));
    await check("byte_caps", async report => {
      await checkSizes(repo, report, read, packagesInspected, readScript);
      if (lstatSync(safePath(repo, "README.md"), { throwIfNoEntry: false })?.isFile()) {
        const bytes = read(repo, "README.md", null).length;
        if (bytes >= limits.readmeWarnBytes) {
          report.warn(`README.md: ${bytes} bytes (headroom warning at ${limits.readmeWarnBytes})`);
        }
      }
    });
    await check("main_spec_edits", ({ fail }) => checkMainSpecEdits(repo, changed().paths, revision, timeoutMs, fail));
    await check("archive_projection", report => checkArchiveProjection(repo, report));
    await check("matrix_parity", report => checkMatrixParity(repo, report));
    await check("shard_inventory", report => checkShardInventory(repo, report));
    await check("blacksmith_wall", async report => {
      if (!lstatSync(path.join(repo, "tests/test-shards.mjs"), { throwIfNoEntry: false })) {
        return skip("tests/test-shards.mjs is absent");
      }
      const load = name => import(pathToFileURL(regularRepositoryFile(repo, name)).href);
      const { activeCalibration, partitionTestFiles } = await load("scripts/test-shard.mjs");
      const { shardedFixtureJobs } = await load("tests/test-shards.mjs");
      const weights = JSON.parse(read(repo, "scripts/shard-weights.json"));
      const files = readdirSync(safePath(repo, "tests")).filter(name => name.endsWith(".test.mjs")).sort();
      const calibration = activeCalibration(weights.calibration);
      const shards = checkBlacksmithWall(files, calibration, partitionTestFiles, shardedFixtureJobs, report);
      return { run: calibration.run, shards };
    });
    await check("fixture_duration_parity", () => checkFixtureDurationParity(repo, { read, run, timeoutMs }));
    await check("export_host_paths", async ({ fail }) => {
      const readExport = async name => name.endsWith(".mjs") ? readScript(name) : read(repo, name, null);
      const pending = collectExportFiles(repo, revision, timeoutMs, readExport, changed().paths);
      const files = new Map(await Promise.all([...pending].map(async ([name, bytes]) => [name, await bytes])));
      checkHostPaths(files, repo, timeoutMs).forEach(fail);
      return { files: files.size, hosts: ["native", "linux-tmp"] };
    });
    await check("openspec", ({ warn }) => {
      if (skipOpenspec) return skip("--skip-openspec");
      if (runOpenSpec(repo, timeoutMs) !== null) return;
      const reason = "OpenSpec CLI unavailable on PATH. Strict validation was skipped.";
      warn(reason);
      return skip(reason);
    });
    await check("openspec_metadata", () => {
      if (skipOpenspec) return skip("--skip-openspec");
      run(process.execPath, ["scripts/validate-openspec-metadata.mjs", "--require-issue"], { cwd: repo, timeout: timeoutMs ?? 60_000 });
    });
    const hermesReason = skipHermes ? "--skip-hermes" : !process.env.HERMES_SOURCE ? "HERMES_SOURCE is unset" : null;
    let scratch;
    try {
      await check("scratch", () => {
        if (skipBuild && hermesReason) return skip("No scratch output required");
        const temp = realpathSync(os.tmpdir());
        if (inside(repo, temp)) throw new Error("OS temp directory must be outside the repository");
        scratch = mkdtempSync(path.join(temp, "check-candidate-"));
      });
      const output = scratch && path.join(scratch, "candidate");
      let built = false;
      await check("build", () => {
        if (skipBuild) return skip("--skip-build");
        if (!output) return skip("Scratch directory unavailable");
        run(process.execPath, ["scripts/build-distribution.mjs", "--out", output], { cwd: repo, timeout: timeoutMs ?? 60_000 });
        built = true;
      });
      await check("hermes_parity", () => hermesReason || !output
        ? skip(hermesReason ?? "Scratch directory unavailable")
        : checkHermes(repo, revision, scratch, output, built, timeoutMs));
    } finally {
      if (scratch) await check("scratch_cleanup", () => rmSync(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 }));
    }
  }
  return result();
}

async function reportPath(value) {
  if (!value.trim() || /[\x00-\x1f\x7f]/u.test(value) || !path.basename(value) ||
      [".", ".."].includes(path.basename(value)) || value.endsWith(path.sep) ||
      (process.platform === "win32" && value.endsWith("/"))) {
    throw new Error("--out must name a report file");
  }
  const file = path.resolve(value);
  const components = file.slice(path.parse(file).root.length).split(path.sep);
  if (components.some(part => part.toLowerCase() === ".git") ||
      (process.platform === "win32" && components.some(part =>
        /[<>:"|?*]|[. ]$/u.test(part) || /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/iu.test(part)))) {
    throw new Error("Unsafe --out path");
  }
  await safeArtifactPath(file, true);
  const info = lstatSync(file, { throwIfNoEntry: false });
  if (info && !info.isFile()) throw new Error("--out must name a regular file");
  return file;
}

async function writeReport(file, json) {
  const stage = mkdtempSync(path.join(path.dirname(file), ".candidate-report-"));
  const stagedFile = path.join(stage, "report.tmp");
  let primaryError;
  try {
    await writeClosed(stagedFile, Buffer.from(json, "utf8"));
    await safeArtifactPath(file, true);
    renameSync(stagedFile, file);
  } catch (error) {
    primaryError = error;
    throw error;
  } finally {
    try {
      rmSync(stage, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
    } catch (cleanupError) {
      if (!primaryError) throw cleanupError;
    }
  }
}

async function main() {
  const { values } = parseArgs({ options: {
    help: { type: "boolean" }, json: { type: "boolean" }, repo: { type: "string" }, base: { type: "string" }, "timeout-ms": { type: "string" },
    "skip-build": { type: "boolean" }, "skip-openspec": { type: "boolean" }, "skip-hermes": { type: "boolean" },
    out: { type: "string", multiple: true },
  } });
  if (values.help) {
    console.log("Usage: node scripts/check-candidate.mjs [--repo PATH] [--base REF] [--timeout-ms MS] [--json]\n" +
      "       [--out PATH] [--skip-build] [--skip-openspec] [--skip-hermes]\n" +
      "  --repo PATH  Git worktree root (defaults to the script's checkout)\n" +
      "  --out PATH   Atomically write a UTF-8 JSON report");
    return;
  }
  if (values.out?.length > 1) throw new Error("Specify --out only once");
  const output = values.out ? await reportPath(values.out[0]) : undefined;
  const result = await checkCandidate({
    repo: values.repo, base: values.base, skipBuild: values["skip-build"],
    skipOpenspec: values["skip-openspec"], skipHermes: values["skip-hermes"],
    timeoutMs: values["timeout-ms"] === undefined ? undefined : Number(values["timeout-ms"]),
  });
  const json = JSON.stringify(result, null, 2) + "\n";
  if (output) await writeReport(output, json);
  if (values.json) process.stdout.write(json);
  else {
    for (const check of result.checks) console.log(`${check.name}: ${check.status}${check.reason ? ` (${check.reason})` : ""}`);
    for (const { check, message } of result.warnings) console.log(`Warning [${check}]: ${message}`);
    for (const { check, message } of result.failures) console.error(`Failure [${check}]: ${message}`);
    console.log(`Candidate check ${result.ok ? "passed" : "failed"} in ${result.durationMs} ms`);
  }
  process.exitCode = result.ok ? 0 : 1;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
