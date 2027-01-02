import limits from "./limits.json" with { type: "json" };
import { lstatSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { checkInstructions, physicalLines } from "./instruction-headroom.mjs";
import { projectSpec } from "./project-openspec-spec.mjs";
import { checkModifiedSpecSemantics } from "./spec-semantic-lint.mjs";

export const companionGuides = [
  "docs/environment-preparation.md", "docs/claude-installation.md", "docs/openspec-installation.md",
  "docs/openspec-workflow.md", "docs/worker-runtime.md",
];

export function inside(root, target) {
  const relative = path.relative(root, target);
  return !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(`..${path.sep}`);
}

export function safePath(root, name) {
  if (/[\\:\x00-\x1f]/u.test(name) || name.split("/").some(part => !part || part === "." || part === "..")) {
    throw new Error("Invalid repository-relative path");
  }
  return path.join(root, name);
}

export function filesBelow(directory, prefix = "") {
  return readdirSync(directory, { withFileTypes: true })
    .sort((a, b) => a.name < b.name ? -1 : a.name === b.name ? 0 : 1)
    .flatMap(entry => {
      const name = prefix + entry.name;
      if (entry.isDirectory()) return filesBelow(path.join(directory, entry.name), name + "/");
      if (entry.isFile()) return [name];
      throw new Error(`Unsupported inventory entry: ${name}`);
    });
}

export function packageFileMaximum(name) {
  return limits.packageFileMax;
}

// macOS /usr/bin/python3 can be 3.9. realpath gained the strict keyword in 3.10.
// Ignore comments and literals, and distinguish keywords in nested calls.
// F-string expressions, parenthesized callees, partial and kwargs dicts are out of scope.
function strictRealpath(source) {
  const tokens = /#[^\r\n]*|("""|'''|"|')(?:\\[\s\S]|(?!\1)[^\\])*\1|\\\r?\n|\w+|==|\S/g;
  const code = Array.from(source.matchAll(tokens), ([token]) => token)
    .filter(token => !token.startsWith("#") && !token.startsWith("\\"));
  const aliases = new Set();
  for (const [i, token] of code.entries()) {
    if (token !== "from" || code.slice(i + 1, i + 5).join(" ") !== "os . path import") continue;
    let j = i + 5;
    if (code[j] === "(") j++;
    while (j < code.length) {
      const imported = code[j++];
      if (code[j] === "as") {
        if (imported === "realpath") aliases.add(code[j + 1]);
        j += 2;
      }
      if (code[j++] !== ",") break;
    }
  }
  const calls = [];
  for (const [i, token] of code.entries()) {
    const previous = code[i - 1];
    if ("([{".includes(token)) {
      const prefix = code[i - 2];
      const realpath = previous === "realpath" || (prefix !== "." && aliases.has(previous));
      calls.push(token === "(" && realpath && prefix !== "def");
    }
    if (")]}".includes(token)) calls.pop();
    if (token === "=" && previous === "strict" && calls.at(-1)) return true;
  }
  return false;
}

function checkPythonCompatibility(repo, fail, read) {
  for (const directory of ["skills", "scripts"]) {
    const root = path.join(repo, directory);
    if (!lstatSync(root, { throwIfNoEntry: false })?.isDirectory()) continue;
    for (const file of filesBelow(root)) {
      if (!file.endsWith(".py")) continue;
      const name = directory + "/" + file;
      if (strictRealpath(read(repo, name))) {
        fail(name + ": realpath(..., strict=...) requires Python 3.10. Preserve path checks on Python 3.9.");
      }
    }
  }
}

export function checkStaticContracts(repo, fail, read) {
  checkPythonCompatibility(repo, fail, read);
  const instructions = read(repo, "AGENTS.md");
  for (const target of ["scripts/limits.json", ".claude-plugin/marketplace.json"]) {
    if (!instructions.includes("](" + target + ")")) fail("AGENTS.md: missing link to " + target);
  }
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
    /A planning-only request stops after proposal\/spec\/design\/tasks/,
    /without Hermes or Herdr/, /qualified terminal adapter/,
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

export function adviseScriptLength(name, source, warn) {
  const lines = physicalLines(source);
  if (lines > limits.scriptMaxLines) {
    warn(name + ": " + lines + " lines (advisory threshold " + limits.scriptMaxLines + "). Consider a split by domain.");
  }
}

export async function checkByteCaps(repo, report, read, packagesInspected = false, readScript = async name => read(repo, name, null)) {
  const { fail, warn } = report;
  checkInstructions(repo, report, read);
  const directories = [
    ["scripts", /\.(?:[cm]?js|[cm]?ts|jsx|tsx|py|sh|ps1|rb|cmd|bat)$/i, limits.scriptMaxBytes, limits.scriptWarnBytes],
    ["openspec/specs", /\/spec\.md$/, limits.specMaxBytes, limits.specWarnBytes],
  ];
  // Standalone byte checks still cover scripts when package discovery is unavailable.
  const skills = path.join(repo, "skills");
  if (lstatSync(skills, { throwIfNoEntry: false })?.isDirectory()) {
    for (const file of filesBelow(skills).filter(file => /(?:^|\/)scripts\/.+\.(?:[cm]?js|[cm]?ts|jsx|tsx|py|sh|ps1|rb|cmd|bat)$/i.test(file) &&
      /\.(?:[cm]?js|[cm]?ts|jsx|tsx|py|sh|ps1|rb|cmd|bat)$/i.test(file))) {
      const name = `skills/${file}`;
      const info = lstatSync(path.join(repo, name));
      if (!info.isFile()) { fail(`${name}: expected a regular script file`); continue; }
      const size = info.size;
      if (!packagesInspected) {
        if (size > limits.scriptMaxBytes) fail(`${name}: ${size}/${limits.scriptMaxBytes} bytes`);
        else if (size >= limits.scriptWarnBytes) warn(`${name}: ${size} bytes (headroom warning at ${limits.scriptWarnBytes})`);
      }
      let bytes;
      try { bytes = await readScript(name); } catch { fail(`${name}: unable to read script`); continue; }
      if (bytes === null || bytes === undefined) { fail(`${name}: unable to read script`); continue; }
      const lines = physicalLines(bytes.toString("utf8"));
      if (lines > limits.scriptMaxLines) {
        warn(`${name}: ${lines} lines (advisory threshold ${limits.scriptMaxLines}). Consider a split by domain.`);
      }
    }
  }
  for (const [directory, pattern, maximum, headroom] of directories) {
    const root = path.join(repo, directory);
    const entry = lstatSync(root, { throwIfNoEntry: false });
    if (directory.startsWith("skills/") && !entry) continue;
    if (!entry?.isDirectory()) throw new Error("Expected a repository directory: " + directory);
    for (const file of filesBelow(root).filter(file => pattern.test(file))) {
      const name = `${directory}/${file}`;
      const info = lstatSync(path.join(repo, name));
      if (!info.isFile()) { fail(`${name}: expected a regular file`); continue; }
      const size = info.size;
      if (maximum !== Infinity && size > maximum) fail(`${name}: ${size}/${maximum} bytes`);
      else if (size >= headroom) warn(`${name}: ${size} bytes (headroom warning at ${headroom})`);
      if (directory === "scripts") {
        let bytes;
        try { bytes = await readScript(name); } catch { fail(`${name}: unable to read script`); continue; }
        if (bytes === null || bytes === undefined) { fail(`${name}: unable to read script`); continue; }
        const lines = physicalLines(bytes.toString("utf8"));
        if (lines > limits.scriptMaxLines) {
          warn(`${name}: ${lines} lines (advisory threshold ${limits.scriptMaxLines}). Consider a split by domain.`);
        }
      }
    }
  }
}

export function checkArchiveProjection(repo, { record, fail, warn }, read) {
  const directory = "openspec/changes";
  const root = lstatSync(safePath(repo, directory), { throwIfNoEntry: false });
  if (!root) return;
  if (!root.isDirectory()) throw new Error("Expected an OpenSpec changes directory");
  const changes = readdirSync(path.join(repo, directory), { withFileTypes: true })
    .filter(entry => entry.name !== "archive" && !entry.name.startsWith("."))
    .sort((a, b) => a.name < b.name ? -1 : a.name === b.name ? 0 : 1);
  const bySpec = new Map();
  const measure = (change, spec, current, projected) => {
    const projectedBytes = Buffer.byteLength(projected);
    record({ change, spec, currentBytes: Buffer.byteLength(current ?? ""), projectedBytes });
    const message = change + ': ' + spec + ' projects to ' + projectedBytes + ' bytes after archive';
    if (projectedBytes > limits.specMaxBytes) {
      fail(message + " (" + limits.specMaxBytes.toLocaleString("en-US") + "-byte cap)");
      return false;
    }
    if (projectedBytes >= limits.specWarnBytes) {
      warn(message + " (" + limits.specWarnBytes.toLocaleString("en-US") + "-byte headroom threshold; consider splitting the capability by domain)");
    }
    return true;
  };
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
        const delta = read(repo, deltaPath);
        const projected = projectSpec(current, delta, change.name, capability);
        if (current && !checkModifiedSpecSemantics(current, delta, deltaPath, { fail })) continue;
        if (!measure(change.name, spec, current, projected)) continue;
        const group = bySpec.get(spec) ?? { current, capability, deltas: [] };
        group.deltas.push({ name: change.name, delta });
        bySpec.set(spec, group);
      } catch (error) {
        fail(deltaPath + ': ' + error.message);
      }
    }
  }
  for (const [spec, { current, capability, deltas }] of bySpec) {
    if (deltas.length < 2) continue;
    const label = 'Combined (' + deltas.map(({ name }) => name).join(', ') + ')';
    try {
      const projected = deltas.reduce((source, { name, delta }) => projectSpec(source, delta, name, capability), current);
      measure(label, spec, current, projected);
    } catch (error) {
      fail(label + ': ' + spec + ': ' + error.message);
    }
  }
}

export function checkDocTestPaths(repo, { fail }, read) {
  const docs = safePath(repo, "docs");
  const guides = ["README.md", "AGENTS.md"].filter(file => lstatSync(safePath(repo, file), { throwIfNoEntry: false }));
  const docsEntry = lstatSync(docs, { throwIfNoEntry: false });
  if (docsEntry) {
    if (!docsEntry.isDirectory()) throw new Error("Expected a repository docs directory");
    guides.push(...readdirSync(docs).filter(file => file.endsWith(".md")).sort().map(file => "docs/" + file));
  }
  for (const file of guides) {
    const source = read(repo, file);
    if (file === "README.md") {
      if (physicalLines(source) > limits.readmeMaxLines) fail("README.md exceeds " + limits.readmeMaxLines + " lines");
      if (Buffer.byteLength(source) > limits.readmeMaxBytes) {
        fail("README.md exceeds " + limits.readmeMaxBytes + " UTF-8 bytes");
      }
    }
    const refs = source.matchAll(/(?<![\w./\\-])((?:\.{1,2}\/(?:[\w.-]+\/)*)?tests\/[\w.-]+\.test\.mjs)\b/g);
    const targets = new Set(Array.from(refs, ([, name]) =>
      name.startsWith(".") ? path.posix.join(path.posix.dirname(file), name) : name));
    for (const target of targets) {
      const testPath = target.startsWith("../") ? undefined : safePath(repo, target);
      if (!testPath || !lstatSync(testPath, { throwIfNoEntry: false })?.isFile() || !inside(repo, realpathSync(testPath))) {
        fail(`${file} references missing repository test ${target}`);
      }
    }
  }
}
