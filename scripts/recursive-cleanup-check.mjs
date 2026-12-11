import { lstatSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { scriptTokens, unquote } from "./matrix-parity.mjs";

// Skip nested expressions while looking for an argument or property separator.
const expressionClosers = new Map([["(", ")"], ["[", "]"], ["{", "}"]]);
export function cleanupExpressionEnd(tokens, start) {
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
    } else if (!closers.length && /^[,)}\]]$/.test(value)) {
      return index;
    }
  }
  return tokens.length;
}

const digits = String.raw`\d(?:_?\d)*`;
const retryNumber = new RegExp(
  `^[+-]?(?:0x[\\da-f](?:_?[\\da-f])*|0o[0-7](?:_?[0-7])*|0b[01](?:_?[01])*|(?:${digits}\\.(?:${digits})?|\\.${digits}|${digits})(?:e[+-]?${digits})?)(n)?$`, "i",
);
const invalidRetryConstant = /^(?:true|false|null|[+-]?(?:undefined|NaN|Infinity)|\[\]|\{\})$/;

function hasValidRetries(tokens, start, end) {
  while (tokens[start]?.value === "(" && cleanupExpressionEnd(tokens, start + 1) === end - 1) {
    start++;
    end--;
  }
  if (["void", "-"].includes(tokens[start]?.value)) return false;
  const value = tokens.slice(start, end).map(token => token.value).join("");
  const number = retryNumber.exec(value);
  if (number) {
    const magnitude = Number(value.replace(/^[+-]|_/g, ""));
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
    if (!simple) return true; // Includes signed, void, array and object retry expressions.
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
  return /^E[A-Z][A-Z0-9]+$/.test(error.code ?? "") ? error.code : fallback;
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
  const start = now();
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
  // Analyze each source as its read finishes, then report in inventory order.
  const diagnostics = await Promise.all(files.map(async file => {
    let source;
    try {
      source = await read(file);
    } catch (error) {
      return [`${file}: ${filesystemReason(error, "Unable to read regular repository file")}`];
    }
    if (!needsCleanupTokens(source)) return [];
    const messages = [];
    lintRecursiveCleanup(source, file, message => messages.push(message));
    return messages;
  }));
  for (const message of diagnostics.flat()) fail(message);
  const elapsed = now() - start;
  const durationMs = Math.round(elapsed);
  if (elapsed > 100) warn(`Recursive cleanup scan took ${durationMs} ms (100 ms headroom threshold)`);
  return { files: files.length, durationMs };
}
