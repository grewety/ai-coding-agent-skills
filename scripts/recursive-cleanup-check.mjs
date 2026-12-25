import limits from "./limits.json" with { type: "json" };
import { lstatSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { getSystemErrorMap } from "node:util";
import { scriptTokens, unquote } from "./matrix-parity.mjs";

// Skip nested expressions while looking for an argument or property separator.
const expressionClosers = new Map([["(", ")"], ["[", "]"], ["{", "}"]]);
export function cleanupExpressionEnd(tokens, start, stop = /^[,)}\]]$/, mode) {
  const closers = [];
  let questions = 0;
  for (let index = start; index < tokens.length; index++) {
    const { value } = tokens[index];
    if (mode && !closers.length && index > start) {
      const prev = tokens[index - 1].value;
      if (tokens[index].template === tokens[start].template && tokens[index].line > tokens[index - 1].line &&
          (expressionEnd.test(prev) || (/^[+-]$/.test(prev) && tokens[index - 2]?.value === prev)) &&
          !/^(await|new|typeof|void|delete|throw|in|instanceof)$/.test(prev) &&
          /^[\w$"'{!~]/.test(value) && !/^(in|instanceof)$/.test(value) &&
          !(value === "!" && tokens[index + 1]?.value === "=")) return index;
      if (mode === "arrow") {
        if (value === "?" && prev !== "?" && tokens[index + 1]?.value !== "?") questions++;
        if (value === ":" && questions-- === 0) return index;
      }
    }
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

export function statementRange(tokens, at, after) {
  return function statementEnd(i) {
    const kind = at(i);
    if (callbackIdentifier.test(kind) && at(i + 1) === ":") return statementEnd(i + 2);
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
    const end = cleanupExpressionEnd(tokens, i, /^[;}]$/, "statement");
    return at(end) === ";" ? end + 1 : end;
  };
}

const callbackIdentifier = /^[A-Za-z_$][\w$]*$/;
const methodModifiers = new Set(["async", "static", "get", "set", "*"]);
const isAsyncModifier = (tokens, index) =>
  tokens[index]?.value === "async" && tokens[index].line === tokens[index + 1].line;
const objectExpressionPrefixes = new Set([
  "(", "[", "=", ",", "?", "&&", "||", "!", "~", "+", "-", "*", "/", "%", "&", "|", "^",
  "<", ">", "void", "typeof", "delete", "new", "in", "instanceof",
]);
const sameLineExpressionPrefixes = new Set(["return", "throw", "yield", "await"]);
const classFieldContinuations = new Set([
  "function", "return", "new", "typeof", "void", "delete", "await", "yield",
  "in", "instanceof", "throw", "case", "else", "do",
]);
const expressionEnd = /^[\w$"'`\])}]|^\/.+/;

// Record property positions within balanced delimiters. A brace after a
// method or control head starts a block, including inside a class or object.
function callbackMethodStarts(tokens) {
  const methods = new Map();
  const frames = [{ kind: "block", classes: 0, conditionals: 0 }];
  const at = index => tokens[index]?.value;
  let closedBracket;
  for (let index = 0; index < tokens.length; index++) {
    const value = at(index);
    const previous = at(index - 1);
    const frame = frames.at(-1);
    const interpolation = value.endsWith("${") && /^[`}]/.test(value);
    const templateContinuation = value.length > 1 && value.startsWith("}");
    if (templateContinuation && frame.kind === "interpolation") frames.pop();

    if (value === "class" && ![".", "?.", "#"].includes(previous) &&
        (["{", "extends"].includes(at(index + 1)) ||
         (callbackIdentifier.test(at(index + 1) ?? "") && ["{", "extends"].includes(at(index + 2))))) {
      frame.classes++;
    }
    if (value === "(" && (frame.kind === "object" || frame.kind === "class")) {
      let start = previous === "]" ? closedBracket : index - 1;
      if (start !== undefined && (previous === "]" || /^[\"']/.test(previous ?? "") ||
          callbackIdentifier.test(previous ?? ""))) {
        if (at(start - 1) === "#") start--;
        do {
          const boundary = at(start - 1);
          const beforeBoundary = at(start - 2);
          // A class field can end at a line break before the next method head.
          const classBoundary = frame.kind === "class" && (boundary === "}" || boundary === ";" ||
            (tokens[start - 1]?.line < tokens[start].line &&
             ((expressionEnd.test(boundary) &&
               (!classFieldContinuations.has(boundary) || [".", "?.", "#"].includes(beforeBoundary))) ||
              (boundary === beforeBoundary && /^[+-]$/.test(boundary)))));
          if (boundary === "{" || (frame.kind === "object" && boundary === ",") || classBoundary) {
            methods.set(index, start);
          }
        } while (methodModifiers.has(at(--start)) && (at(start) !== "async" || isAsyncModifier(tokens, start)));
      }
    }

    closedBracket = undefined;
    if (interpolation) {
      frames.push({ kind: "interpolation", classes: 0, conditionals: 0 });
    } else if (expressionClosers.has(value)) {
      let kind = value;
      if (value === "(" && (previous === "for" || (previous === "await" && at(index - 2) === "for"))) {
        kind = "for";
      }
      if (value === "{") {
        kind = "block";
        if (frame.classes) {
          frame.classes--;
          kind = "class";
        } else if (objectExpressionPrefixes.has(previous) ||
                   (previous === "." && at(index - 2) === "." && at(index - 3) === ".") ||
                   (previous === "of" && frame.kind === "for" && ![".", "?."].includes(at(index - 2))) ||
                   (sameLineExpressionPrefixes.has(previous) && tokens[index - 1].line === tokens[index].line) ||
                   (previous === "default" && at(index - 2) === "export") ||
                   (previous === ":" && (frame.kind === "object" || frame.conditionalColon)) ||
                   (frame.kind === "interpolation" && previous?.endsWith("${"))) {
          kind = "object";
        }
      }
      frames.push({ kind, close: expressionClosers.get(value), start: index, classes: 0, conditionals: 0 });
    } else if (value === frame.close) {
      frames.pop();
      if (value === "]") closedBracket = frame.start;
    } else if (value === "?" && previous !== "?" && at(index + 1) !== "?") {
      frame.conditionals++;
    } else if (value === ":") {
      frame.conditionalColon = frame.conditionals > 0;
      if (frame.conditionalColon) frame.conditionals--;
    }
  }
  return methods;
}

// Find arrow and inline function parameters, optionally including declarations and methods.
export function scriptCallbackRanges(tokens, includeFunctions = false) {
  const at = index => tokens[index]?.value;
  const controlHeads = new Set(["if", "for", "while", "switch", "catch", "with"]);
  const methodStarts = includeFunctions ? callbackMethodStarts(tokens) : undefined;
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
      if (callbackIdentifier.test(at(slot) ?? "")) parameters.add(at(slot));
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
    if (open === undefined && !callbackIdentifier.test(at(start))) continue;
    if (!arrow) {
      if (open === undefined || at(index + 1) !== "{") continue;
      const name = at(open - 1);
      const methodStart = methodStarts?.get(open);
      if (methodStart !== undefined) {
        start = methodStart;
      } else if (name === "function" || (callbackIdentifier.test(name) && at(open - 2) === "function")) {
        start = name === "function" ? open - 1 : open - 2;
      } else {
        if (!callbackIdentifier.test(name)) continue;
        start--;
        if (!includeFunctions || controlHeads.has(name) ||
            [".", "?.", "new", "return", "throw"].includes(at(start - 1)) ||
            (name === "await" && at(start - 1) === "for")) continue;
        while (["static", "get", "set"].includes(at(start - 1)) || isAsyncModifier(tokens, start - 1)) start--;
      }
    }
    if (isAsyncModifier(tokens, start - 1)) start--;
    if (!includeFunctions && !arrow && !["(", ","].includes(at(start - 1))) continue;
    const body = index + (at(index + 1) === "=>" ? 2 : 1);
    const end = at(body) === "{"
      ? cleanupExpressionEnd(tokens, body + 1, /^}$/)
      : cleanupExpressionEnd(tokens, body, /^[;,)}\]]$/, "arrow");
    const parameters = new Set();
    bindings(open === undefined ? index - 1 : open + 1, index, parameters);
    ranges.push({ start, body, end, parameters });
  }
  return ranges;
}

const digits = String.raw`\d(?:_?\d)*`;
const retryMagnitude = `(?:0x[\\da-f](?:_?[\\da-f])*|0o[0-7](?:_?[0-7])*|0b[01](?:_?[01])*|(?:${digits}\\.(?:${digits})?|\\.${digits}|${digits})(?:e[+-]?${digits})?)`;
const retryNumber = new RegExp(`^${retryMagnitude}(n)?$`, "i");
const invalidRetryConstant = /^(?:true|false|null|[+-]?(?:undefined|NaN|Infinity)|\[\]|\{\})$/;
const retryUnary = new Set(["void", "typeof", "await", "new", "delete", "-", "+", "~", "!"]);
const retryArithmetic = new RegExp(`${retryMagnitude}n?|\\*\\*|[()+*/%-]`, "giy");
const retryOperators = new Map([
  ["+", [1, (a, b) => a + b]], ["-", [1, (a, b) => a - b]],
  ["*", [2, (a, b) => a * b]], ["/", [2, (a, b) => a / b]], ["%", [2, (a, b) => a % b]],
  ["**", [3, (a, b) => a ** b]],
]);

// Fold numeric arithmetic only. An unrecognized expression remains subject to
// the non-literal rules. No candidate code is executed.
function constantRetry(value) {
  const parts = [...value.matchAll(retryArithmetic)].map(match => match[0]);
  if (parts.join("") !== value) return undefined;
  // maxRetries requires a Number. BigInt arithmetic stays BigInt or throws.
  if (parts.length > 128 || parts.some(part => /n$/i.test(part))) return NaN;
  let index = 0;
  function expression(minimum) {
    const first = parts[index++];
    let result;
    if (first === "(") {
      result = expression(1);
      if (parts[index++] !== ")") return undefined;
    } else if (first === "+" || first === "-") {
      const operand = expression(4);
      // JavaScript requires parentheses around a unary left operand of **.
      if (parts[index] === "**") return undefined;
      if (operand !== undefined) result = first === "-" ? -operand : operand;
    } else if (retryNumber.test(first ?? "")) {
      result = Number(first.replace(/_/g, ""));
    }
    if (result === undefined) return undefined;
    for (let operator; (operator = retryOperators.get(parts[index]))?.[0] >= minimum;) {
      const [precedence, apply] = operator;
      const right = expression(precedence + (parts[index++] === "**" ? 0 : 1));
      if (right === undefined) return undefined;
      result = apply(result, right);
    }
    return result;
  }
  const result = expression(1);
  // Invalid arithmetic must fail the retry check instead of falling back.
  return index === parts.length ? result ?? NaN : NaN;
}

function hasValidRetries(tokens, start, end) {
  while (tokens[start]?.value === "(" && cleanupExpressionEnd(tokens, start + 1, /^\)$/) === end - 1) {
    start++;
    end--;
  }
  if (retryUnary.has(tokens[start]?.value) ||
      cleanupExpressionEnd(tokens, start) < end) return false;
  const value = tokens.slice(start, end).map(token => token.value).join("");
  const number = retryNumber.exec(value);
  if (number) {
    const magnitude = Number(value.replace(/_/g, ""));
    return !number[1] && Number.isInteger(magnitude) && magnitude >= 1;
  }
  const constant = constantRetry(value);
  if (constant !== undefined) return Number.isInteger(constant) && constant >= 1;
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
    if (!/^[A-Za-z_$][\w$]*$/.test(value) || invalidRetryConstant.test(value) || retryUnary.has(value)) return true;
  }
  return false;
}

const filesystemCodes = new Set([...getSystemErrorMap().values()].map(([code]) => code));
const filesystemMessages = new Set([
  "Invalid repository-relative path", "Expected a regular repository file", "Unsafe absolute artifact path",
  "Unsafe symlink artifact path", "Unsafe artifact ancestor", "Unsafe or oversized artifact", "Artifact changed during read",
]);

function filesystemReason(error, fallback) {
  if (filesystemCodes.has(error?.code)) return error.code;
  const [reason] = typeof error?.message === "string" ? error.message.split(": ", 1) : [];
  return filesystemMessages.has(reason) ? reason : fallback;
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
      return { ok: true, source: await read(file) };
    } catch (error) {
      return { ok: false, error };
    }
  }));
  const start = now();
  for (const [index, result] of sources.entries()) {
    const file = files[index];
    if (!result.ok) {
      fail(`${file}: ${filesystemReason(result.error, "Unable to read regular repository file")}`);
    } else if (needsCleanupTokens(result.source)) {
      lintRecursiveCleanup(result.source, file, fail);
    }
  }
  const elapsed = now() - start;
  const durationMs = Math.round(elapsed);
  if (elapsed > limits.cleanupScanThresholdMs) {
    warn(`Recursive cleanup scan took ${durationMs} ms (${limits.cleanupScanThresholdMs} ms headroom threshold)`);
  }
  return { files: files.length, durationMs };
}
