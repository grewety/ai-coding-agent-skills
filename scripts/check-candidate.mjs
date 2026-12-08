import { spawnSync } from "node:child_process";
import {
  constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, realpathSync, rmSync, statSync, writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { unzipSync } from "fflate";
import { parse as parseYaml } from "yaml";
import { buildWellKnownSkills, discoverSkillPackages } from "./build-well-known-skills.mjs";
import { canonicalSkillVersion } from "./build-distribution.mjs";
import { checkExportHostPaths } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-preflight.mjs";
import { readClosed } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";
import { gitEnvironment } from "../skills/software-development/openspec-delivery/scripts/git-environment.mjs";

const reviewer = "autonomous-implementation-review";
const delivery = "openspec-delivery";
const preflightFileCaps = new Map([[delivery, 49], [reviewer, 50]]);
const sharedScripts = ["agent-discovery.mjs", "agent-configuration.mjs", "low-touch-policy.mjs", "record-io.mjs"];
const version = "(\\d+\\.\\d+\\.\\d+)";
const guidePins = {
  "openspec-delivery": "(?:openspec-delivery|delivery)",
  "openspec-next": "(?:openspec-next|next)(?:\\s+is)?",
  "openspec-development": "openspec-development(?:\\s+plugin)?",
  [reviewer]: "(?:autonomous-implementation-review|core skill|orchestration)",
  "autonomous-orchestration": "autonomous-orchestration(?:\\s+plugin)?(?:\\s+is)?",
};
const companionGuides = [
  "README.md", "docs/claude-installation.md", "docs/openspec-installation.md",
  "docs/openspec-workflow.md", "docs/worker-runtime.md",
];
const endpointPath = path.join(".well-known", "skills");
const posix = (file) => file.split(path.sep).join("/");
const list = (output) => output.toString("utf8").split("\0").filter(Boolean);

function run(command, args, { cwd, env = process.env, optional = false, input, timeout = 20_000 } = {}) {
  const result = spawnSync(command, args, { cwd, env, input, shell: false, windowsHide: true,
    maxBuffer: 32 * 1024 * 1024, timeout });
  if (optional && result.error?.code === "ENOENT") return null;
  if (result.error?.code === "ETIMEDOUT") throw new Error(`${path.basename(command)} timed out after ${timeout} ms`);
  if (result.error) throw new Error(`${path.basename(command)}: ${result.error.code}`);
  if (result.status !== 0) {
    const output = (result.stderr.length ? result.stderr : result.stdout).toString("utf8").trim();
    throw new Error(`${path.basename(command)} exited ${result.status ?? result.signal}: ${output.slice(-2000)}`);
  }
  return result.stdout;
}

function git(repo, args, timeout) {
  return run("git", args, { cwd: repo, env: gitEnvironment(process.env), timeout });
}

function inside(root, target) {
  const relative = path.relative(root, target);
  return !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(`..${path.sep}`);
}

function safePath(root, name) {
  if (/[\\:\x00-\x1f]/u.test(name) || name.split("/").some(part => !part || part === "." || part === "..")) {
    throw new Error("Invalid repository-relative path");
  }
  return path.join(root, name);
}

function read(repo, name) {
  const file = safePath(repo, name);
  if (!inside(repo, realpathSync(file)) || !lstatSync(file).isFile()) {
    throw new Error(`Expected a regular repository file: ${name}`);
  }
  return readFileSync(file, "utf8");
}

function filesBelow(directory, prefix = "") {
  return readdirSync(directory, { withFileTypes: true })
    .sort((a, b) => a.name < b.name ? -1 : a.name === b.name ? 0 : 1)
    .flatMap(entry => {
      const name = prefix + entry.name;
      if (entry.isDirectory()) return filesBelow(path.join(directory, entry.name), name + "/");
      if (entry.isFile()) return [name];
      throw new Error(`Unsupported inventory entry: ${name}`);
    });
}

export async function inspectPackages(repo, packages, { record, fail, warn }) {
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
      else if (size >= headroom) warn(message);
    };
    const skill = read(repo, label("SKILL.md"));
    record({ skill: name, files: files.size, skillChars: skill.length });
    const preflightFileCap = preflightFileCaps.get(name);
    cap(prefix, files.size, preflightFileCap ?? 50, 46, "files");
    if (name === reviewer) {
      cap(label("SKILL.md"), skill.length, 6499, 5800, "characters");
      const adapters = read(repo, label("references/terminal-adapters.md"));
      const herdr = /<a id="herdr"><\/a>([\s\S]*?)<a id="openspec"><\/a>/.exec(adapters);
      if (!herdr) fail(`${prefix}: missing bounded Herdr section`);
      else cap(label("references/terminal-adapters.md#herdr"), herdr[1].length, 6499, 5800, "characters");
    }
    for (const file of files) {
      const script = file.endsWith(".mjs");
      if (file.startsWith("scripts/") && (script || preflightFileCap !== undefined)) {
        const maximum = name === delivery && file === "scripts/change-guard.mjs" ? 50_000 :
          preflightFileCap === undefined ? 54_999 : 55_000;
        cap(label(file), statSync(path.join(directory, file)).size, maximum, 49_500, "bytes");
      }
      const guide = file === "SKILL.md" || /^references\/.*\.md$/.test(file);
      if (!script && !guide) continue;
      const source = file === "SKILL.md" ? skill : read(repo, label(file));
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
      if (!file.startsWith("scripts/") || !script) continue;
      const basename = path.posix.basename(file);
      if (!sharedScripts.includes(basename)) continue;
      const bytes = readFileSync(path.join(directory, file));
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

export function checkStaticContracts(repo, fail) {
  const reviewerRoot = "skills/autonomous-ai-agents/autonomous-implementation-review";
  const deliveryRoot = "skills/software-development/openspec-delivery";
  const check = (file, required, forbidden = []) => {
    const source = read(repo, file);
    for (const pattern of required) {
      if (!pattern.test(source)) fail(file + " is missing the contract " + pattern);
    }
    for (const pattern of forbidden) {
      if (pattern.test(source)) fail(file + " violates the contract " + pattern);
    }
  };
  const reviewCommand = /worktree_review_cli" --repo WORKTREE --base BASE_SHA --head HEAD_SHA --implementer-family openai --client claude --model claude-opus-5-5 --prompt-file PROMPT/;
  check(reviewerRoot + "/SKILL.md", [
    /Iteration budget exhausted/, /never self-continues or\s+switches role/is, /Stop discovery once/,
    /Reuse.*evidence/, /installed.*version.*source/s, reviewCommand,
  ]);
  check(reviewerRoot + "/references/terminal-adapters.md", [
    /Before reservation or any mutating pane command/, /timed.out.*cancelled.*unanswered/is,
    /sole candidate.*exec.*never.*consent/is, /--orchestrator/, /--selection/,
    /terminal-adapters\.md#lifecycle-watch/, /herdr_lifecycle_watch\.mjs/, /--inspect/,
    /resolveLegacyRouteRequest/, /retired-route/, /--wait-armed/, /notify=true/, /inconclusive_fast/,
    /--resume-from/, /never poll, run .herdr agent wait., or inject input/, /issue #141194/i,
    /per-handoff\s+operator approval/i, /only handoff authority/i, /watcher receipt never authorizes a role handoff/i,
  ], [/\| python3/]);
  check(deliveryRoot + "/SKILL.md", [reviewCommand, /archive-change --input ARCHIVE_INPUT/]);
  const integration = deliveryRoot + "/references/integration.md";
  const source = read(repo, integration).replaceAll("\r\n", "\n");
  const archive = source.split("## Single-change archive")[1] ?? "";
  if (!["--skip-specs", "openspec validate --all --strict", "npm run validate:openspec -- --require-issue"]
    .every(command => archive.includes(command))) {
    fail(integration + " is missing the single-change archive commands");
  }
  const prePush = source.split("### Review before push\n")[1]?.split("\n## ")[0]?.replace(/\s+/g, " ") ?? "";
  if (!/Before the first .*git push.* or .*gh pr create.*local gates.*independent read-only review.*exact SHA/.test(prePush) ||
      !/Repeat the required exact-head gates and independent review.*rebase/.test(prePush)) {
    fail(integration + " is missing the exact-head pre-push review contract");
  }
  check("docs/worker-runtime.md", [/## Windows Core implementer/, /windowsCoreSha256/, /Windows Job\s+Object/]);
  check("docs/delivery-operations.md", [/worker-runtime\.md#windows-core-implementer/]);
  for (const file of companionGuides.filter(file => file !== "docs/worker-runtime.md")) {
    check(file, [
      /references\/worker-handoff\.md/, /scripts\/worker-handoff\.mjs/,
      /references\/terminal-adapters\.md/, /scripts\/terminal-adapters\.mjs/,
      /terminal-adapters reference includes profile preparation/i,
    ]);
  }
}

function resolveBase(repo, base, timeout) {
  const selected = base ?? "origin/main";
  if (!selected || selected.startsWith("-") || /[\x00-\x1f]/u.test(selected)) throw new Error("Invalid base ref");
  const sha = git(repo, ["rev-parse", "--verify", "--end-of-options", `${selected}^{commit}`], timeout).toString().trim();
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(sha)) throw new Error("Invalid base commit");
  return sha;
}

const sinkMethods = new Set([
  "readFile", "readFileSync", "writeFile", "writeFileSync", "appendFile", "appendFileSync",
  "open", "openSync", "createReadStream", "createWriteStream",
]);
const sinkExemptions = new Set([
  "check-candidate.mjs", "build-distribution.mjs", "build-well-known-skills.mjs", "build-release-notes.mjs",
  "install-local-skills.mjs", "validate-openspec-metadata.mjs", "verify-pages-parity.mjs", "archive-change.mjs",
]);
const fsModule = /^(?:"(?:node:)?fs(?:\/promises)?"|'(?:node:)?fs(?:\/promises)?')$/;
const identifier = /^[A-Za-z_$][\w$]*$/;
const unquote = value => /^["']/.test(value ?? "") ? value.slice(1, -1) : value;

function scriptTokens(source) {
  const tokens = [];
  const next = /(\s+|#![^\r\n]*|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|[A-Za-z_$][\w$]*|\d[\w.]*|=>|\?\.|&&|\|\||[^\s]/gy;
  const templateChunk = /(?:\\[\s\S]|\$(?!\{)|[^`\\$])*(?:\$\{|`|$)/y;
  // Each active interpolation tracks its own nested code braces.
  const interpolationDepths = [];
  const regexLiteral = /\/(?:\\[^\r\n]|\[(?:\\[^\r\n]|[^\]\\\r\n])*\]|[^/[\r\n\\])+\/[a-z]*/y;
  const beforeRegex = new Set([undefined, "(", "[", "{", "=", ":", ",", ";", "!", "?", "&&", "||", "return", "throw", "=>"]);
  let line = 1;
  for (let match; (match = next.exec(source));) {
    let value = match[0];
    if (!match[1]) {
      const depth = interpolationDepths.length - 1;
      if (value === "`" || (value === "}" && interpolationDepths[depth] === 0)) {
        if (value === "}") interpolationDepths.pop();
        templateChunk.lastIndex = next.lastIndex;
        const chunk = templateChunk.exec(source);
        if (chunk) {
          value += chunk[0];
          next.lastIndex = templateChunk.lastIndex;
          if (value.endsWith("${")) interpolationDepths.push(0);
        }
      } else if (depth >= 0 && value === "{") {
        interpolationDepths[depth]++;
      } else if (depth >= 0 && value === "}") {
        interpolationDepths[depth]--;
      }
      const previous = tokens.at(-1)?.value;
      const afterCase = previous === "case" && ![".", "?."].includes(tokens.at(-2)?.value);
      if (value === "/" && (beforeRegex.has(previous) || previous?.endsWith("${") || afterCase)) {
        regexLiteral.lastIndex = match.index;
        const regex = regexLiteral.exec(source);
        if (regex) {
          value = regex[0];
          next.lastIndex = regexLiteral.lastIndex;
        }
      }
      tokens.push({ value, line });
    }
    line += value.split(/\r\n|[\n\r\u2028\u2029]/u).length - 1;
  }
  return tokens;
}

function lintScriptSinks(source, name, fail) {
  const tokens = scriptTokens(source);
  const at = index => tokens[index]?.value;
  const namespaces = new Set();
  const direct = new Map();
  // Resolve direct ESM imports. This check is lexical and does not infer
  // bindings through user-defined wrappers or runtime property lookups.
  for (let index = 0; index < tokens.length; index++) {
    if (at(index) !== "import" || !/^[{*A-Za-z_$]/.test(at(index + 1) ?? "")) continue;
    let end = index + 1;
    while (at(end) && /^(?:[{},*]|[A-Za-z_$][\w$]*)$/.test(at(end))) end++;
    if (at(end - 1) !== "from" || !fsModule.test(at(end))) continue;
    if (identifier.test(at(index + 1))) namespaces.add(at(index + 1));
    for (let binding = index + 1; binding < end - 1; binding++) {
      if (at(binding + 1) === "as" && ["*", "default", "promises"].includes(at(binding))) {
        namespaces.add(at(binding + 2));
      } else if (sinkMethods.has(at(binding)) && ["{", ","].includes(at(binding - 1))) {
        direct.set(at(binding + 1) === "as" ? at(binding + 2) : at(binding), at(binding));
      }
    }
  }
  for (let index = 0; index < tokens.length; index++) {
    if ([".", "?."].includes(at(index - 1))) continue;
    let call = index + 1;
    let sink = direct.get(at(index));
    if (namespaces.has(at(index))) {
      if ([".", "?."].includes(at(call)) && at(call + 1) === "promises") call += 2;
      if ([".", "?."].includes(at(call)) && at(call + 1) !== "[") {
        sink = at(call + 1);
        call += 2;
      } else {
        if (at(call) === "?.") call++;
        if (at(call) === "[" && /^["']/.test(at(call + 1) ?? "") && at(call + 2) === "]") {
          sink = unquote(at(call + 1));
          call += 3;
        }
      }
    }
    if (at(call) === "?.") call++;
    if (!sinkMethods.has(sink) || at(call) !== "(" || [")", undefined].includes(at(call + 1))) continue;
    let argument = call + 1;
    while (at(argument) === "(") argument++;
    const first = at(argument) ?? "";
    const literal = /^["']/.test(first) || (first.length > 1 && first.startsWith("`") && first.endsWith("`"));
    const descriptor = /^(?:\d(?:_?\d)*|0x[\da-f](?:_?[\da-f])*|0o[0-7](?:_?[0-7])*|0b[01](?:_?[01])*|descriptor)$/i.test(first);
    const end = argument + 1 + (argument - call - 1);
    if ((literal || descriptor) && tokens.slice(argument + 1, end).every(token => token.value === ")") &&
        [",", ")"].includes(at(end))) continue;
    fail(`${name}:${tokens[index].line}: ${sink} uses a dynamic path. Use readClosed/writeClosed for file I/O or lstatSync for metadata.`);
  }
}

async function checkScriptSinks(repo, base, timeout, fail) {
  const start = performance.now();
  const maxBytes = 55_000;
  const committed = list(git(repo, ["diff", "--no-ext-diff", "--no-renames", "--name-only", "-z", base, "HEAD", "--", "scripts"], timeout));
  const local = list(git(repo, ["status", "--porcelain=v1", "--no-renames", "--untracked-files=all", "-z", "--", "scripts"], timeout))
    .map(entry => entry.slice(3));
  for (const name of [...new Set([...committed, ...local])].sort()) {
    if (!/^scripts\/[^/]+\.mjs$/.test(name) || sinkExemptions.has(path.posix.basename(name))) continue;
    const file = safePath(repo, name);
    let source;
    let stat;
    try {
      stat = lstatSync(file, { throwIfNoEntry: false });
      if (!stat) continue;
      source = await readClosed(file, maxBytes);
    } catch (error) {
      let detail = error.message;
      // readClosed shares this error between non-regular files and oversized files.
      if (detail === "Unsafe or oversized artifact" && stat) {
        if (!stat.isFile()) detail = "Expected a regular file";
        else if (stat.size > maxBytes) detail = `Script exceeds the inspection size limit (limit ${maxBytes} bytes)`;
      }
      fail(`${name}: ${detail}`);
      continue;
    }
    lintScriptSinks(source.toString("utf8"), name, fail);
  }
  return { durationMs: Math.round(performance.now() - start) };
}

export function collectExportFiles(repo, base, timeout) {
  const changed = list(git(repo, ["diff", "--no-ext-diff", "--no-renames", "--name-only", "-z", base, "--"], timeout));
  const tracked = new Set(list(git(repo, ["ls-files", "-z", "--", "tests"], timeout)));
  const untracked = list(git(repo, ["ls-files", "--others", "--exclude-standard", "-z"], timeout));
  const files = new Map();
  for (const name of [...new Set([...changed, ...tracked, ...untracked])].sort()) {
    const file = safePath(repo, name);
    const info = lstatSync(file, { throwIfNoEntry: false });
    if (!info) continue; // A removal has no working-tree postimage.
    if (!info.isFile() || !inside(repo, realpathSync(file))) throw new Error(`Unsafe export input: ${name}`);
    const tree = name.startsWith("tests/") && !tracked.has(name) ? "context" : "target";
    files.set(`${tree}/${name}`, readFileSync(file));
  }
  return files;
}

export function probeHostPaths(files, repo) {
  const failures = [];
  for (const [name, bytes] of files) {
    try { checkExportHostPaths({ files: new Map([[name, bytes]]) }, [repo]); }
    catch (error) { failures.push(`${name}: ${error.message}`); }
  }
  return failures;
}

export function checkHostPaths(files, repo, timeout) {
  const native = probeHostPaths(files, repo);
  // Set the child temp selectors before Node starts. Keep the actual operator
  // identity and private roots in the second pass.
  const source = `
    import { readFileSync } from "node:fs";
    import { tmpdir } from "node:os";
    const { probeHostPaths } = await import(process.argv[1]);
    if (tmpdir() !== "/tmp") throw new Error("Could not simulate Linux temp root");
    const { repo, entries } = JSON.parse(readFileSync(0, "utf8"));
    const files = entries.map(([name, bytes]) => [name, Buffer.from(bytes, "base64")]);
    console.log(JSON.stringify(probeHostPaths(files, repo)));
  `;
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(?:TEMP|TMP|TMPDIR)$/i.test(key)));
  const simulated = JSON.parse(run(process.execPath, ["--input-type=module", "--eval", source, "--", import.meta.url], {
    env: { ...env, TEMP: "/tmp", TMP: "/tmp", TMPDIR: "/tmp" },
    input: JSON.stringify({ repo, entries: [...files].map(([name, bytes]) => [name, bytes.toString("base64")]) }),
    timeout,
  }));
  return [...new Set([...native, ...simulated])];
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

export function checkByteCaps(repo, { fail, warn }) {
  for (const [directory, matches, maximum, headroom] of [
    ["scripts", file => /^[^/]+\.mjs$/.test(file), Infinity, 49500],
    ["openspec/specs", file => /\/spec\.md$/.test(file), 45000, 38250],
  ]) {
    for (const file of filesBelow(path.join(repo, directory)).filter(matches)) {
      const name = `${directory}/${file}`;
      const size = lstatSync(path.join(repo, name)).size;
      if (size > maximum) fail(`${name}: ${size}/${maximum} bytes`);
      else if (size >= headroom) warn(`${name}: ${size} bytes (headroom warning at ${headroom})`);
    }
  }
}

// Only headings outside fenced Markdown code delimit OpenSpec sections or blocks.
function markdownLines(source) {
  let fence;
  return source.replace(/\r\n?/g, "\n").split("\n").map(line => {
    const marker = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) {
        fence = undefined;
      }
      return { line, fenced: true };
    }
    if (marker) fence = marker[1];
    return { line, fenced: Boolean(fence) };
  });
}

const headingName = name => name.replace(/[ \t]+#+[ \t]*$/, "").trim();
const rawMarkdown = lines => lines.map(({ line }) => line).join("\n");

function markdownBlocks(lines, heading) {
  const blocks = [{ lines: [] }];
  for (const entry of lines) {
    const match = !entry.fenced && heading.exec(entry.line);
    if (match) blocks.push({ name: headingName(match[1]), header: entry.line, lines: [] });
    else blocks.at(-1).lines.push(entry);
  }
  return blocks;
}

const sections = source => markdownBlocks(markdownLines(source), /^##[ \t]+(.+)$/);
const requirementBlocks = lines => markdownBlocks(lines, /^###[ \t]*Requirement:[ \t]*(.+)$/i);
const requirementText = block => [block.header, rawMarkdown(block.lines)].join("\n").trimEnd();

function projectSpec(current, delta, change, capability) {
  const incoming = sections(delta);
  const operation = name => incoming.filter(section => section.name?.toLowerCase() === name);
  const purpose = rawMarkdown(operation("purpose")[0]?.lines ?? []).trim() ||
    ('TBD - created by archiving change ' + change + '. Update Purpose after archive.');
  const baseline = current ?? ('# ' + capability + ' Specification\n\n## Purpose\n\n' + purpose + '\n\n## Requirements\n');
  const existing = sections(baseline);
  const requirementsIndex = existing.findIndex(section => section.name?.toLowerCase() === "requirements");
  if (requirementsIndex < 0) throw new Error("Current spec is missing its Requirements section");
  const requirements = existing[requirementsIndex];
  const [preamble, ...blocks] = requirementBlocks(requirements.lines);
  const byName = new Map(blocks.map(block => [block.name, requirementText(block)]));
  const order = [...byName.keys()];
  let changed = current === undefined;
  for (const { lines } of operation("renamed requirements")) {
    let from;
    for (const { line, fenced } of lines) {
      const match = !fenced && /^[ \t]*[-*+]?[ \t]*(FROM|TO):[ \t]*\x60?###[ \t]*Requirement:[ \t]*(.+?)\x60?[ \t]*$/.exec(line);
      if (!match) continue;
      const name = headingName(match[2]);
      if (match[1] === "FROM" && !from) {
        from = name;
        continue;
      }
      if (match[1] !== "TO" || !from) throw new Error("Unpaired RENAMED requirement");
      if (byName.has(from) && !byName.has(name)) {
        const content = byName.get(from);
        byName.delete(from);
        byName.set(name, '### Requirement: ' + name + '\n' + content.split("\n").slice(1).join("\n"));
        order[order.indexOf(from)] = name;
        changed = true;
      } else if (byName.has(from) || !byName.has(name)) {
        throw new Error("RENAMED requirement conflicts with current spec: " + from + " → " + name);
      }
      from = undefined;
    }
    if (from) throw new Error("Unpaired RENAMED requirement");
  }
  for (const { lines } of operation("removed requirements")) {
    for (const { line, fenced } of lines) {
      if (fenced) continue;
      const match = /^(?:[ \t]*[-*+][ \t]*\x60?)?###[ \t]*Requirement:[ \t]*(.+?)\x60?[ \t]*$/i.exec(line);
      if (match && byName.delete(headingName(match[1]))) {
        order.splice(order.indexOf(headingName(match[1])), 1);
        changed = true;
      }
    }
  }
  for (const kind of ["modified", "added"]) {
    for (const { lines } of operation(kind + " requirements")) {
      for (const block of requirementBlocks(lines).slice(1)) {
        const text = requirementText(block);
        const prior = byName.get(block.name);
        if (prior === text) continue;
        if (kind === "modified" ? prior === undefined : prior !== undefined) {
          throw new Error(kind.toUpperCase() + " requirement conflicts with current spec: " + block.name);
        }
        byName.set(block.name, text);
        if (kind === "added") order.push(block.name);
        changed = true;
      }
    }
  }
  if (!changed) return baseline;
  const joinSections = blocks => blocks.map(({ header, lines }) => [header, rawMarkdown(lines)].filter(Boolean).join("\n")).join("\n");
  const output = [
    joinSections(existing.slice(0, requirementsIndex)).trimEnd(),
    requirements.header,
    rawMarkdown(preamble.lines).trimEnd(),
    ...order.map(name => byName.get(name)),
    joinSections(existing.slice(requirementsIndex + 1)).trim(),
  ].filter(Boolean).join("\n\n");
  return rawMarkdown(markdownLines(output).filter(({ line, fenced }, index, lines) =>
    fenced || line !== "" || lines[index - 1]?.line !== "")).trimEnd() + "\n";
}

export function checkArchiveProjection(repo, { record, fail, warn }) {
  const directory = "openspec/changes";
  const root = lstatSync(safePath(repo, directory), { throwIfNoEntry: false });
  if (!root) return;
  if (!root.isDirectory()) throw new Error("Expected an OpenSpec changes directory");
  const changes = readdirSync(path.join(repo, directory), { withFileTypes: true })
    .filter(entry => entry.name !== "archive" && !entry.name.startsWith("."))
    .sort((a, b) => a.name < b.name ? -1 : a.name === b.name ? 0 : 1);
  for (const change of changes) {
    if (change.isSymbolicLink()) throw new Error("Unsupported active OpenSpec change entry: " + change.name);
    if (!change.isDirectory()) continue;
    const deltas = directory + '/' + change.name + '/specs';
    const entry = lstatSync(safePath(repo, deltas), { throwIfNoEntry: false });
    if (!entry) continue;
    if (!entry.isDirectory()) throw new Error("Expected an OpenSpec delta directory: " + deltas);
    for (const file of filesBelow(safePath(repo, deltas)).filter(name => /^.+\/spec\.md$/.test(name))) {
      const capability = path.posix.dirname(file);
      const deltaPath = deltas + '/' + file;
      const spec = 'openspec/specs/' + file;
      try {
        const current = lstatSync(safePath(repo, spec), { throwIfNoEntry: false }) ? read(repo, spec) : undefined;
        const projected = projectSpec(current, read(repo, deltaPath), change.name, capability);
        const projectedBytes = Buffer.byteLength(projected);
        record({ change: change.name, spec, currentBytes: current === undefined ? 0 : Buffer.byteLength(current), projectedBytes });
        const message = change.name + ': ' + spec + ' projects to ' + projectedBytes + ' bytes after archive';
        if (projectedBytes > 45000) fail(message + ' (45,000-byte cap)');
        else if (projectedBytes >= 38250) warn(message + ' (38,250-byte headroom threshold)');
      } catch (error) {
        fail(deltaPath + ': ' + error.message);
      }
    }
  }
}

export function checkMatrixParity(repo, { fail }) {
  const ci = ".github/workflows/ci.yml";
  if (!lstatSync(safePath(repo, ci), { throwIfNoEntry: false })) return;
  const include = parseYaml(read(repo, ci))?.jobs?.["verify-native"]?.strategy?.matrix?.include;
  if (!Array.isArray(include)) throw new Error(ci + " is missing the verify-native include matrix");
  const publishing = read(repo, "tests/publishing.test.mjs");
  const hardening = read(repo, "tests/workflow-hardening.test.mjs");
  const publishingOS = /new Set\(native\.strategy\.matrix\.include\.map\(\(\{ os \}\) => os\)\)\],\s*(\[[^\n]*\])\);/.exec(publishing);
  const hardeningOS = /for \(const \[os, platform\] of (\[[^\n]*\])\)/.exec(hardening);
  const actualOS = [...new Set(include.map(entry => entry.os))];
  const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
  if (!publishingOS || !same(actualOS, JSON.parse(publishingOS[1]))) {
    fail(ci + " OS order disagrees with tests/publishing.test.mjs");
  }
  if (!hardeningOS || !same([...actualOS].sort(), JSON.parse(hardeningOS[1]).map(([os]) => os).sort())) {
    fail(ci + " OS coverage disagrees with tests/workflow-hardening.test.mjs");
  }
  for (const os of actualOS) {
    const shards = include.filter(entry => entry.os === os).map(({ shard, total_shards }) => [shard, total_shards]);
    const coverage = Array.from({ length: shards.length }, (_, index) => [index + 1, shards.length]);
    if (!same([...shards].sort(([a], [b]) => a - b), coverage)) {
      fail(ci + " " + os + " shards disagree with full, unique coverage in tests/workflow-hardening.test.mjs");
    }
    if (!["macos-latest", "windows-latest"].includes(os)) continue;
    const variable = os.split("-")[0] + "Shards";
    const assertion = new RegExp('assert\\.deepEqual\\(' + variable +
      '\\.map\\(\\(\\{ shard, total_shards \\}\\) => \\[shard, total_shards\\]\\),\\s*(\\[[\\d,\\s\\[\\]]+\\])\\);');
    const expected = assertion.exec(publishing);
    if (!expected || !same(shards, JSON.parse(expected[1]))) {
      fail(ci + " " + os + " shard matrix disagrees with tests/publishing.test.mjs");
    }
  }
}

export async function checkCandidate({
  repo = process.cwd(), base, skipBuild = false, skipOpenspec = false, skipHermes = false, timeoutMs,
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
  let revision;
  await check("repository", () => {
    if (timeoutMs !== undefined && (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2_147_483_647)) {
      throw new Error("--timeout-ms must be an integer from 1 to 2147483647");
    }
    repo = realpathSync(repo);
    if (path.relative(repo, realpathSync(git(repo, ["rev-parse", "--show-toplevel"], timeoutMs).toString().trim()))) {
      throw new Error("--repo must name a Git worktree root");
    }
    revision = resolveBase(repo, base, timeoutMs);
    return { base: revision };
  });
  if (revision) {
    let packages;
    await check("packages", async (report) => {
      packages = await discoverSkillPackages({ root: repo });
      await inspectPackages(repo, packages, report);
    });
    if (packages) await check("versions", ({ fail }) => checkVersions(repo, packages, fail));
    await check("static_contracts", ({ fail }) => checkStaticContracts(repo, fail));
    await check("script_sast_sinks", ({ fail }) => checkScriptSinks(repo, revision, timeoutMs, fail));
    await check("byte_caps", report => checkByteCaps(repo, report));
    await check("archive_projection", report => checkArchiveProjection(repo, report));
    await check("matrix_parity", report => checkMatrixParity(repo, report));
    await check("export_host_paths", ({ fail }) => {
      const files = collectExportFiles(repo, revision, timeoutMs);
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
      run(process.execPath, ["scripts/validate-openspec-metadata.mjs", "--require-issue"], { cwd: repo, timeout: timeoutMs });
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
      if (scratch) await check("scratch_cleanup", () => rmSync(scratch, { recursive: true, force: true }));
    }
  }
  const headroomAlerts = warnings.filter(({ check }) => ["packages", "byte_caps", "archive_projection"].includes(check));
  return { ok: !failures.length, durationMs: Math.round(performance.now() - start), checks, failures, warnings, headroomAlerts };
}

async function main() {
  const { values } = parseArgs({ options: {
    help: { type: "boolean" }, json: { type: "boolean" }, repo: { type: "string" }, base: { type: "string" }, "timeout-ms": { type: "string" },
    "skip-build": { type: "boolean" }, "skip-openspec": { type: "boolean" }, "skip-hermes": { type: "boolean" },
  } });
  if (values.help) {
    console.log("Usage: node scripts/check-candidate.mjs [--repo PATH] [--base REF] [--timeout-ms MS] [--json]\n" +
      "       [--skip-build] [--skip-openspec] [--skip-hermes]");
    return;
  }
  const result = await checkCandidate({
    repo: values.repo, base: values.base, skipBuild: values["skip-build"],
    skipOpenspec: values["skip-openspec"], skipHermes: values["skip-hermes"],
    timeoutMs: values["timeout-ms"] === undefined ? undefined : Number(values["timeout-ms"]),
  });
  if (values.json) console.log(JSON.stringify(result, null, 2));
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
