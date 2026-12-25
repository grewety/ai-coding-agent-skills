import limits from "./limits.json" with { type: "json" };
import { lstatSync } from "node:fs";
import path from "node:path";
import { safePath } from "./check-candidate-contracts.mjs";
import { scriptTokens, unquote } from "./matrix-parity.mjs";
import { cleanupExpressionEnd, scriptCallbackRanges, statementRange } from "./recursive-cleanup-check.mjs";

const blockingMethods = new Set(["open", "openSync", "writeFile"]);
const skillSinkMethods = new Set(["readFile", "readFileSync", "writeFileSync", "createReadStream"]);
const sinkMethods = new Set([...blockingMethods, ...skillSinkMethods, "appendFile", "appendFileSync", "createWriteStream"]);
const sinkExemptions = new Set([
  "check-candidate.mjs", "build-distribution.mjs", "build-well-known-skills.mjs", "build-release-notes.mjs",
  "install-local-skills.mjs", "validate-openspec-metadata.mjs", "archive-change.mjs",
]);
const fsModule = /^(?:"(?:node:)?fs(?:\/promises)?"|'(?:node:)?fs(?:\/promises)?')$/;
const identifier = /^[A-Za-z_$][\w$]*$/;
export const rootScript = /^scripts\/[^/]+\.mjs$/;
const skillScript = /^skills\/(?:[^/]+\/)+scripts\/(?:[^/]+\/)*[^/]+\.mjs$/;
const releaseManifestRead = scriptTokens('const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));')
  .map(({ value }) => value);

function touchesAddedLine(tokens, start, close, added) {
  return tokens.slice(start, close + 1).some(({ line, value }) =>
    value.split(/\r\n|[\r\n\u2028\u2029]/).some((_, offset) => added(line + offset)));
}

function guardedRead(tokens, call, close) {
  const comma = cleanupExpressionEnd(tokens, call + 1);
  if (tokens[call + 1].value === "." || tokens[comma]?.value !== "," || !tokens[close]) return false;
  const flags = tokens.slice(comma + 1, close).map(t => t.value).join(" ").split(" | ");
  return flags.includes("constants . O_RDONLY") &&
    flags.some(flag => flag.includes("O_NOFOLLOW")) &&
    flags.every(flag => /^constants \. O_(RDONLY|NOFOLLOW|DIRECTORY|NONBLOCK)$|^\( constants \. O_(NOFOLLOW|DIRECTORY|NONBLOCK) \|\| 0 \)$/.test(flag));
}

function runtimeBindings(tokens, namespaces, callbacks, at, memberAt) {
  const functions = new Map(callbacks.map(range => [range.body, range]));
  const scopes = [];
  let scope = { bindings: new Map(), functionScope: true };

  function lookup(i) {
    const name = at(i);
    let crossedFunction = false;
    for (let current = scopes[i]; current; current = current.parent) {
      const assigned = current.assignments?.get(name);
      if (assigned?.sink && assigned.start < i) return assigned;
      const binding = current.bindings.get(name);
      if (binding) return crossedFunction || binding.start < i ? binding : {};
      if (current.functionScope) crossedFunction = true;
    }
  }

  function isNamespace(i) {
    const binding = lookup(i);
    return binding ? binding.namespace : namespaces.has(at(i));
  }

  function filesystemSource(start, runtimeOnly = false) {
    let cursor = start;
    let groups = 0;
    while (at(cursor) === "(" || at(cursor) === "await") {
      if (at(cursor++) === "(") groups++;
    }
    if (!runtimeOnly && isNamespace(cursor)) {
      cursor++;
    } else if (["require", "import"].includes(at(cursor)) && at(cursor + 1) === "(" &&
        fsModule.test(at(cursor + 2)) && at(cursor + 3) === ")") {
      cursor += 4;
    } else {
      return false;
    }
    while (groups || at(cursor) === ".") {
      if (groups && at(cursor) === ")") {
        groups--;
        cursor++;
      } else if (at(cursor) === "." && ["promises", "default"].includes(at(cursor + 1))) {
        cursor += 2;
      } else {
        return false;
      }
    }
    return !at(cursor) || [";", ",", "}", ")"].includes(at(cursor)) ||
      (tokens[cursor].line > tokens[cursor - 1].line && identifier.test(at(cursor)));
  }

  const aliases = [];
  function collect(start, end, bindings, source) {
    for (let key = start; key < end;) {
      const next = cleanupExpressionEnd(tokens, key);
      const method = unquote(at(key));
      const binding = at(key) === "." ? key + 3 : at(key + 1) === ":" ? key + 2 : key;
      const name = at(binding);
      if ((source === undefined && name === "[") ||
          (name === "{" && (source === undefined || ["promises", "default"].includes(method)))) {
        collect(binding + 1, after(binding) - 1, bindings, source);
      } else if (identifier.test(name)) {
        const local = { start: binding };
        bindings.set(name, local);
        if (source !== undefined && blockingMethods.has(method)) aliases.push({ local, method, source });
      }
      key = next + 1;
    }
  }

  const after = i => Math.min(tokens.length, cleanupExpressionEnd(tokens, i + 1, /^[)}\]]$/) + 1);
  const statementEnd = statementRange(tokens, at, after);

  for (let i = 0; i < tokens.length; i++) {
    while (scope.end <= i) scope = scope.parent;
    const loop = at(i) === "for";
    const open = loop && at(i + 1) === "await" ? i + 2 : i + 1;
    if ((loop || at(i) === "catch") && at(open) === "(" && !memberAt(i - 1)) {
      const body = after(open);
      scope = { parent: scope, bindings: new Map(), end: statementEnd(body) };
      if (!loop) collect(open + 1, body - 1, scope.bindings);
    }
    // Concise arrow assignments stay local.
    if (scope.expression && at(i) === "{" && at(i - 1) === "(") {
      const end = after(i);
      if (at(end) === "=") collect(i + 1, end - 1, scope.assignments ??= new Map(), end + 1);
    }
    const fn = functions.get(i);
    if (fn || at(i) === "{") {
      const expression = at(i) !== "{";
      scope = { parent: scope, bindings: new Map(), functionScope: !!fn, expression, end: expression ? fn.end : undefined };
      for (const name of fn?.parameters ?? []) scope.bindings.set(name, { start: i });
    } else if (at(i) === "}" && scope.parent) {
      scope = scope.parent;
    }
    scopes.push(scope);
    if (!["const", "let", "var"].includes(at(i))) continue;
    let owner = scope;
    if (at(i) === "var") {
      while (!owner.functionScope) owner = owner.parent;
    }
    const local = at(i + 1);
    if (identifier.test(local)) {
      const namespace = at(i + 2) === "=" && filesystemSource(i + 3, true);
      owner.bindings.set(local, { start: i + 1, namespace });
    }
    if (local === "[" || local === "{") {
      const end = after(i + 1);
      collect(i + 2, end - 1, owner.bindings, local === "{" && at(end) === "=" ? end + 1 : undefined);
    }
  }
  for (const { local, method, source } of aliases) {
    if (filesystemSource(source)) local.sink = method;
  }
  return lookup;
}

export function lintScriptSinks(source, name, fail, callbacksOnly = false, isAddedLine, warn = fail) {
  const tokens = scriptTokens(source);
  const at = i => tokens[i]?.value;
  const memberAt = i => [".", "?."].includes(at(i));
  const packaged = isAddedLine !== undefined && skillScript.test(name);
  const callbacks = scriptCallbackRanges(tokens, packaged);
  const guidance = packaged
    ? "Avoid adding dynamic-path filesystem wrappers or use the skill package's validated path or file helper."
    : "Use readClosed/writeClosed for file I/O or lstatSync for metadata.";
  // Exact manifest helper with literal paths only.
  const releaseDeclaration = name === "scripts/build-release-notes.mjs" &&
    tokens.every(({ value }, i) => value !== "readJson" || at(i - 1) === "const" ||
      /^\(path\.join\((?:root|output),"(?:\.?[\w-]+\/)*\.?[\w-]+\.json"\)\)$/
        .test(tokens.slice(i + 1, i + 11).map(t => t.value).join("")))
    ? tokens.findIndex(({ value }, i) => value === "const" && at(i + 1) === "readJson" &&
      releaseManifestRead.every((expected, offset) => at(i + offset) === expected))
    : -1;
  const namespaces = new Set();
  const direct = new Map();
  let constants;
  for (let i = 0; i < tokens.length; i++) {
    if (at(i) !== "import" || !/^[{*A-Za-z_$]/.test(at(i + 1) ?? "")) continue;
    let end = i + 1;
    while (at(end) && /^(?:[{},*]|[A-Za-z_$][\w$]*)$/.test(at(end))) end++;
    if (at(end - 1) !== "from" || !fsModule.test(at(end))) continue;
    if (identifier.test(at(i + 1))) namespaces.add(at(i + 1));
    for (let j = i + 1; j < end - 1; j++) {
      const key = at(j);
      const alias = at(j + 1) === "as";
      if (alias && ["*", "default", "promises"].includes(key)) namespaces.add(at(j + 2));
      if (!["{", ","].includes(at(j - 1))) continue;
      if (key === "constants" && !alias && unquote(at(end)) === "node:fs") constants = j;
      if (packaged && key === "promises" && !alias) namespaces.add(key);
      if (sinkMethods.has(key)) direct.set(alias ? at(j + 2) : key, key);
    }
  }
  // Reject potential bindings anywhere, including escaped identifiers.
  const trusted = constants && tokens.every((t, i) =>
    t.value !== "\\" && (t.value !== "constants" || i === constants || at(i + 1) === "."));
  const runtime = packaged ? runtimeBindings(tokens, namespaces, callbacks, at, memberAt) : undefined;
  for (let i = 0; i < tokens.length; i++) {
    const member = memberAt(i - 1);
    if (member && !(packaged && blockingMethods.has(at(i)))) continue;
    let call = i + 1;
    const binding = runtime?.(i);
    let sink = member ? at(i) : binding ? binding.sink : direct.get(at(i));
    if (packaged && !sink && blockingMethods.has(at(i))) sink = at(i);
    if (!member && (binding ? binding.namespace : namespaces.has(at(i)))) {
      if (memberAt(call) && at(call + 1) === "promises") call += 2;
      if (memberAt(call) && at(call + 1) !== "[") {
        sink = at(call + 1);
        // Checked at the method token.
        if (packaged && blockingMethods.has(sink)) continue;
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
    if (sink === "readFile" && releaseDeclaration >= 0 && i === releaseDeclaration + releaseManifestRead.indexOf("readFile")) continue;
    let arg = call + 1;
    while (at(arg) === "(") arg++;
    const first = at(arg) ?? "";
    const literal = /^["']/.test(first) || (first.length > 1 && first.startsWith("`") && first.endsWith("`"));
    const descriptor = /^(?:\d(?:_?\d)*|0x[\da-f](?:_?[\da-f])*|0o[0-7](?:_?[0-7])*|0b[01](?:_?[01])*|descriptor)$/i.test(first);
    const end = arg + 1 + (arg - call - 1);
    const simple = tokens.slice(arg + 1, end).every(t => t.value === ")") && [",", ")"].includes(at(end));
    const raw = at(arg) === "." && at(arg + 1) === "." && at(arg + 2) === "." ? at(arg + 3) : first;
    const usesParameter = parameter =>
      callbacks.some(({ body, end, parameters }) => i >= body && i < end && parameters.has(parameter));
    if (packaged) {
      if (blockingMethods.has(sink)) {
        if (simple && (literal || (descriptor && first !== "descriptor"))) continue;
        const close = cleanupExpressionEnd(tokens, call + 1, /^\)$/);
        // Skip method definitions.
        if (!member && at(close + 1) === "{") continue;
        if (sink === "openSync" && trusted && guardedRead(tokens, call, close)) continue;
        let start = i;
        if (member) {
          while (start >= 2 && memberAt(start - 1)) start -= 2;
        }
        if (!touchesAddedLine(tokens, start, close, isAddedLine)) continue;
        fail(`${name}:${tokens[start].line}: ${sink} uses a dynamic path. ${guidance}`);
        continue;
      }
      if (!skillSinkMethods.has(sink) || !simple || !usesParameter(first) ||
          !tokens.slice(i, arg + 1).some(({ line }) => isAddedLine(line))) continue;
    } else {
      const rawCallbackRead = ["readFile", "readFileSync"].includes(sink) && usesParameter(raw);
      if (!rawCallbackRead) {
        if (callbacksOnly && !isAddedLine) continue;
        if ((literal || descriptor) && simple) continue;
        if (isAddedLine) {
          const pathEnd = cleanupExpressionEnd(tokens, call + 1);
          if (!tokens.slice(i, pathEnd).some(({ line }) => isAddedLine(line))) continue;
        }
      }
    }
    const report = packaged ? warn : fail;
    report(`${name}:${tokens[i].line}: ${sink} uses a dynamic path. ${guidance}`);
  }
}

function addedScriptLines(repo, base, timeout, name, git) {
  const patch = git(repo, ["--literal-pathspecs", "diff", "--no-ext-diff", "--no-textconv", "--no-renames",
    "--no-color", "--text", "--unified=0", "--inter-hunk-context=0", base, "--", name], timeout).toString("utf8");
  const ranges = Array.from(patch.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm),
    ([, start, count = "1"]) => [Number(start), Number(start) + Number(count)]);
  return line => ranges.some(([start, end]) => line >= start && line < end);
}

function changedRootScripts(repo, base, timeout, git, list) {
  // Include reverted and removed scripts.
  const committed = list(git(repo, ["diff", "--no-ext-diff", "--no-renames", "--name-only", "-z", base, "HEAD", "--", "scripts"], timeout));
  const local = list(git(repo, ["status", "--porcelain=v1", "--no-renames", "--untracked-files=all", "-z", "--", "scripts"], timeout))
    .map(entry => entry.slice(3));
  return [...new Set([...committed, ...local])].filter(name => rootScript.test(name));
}

export async function checkScriptSinks(repo, base, timeout, { fail, warn }, { readScript, git, list }, { paths, untracked }) {
  const roots = changedRootScripts(repo, base, timeout, git, list);
  const start = performance.now();
  const maxBytes = limits.scriptInspectionMaxBytes;
  const limit = `Script exceeds the inspection size limit (limit ${maxBytes} bytes)`;
  const skills = [...paths].filter(name => skillScript.test(name));
  const existing = new Set(roots.length
    ? list(git(repo, ["ls-tree", "-z", "--name-only", base, "--", "scripts/"], timeout))
    : []);
  for (const name of roots.concat(skills).sort()) {
    const packaged = skillScript.test(name);
    const report = packaged ? warn : fail;
    const file = safePath(repo, name);
    let source;
    try {
      const stat = lstatSync(file, { throwIfNoEntry: false });
      if (!stat) continue;
      if (!stat.isFile()) throw new Error("Expected a regular file");
      if (stat.size > maxBytes) throw new Error(limit);
      source = await readScript(name);
      if (source.length > maxBytes) throw new Error(limit);
    } catch (error) {
      report(`${name}: ${error.message}`);
      continue;
    }
    const exempt = sinkExemptions.has(path.posix.basename(name)) && existing.has(name);
    let isAddedLine;
    if (packaged || exempt) {
      isAddedLine = untracked.has(name) ? () => true : addedScriptLines(repo, base, timeout, name, git);
    }
    lintScriptSinks(source.toString("utf8"), name, fail, exempt, isAddedLine, warn);
  }
  return { durationMs: Math.round(performance.now() - start) };
}
