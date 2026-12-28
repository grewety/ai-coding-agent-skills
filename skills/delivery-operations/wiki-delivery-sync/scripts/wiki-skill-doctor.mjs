import fs from "node:fs";
import { readBytes, publishBytes, sameNode as same } from "./record-io.mjs";
import path from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";

const harnesses = ["claude", "codex", "agy"];
const switches = ["json", "dry-run", "include-global-skills"];
const parameters = ["repo", "project", "since", "report", "emit-observations", "skills-dir",
  ...harnesses.map(name => name + "-dir")];
const maxBytes = 8 * 1024 * 1024;
const defaults = { bytes: 24000, characters: 20000, lines: 500, headings: 60 };

function requireSafe(condition) {
  if (!condition) throw new Error("Unsafe or invalid input");
}

function options(args) {
  const values = Object.create(null);
  for (let i = 0; i < args.length; i++) {
    const key = args[i].slice(2);
    requireSafe(args[i].startsWith("--") && !(key in values));
    if (switches.includes(key)) values[key] = true;
    else {
      requireSafe(parameters.includes(key));
      const value = args[++i];
      requireSafe(value?.trim() && !value.startsWith("-") && !/[\x00-\x1f]/.test(value));
      values[key] = value;
    }
  }
  const days = values.since ?? "14";
  requireSafe(/^[1-9]\d*$/.test(days) && Number.isSafeInteger(Number(days)));
  const now = Date.now();
  return { ...values, now, start: now - Number(days) * 86400000 };
}

function local(value) {
  requireSafe(!value.split(/[\\/]/).includes("..") && !/^[\\/]{2}/.test(value));
  if (process.platform === "win32") requireSafe(!value.replace(/^[a-z]:[\\/]/i, "").includes(":"));
  return path.resolve(value);
}

function contains(root, target) {
  const relative = path.relative(root, target);
  return relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
}

function stat(file) {
  return fs.lstatSync(file, { throwIfNoEntry: false, bigint: true });
}

// Inspect ancestors before touching descendants, including missing output tails.
function directory(target, create = false) {
  const root = path.parse(target).root;
  requireSafe(!/^[\\/]{2}/.test(root));
  let current = root;
  let info = stat(root);
  for (const part of path.relative(root, target).split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    info = stat(current);
    if (!info && create) {
      fs.mkdirSync(current, { mode: 0o700 });
      info = stat(current);
    }
    if (!info) return;
    requireSafe(info.isDirectory() && path.relative(current, fs.realpathSync.native(current)) === "");
  }
  return info;
}

function read(file, expected, budget) {
  const limit = Math.min(maxBytes, budget.bytes);
  requireSafe(expected.isFile() && expected.size <= limit);
  const bytes = readBytes(file, limit);
  const final = stat(file);
  requireSafe(same(expected, final) && expected.ctimeNs === final.ctimeNs);
  budget.bytes -= bytes.length;
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function exhaust(summary) {
  summary.skipped++;
  summary.budgetExhausted++;
}

function collect(root, source, skills, visit, start, limits) {
  const summary = {
    source, status: "unavailable", files: 0, records: 0, filtered: 0, skipped: 0,
    mtimeFallbacks: 0, errors: 0, budgetExhausted: 0,
  };
  const budget = { entries: 10000, bytes: 64 * 1024 * 1024, records: 50000, fileBytes: maxBytes, ...limits };
  const candidates = [];

  function walk(folder, depth, expected) {
    try {
      requireSafe(same(expected, directory(folder)));
    } catch (error) {
      if (!["EACCES", "EPERM", "EIO"].includes(error.code)) throw error;
      summary.errors++;
      return;
    }
    const names = [];
    try {
      const handle = fs.opendirSync(folder);
      try {
        for (let entry; (entry = handle.readSync()); ) {
          if (--budget.entries < 0) {
            exhaust(summary);
            return;
          }
          names.push(entry.name);
        }
      } finally {
        handle.closeSync();
      }
    } catch {
      summary.errors++;
      return;
    }
    for (const name of names.sort()) {
      if (name === ".git" || name === "node_modules") continue;
      const file = path.join(folder, name);
      requireSafe(contains(root, file) && same(expected, directory(folder)));
      let info;
      try {
        info = stat(file);
      } catch {
        summary.errors++;
        continue;
      }
      if (!info || info.isSymbolicLink()) {
        summary.skipped++;
        continue;
      }
      if (info.isDirectory()) {
        if (depth === 12) summary.skipped++;
        else if (budget.entries >= 0) walk(file, depth + 1, info);
      } else if (skills ? name === "SKILL.md" : /\.(?:jsonl?|txt|log)$/i.test(name)) {
        const mtime = Number(info.mtimeMs);
        if (!skills && mtime < start) summary.filtered++;
        else candidates.push({ file, info, mtime, parent: expected });
      }
    }
  }

  try {
    const initial = directory(root);
    if (!initial) return summary;
    walk(root, 0, initial);
    if (!skills) {
      candidates.sort((a, b) => b.mtime - a.mtime || (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
    }
    for (const { file, info, mtime, parent } of candidates) {
      if (info.size > budget.fileBytes || info.size > budget.bytes || (!skills && !budget.records)) {
        exhaust(summary);
        continue;
      }
      requireSafe(same(initial, directory(root)) && same(parent, directory(path.dirname(file))));
      try {
        const content = read(file, info, budget);
        summary.files++;
        visit(content, file, mtime, summary, budget);
      } catch {
        summary.errors++;
      }
    }
  } catch {
    summary.errors++;
  }
  if (summary.budgetExhausted || (summary.records && (summary.errors || summary.skipped))) summary.status = "partial";
  else if (summary.records) summary.status = "available";
  else if (summary.errors) summary.status = "unreadable";
  return summary;
}

function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function decode(line, text) {
  if (!text) {
    try { return JSON.parse(line); } catch { return null; }
  }
  const result = Object.create(null);
  for (const field of line.trim().split(/\s+/)) {
    const match = /^(\w+)=(.+)$/.exec(field);
    if (!match) return null;
    result[match[1]] = match[2];
  }
  return result;
}

function timestamp(value) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value)) return NaN;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return NaN;
  return new Date(value.slice(0, 10)).toJSON()?.slice(0, 10) === value.slice(0, 10) ? time : NaN;
}

function matches(event, config) {
  const paths = [event.repo, event.cwd].filter(value => value !== undefined);
  if (paths.some(value => typeof value !== "string" || !path.isAbsolute(value) ||
      path.relative(config.repo, value) !== "")) return false;
  if (config.project !== undefined) return config.project === event.project;
  return paths.length > 0 || event.project === path.basename(config.repo);
}

function parseFile(content, file, mtime, summary, budget, config, events) {
  const text = /\.(txt|log)$/i.test(file);
  const json = /\.json$/i.test(file);
  let rows;
  let context = {};
  if (json) {
    const data = decode(content, false);
    if (Array.isArray(data?.events)) {
      context = { project: data.project, repo: data.repo, cwd: data.cwd, session: data.session };
      rows = data.events;
    } else rows = Array.isArray(data) ? data : [data];
  } else {
    rows = content.matchAll(/[^\n]*(?:\n|$)/g);
  }
  let index = 0;
  for (const item of rows) {
    index++;
    const raw = json ? item : item[0];
    if (!json && !raw.trim()) continue;
    if (budget.records <= 0) {
      exhaust(summary);
      break;
    }
    budget.records--;
    const row = json ? raw : decode(raw, text);
    if (!object(row)) {
      summary.skipped++;
      continue;
    }
    const payload = object(row.payload) ? row.payload : {};
    const event = { ...context, ...row, ...payload };
    if (row.type === "session_meta") {
      context = { cwd: payload.cwd, repo: payload.repo, project: payload.project, session: payload.id };
      continue;
    }
    const conflict = [context, row, payload].some(item =>
      (item.project !== undefined && item.project !== event.project) ||
      ((item.repo !== undefined || item.cwd !== undefined) &&
        !matches({ ...item, project: event.project }, config)));
    if (conflict || !matches(event, config)) {
      summary.filtered++;
      continue;
    }
    const fallback = event.timestamp === undefined;
    const time = fallback ? mtime : timestamp(event.timestamp);
    if (time < config.start || time > config.now) {
      summary.filtered++;
      continue;
    }
    if (!Number.isFinite(time)) {
      summary.skipped++;
      continue;
    }
    const session = event.sessionId ?? event.session_id ?? event.session;
    const key = typeof session === "string" && session ? "id:" + session : "file:" + summary.files;
    const message = object(row.message) ? row.message : event;
    const parts = Array.isArray(message.content) ? message.content : [message];
    if (parts.length > budget.records + 1) {
      exhaust(summary);
      continue;
    }
    if (!parts.length) {
      summary.skipped++;
      continue;
    }
    budget.records -= parts.length - 1;
    const markers = [];
    for (const part of parts) {
      const marker = object(part) && normalize(part, event);
      if (marker) markers.push(marker);
      else summary.skipped++;
    }
    if (!markers.length) continue;
    if (fallback) summary.mtimeFallbacks++;
    summary.records++;
    events.push({ time, key, markers, record: summary.files + "-" + index });
  }
}

function normalize(part, event) {
  const type = part.type ?? event.type;
  const args = part.input ?? (typeof part.arguments === "string" ? decode(part.arguments, false) : part.arguments);
  const tool = typeof part.name === "string" ? part.name.toLowerCase() : undefined;
  const call = ["tool_use", "function_call", "custom_tool_call"].includes(type);
  const invoke = type === "skill" || type === "skill_invocation" || (call && tool === "skill");
  const label = part.skill ?? (invoke ? args?.skill ?? args?.name : undefined) ?? event.skill;
  const skill = typeof label === "string" && label.trim() && label.length <= 256 ? label.trim() : null;
  if (invoke && !skill) return null;
  const turn = ["assistant", "user", "message", "agent_message", "user_message", "turn", "text"].includes(type);
  const result = ["tool_result", "function_call_output", "custom_tool_call_output"].includes(type);
  const command = type === "command" || (call && ["bash", "shell", "exec_command", "shell_command"].includes(tool));
  const verification = ["verification", "verify"].includes(type);
  const procedure = ["procedure_step", "step"].includes(type);
  if (!(invoke || turn || result || command || verification || procedure || call ||
      ["retry", "rework", "error", "revert"].includes(type))) return null;
  const body = [part.text, part.content, part.output, part.command, args?.command, args?.cmd]
    .filter(value => typeof value === "string").join(" ");
  const exit = part.exit_code ?? part.exitCode ?? /(?:exit code|exited with code)\s*:?\s*(-?\d+)/i.exec(body)?.[1];
  const numericExit = typeof exit === "number" || (typeof exit === "string" && /^-?\d+$/.test(exit));
  const failed = part.is_error === true || part.status === "failed" || part.success === false ||
    (numericExit && Number(exit) !== 0);
  return {
    skill, invoke, turn, command, result, failed, step: !invoke && !turn && !result,
    link: part.call_id ?? part.tool_use_id ?? part.id,
    retry: ["retry", "rework"].includes(type) || /\b(retry|rework)\b/i.test(body),
    error: failed || type === "error" || /\berror\b/i.test(body),
    revert: type === "revert" || /\brevert\b/i.test(body),
    verification, procedure,
    inferred: command && /\b(test|validate|verify|lint|check)\b/i.test(body),
  };
}

function skillStats() {
  return {
    invocations: 0, turns: 0, steps: 0, retries: 0, commands: 0, failures: 0,
    errors: 0, reverts: 0, verification: 0, inferred: 0, procedure: 0,
    evidence: new Set(), files: [], ambiguousVerification: false,
  };
}

function attribute(events, summary, skills) {
  const sessions = new Map();
  events.sort((a, b) => a.time - b.time);
  summary.unassigned = 0;
  for (const { key, record, markers } of events) {
    if (!sessions.has(key)) {
      sessions.set(key, { ordinal: sessions.size + 1, calls: new Map(), invoked: new Set(), unassignedChecks: 0 });
    }
    const session = sessions.get(key);
    const { ordinal, calls } = session;
    const id = summary.source + "-" + ordinal + "-" + record;
    for (const marker of markers) {
      const linked = marker.result && calls.get(marker.link);
      const label = linked ? linked.skill : marker.skill;
      if (!label || (marker.result && !linked) || (linked && marker.skill && marker.skill !== label)) {
        summary.unassigned++;
        if (marker.command || marker.verification) session.unassignedChecks++;
        continue;
      }
      if (!skills.has(label)) skills.set(label, skillStats());
      const stats = skills.get(label);
      if (marker.invoke) session.invoked.add(stats);
      stats.evidence.add(id);
      if (marker.command && typeof marker.link === "string") calls.set(marker.link, marker);
      if (linked) calls.delete(marker.link);
      stats.invocations += Number(marker.invoke);
      stats.turns += Number(marker.turn);
      stats.steps += Number(marker.step);
      stats.retries += Number(marker.retry);
      stats.commands += Number(marker.command);
      stats.failures += Number(marker.failed && (marker.command || Boolean(linked && !linked.failed)));
      stats.errors += Number(marker.error);
      stats.reverts += Number(marker.revert);
      stats.verification += Number(marker.verification);
      stats.inferred += Number(marker.inferred);
      stats.procedure += Number(marker.procedure);
    }
  }
  for (const session of sessions.values()) {
    if (!session.unassignedChecks) continue;
    for (const stats of session.invoked) stats.ambiguousVerification = true;
  }
}

function thresholds(repo) {
  const limits = { ...defaults };
  try {
    const parent = path.join(repo, "scripts");
    if (!directory(parent)) return limits;
    const file = path.join(parent, "limits.json");
    const info = stat(file);
    if (!info) return limits;
    const data = JSON.parse(read(file, info, { bytes: 65536 }));
    for (const field of Object.keys(defaults)) {
      const value = data["skillMdMax" + field[0].toUpperCase() + field.slice(1)];
      if (Number.isSafeInteger(value) && value > 0) limits[field] = value;
    }
  } catch {
    return { ...defaults };
  }
  return limits;
}

function measure(body, id, limits) {
  let characters = 0;
  let lines = 0;
  let headings = 0;
  for (const character of body) characters++;
  for (const [line] of body.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g)) {
    if (!line) break;
    lines++;
    if (/^ {0,3}#{1,6}(?:\s|$)/.test(line)) headings++;
  }
  const counts = {
    bytes: Buffer.byteLength(body), characters, lines, headings,
  };
  return { id, ...counts, exceeded: Object.keys(counts).filter(key => counts[key] > limits[key]) };
}

function rate(count, denominator) {
  return { count, denominator, ratio: denominator ? count / denominator : "unavailable" };
}

function grade(stats, ordinal, limits) {
  const { invocations, commands, failures, retries, verification, inferred, procedure, files } = stats;
  const applicable = commands + verification + procedure;
  const evidence = [...stats.evidence];
  const suggestions = [];
  function suggest(action, count, ids = evidence) {
    suggestions.push({ action, count, evidence: ids });
  }
  if (invocations && retries / invocations >= 0.5) {
    suggest("Add a prerequisite check and a bounded retry instruction.", retries);
  }
  if (commands && failures / commands >= 0.25) {
    suggest("Document command prerequisites and a recovery example.", failures);
  }
  if (invocations && !stats.ambiguousVerification && !(verification + inferred)) {
    suggest("Add an explicit verification step with an observable result.", invocations);
  }
  for (const file of files) {
    if (file.exceeded.length) suggest("Move long examples to a linked reference.", file.exceeded.length, [file.id]);
  }
  return {
    id: "skill-" + ordinal, evidence,
    dimensions: {
      efficiency: { invocations, turns: rate(stats.turns, invocations), steps: rate(stats.steps, invocations),
        retries: rate(retries, invocations) },
      quality: { failedCommands: rate(failures, commands), errors: stats.errors, reverts: stats.reverts },
      procedureCompliance: {
        verificationCoverage: stats.ambiguousVerification || !applicable ? "unknown" : "observed",
        verification: rate(verification + inferred, applicable), inferred,
        procedureSteps: rate(procedure, applicable), expectedSteps: "unknown",
      },
      verbosityBloat: { status: files.length ? "available" : "unavailable", limits, files },
    },
    suggestions,
  };
}

function roots(config) {
  const home = homedir();
  const logs = [
    path.join(home, ".claude/projects"), path.join(home, ".codex/sessions"),
    path.join(home, ".gemini/antigravity-cli/brain"),
  ];
  const folders = ["skills", ".agents/skills", ".claude/skills", ".codex/skills", ".gemini/skills"];
  const installed = config["skills-dir"] ? [local(config["skills-dir"])] :
    folders.map(folder => path.join(config.repo, folder));
  if (config["include-global-skills"] && !config["skills-dir"]) {
    installed.push(...folders.slice(1).map(folder => path.join(home, folder)));
  }
  return {
    installed,
    logs: logs.map((folder, i) => local(config[harnesses[i] + "-dir"] ?? folder)),
    protectedRoots: [config.repo, ...folders.slice(1).map(folder => path.join(home, folder.split("/")[0]))],
  };
}

export function diagnose(config, inputs, collectionLimits) {
  const limits = thresholds(config.repo);
  const skills = new Map();
  const sources = inputs.installed.map((root, index) =>
    collect(root, "inventory-" + (index + 1), true, (body, file, mtime, summary) => {
      const label = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(body)?.[1]
        .match(/^name:[ \t]*["']?([^"'\r\n]+?)["']?[ \t]*$/m)?.[1]?.trim() || path.basename(path.dirname(file));
      if (!skills.has(label)) skills.set(label, skillStats());
      summary.records++;
      skills.get(label).files.push(measure(body, summary.source + "-" + summary.files, limits));
    }, config.start, collectionLimits));
  for (const [index, root] of inputs.logs.entries()) {
    const events = [];
    const summary = collect(root, harnesses[index], false,
      (...args) => parseFile(...args, config, events), config.start, collectionLimits);
    attribute(events, summary, skills);
    sources.push(summary);
  }
  // Privacy boundary: only fixed vocabulary, generated ordinals and numeric
  // measurements cross it. Map keys, arguments, paths and log fields stay local.
  return { advisory: true, sources, skills: [...skills.values()].map((item, i) => grade(item, i + 1, limits)) };
}

function resolvedRoot(root) {
  let prefix = root;
  while (!stat(prefix)) {
    const parent = path.dirname(prefix);
    requireSafe(parent !== prefix);
    prefix = parent;
  }
  return path.resolve(fs.realpathSync.native(prefix), path.relative(prefix, root));
}

function validateOutput(target, blocked) {
  directory(target);
  for (const root of [...blocked, ...blocked.map(resolvedRoot)]) {
    requireSafe(!contains(root, target) && !contains(target, root));
  }
  for (let folder = target; ; folder = path.dirname(folder)) {
    if (directory(folder)) requireSafe(!stat(path.join(folder, ".git")));
    if (folder === path.dirname(folder)) break;
  }
}

function publish(target, kind, body, blocked) {
  const parent = directory(target, true);
  validateOutput(target, blocked);
  requireSafe(same(parent, directory(target)));
  const folder = path.join(target, "skill-doctor-" + randomUUID());
  fs.mkdirSync(folder, { mode: 0o700 });
  const created = directory(folder);
  requireSafe(created && same(parent, directory(target)));
  const file = path.join(folder, kind + ".md");
  publishBytes(file, Buffer.from(body), {
    beforePublish() {
      validateOutput(target, blocked);
      requireSafe(same(parent, directory(target)) && same(created, directory(folder)));
    },
  });
}

export function runSkillDoctor(args, help) {
  try {
    if (args.length === 1 && ["--help", "-h"].includes(args[0])) return console.log(help);
    const config = options(args);
    config.repo = local(config.repo ?? process.cwd());
    requireSafe(directory(config.repo));
    const inputs = roots(config);
    const blocked = [...inputs.protectedRoots, ...inputs.installed, ...inputs.logs];
    const outputs = ["report", "emit-observations"].filter(key => config[key]).map(key => {
      const target = local(config[key]);
      validateOutput(target, blocked);
      return { key, target };
    });
    const result = diagnose(config, inputs);
    const json = JSON.stringify(result, null, 2);
    const report = "# Advisory skill report\n\n```json\n" + json + "\n```\n";
    if (!config["dry-run"]) {
      for (const { key, target } of outputs) {
        if (key === "report") publish(target, "report", report, blocked);
        else {
          const notes = result.skills.flatMap(skill => skill.suggestions.map(item =>
            "- " + skill.id + " " + item.action + " Count " + item.count + " (" + item.evidence.join(", ") + ")"));
          publish(target, "observations", "# Draft observations for review\n\n" + notes.join("\n") + "\n", blocked);
        }
      }
    }
    console.log(config.json ? json : report);
  } catch {
    console.error("skill-doctor could not complete safely. Check local paths and options with --help.");
    process.exitCode = 1;
  }
}
