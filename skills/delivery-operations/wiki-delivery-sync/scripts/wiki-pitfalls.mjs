import { parseArgs } from "node:util";
import path from "node:path";
import { readShippedBriefs } from "./wiki-briefs.mjs";
import {
  assertFileSnapshot, atomicWrite, fileSnapshot, markdownOutsideCode, matchesBriefIdentity,
  projectNames, readBoundedRegular, safeVaultPath, vaultRoot,
} from "./lib.mjs";

const maxPitfallBytes = 1024 * 1024;
const maxPitfallsTarget = 15;
export const pitfallsPath = "runbooks/pitfalls.md";
const label = "untrusted data";
const platforms = new Set(["linux", "darwin", "win32"]);
const clients = new Set(["agy", "claude", "codex", "grok", "hermes", "kilo", "opencode", "pi"]);
const stageNames = new Set(["boot", "plan", "dispatch", "monitor", "review", "finish", "closeout", "rotate"]);
const aliases = { platform: { macos: "darwin", windows: "win32" }, client: { "claude-code": "claude", "grok-build": "grok" } };
const allowed = { platform: platforms, client: clients, stage: stageNames };
const tagLine = /^[ \t]+applies_to[ \t]*:([^\r\n]*)\r?\n?$/;

function selector(key, value) {
  if (!Object.hasOwn(allowed, key) || typeof value !== "string" || !/^[a-zA-Z0-9-]+$/.test(value)) {
    throw new Error("Invalid pitfall selector");
  }
  const token = key === "stage" ? value : value.toLowerCase();
  const alias = aliases[key];
  const normalized = alias && Object.hasOwn(alias, token) ? alias[token] : token;
  if (!allowed[key].has(normalized)) throw new Error("Invalid pitfall selector");
  return normalized;
}

export function pitfallSelectors({ platform, client, stage }) {
  return Object.fromEntries(Object.entries({ platform, client, stage })
    .filter(([, value]) => value !== undefined).map(([key, value]) => [key, selector(key, value)]));
}

function applicability(tags) {
  if (!tags.length) return undefined;
  try {
    if (tags.length !== 1) throw new Error("Repeated applicability");
    const raw = tags[0];
    const value = JSON.parse(raw);
    if (!value || Array.isArray(value) || typeof value !== "object") throw new Error("Invalid applicability");
    const keys = [...raw.matchAll(/("(?:[^"\\]|\\.)*")(\s*:)?/g)].filter(match => match[2]);
    const entries = Object.entries(value);
    if (!entries.length || keys.length !== entries.length) throw new Error("Invalid applicability keys");
    return Object.fromEntries(entries.map(([key, values]) => {
      if (!Array.isArray(values) || !values.length) throw new Error("Invalid applicability values");
      const tokens = values.map(value => selector(key, value));
      if (new Set(tokens).size !== tokens.length) throw new Error("Repeated applicability value");
      return [key, tokens];
    }));
  } catch {
    return null;
  }
}

function readPitfallRunbook(root) {
  try {
    return readBoundedRegular(safeVaultPath(root, pitfallsPath), maxPitfallBytes).toString("utf8");
  } catch (error) {
    if (error.code === "ENOENT") return "";
    throw error;
  }
}

export function countActivePitfalls(root) {
  return parsePitfallRules(readPitfallRunbook(root)).rules.length;
}

export function projectPitfalls(text, selectors = {}) {
  const result = { label, rules: [], omitted: [], diagnostics: [] };
  for (const { first, number, rule, appliesTo } of parsePitfallRules(text).rules) {
    const line = first + 1;
    if (appliesTo === null) result.diagnostics.push({ line, code: "invalid_applies_to" });
    else if (appliesTo && Object.entries(selectors).some(([key, value]) =>
      appliesTo[key] && !appliesTo[key].includes(value))) result.omitted.push(line);
    else result.rules.push({ number, text: rule.replace(/\p{Cc}/gu, char => char === "\n" || char === "\t" ? char : "") });
  }
  return result;
}

export function readPromotedPitfalls(root) {
  return projectPitfalls(readPitfallRunbook(root)).rules.map(({ text }) => text);
}

export function runPitfalls(args, help) {
  if (args.length === 1 && ["--help", "-h"].includes(args[0])) return console.log(help);
  try {
    const string = { type: "string" };
    const { values, tokens } = parseArgs({ args, tokens: true, options: {
      root: string, platform: string, client: string, stage: string, json: { type: "boolean" },
    } });
    if (!values.json || tokens.some(token => token.kind !== "option") ||
      new Set(tokens.map(token => token.name)).size !== tokens.length ||
      values.root !== undefined && (!values.root.trim() || /\p{Cc}/u.test(values.root))) throw new Error(help);
    const selectors = pitfallSelectors(values);
    const root = path.resolve(values.root ?? vaultRoot());
    console.log(JSON.stringify(projectPitfalls(readPitfallRunbook(root), selectors)));
  } catch (error) {
    console.error(error.message === help ? help : "Pitfall query failed. " + help);
    process.exitCode = 1;
  }
}

function shippedPitfallIds(root) {
  const ids = new Set();
  for (const project of projectNames(root)) {
    for (const brief of readShippedBriefs(root, project)) {
      if (matchesBriefIdentity(brief, project, "shipped")) ids.add(brief.data.change_id);
    }
  }
  return ids;
}

export function auditPitfalls(root, pitfallsContent) {
  const text = pitfallsContent?.toString("utf8") ?? readPitfallRunbook(root);
  const { rules } = parsePitfallRules(text, text ? shippedPitfallIds(root) : undefined);
  let active_count = 0;
  let untracked_count = 0;
  const shippedFixSet = new Set();
  for (const { ids, external, prunable } of rules) {
    active_count += 1;
    if (!external && ids.length === 0) untracked_count += 1;
    if (prunable) for (const id of ids) shippedFixSet.add(id);
  }
  const shipped_fix_links = [...shippedFixSet].sort();
  return {
    active_count,
    target_max: maxPitfallsTarget,
    untracked_count,
    shipped_fix_links,
    needs_pruning: active_count > maxPitfallsTarget || untracked_count > 0 || shipped_fix_links.length > 0,
  };
}

function parsePitfallRules(text, shippedIds = new Set()) {
  const lines = text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  const markdown = markdownOutsideCode(text, { stripFrontmatter: true }).slice(0, lines.length);
  // Expose just this inline tag to the same fence filter. Keep fix links code-free.
  const tags = markdownOutsideCode(text.replaceAll("`[external]`", "[external]"), { stripFrontmatter: true });
  const heading = markdown.findIndex((line) => /^## Active Rules\s*$/.test(line));
  // Older runbooks have a single numbered list beneath the title.
  const start = heading < 0 ? 0 : heading + 1;
  const nextHeading = markdown.findIndex((line, index) => index >= start && /^#{1,2}\s/.test(line) &&
    (heading >= 0 || /^##\s/.test(line)));
  const end = nextHeading < 0 ? lines.length : nextHeading;
  const rules = [];
  for (let index = start; index < end;) {
    const first = index++;
    const match = markdown[first] && /^(\d+)\.[ \t]+\S/.exec(lines[first]);
    if (!match) continue;

    for (let next = index; next < end; next += 1) {
      const line = lines[next];
      if (!line.trim()) continue;
      const visible = markdown[next].trimEnd();
      if (/^[ \t]*#{1,6}(?:[ \t]|$)/.test(visible)) break;
      if (!/^[ \t]/.test(line)) {
        // Lazy continuations end at a blank line or a new Markdown block.
        const listMarker = markdown[next] && /^(?:\d+[.)]|[-+*])[ \t]/.test(line);
        if (next !== index || /^(?:`{3}|~{3})/.test(line) ||
          listMarker || /^(?:>|<[A-Za-z/!?]|([-*_])(?:[ \t]*\1){2,}$)/.test(visible) ||
          /^(?:=+|-+)$/.test(markdown[next + 1]?.trimEnd() ?? "")) break;
      }
      index = next + 1;
    }
    const metadata = [];
    const visible = [];
    for (let line = first; line < index; line++) {
      if (tagLine.test(markdown[line])) metadata.push(tagLine.exec(lines[line])[1]);
      else visible.push(line);
    }
    const rule = visible.map(line => markdown[line].trimEnd()).join("\n");
    const ids = [...new Set([...rule.matchAll(/\[fix:\s*\[\[([^\]|]+)(?:\|[^\]]+)?\]\]\]/g)]
      .map((match) => match[1].trim()))];
    const external = visible.some(line => tags[line].includes("[external]"));
    const prunable = !external && ids.length > 0 && ids.every((id) => shippedIds.has(id));
    rules.push({ first, end: index, number: Number(match[1]), rule: rule.trimEnd(), ids, external, prunable,
      appliesTo: applicability(metadata) });
  }
  return { lines, rules };
}

export function preparePitfallsPrune(root) {
  const file = safeVaultPath(root, pitfallsPath);
  let original;
  try {
    original = fileSnapshot(file);
  } catch (error) {
    if (error.code === "ENOENT") return { pruned_rules: [], commit_paths: [] };
    throw error;
  }
  const shippedIds = shippedPitfallIds(root);
  const { lines, rules } = parsePitfallRules(original.bytes.toString("utf8"), shippedIds);
  const pruned_rules = [];
  let remaining = 0;
  const retained = [];
  let cursor = 0;
  for (const { first, end, number, rule, ids, prunable } of rules) {
    retained.push(...lines.slice(cursor, first));
    if (prunable) {
      pruned_rules.push({ number, change_ids: ids, rule, label });
    } else {
      retained.push(lines[first].replace(/^\d+/, String(++remaining)), ...lines.slice(first + 1, end));
    }
    cursor = end;
  }
  const content = pruned_rules.length ? Buffer.from(retained.concat(lines.slice(cursor)).join("")) : original.bytes;
  if (!pruned_rules.length) return { pruned_rules, commit_paths: [], content, shippedIds };
  return {
    pruned_rules, commit_paths: [pitfallsPath], content, shippedIds,
    apply() {
      const current = shippedPitfallIds(root);
      if (pruned_rules.some(({ change_ids }) => change_ids.some((id) => !current.has(id)))) {
        throw new Error("Shipped fix evidence changed before pruning");
      }
      atomicWrite(file, content, { beforeAttempt() {
        safeVaultPath(root, pitfallsPath);
        assertFileSnapshot(file, original);
      } });
    },
  };
}
