import { lstatSync } from "node:fs";
import path from "node:path";
import { safePath } from "./check-candidate-contracts.mjs";
import { scriptTokens, unquote } from "./matrix-parity.mjs";
import { cleanupExpressionEnd, scriptCallbackRanges } from "./recursive-cleanup-check.mjs";

const sinkMethods = new Set([
  "readFile", "readFileSync", "writeFile", "writeFileSync", "appendFile", "appendFileSync",
  "open", "openSync", "createReadStream", "createWriteStream",
]);
const sinkExemptions = new Set([
  "check-candidate.mjs", "build-distribution.mjs", "build-well-known-skills.mjs", "build-release-notes.mjs",
  "install-local-skills.mjs", "validate-openspec-metadata.mjs", "archive-change.mjs",
]);
const fsModule = /^(?:"(?:node:)?fs(?:\/promises)?"|'(?:node:)?fs(?:\/promises)?')$/;
const identifier = /^[A-Za-z_$][\w$]*$/;
export const rootScript = /^scripts\/[^/]+\.mjs$/;
const skillScript = /^skills\/(?:[^/]+\/)+scripts\/(?:[^/]+\/)*[^/]+\.mjs$/;
const skillSinkMethods = new Set(["readFile", "readFileSync", "writeFile", "writeFileSync", "open", "openSync", "createReadStream"]);
const releaseManifestRead = scriptTokens('const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));')
  .map(({ value }) => value);
const releaseReadOffset = releaseManifestRead.indexOf("readFile");
const blockingMethods = new Set(["open", "openSync", "writeFile"]);

function touchesAddedLine(tokens, start, close, isAddedLine) {
  // Include multiline literals.
  for (let index = start; index <= close && index < tokens.length; index++) {
    const { line, value } = tokens[index];
    if (isAddedLine(line)) return true;
    const breaks = value.match(/\r\n|[\r\n\u2028\u2029]/g)?.length ?? 0;
    for (let offset = 1; offset <= breaks; offset++) {
      if (isAddedLine(line + offset)) return true;
    }
  }
  return false;
}

function runtimeBindings(tokens, namespaces, callbacks) {
  const at = i => tokens[i]?.value;
  const functions = new Map(callbacks.map(range => [range.body, range.parameters]));
  const scopes = [];
  let scope = { bindings: new Map(), functionScope: true };

  function lookup(i) {
    const name = at(i);
    let crossedFunction = false;
    for (let current = scopes[i]; current; current = current.parent) {
      const binding = current.bindings.get(name);
      if (binding) return crossedFunction || binding.start < i ? binding : {};
      if (current.functionScope) crossedFunction = true;
    }
    return undefined;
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
  function collect(start, end, owner, source) {
    for (let key = start; key < end;) {
      const next = cleanupExpressionEnd(tokens, key);
      const method = unquote(at(key));
      const binding = at(key) === "." ? key + 3 : at(key + 1) === ":" ? key + 2 : key;
      const name = at(binding);
      if ((source === undefined && name === "[") ||
          (name === "{" && (source === undefined || ["promises", "default"].includes(method)))) {
        collect(binding + 1, after(binding) - 1, owner, source);
      } else if (identifier.test(name)) {
        const local = { start: binding };
        owner.bindings.set(name, local);
        if (source !== undefined && blockingMethods.has(method)) aliases.push({ local, method, source });
      }
      key = next + 1;
    }
  }

  const after = i => Math.min(tokens.length, cleanupExpressionEnd(tokens, i + 1, /^[)}\]]$/) + 1);

  function statementEnd(i) {
    const kind = at(i);
    if (kind === "{") return after(i);
    if (/^(for|while|with|if|switch)$/.test(kind)) {
      const end = statementEnd(after(i + (at(i + 1) === "await" ? 2 : 1)));
      return kind === "if" && at(end) === "else" ? statementEnd(end + 1) : end;
    }
    if (kind === "try") {
      let end = after(i + 1);
      if (at(end) === "catch") end = after(at(end + 1) === "(" ? after(end + 1) : end + 1);
      return at(end) === "finally" ? after(end + 1) : end;
    }
    if (kind === "do") {
      const end = after(statementEnd(i + 1) + 1);
      return at(end) === ";" ? end + 1 : end;
    }
    for (let j = i; j < tokens.length;) {
      const value = at(j);
      if (value === ";") return j + 1;
      if (value === "}") return j;
      const prev = at(j - 1);
      // Allow ASI only between a completed expression and a new statement.
      if (j > i && tokens[j].template === tokens[i].template && tokens[j].line > tokens[j - 1].line &&
          (/[\w$)"'\]}`]$/.test(prev) || (/^[+-]$/.test(prev) && at(j - 2) === prev)) &&
          !/^(await|new|typeof|void|delete|throw|in|instanceof)$/.test(prev) &&
          /^[\w$"'{!~]/.test(value) && !/^(in|instanceof)$/.test(value) &&
          !(value === "!" && at(j + 1) === "=")) return j;
      j = /^[({\[]$/.test(value) ? after(j) : j + 1;
    }
    return tokens.length;
  }

  // Index declarations before resolving sources.
  for (let i = 0; i < tokens.length; i++) {
    while (scope.end <= i) scope = scope.parent;
    const loop = at(i) === "for";
    const open = loop && at(i + 1) === "await" ? i + 2 : i + 1;
    if ((loop || at(i) === "catch") && at(open) === "(" && ![".", "?."].includes(at(i - 1))) {
      const body = after(open);
      scope = { parent: scope, bindings: new Map(), end: statementEnd(body) };
      if (!loop) collect(open + 1, body - 1, scope);
    }
    if (at(i) === "{") {
      const parameters = functions.get(i);
      scope = { parent: scope, bindings: new Map(), functionScope: !!parameters };
      for (const name of parameters ?? []) scope.bindings.set(name, { start: i });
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
      collect(i + 2, end - 1, owner, local === "{" && at(end) === "=" ? end + 1 : undefined);
    }
  }
  for (const { local, method, source } of aliases) {
    if (filesystemSource(source)) local.sink = method;
  }
  return lookup;
}

export function lintScriptSinks(source, name, fail, callbacksOnly = false, isAddedLine, warn = fail) {
  const tokens = scriptTokens(source);
  const at = index => tokens[index]?.value;
  const packaged = isAddedLine !== undefined && skillScript.test(name);
  const callbacks = scriptCallbackRanges(tokens, packaged);
  const guidance = packaged
    ? "Avoid adding dynamic-path filesystem wrappers or use the skill package's validated path or file helper."
    : "Use readClosed/writeClosed for file I/O or lstatSync for metadata.";
  // Exempt only the exact manifest read, while its callers use literal paths.
  const releaseDeclaration = name === "scripts/build-release-notes.mjs" &&
    tokens.every(({ value }, index) => value !== "readJson" || at(index - 1) === "const" ||
      /^\(path\.join\((?:root|output),"(?:\.?[\w-]+\/)*\.?[\w-]+\.json"\)\)$/
        .test(tokens.slice(index + 1, index + 11).map(token => token.value).join("")))
    ? tokens.findIndex(({ value }, index) => value === "const" && at(index + 1) === "readJson" &&
      releaseManifestRead.every((expected, offset) => at(index + offset) === expected))
    : -1;
  const releaseReadToken = releaseDeclaration < 0 ? -1 : releaseDeclaration + releaseReadOffset;
  const namespaces = new Set();
  const direct = new Map();
  // Resolve direct ESM imports.
  for (let index = 0; index < tokens.length; index++) {
    if (at(index) !== "import" || !/^[{*A-Za-z_$]/.test(at(index + 1) ?? "")) continue;
    let end = index + 1;
    while (at(end) && /^(?:[{},*]|[A-Za-z_$][\w$]*)$/.test(at(end))) end++;
    if (at(end - 1) !== "from" || !fsModule.test(at(end))) continue;
    if (identifier.test(at(index + 1))) namespaces.add(at(index + 1));
    for (let binding = index + 1; binding < end - 1; binding++) {
      if (at(binding + 1) === "as" && ["*", "default", "promises"].includes(at(binding))) {
        namespaces.add(at(binding + 2));
      } else if (packaged && at(binding) === "promises" && ["{", ","].includes(at(binding - 1))) {
        namespaces.add("promises");
      } else if (sinkMethods.has(at(binding)) && ["{", ","].includes(at(binding - 1))) {
        direct.set(at(binding + 1) === "as" ? at(binding + 2) : at(binding), at(binding));
      }
    }
  }
  const runtime = packaged ? runtimeBindings(tokens, namespaces, callbacks) : undefined;
  for (let index = 0; index < tokens.length; index++) {
    const member = [".", "?."].includes(at(index - 1));
    if (member && !(packaged && blockingMethods.has(at(index)))) continue;
    let call = index + 1;
    const binding = runtime?.(index);
    let sink = member ? at(index) : binding ? binding.sink : direct.get(at(index));
    if (packaged && !sink && blockingMethods.has(at(index))) sink = at(index);
    if (!member && (binding ? binding.namespace : namespaces.has(at(index)))) {
      if ([".", "?."].includes(at(call)) && at(call + 1) === "promises") call += 2;
      if ([".", "?."].includes(at(call)) && at(call + 1) !== "[") {
        sink = at(call + 1);
        // Inspect these at the method token, including on non-imported receivers.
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
    if (sink === "readFile" && index === releaseReadToken) continue;
    let argument = call + 1;
    while (at(argument) === "(") argument++;
    const first = at(argument) ?? "";
    const literal = /^["']/.test(first) || (first.length > 1 && first.startsWith("`") && first.endsWith("`"));
    const descriptor = /^(?:\d(?:_?\d)*|0x[\da-f](?:_?[\da-f])*|0o[0-7](?:_?[0-7])*|0b[01](?:_?[01])*|descriptor)$/i.test(first);
    const end = argument + 1 + (argument - call - 1);
    const directArgument = tokens.slice(argument + 1, end).every(token => token.value === ")") && [",", ")"].includes(at(end));
    const raw = at(argument) === "." && at(argument + 1) === "." && at(argument + 2) === "." ? at(argument + 3) : first;
    const usesParameter = parameter =>
      callbacks.some(({ body, end, parameters }) => index >= body && index < end && parameters.has(parameter));
    if (packaged) {
      if (blockingMethods.has(sink)) {
        if (directArgument && (literal || (descriptor && first !== "descriptor"))) continue;
        const close = cleanupExpressionEnd(tokens, call + 1, /^\)$/);
        // A method definition such as open(file) {} is not a call.
        if (!member && at(close + 1) === "{") continue;
        let start = index;
        if (member) {
          while (start >= 2 && [".", "?."].includes(at(start - 1))) start -= 2;
        }
        if (!touchesAddedLine(tokens, start, close, isAddedLine)) continue;
        fail(`${name}:${tokens[start].line}: ${sink} uses a dynamic path. ${guidance}`);
        continue;
      }
      if (!skillSinkMethods.has(sink) || !directArgument || !usesParameter(first) ||
          !tokens.slice(index, argument + 1).some(({ line }) => isAddedLine(line))) continue;
    } else {
      const rawCallbackRead = ["readFile", "readFileSync"].includes(sink) && usesParameter(raw);
      if (!rawCallbackRead) {
        if (callbacksOnly && !isAddedLine) continue;
        if ((literal || descriptor) && directArgument) continue;
        if (isAddedLine) {
          const pathEnd = cleanupExpressionEnd(tokens, call + 1);
          if (!tokens.slice(index, pathEnd).some(({ line }) => isAddedLine(line))) continue;
        }
      }
    }
    const report = packaged ? warn : fail;
    report(`${name}:${tokens[index].line}: ${sink} uses a dynamic path. ${guidance}`);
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
  // Keep committed and local root changes visible even if the working-tree
  // postimage matches the base or an intervening commit's path was removed.
  const committed = list(git(repo, ["diff", "--no-ext-diff", "--no-renames", "--name-only", "-z", base, "HEAD", "--", "scripts"], timeout));
  const local = list(git(repo, ["status", "--porcelain=v1", "--no-renames", "--untracked-files=all", "-z", "--", "scripts"], timeout))
    .map(entry => entry.slice(3));
  return [...new Set([...committed, ...local])].filter(name => rootScript.test(name));
}

export async function checkScriptSinks(repo, base, timeout, { fail, warn }, { readScript, git, list }, { paths, untracked }) {
  const roots = changedRootScripts(repo, base, timeout, git, list);
  const start = performance.now();
  const maxBytes = 55_000;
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
