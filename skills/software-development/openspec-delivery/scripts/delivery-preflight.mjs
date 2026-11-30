import { execFileSync, spawnSync } from "node:child_process";
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gitEnvironment } from "./git-environment.mjs";
import { readBounded, separate, sha256 } from "./evidence-retention.mjs";
import { validateDirectHost } from "./agent-role-adapters.mjs";
import { reviewProofLevels } from "./low-touch-policy.mjs";

const directories = ["assets", "examples", "references", "scripts", "templates"];
const packages = ["skills/software-development/openspec-delivery", "skills/autonomous-ai-agents/autonomous-implementation-review"];
const need = (ok, message) => { if (!ok) throw new Error(message); };
const digest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const relative = (name) => typeof name === "string" && name.length > 0 && !path.isAbsolute(name) &&
  name.split('/').every((part) => part && part !== '.' && part !== '..');

function inventory(root) {
  const files = ["SKILL.md"];
  need(lstatSync(path.join(root, "SKILL.md")).isFile(), "Missing regular SKILL.md");
  function walk(dir, prefix) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      need(/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(entry.name) && !/^AGENTS\.md$/i.test(entry.name) &&
        !/\.(?:pem|key|p12|pfx)$/i.test(entry.name), "Unsafe package path");
      const name = prefix + '/' + entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), name);
      else { need(entry.isFile(), "Package contains a non-regular entry"); files.push(name); }
    }
  }
  for (const dir of directories) {
    const name = path.join(root, dir);
    let info;
    try { info = lstatSync(name); } catch (error) { if (error.code === "ENOENT") continue; throw error; }
    need(info.isDirectory(), "Package support path is not a directory");
    walk(name, dir);
  }
  return files.sort();
}
function pinned(ref) {
  need(ref && path.isAbsolute(ref.file) && digest(ref.sha256), "Missing independently pinned review input");
  const bytes = readBounded(ref.file, 1024 * 1024);
  need(sha256(bytes) === ref.sha256, "Review input hash mismatch");
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}
export function pythonProbe(source, env, { spawn = spawnSync } = {}) {
  const command = 'import importlib.util,sys; p=sys.argv[1]+"/tools/skills_guard.py"; s=importlib.util.spec_from_file_location("guard",p); m=importlib.util.module_from_spec(s); sys.modules[s.name]=m; s.loader.exec_module(m); print(m.SCANNER_VERSION)';
  const childEnv = { PATH: env.PATH || '/usr/bin:/bin', HOME: '/nonexistent', LC_ALL: 'C',
    PYTHONPATH: env.PYTHONPATH, HERMES_SOURCE: source, PYTHONNOUSERSITE: '1', PYTHONDONTWRITEBYTECODE: '1' };
  const result = spawn('python3', ['-B', '-c', command, source], { env: childEnv, encoding: 'utf8', timeout: 1200, maxBuffer: 65536 });
  return result.status === 0 && result.stdout.trim() === 'skills-guard-v16';
}
export function deliveryFeasibility(input, { env = process.env, probe = pythonProbe } = {}) {
  const checks = []; const add = (id, fn) => { try { const value = fn(); checks.push({ id, ok: true, ...value }); } catch (error) { checks.push({ id, ok: false, error: error.message }); } };
  const root = input.repo; const options = input.feasibility;
  add('packages', () => {
    need(path.isAbsolute(root), 'Expected an absolute repository path');
    const result = packages.map((name) => ({ path: name, files: inventory(path.join(root, name)).length, cap: 50 }));
    need(result.every((entry) => entry.files <= entry.cap), `Package file limit exceeded: ${JSON.stringify(result)}`);
    return { measurements: result };
  });
  add('scripts', () => {
    const output = execFileSync('git', ['-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '*.mjs', '*.js', '*.py'],
      { env: gitEnvironment(env), maxBuffer: 16 * 1024 * 1024 });
    const names = [...new Set(output.toString('utf8').split('\0').filter(Boolean))];
    let count = 0; const oversized = [];
    for (const name of names) {
      need(relative(name), 'Unsafe script path');
      const file = path.join(root, name); let stat;
      try { stat = lstatSync(file); } catch (error) { if (error.code === "ENOENT") continue; throw error; }
      need(stat.isFile(), `Non-regular script: ${name}`); count++;
      if (stat.size > 65536) oversized.push({ path: name, bytes: stat.size });
    }
    need(count > 0 && oversized.length === 0, `Script byte limit exceeded or no scripts: ${JSON.stringify(oversized)}`);
    return { count, capBytes: 65536, oversized };
  });
  add('reviewEstimate', () => {
    const manifest = pinned(options?.manifest); const host = pinned(options?.host);
    const maxPackets = options?.maxPackets, maxUsd = options?.maxUsd;
    need(manifest.schemaVersion === 1 && Array.isArray(manifest.packets) && manifest.packets.length > 0 &&
      manifest.packets.every((packet) => Array.isArray(packet.paths) && packet.paths.length > 0 && packet.paths.every(relative)), 'Invalid review packet inventory');
    const { proofLevel, authentication, ...baseHost } = host ?? {};
    const config = validateDirectHost(baseHost);
    need(proofLevel === undefined || reviewProofLevels.includes(proofLevel), 'Unsupported host review proof level');
    if (authentication !== undefined) {
      need(authentication !== null && typeof authentication === 'object' && Object.getPrototypeOf(authentication) === Object.prototype,
        'Unsupported reviewer authentication binding');
      const { mode, home } = authentication;
      need((mode === 'native-home' && typeof home === 'string' && path.isAbsolute(home) && Object.keys(authentication).length === 2 ||
        mode === 'xai-api-key' && home === undefined && Object.keys(authentication).length === 1) &&
        (config.reviewer.client === 'claude' && mode === 'native-home' || config.reviewer.client === 'grok' && proofLevel === 'receipt-only'),
      'Unsupported reviewer authentication binding');
    }
    need(Number.isSafeInteger(maxPackets) && maxPackets > 0 && Number.isFinite(maxUsd) && maxUsd > 0, 'Missing review cost bounds');
    const packetCount = manifest.packets.length, estimatedUsd = packetCount * host.maxBudgetUsd;
    need(packetCount <= maxPackets && estimatedUsd <= maxUsd, `Review estimate exceeds cap: ${packetCount} packets, ${estimatedUsd} USD`);
    // Native Claude result streams can report cost; missing or invalid telemetry
    // still retains the applicable reservation during actual settlement.
    const costSettlement = config.reviewer.client === 'claude' ? 'reported' : 'retained-upper-bound';
    return { packetCount, maxPackets, estimatedUsd, maxUsd, costSettlement, estimateOnly: true };
  });
  add('hermes', () => {
    const source = env.HERMES_SOURCE, pythonPath = env.PYTHONPATH;
    need(typeof source === 'string' && path.isAbsolute(source) && typeof pythonPath === 'string' &&
      pythonPath.split(path.delimiter).includes(source), 'HERMES_SOURCE or PYTHONPATH is missing');
    const scanner = path.join(source, 'tools', 'skills_guard.py');
    need(lstatSync(scanner).isFile() && probe(source, env), 'Hermes v16 scanner or Python import is unavailable');
    return { source, pythonPath, scannerSha256: sha256(readFileSync(scanner)), baselineDiff: 'diff -u "$BASELINE_REPORT" "$CANDIDATE_REPORT"' };
  });
  return { schemaVersion: 1, ok: checks.every((check) => check.ok), checks, executionAuthorized: false, spendingAuthorized: false };
}

// A hook is opt-in and binds a single command and checkout to a separately
// retained authority. The caller still authenticates that authority.
export async function runPrePrHook(input, capture) {
  const authority = pinned(input.authority);
  need(authority.schemaVersion === 1 && authority.kind === 'pre-pr-local-hook' && authority.authorized === true &&
    typeof authority.reference === 'string' && authority.reference.trim() && authority.checkout === input.checkout &&
    authority.head === input.head && JSON.stringify(authority.argv) === JSON.stringify(input.argv) &&
    authority.timeoutMs === input.timeoutMs && /^[a-f0-9]{40}$/.test(input.head) && path.isAbsolute(input.checkout) &&
    path.isAbsolute(input.output) && separate(input.authority.file, input.checkout) && separate(input.authority.file, input.output) &&
    Array.isArray(input.argv) && input.argv.length > 0 && input.argv.every((v) => typeof v === 'string' && v && !v.includes('\0')) &&
    Number.isSafeInteger(input.timeoutMs) && input.timeoutMs > 0 && input.timeoutMs <= 3600000,
  'Missing exact pre-PR hook authority');
  const run = capture ?? (await import('./evidence-cli.mjs')).evidenceCommand;
  const result = await run('capture', { cwd: input.checkout, revision: input.head, detached: true,
    output: input.output, argv: input.argv, timeoutMs: input.timeoutMs, scope: 'pre-pr-local-hook',
    environmentScope: 'authorized-detached-checkout' });
  return { ...result, authorityReference: authority.reference };
}
