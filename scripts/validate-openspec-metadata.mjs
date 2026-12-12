#!/usr/bin/env node
import { lstat, readdir, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isAlias, isMap, isScalar, parseDocument, visit } from "yaml";
import { readClosed } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";
import { intentAdrAdopted, validCapabilityPath } from "../skills/software-development/openspec-delivery/scripts/planning-inventory.mjs";

const defaultRoot = fileURLToPath(new URL("../", import.meta.url));
const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
const validName = (value) => /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value) && value.length <= 200 && value !== "archive";

const archivePrefix = "openspec/changes/archive/";
const changeArtifacts = ["proposal.md", "design.md", "tasks.md"];
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const yamlHeader = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/;

// Archive is a layout, not a change. Every entry must be archive/<date>-<change>/<artifact>;
// native artifacts at its root and undated change directories fail closed.
function artifactAt(relative, adr = false) {
  const nativeChangeArtifact = (tail) => changeArtifacts.includes(tail) || adr && tail === "adr.md";
  if (relative.startsWith(archivePrefix)) {
    const [entry, ...rest] = relative.slice(archivePrefix.length).split("/");
    const tail = rest.join("/");
    const dated = /^\d{4}-\d{2}-\d{2}-(.+)$/.exec(entry);
    const looksNative = (value) => [...changeArtifacts, "spec.md"].includes(value.split("/").at(-1));
    if (!dated) {
      // A non-artifact file (for example an empty-archive placeholder) is not a native artifact.
      requireThat(!looksNative(entry), `${relative}: invalid archive layout (archive is not a change; native artifacts belong inside archive/<YYYY-MM-DD>-<change>/)`);
      return null;
    }
    requireThat(rest.length > 0, `${relative}: invalid archive layout (archive entry must be a dated change directory)`);
    const change = dated[1];
    if (nativeChangeArtifact(tail)) return { artifact: tail.slice(0, -3), change };
    const spec = /^specs\/(.+)\/spec\.md$/.exec(tail);
    if (spec) return { artifact: "delta-spec", change, capability: spec[1] };
    return null;
  }
  let match = /^openspec\/specs\/(.+)\/spec\.md$/.exec(relative);
  if (match) return { artifact: "spec", capability: match[1] };
  match = /^openspec\/changes\/([^/]+)\/(.+)$/.exec(relative);
  if (!match) return null;
  const [, change, tail] = match;
  if (nativeChangeArtifact(tail)) return { artifact: tail.slice(0, -3), change };
  const spec = /^specs\/(.+)\/spec\.md$/.exec(tail);
  return spec ? { artifact: "delta-spec", change, capability: spec[1] } : null;
}

function yamlMapping(source, relative) {
  const doc = parseDocument(source);
  requireThat(doc.errors.length === 0 && doc.warnings.length === 0, `${relative}: invalid YAML: ${[...doc.errors, ...doc.warnings].map((error) => error.message).join("; ")}`);
  requireThat(isMap(doc.contents), `${relative}: expected a YAML mapping`);
  return doc;
}

function validateScenarioBullets(source, relative) {
  let fence;
  let inScenario = false;
  let continuationIndent = Infinity;
  for (const [index, line] of source.split(/\r?\n/).entries()) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && /^[ \t]*$/.test(marker[2])) {
        fence = undefined;
      }
      continue;
    }
    if (marker && (marker[1][0] === "~" || !marker[2].includes("`"))) {
      fence = marker[1];
      continue;
    }
    const heading = /^ {0,3}#{1,6}[ \t]+/.exec(line);
    if (heading) {
      inScenario = /^ {0,3}####[ \t]+Scenario:/.test(line);
      continuationIndent = Infinity;
      continue;
    }
    if (!inScenario) continue;

    const listItem = /^[ \t]*- +/.exec(line);
    if (listItem) continuationIndent = listItem[0].length;
    else if (!line.trim()) continuationIndent = Infinity;
    const scenario = /^([ \t]*)(?:([-*+]|\d{1,9}[.)])([ \t]*))?(\*\*)?(WHEN|THEN|AND)(?:\*\*)?(?:(:)|(?=[ \t]|$))/i.exec(line);
    if (!scenario) continue;
    const [, indent, markerType, spacing, bold, keyword, colon] = scenario;
    // Unindented when/then/and lines need a bullet in a scenario. Indent wrapped list continuations.
    const plainLowercase = !markerType && !bold && !colon && keyword !== keyword.toUpperCase();
    if (plainLowercase && indent.length >= continuationIndent) continue;
    if (markerType !== "-" || !spacing.startsWith(" ") || colon) {
      throw new Error(`${relative}:${index + 1}: ${keyword.toUpperCase()} scenario line must use a '- ' list bullet and an unsuffixed keyword`);
    }
  }
}

export async function validateMetadata({ root = defaultRoot, requireIssue = false } = {}) {
  const resolvedRoot = await realpath(root);
  const files = [];
  const locations = new Map();
  const claim = (identity, relative) => locations.set(identity, [...(locations.get(identity) ?? []), relative]);
  function decodeText(bytes, relative) {
    try { return decoder.decode(bytes); }
    catch { throw new Error(`${relative}: expected valid UTF-8`); }
  }
  async function readText(file, relative) {
    try { return decodeText(await readClosed(file), relative); }
    catch (error) {
      if (error instanceof Error && error.code !== "ENOENT" &&
          typeof error.message === "string" && !error.message.includes(relative)) {
        error.message = `${relative}: ${error.message}`;
      }
      throw error;
    }
  }
  async function optionalText(relative) {
    const file = path.join(resolvedRoot, relative);
    try {
      requireThat((await lstat(file)).isFile(), `Not a regular file: ${relative}`);
      return await readText(file, relative);
    } catch (error) {
      if (error?.code === "ENOENT") return null;
      throw error;
    }
  }
  async function schema(relative) {
    const source = await optionalText(relative);
    if (source === null) return undefined;
    const node = yamlMapping(source, relative).get("schema", true);
    if (node === undefined) return undefined;
    requireThat(isScalar(node) && typeof node.value === "string", `${relative}: expected a literal OpenSpec schema`);
    return node.value;
  }
  let adoption, defaultSchema;
  async function nativeAdr(relative) {
    const archived = relative.startsWith(archivePrefix);
    if (archived) {
      const frontmatter = yamlHeader.exec(await optionalText(relative) ?? "");
      if (!frontmatter) return null;
      const contents = parseDocument(frontmatter[1]).contents;
      if (isMap(contents) && contents.items.some(({ key, value }) =>
        isScalar(key) && key.value === "artifact" && isScalar(value) && value.value === "adr")) {
        return artifactAt(relative, true);
      }
    }
    if (adoption === undefined) adoption = intentAdrAdopted(await optionalText("AGENTS.md") ?? await optionalText("CLAUDE.md") ?? "");
    if (!adoption) return null;
    const selected = await schema(path.posix.join(path.posix.dirname(relative), ".openspec.yaml"));
    if ((selected ?? (archived ? undefined : await (defaultSchema ??= schema("openspec/config.yaml")))) !== "intent-driven") {
      return null;
    }
    return artifactAt(relative, true);
  }
  async function walk(relative) {
    const absolute = path.join(resolvedRoot, relative);
    const stat = await lstat(absolute);
    requireThat(!stat.isSymbolicLink(), `Symlinked source: ${relative}`);
    if (stat.isDirectory()) {
      const active = /^openspec\/changes\/([^/]+)$/.exec(relative);
      if (active && active[1] !== "archive") {
        requireThat(validName(active[1]), `${relative}: invalid change directory`);
        claim(active[1], relative);
      }
      const archived = /^openspec\/changes\/archive\/([^/]+)$/.exec(relative);
      if (archived) {
        const match = /^(\d{4}-\d{2}-\d{2})-(.+)$/.exec(archived[1]);
        const date = match && new Date(`${match[1]}T00:00:00Z`);
        requireThat(match && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === match[1] && validName(match[2]), `${relative}: invalid archive directory`);
        claim(match[2], relative);
      }
      for (const name of (await readdir(absolute)).sort()) await walk(`${relative}/${name}`);
      return;
    }
    if (/^openspec\/changes\/(?!archive\/)[^/]+\/\.openspec\.yaml$/.test(relative)) {
      const config = yamlMapping(await optionalText(relative), relative);
      requireThat(!config.has("issue"), `${relative}: OpenSpec 2.4+ rejects top-level 'issue:'. Use 'x-issue:' instead.`);
      return;
    }
    let expected = artifactAt(relative);
    if (!expected && relative.endsWith("/adr.md") && artifactAt(relative, true)?.artifact === "adr") {
      expected = await nativeAdr(relative);
    }
    if (!expected) return;
    requireThat(stat.isFile(), `Not a regular file: ${relative}`);
    const source = await readText(absolute, relative);
    if (expected.capability) requireThat(validCapabilityPath(expected.capability), `${relative}: invalid capability path`);
    if (expected.capability && !relative.startsWith(archivePrefix)) validateScenarioBullets(source, relative);
    if (expected.artifact === "delta-spec") {
      requireThat(!/^\uFEFF?---(?:\r?\n|$)/.test(source), `${relative}: delta spec must not have frontmatter by repository policy`);
      requireThat(source.trim(), `${relative}: empty delta spec`);
      files.push(relative);
      return;
    }
    const frontmatter = yamlHeader.exec(source);
    requireThat(frontmatter, `${relative}: missing YAML frontmatter`);
    const metadata = yamlMapping(frontmatter[1], relative);
    visit(metadata, (_, node) => { requireThat(!isAlias(node), `${relative}: YAML aliases are not supported`); });
    const data = metadata.toJS();
    const allowed = ["metadata_version", ...Object.keys(expected), ...(expected.artifact === "proposal" ? ["github_issue"] : [])];
    for (const key of Object.keys(data)) requireThat(allowed.includes(key), `${relative}: unexpected field ${key}`);
    requireThat(data?.metadata_version === 1, `${relative}: metadata_version must be 1`);
    for (const [key, value] of Object.entries(expected)) requireThat(data[key] === value, `${relative}: ${key} must match ${value}`);
    if (expected.artifact === "proposal") {
      const issue = data.github_issue;
      requireThat(issue === null || (typeof issue === "string" && /^https:\/\/github\.com\/[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\/[A-Za-z0-9_.-]+\/issues\/[1-9][0-9]*$/.test(issue) && ![".", ".."].includes(issue.split("/")[4])), `${relative}: github_issue must be a GitHub issue URL or explicit null`);
      requireThat(!requireIssue || relative.startsWith("openspec/changes/archive/") || issue !== null, `${relative}: github_issue is required before approval`);
    }
    requireThat(source.slice(frontmatter[0].length).trim(), `${relative}: empty Markdown body`);
    files.push(relative);
  }
  await walk("openspec");
  // One identity, one location: an active change and its dated archive (or two dated
  // archives) would otherwise be validated as two independent changes. Empty directories
  // claim the identity too, because an interrupted move leaves them behind.
  for (const [identity, claimed] of locations) {
    requireThat(claimed.length === 1, `${identity}: duplicate change identity in ${claimed.join(", ")}`);
  }
  requireThat(files.length > 0, "No native OpenSpec artifacts found");
  return { ok: true, files };
}

async function main() {
  let root = defaultRoot;
  let requireIssue = false;
  const args = process.argv.slice(2);
  const seen = new Set();
  while (args.length) {
    const option = args.shift();
    requireThat(!seen.has(option), `Duplicate option: ${option}`);
    seen.add(option);
    if (option === "--root") {
      requireThat(args[0] && !args[0].startsWith("--"), "--root requires a path");
      root = path.resolve(args.shift());
    }
    else if (option === "--require-issue") requireIssue = true;
    else throw new Error(`Unknown option: ${option}`);
  }
  console.log(JSON.stringify(await validateMetadata({ root, requireIssue }), null, 2));
}
if (process.argv[1] && await realpath(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
