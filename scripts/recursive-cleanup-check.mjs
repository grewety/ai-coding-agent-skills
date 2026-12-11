import { lstatSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { scriptTokens, unquote } from "./matrix-parity.mjs";

// Skip nested expressions while looking for an argument or property separator.
const expressionClosers = new Map([["(", ")"], ["[", "]"], ["{", "}"]]);
export function cleanupExpressionEnd(tokens, start, stop = /^[,)}\]]$/) {
  const closers = [];
  for (let index = start; index < tokens.length; index++) {
    const { value } = tokens[index];
    if (value.startsWith("`") && value.endsWith("${")) {
      closers.push("`");
    } else if (value.startsWith("}") && value.length > 1 && closers.at(-1) === "`") {
      if (value.endsWith("`")) closers.pop();
    } else if (expressionClosers.has(value)) {
      closers.push(expressionClosers.get(value));
    } else if (value === closers.at(-1)) {
      closers.pop();
    } else if (!closers.length && stop.test(value)) {
      return index;
    }
  }
  return tokens.length;
}

// Find arrow parameters and inline function parameters for the sink check.
export function scriptCallbackRanges(tokens) {
  const at = index => tokens[index]?.value;
  const identifier = /^[A-Za-z_$][\w$]*$/;
  const ranges = [];
  const parentheses = [];
  function bindings(start, end, parameters, object = false) {
    for (let slot = start; slot < end;) {
      const last = cleanupExpressionEnd(tokens, slot);
      if (at(slot) === ".") slot += 3;
      if (object) {
        const keyEnd = at(slot) === "[" ? cleanupExpressionEnd(tokens, slot + 1, /^\]$/) + 1 : slot + 1;
        if (at(keyEnd) === ":") slot = keyEnd + 1;
      }
      if (identifier.test(at(slot) ?? "")) parameters.add(at(slot));
      if (at(slot) === "{" || at(slot) === "[") {
        const close = at(slot) === "{" ? /^}$/ : /^\]$/;
        bindings(slot + 1, cleanupExpressionEnd(tokens, slot + 1, close), parameters, at(slot) === "{");
      }
      slot = last + 1;
    }
  }
  for (let index = 0; index < tokens.length; index++) {
    if (at(index) === "(") parentheses.push(index);
    if (at(index) !== ")" && at(index) !== "=>") continue;
    const open = at(index) === ")" ? parentheses.pop() : undefined;
    const arrow = at(index) === "=>" || at(index + 1) === "=>";
    if (at(index) === "=>" && at(index - 1) === ")") continue;
    let start = open ?? index - 1;
    if (open === undefined && !identifier.test(at(start))) continue;
    if (!arrow) {
      if (identifier.test(at(start - 1)) && at(start - 1) !== "function") start--;
      if (at(start - 1) !== "function" || at(index + 1) !== "{") continue;
      start--;
    }
    if (at(start - 1) === "async") start--;
    if (!arrow && !["(", ","].includes(at(start - 1))) continue;
    const body = index + (at(index + 1) === "=>" ? 2 : 1);
    const end = at(body) === "{"
      ? cleanupExpressionEnd(tokens, body + 1, /^}$/)
      : cleanupExpressionEnd(tokens, body, /^[;,)}\]]$/);
    const parameters = new Set();
    bindings(open === undefined ? index - 1 : open + 1, index, parameters);
    ranges.push({ start, body, end, parameters });
  }
  return ranges;
}

const digits = String.raw`\d(?:_?\d)*`;
const retryNumber = new RegExp(
  `^(?:0x[\\da-f](?:_?[\\da-f])*|0o[0-7](?:_?[0-7])*|0b[01](?:_?[01])*|(?:${digits}\\.(?:${digits})?|\\.${digits}|${digits})(?:e[+-]?${digits})?)(n)?$`, "i",
);
const invalidRetryConstant = /^(?:true|false|null|[+-]?(?:undefined|NaN|Infinity)|\[\]|\{\})$/;

function hasValidRetries(tokens, start, end) {
  while (tokens[start]?.value === "(" && cleanupExpressionEnd(tokens, start + 1, /^\)$/) === end - 1) {
    start++;
    end--;
  }
  if (["void", "-", "+", "~", "!"].includes(tokens[start]?.value) ||
      cleanupExpressionEnd(tokens, start) < end) return false;
  const value = tokens.slice(start, end).map(token => token.value).join("");
  const number = retryNumber.exec(value);
  if (number) {
    const magnitude = Number(value.replace(/_/g, ""));
    return !number[1] && Number.isInteger(magnitude) && magnitude >= 1;
  }
  return end > start && !invalidRetryConstant.test(value) && (end > start + 1 || !/^["'`/]/.test(value));
}

function lintRecursiveCleanup(source, name, fail) {
  const tokens = scriptTokens(source);
  const at = index => tokens[index]?.value;
  const removalMethods = new Set(["rm", "rmSync", '"rm"', '"rmSync"', "'rm'", "'rmSync'"]);
  const outerRetryLine = name === "tests/agent-setup.test.mjs"
    ? source.split(/\r\n|[\n\r\u2028\u2029]/u).findIndex((line, index, lines) =>
      line.trim() === "await rm(root, { recursive: true, force: true });" &&
      lines[index - 1]?.trim() === "try {" &&
      lines[index - 2]?.trim() === "for (let attempt = 0; ; attempt++) {") + 1
    : 0;
  for (let index = 0; index < tokens.length; index++) {
    const spelling = at(index);
    if (!removalMethods.has(spelling)) continue;
    const method = unquote(spelling);
    let call = index + 1;
    if (method !== spelling) {
      if (at(index - 1) !== "[" || at(call) !== "]") continue;
      call++;
    }
    if (at(call) === "?.") call++;
    if (at(call) !== "(") continue;
    const separator = cleanupExpressionEnd(tokens, call + 1);
    if (at(separator) !== ",") continue;
    let options = separator + 1;
    while (at(options) === "(") options++;
    if (at(options) !== "{") continue;
    let recursive = false;
    let retries = false;
    let property = options + 1;
    while (at(property) && at(property) !== "}") {
      const end = cleanupExpressionEnd(tokens, property);
      const computed = at(property) === "[" && at(property + 2) === "]" && /^["']/.test(at(property + 1));
      const key = unquote(at(property + (computed ? 1 : 0)));
      const afterKey = property + (computed ? 3 : 1);
      if (at(afterKey) === ":") {
        if (key === "recursive") recursive = at(afterKey + 1) === "true" && end === afterKey + 2;
        if (key === "maxRetries") retries = hasValidRetries(tokens, afterKey + 1, end);
      } else if (afterKey === end && key === "maxRetries") {
        retries = true;
      }
      property = at(end) === "," ? end + 1 : end;
      if (at(end) !== ",") break;
    }
    if (!recursive || retries || at(property) !== "}") continue;
    const end = property + 1 + (options - separator - 1);
    if (!tokens.slice(property + 1, end).every(token => token.value === ")")) continue;
    if (at(end) !== ")" && at(end) !== ",") continue;
    const { line } = tokens[index];
    if (line === outerRetryLine) continue;
    fail(`${name}:${line}: ${method} with recursive: true requires maxRetries as a positive integer or non-literal expression`);
  }
}

const cleanupMember = /[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*/.source;
const cleanupLiteral = /(?:"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'|[\w$.]+)/.source;
const cleanupCall = argument => `${cleanupMember}\\(\\s*(?:${argument}(?:\\s*,\\s*${argument})*\\s*)?\\)`;
const cleanupInterpolation = `\\$\\{(?:${cleanupMember}|${cleanupCall(cleanupLiteral)})\\}`;
const cleanupTemplate = "`(?:[^`\\\\$]|\\\\[\\s\\S]|\\$(?!\\{)|" + cleanupInterpolation + ")*`";
const cleanupAtom = `(?:${cleanupLiteral}|${cleanupTemplate})`;
const cleanupArgument = `${cleanupAtom}(?:\\s*\\+\\s*${cleanupAtom})*`;
const cleanupNestedArgument = `(?:${cleanupArgument}|${cleanupCall(cleanupLiteral)})`;
const cleanupPath = `(?:${cleanupArgument}|${cleanupCall(cleanupNestedArgument)})`;
const cleanupProperty = /(?:(?:\w+|"\w+"|'\w+')\s*:\s*\w+|\.\.\.[\w$.]+)/.source;
const cleanupProperties = `(?:\\s*${cleanupProperty}\\s*,)*\\s*(?:${cleanupProperty}\\s*)?`;
const simpleCleanup = new RegExp(
  `\\s*\\(\\s*${cleanupPath}\\s*` +
  `(?:,\\s*(?:${cleanupMember}|\\{(${cleanupProperties})\\})\\s*,?\\s*)?\\)`, "y",
);

function needsCleanupTokens(source) {
  if (!/\brm(?:Sync)?\b/.test(source) || !/\brecursive\b/.test(source)) return false;
  // Only rule out complete, simple calls here. Anything ambiguous goes
  // through the tokenizer, which distinguishes code from fixture text.
  const methods = /\brm(?:Sync)?\b(?=\s*[(?/]|["']\s*(?:\/|\]\s*[(?/]))/g;
  for (const match of source.matchAll(methods)) {
    simpleCleanup.lastIndex = match.index + match[0].length;
    const simple = simpleCleanup.exec(source);
    if (!simple) return true; // Operators, grouping, and compound values need token analysis.
    const options = simple[1] ?? "";
    if (!/(?:^|,)\s*["']?recursive["']?\s*:\s*true\s*(?:,|$)/.test(options)) continue;
    const retryProperties = [...options.matchAll(/(?:^|,)\s*["']?maxRetries["']?\s*:\s*(\w+)/g)];
    const value = retryProperties.at(-1)?.[1] ?? "";
    if (/^[1-9]\d*$/.test(value) && Number.isInteger(Number(value))) continue;
    if (!/^[A-Za-z_$][\w$]*$/.test(value) || invalidRetryConstant.test(value)) return true;
  }
  return false;
}

function filesystemReason(error, fallback) {
  if (/^E[A-Z][A-Z0-9]+(?![\s\S])/.test(error?.code ?? "")) return error.code;
  // Keep short diagnostic text without path separators, drive markers, or control characters.
  if (/^\w[\w .,'()-]{0,159}(?![\s\S])/.test(error?.message ?? "")) return error.message;
  return fallback;
}

function collectSources(directory, prefix, files, fail) {
  try {
    if (path.relative(directory, realpathSync(directory))) {
      fail(`Expected a repository directory: ${prefix}`);
      return;
    }
    const entries = readdirSync(directory, { withFileTypes: true })
      .sort((a, b) => a.name < b.name ? -1 : a.name === b.name ? 0 : 1);
    for (const entry of entries) {
      const name = `${prefix}/${entry.name}`;
      if (entry.isDirectory()) collectSources(path.join(directory, entry.name), name, files, fail);
      else if (entry.isFile() && name.endsWith(".mjs")) files.push(name);
    }
  } catch (error) {
    fail(`${prefix}: ${filesystemReason(error, "Unable to list directory")}`);
  }
}

export async function checkRecursiveCleanupRetries(repo, { fail, warn = () => {} }, read, now = () => performance.now()) {
  const files = [];
  for (const directory of ["scripts", "tests"]) {
    const root = path.join(repo, directory);
    try {
      const entry = lstatSync(root, { throwIfNoEntry: false });
      if (entry?.isDirectory()) collectSources(root, directory, files, fail);
      else if (entry) fail(`Expected a repository directory: ${directory}`);
    } catch (error) {
      fail(`${directory}: ${filesystemReason(error, "Unable to inspect directory")}`);
    }
  }
  const sources = await Promise.all(files.map(async file => {
    try {
      return await read(file);
    } catch (error) {
      return error;
    }
  }));
  const start = now();
  for (const [index, source] of sources.entries()) {
    const file = files[index];
    if (typeof source !== "string") {
      fail(`${file}: ${filesystemReason(source, "Unable to read regular repository file")}`);
    } else if (needsCleanupTokens(source)) {
      lintRecursiveCleanup(source, file, fail);
    }
  }
  const elapsed = now() - start;
  const durationMs = Math.round(elapsed);
  if (elapsed > 100) warn(`Recursive cleanup scan took ${durationMs} ms (100 ms headroom threshold)`);
  return { files: files.length, durationMs };
}
