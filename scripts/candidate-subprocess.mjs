import { spawnSync } from "node:child_process";
import path from "node:path";
import { checkExportHostPaths } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/worker-handoff.mjs";

export function run(command, args, { cwd, env = process.env, optional = false, input, timeout = 20_000 } = {}) {
  const result = spawnSync(command, args, { cwd, env, input, shell: false, windowsHide: true,
    maxBuffer: 32 * 1024 * 1024, timeout });
  if (optional && result.error?.code === "ENOENT") return null;
  if (result.error?.code === "ETIMEDOUT") throw new Error(`${path.basename(command)} timed out after ${timeout} ms`);
  if (result.error) throw new Error(`${path.basename(command)}: ${result.error.code}`);
  if (result.status !== 0) {
    const output = (result.stderr.length ? result.stderr : result.stdout).toString("utf8").trim();
    throw new Error(`${path.basename(command)} exited ${result.status ?? result.signal}: ${output.slice(-2000)}`);
  }
  return result.stdout;
}

export function probeHostPaths(files, repo) {
  const failures = [];
  for (const [name, bytes] of files) {
    try { checkExportHostPaths({ files: new Map([[name, bytes]]) }, [repo]); }
    catch (error) { failures.push(`${name}: ${error.message}`); }
  }
  return failures;
}

export function checkHostPaths(files, repo, timeout) {
  const native = probeHostPaths(files, repo);
  // Set the child temp selectors before Node starts. Keep the actual operator
  // identity and private roots in the second pass.
  const source = `
    import { readFileSync } from "node:fs";
    import { tmpdir } from "node:os";
    const { probeHostPaths } = await import(process.argv[1]);
    if (tmpdir() !== "/tmp") throw new Error("Could not simulate Linux temp root");
    const { repo, entries } = JSON.parse(readFileSync(0, "utf8"));
    const files = entries.map(([name, bytes]) => [name, Buffer.from(bytes, "base64")]);
    console.log(JSON.stringify(probeHostPaths(files, repo)));
  `;
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(?:TEMP|TMP|TMPDIR)$/i.test(key)));
  const simulated = JSON.parse(run(process.execPath, ["--input-type=module", "--eval", source, "--", import.meta.url], {
    env: { ...env, TEMP: "/tmp", TMP: "/tmp", TMPDIR: "/tmp" },
    input: JSON.stringify({ repo, entries: [...files].map(([name, bytes]) => [name, bytes.toString("base64")]) }),
    timeout,
  }));
  return [...new Set([...native, ...simulated])];
}
