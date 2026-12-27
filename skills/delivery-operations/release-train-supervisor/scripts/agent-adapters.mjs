import { spawn, execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseRecordJson, readBytes } from "./record-io.mjs";
import { requireValid as need } from "./pipeline-schema.mjs";
import { hash } from "./wave-recap-proof.mjs";

const windows = process.platform === "win32";
const json = text => parseRecordJson(Buffer.from(text));
const decoder = new TextDecoder("utf8", { fatal: true });

export function scrub(text) {
  return text.replace(/(?:bearer\s+|(?:password|token|secret|api[_-]?key)\s*[:=]\s*|gh[pousr]_|github_pat_|sk-)[^\s"',}]+/gi, "[redacted]")
    .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----/g, "[redacted]")
    .replace(/(?:[a-z]:[\\/]|\/(?:home|Users|mnt|var|tmp)\/)[^\s"']+/gi, "[path]");
}

function terminate(child) {
  if (!child.pid) return;
  if (windows) {
    execFileSync(path.join(process.env.SystemRoot, "System32", "taskkill.exe"),
      ["/pid", String(child.pid), "/t", "/f"], { windowsHide: true, timeout: 5000, stdio: "ignore" });
  } else {
    try { process.kill(-child.pid, "SIGKILL"); }
    catch (error) { if (error.code !== "ESRCH") throw error; }
  }
}

// Only trusted bindings supply executable paths, fixed argv and extra environment.
export async function execute(file, args, { cwd, input = "", signal, timeout, env = {}, respond } = {}) {
  need(path.isAbsolute(file) && realpathSync.native(cwd) === cwd && args.every(x => typeof x === "string"),
    "Unqualified command");
  const bounded = AbortSignal.any([AbortSignal.timeout(timeout), ...(signal ? [signal] : [])]);
  bounded.throwIfAborted();
  const inherited = Object.entries(process.env).filter(([k]) => /^(PATH|HOME|USERPROFILE|SystemRoot|TEMP|TMP|LANG)$/i.test(k));
  const child = spawn(file, args, { cwd, env: { ...Object.fromEntries(inherited), ...env },
    windowsHide: true, detached: !windows, stdio: respond ? ["pipe", "pipe", "pipe", "pipe"] : "pipe" });
  let failure;
  function stop(error) {
    if (failure) return;
    failure = error;
    try { terminate(child); }
    catch {
      failure = new Error("Unconfirmed process tree cancellation");
      child.kill();
    }
  }
  const abort = () => stop(bounded.reason);
  bounded.addEventListener("abort", abort, { once: true });
  const stdout = [];
  let size = 0;
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", chunk => {
      size += chunk.length;
      if (size > 2097152) stop(new Error("Command output limit"));
      else if (stream === child.stdout) stdout.push(chunk);
    });
    stream.on("error", stop);
  }
  if (respond) {
    const pipe = child.stdio[3];
    let frame = "", busy = false;
    pipe.on("error", stop);
    pipe.setEncoding("utf8").on("data", async part => {
      try {
        frame += part;
        need(!busy && frame.length <= 16384, "Invalid live request");
        if (!frame.includes("\n")) return;
        need(frame.indexOf("\n") === frame.length - 1, "Extra live request");
        busy = true;
        const reply = await respond(json(frame));
        frame = "";
        busy = false;
        pipe.write(JSON.stringify(reply) + "\n");
      } catch (error) { stop(error); }
    });
  }
  child.stdin.on("error", stop);
  const closed = new Promise((resolve, reject) => child.once("error", reject).once("close", resolve));
  child.stdin.end(input);
  try {
    const code = await closed;
    if (failure) throw failure;
    bounded.throwIfAborted();
    need(code === 0, "Command failed or was interrupted");
    return decoder.decode(Buffer.concat(stdout));
  } finally { bounded.removeEventListener("abort", abort); }
}

export function agyResult(raw, cwd, model) {
  const events = raw.trimEnd().split("\n").map(json);
  const first = events.shift(), last = events.pop();
  const session = first.conversation_id;
  need(session && first.event === "init" && first.init?.permission_mode === "strict" &&
    first.init.cwd === cwd && first.init.model === model && last?.event === "result" &&
    last.result?.conversation_id === session && last.result.status === "SUCCESS" && !last.result.error && last.result.num_turns === 1,
  "Invalid AgY session");
  let text = "";
  for (const { event, step_update: step } of events) {
    need(event === "step_update" && step?.conversation_id === session &&
      ["agent_response", "user_input", "checkpoint"].includes(step.step_type) &&
      ["ACTIVE", "DONE"].includes(step.state) &&
      !["tool_name", "tool_info", "subagent_info"].some(k => k in step), "AgY tool or protocol violation");
    if (step.step_type === "agent_response") text += step.text_delta ?? "";
  }
  need(text && text === last.result.response, "Incomplete AgY output");
  return text;
}

async function interactive(binding, request) {
  const launcher = fileURLToPath(new URL("./herdr-core-launch.mjs", import.meta.url));
  const options = { ...request, env: binding.env };
  const terminal = json(await execute(process.execPath, [launcher, "--", "codex"], options));
  const observe = async () => {
    const rows = json(await execute(binding.file, ["ls", "--json"], options));
    const matches = rows.filter(row => row.address === terminal.address && row.labels?.["herdr.space"] === terminal.space);
    need(matches.length === 1 && matches[0].cwd === request.cwd && matches[0].labels.attempt,
      "Unverified Core terminal");
    return matches[0];
  };
  const owner = await observe();
  need(owner.id && owner.state === "live" && await binding.send(owner, request) === true, "Core dispatch unverified");
  for (;;) {
    const row = await observe();
    need(row.labels.attempt === owner.labels.attempt && row.id === owner.id, "Core ownership changed");
    const result = await binding.handover(row, request);
    if (result) {
      if (row.state === "live" && await binding.mayRetire(row, request) === true) {
        const current = await observe();
        need(current.labels.attempt === owner.labels.attempt && current.id === owner.id, "Core identity changed");
        await execute(binding.file, ["kill", terminal.address], options);
        need((await observe()).state !== "live", "Core retirement unconfirmed");
      }
      return JSON.stringify(result);
    }
    need(row.state === "live", "Missing Core handover");
    await wait(500, undefined, { signal: request.signal });
  }
}

export function adapter(name, binding) {
  return {
    async invoke(request) {
      try { return await invokeQualified(request); }
      catch (error) {
        if (request.signal?.aborted || error.message === "Unconfirmed process tree cancellation") throw error;
        return { ok: false, output: null, rawLog: hash(error.name), exitCode: 1 };
      }
    },
  };

  async function invokeQualified(request) {
    const { cwd, promptFile, readOnly, model, effort, schema, timeout, signal } = request;
    need(binding.qualified === true && binding.readOnly === readOnly &&
      (!readOnly || binding.isolated === true), "Unqualified runtime or read-only isolation");
    const scoped = AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(timeout)]);
    const options = { cwd, timeout, signal: scoped, env: binding.env };
    const prompt = promptFile ? json(decoder.decode(readBytes(promptFile, 1048576))).prompt : "";
    let raw;
    if (name === "shell") {
      need(schema === "gate" && readOnly, "Invalid gate");
      await execute(binding.file, binding.argv, options);
      raw = '{"passed":true}';
    } else if (name === "codex") {
      need(!readOnly, "Interactive Driver only");
      raw = await interactive(binding, { ...request, signal: scoped });
    } else if (name === "codex-app-server") {
      const result = await binding.turn({ ...request, signal: scoped });
      need(await binding.recordTelemetry(result.tokens, result.rateLimits) === true, "Unverified telemetry");
      raw = result.text;
    } else if (name === "codex-direct") {
      raw = await execute(binding.file, ["exec", "--ephemeral", "--sandbox", readOnly ? "read-only" : "workspace-write",
        "--model", model, "-c", "model_reasoning_effort=" + JSON.stringify(effort), "-"], { ...options, input: prompt });
    } else if (name === "claude") {
      need(readOnly, "Claude must be read-only");
      raw = await execute(binding.file, ["--print", "--model", model, "--effort", effort, "--tools", "",
        "--strict-mcp-config", "--mcp-config", '{"mcpServers":{}}', "--no-session-persistence"],
      { ...options, input: prompt });
    } else {
      need(name === "agy" && readOnly && binding.toolsDenied === true && binding.commandsDenied === true &&
        binding.stdinVerified === true && hash(readBytes(binding.settings, 65536)) === binding.settingsDigest,
      "Unverified AgY isolation");
      const input = JSON.stringify({ event: "user", message: { content: prompt } }) + "\n";
      raw = agyResult(await execute(binding.file, ["--mode", "plan", "--settings", binding.settings,
        "--input-format", "stream-json", "--output-format", "stream-json", "--continue=false", "--conversation=",
        "--model", model, "--effort", effort], { ...options, input }), cwd, model);
    }
    scoped.throwIfAborted();
    return { ok: true, output: scrub(raw), rawLog: hash(raw), exitCode: 0 };
  }
}
