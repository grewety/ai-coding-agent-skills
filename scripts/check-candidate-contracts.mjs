import { lstatSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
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

const expandedInventoryPackages = new Set([
  "openspec-delivery", "autonomous-implementation-review", "wiki-delivery-sync",
]);
const expandedFileMaximum = 60;

export function packageFileMaximum(name) {
  return expandedInventoryPackages.has(name) ? expandedFileMaximum : 50;
}

const scriptMaximum = 50_000;
const scriptWarning = 46_000;
const byteScales = {
  byte: 1, bytes: 1,
  kb: 1_000, kilobyte: 1_000, kilobytes: 1_000, kib: 1_024,
  mb: 1_000_000, megabyte: 1_000_000, megabytes: 1_000_000, mib: 1_048_576,
};

function checkAgentLimits(repo, fail, read) {
  const reviewerSkillMaxChars = 5_500;
  const characters = reviewerSkillMaxChars.toLocaleString("en-US");
  const maximum = scriptMaximum.toLocaleString("en-US");
  const warning = scriptWarning.toLocaleString("en-US");
  const filesPerPackage = String(expandedFileMaximum);
  const required = new Map([
    ["AGENTS.md", [
      `OpenSpec Delivery, Autonomous Implementation Review and Wiki Delivery Sync each allow ${filesPerPackage} packaged files`,
      "Current and projected specs warn at 38,250 bytes and fail above 45,000 bytes",
      `warn at ${warning} bytes and fail above ${maximum} bytes`,
    ]],
    ["skills/software-development/AGENTS.md", [`OpenSpec Delivery at ${filesPerPackage} packaged files`, `each script at ${maximum} bytes`,
      `headroom warning at ${warning} bytes`]],
    ["skills/autonomous-ai-agents/AGENTS.md", [`reviewer ships at most ${filesPerPackage} files`, `every script is at most ${maximum} bytes`,
      `warn at ${warning}`, "`SKILL\\.md` is at most " + characters + " characters"]],
  ]);
  const files = ["AGENTS.md"];
  for (const entry of readdirSync(path.join(repo, "skills"), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = `skills/${entry.name}/AGENTS.md`;
    if (lstatSync(safePath(repo, file), { throwIfNoEntry: false })) files.push(file);
  }
  for (const file of files.sort()) {
    const raw = read(repo, file);
    const source = raw.replace(/\s+/g, " ");
    const stale = source.match(/\b(?:42,?000|(?:41|37|38),?500|42\s*KB|(?:41|37|38)\.5\s*KB)\b/i);
    if (stale) fail(`${file}: stale cap ${stale[0]}`);
    for (const limit of required.get(file) ?? []) {
      if (!new RegExp(limit + "\\b", "i").test(source)) fail(`${file}: missing required limit ${limit}`);
    }
    const counts = /\b(?:(\d+) packaged files|at most (\d+) files)\b/gi;
    const allowed = file === "skills/delivery-operations/AGENTS.md"
      ? [filesPerPackage, "23", "25"] : [filesPerPackage];
    for (const [phrase, packaged, plain] of source.matchAll(counts)) {
      const count = packaged ?? plain;
      if (!allowed.includes(count)) fail(`${file}: invalid package limit "${phrase}", expected ${allowed.join(" or ")}`);
    }
    // Check the boundary after the unit so compact forms such as 46KB work.
    const thresholds = /\b(warn(?:s|ing)? at|fails? above|scripts? (?:(?:is|are) )?at(?: most)?) (\d+(?:[,.]+\d+)*)/gi;
    const boundary = /[.;](?:\s+|$)|\r?\n[ \t]*(?:\r?\n|(?=>|(?:#{1,6}|[-*+]|\d+[.)])\s))/;
    for (const part of raw.split(boundary)) {
      const clause = part.trim().replace(/\s+/g, " ")
        .replace(/^(?:> *)*(?:#{1,6} |[-*+] |\d+[.)] )?/, "")
        .replace(/\*+|__|`+/g, "");
      if (file === "skills/autonomous-ai-agents/AGENTS.md" && /\bSKILL\.md\b/i.test(clause)) {
        for (const [phrase, count] of clause.matchAll(/\b(\d+(?:,\d{3})*)[ -]characters?\b/gi)) {
          if (Number(count.replaceAll(",", "")) !== reviewerSkillMaxChars) {
            fail(`${file}: invalid SKILL.md limit "${phrase}", expected ${characters} characters`);
          }
        }
      }
      const script = /\bscripts?\b/i.test(clause);
      if (!script && /\b(?:specs?|projected|projection|archive|SKILL\.md|characters?)\b/i.test(clause)) continue;
      let directiveStart = 0;
      const matches = [...clause.matchAll(thresholds)];
      for (const [index, match] of matches.entries()) {
        const [phrase, label, value] = match;
        const end = match.index + phrase.length;
        const next = matches[index + 1];
        // Paired script limits can share the second threshold's unit.
        const shared = script && next && /^ (?:and|or) $/i.test(clause.slice(end, next.index));
        const suffix = clause.slice(shared ? next.index + next[0].length : end);
        const bytes = /^ *(bytes?|[KM]i?B|(?:kilo|mega)bytes?)\b/i.exec(suffix);
        if (!bytes && !(script && /^(?:$|[),.]| (?:and|or)\b)/i.test(suffix))) continue;
        if (!script) {
          const prefix = clause.slice(directiveStart, match.index).trimStart();
          if (!/^(?:[,;] *)?(?:(?:and|or|then) )*(?:headroom )?$/i.test(prefix)) continue;
          directiveStart = end + bytes[0].length;
        }
        const expected = /^warn/i.test(label) ? scriptWarning : scriptMaximum;
        const scale = bytes ? byteScales[bytes[1].toLowerCase()] : 1;
        const valid = /^(?:0\.\d+|[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d*(?:\.\d+)?)$/.test(value);
        const [whole, fraction = ""] = value.replaceAll(",", "").split(".");
        // Compare both sides at the literal's decimal precision.
        if (!valid || BigInt(whole + fraction) * BigInt(scale) !== BigInt(expected) * 10n ** BigInt(fraction.length)) {
          fail(`${file}: ${label} ${value}, expected script limit ${expected}`);
        }
      }
    }
  }
}

export function checkStaticContracts(repo, fail, read) {
  const reviewerRoot = "skills/autonomous-ai-agents/autonomous-implementation-review";
  const deliveryRoot = "skills/software-development/openspec-delivery";
  checkAgentLimits(repo, fail, read);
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

export function checkByteCaps(repo, { fail, warn }) {
  const instructions = safePath(repo, "AGENTS.md");
  const info = lstatSync(instructions, { throwIfNoEntry: false });
  if (info) {
    if (!info.isFile() || !inside(repo, realpathSync(instructions))) {
      fail("AGENTS.md: expected a regular repository file");
    } else if (info.size > 32_768) {
      fail(`AGENTS.md: ${info.size}/32768 bytes`);
    } else if (info.size >= 30_720) {
      warn(`AGENTS.md: ${info.size} bytes (headroom warning at 30720)`);
    }
  }

  const directScript = /^[^/]+\.mjs$/;
  for (const [directory, pattern, maximum, headroom] of [
    ["scripts", directScript, Infinity, 49500],
    ["openspec/specs", /\/spec\.md$/, 45000, 38250],
    ["skills/software-development/openspec-delivery/scripts", directScript, scriptMaximum, scriptWarning],
    ["skills/autonomous-ai-agents/autonomous-implementation-review/scripts", /^[^/]+\.(?:mjs|py)$/, scriptMaximum, scriptWarning],
    ["skills/delivery-operations/wiki-delivery-sync/scripts", directScript, scriptMaximum, scriptWarning],
  ]) {
    const root = path.join(repo, directory);
    if (directory.startsWith("skills/") && !lstatSync(root, { throwIfNoEntry: false })) continue;
    for (const file of filesBelow(root).filter(file => pattern.test(file))) {
      const name = `${directory}/${file}`;
      const size = lstatSync(path.join(repo, name)).size;
      if (size > maximum) fail(`${name}: ${size}/${maximum} bytes`);
      else if (size >= headroom) warn(`${name}: ${size} bytes (headroom warning at ${headroom})`);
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
    if (projectedBytes > 45000) {
      fail(message + ' (45,000-byte cap)');
      return false;
    }
    if (projectedBytes >= 38250) warn(message + ' (38,250-byte headroom threshold)');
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
      const lines = source.split(/\r\n?|\n/).length - Number(/[\r\n]$/.test(source));
      if (lines > 300) fail("README.md exceeds 300 lines");
      if (Buffer.byteLength(source) > 16_000) fail("README.md exceeds 16000 UTF-8 bytes");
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
