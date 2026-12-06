import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { publishBytes, readBytes, sameNode, verifyPrivateDirectory } from "./record-io.mjs";

const sha = value => typeof value === "string" && /^[a-f0-9]{40}$/.test(value);
const scanDiagnostic = /(?:linked worktree[^\r\n]*(?:\.git|checkout context|repository root)|\.git is not a directory)/i;
const deepReview = "Aikido Security: Deep Review";

function need(ok, message) {
  if (!ok) throw new Error(message);
}

export async function scanLinkedCheckout({ binding, grant, observe, scanAikido, scanOpenGrep }) {
  const { worktree, head, files } = binding;
  need(path.isAbsolute(worktree) && sha(head) && Array.isArray(files) && files.length &&
    new Set(files).size === files.length && files.every(file => typeof file === "string" &&
      file.split("/").every(part => part && ![".", "..", ".git"].includes(part.toLowerCase())) &&
      !/[\\:\p{Cc}]/u.test(file) && !file.startsWith("-")), "Invalid approved scan scope");
  need(grant?.verified === true && grant.worktree === worktree && grant.head === head &&
    Array.isArray(grant.files) && grant.files.length === files.length &&
    files.every((file, index) => file === grant.files[index]) && grant.aikido === true,
  "Scan authority does not cover the checkout and paths");
  const payload = Object.freeze({ cwd: worktree, head, files: Object.freeze([...files]) });
  async function check() {
    const observed = await observe(payload);
    need(observed?.verified === true && observed.linked === true && observed.clean === true &&
      observed.worktree === worktree && observed.head === head && observed.confinedFiles === true,
    "Linked checkout or scan scope changed");
  }
  await check();
  let backend = "aikido_scan_paths";
  let result = await scanAikido(payload);
  await check();
  if (result?.exitCode === 2 && scanDiagnostic.test(result.diagnostic ?? "") &&
      result.verdict === undefined && (result.findings === undefined ||
        Array.isArray(result.findings) && result.findings.length === 0) && grant.openGrep === true) {
    backend = "opengrep";
    result = await scanOpenGrep(payload);
    await check();
  }
  need(Number.isSafeInteger(result?.exitCode), "Scanner result is unverified");
  if (result.exitCode === 0) need(Array.isArray(result.findings), "Scanner finding inventory is missing");
  const complete = result.exitCode === 0 ||
    backend === "opengrep" && result.exitCode === 1 && Array.isArray(result.findings) && result.findings.length > 0;
  const verdict = !complete ? "failed" : result.findings?.length ? "findings" : "pass";
  return { backend, worktree, head, files: [...files], verdict, result };
}

function prIdentity(value, binding) {
  return value?.repository === binding.repository && value.number === binding.number && value.head === binding.head;
}

function requiredInventory(requiredChecks, requireDeepReview = false) {
  need(typeof requireDeepReview === "boolean" && Array.isArray(requiredChecks) &&
    requiredChecks.every(name => typeof name === "string" && name.trim()), "Invalid required-check inventory");
  const checks = [...new Set([...requiredChecks, ...(requireDeepReview ? [deepReview] : [])])];
  need(checks.length > 0, "A complete required-check inventory is needed");
  return checks;
}

function completeInventory(result, required) {
  return Array.isArray(result.checks) && result.reviewThreads?.totalUnresolved === 0 &&
    result.checks.every(check => check && (check.head === undefined || check.head === result.head) &&
      ["success", "skipped"].includes(check.state)) &&
    required.every(name => {
      const observed = result.checks.filter(check => check.name === name);
      return observed.length === 1 && observed[0].state === "success";
    });
}

export function invokeDeliveryWatch({ runtime, args, input }) {
  need(runtime?.verified === true && args.length === 2 && args[0] === "pr-watch" && args[1] === "--settle-all" &&
    Number.isSafeInteger(input.timeoutMs) && input.timeoutMs > 0 && input.timeoutMs <= 600000,
    "Expected the read-only settle-all command");
  const deadline = Date.now() + input.timeoutMs;
  const timeout = () => ({ repository: input.repository, number: input.number, head: input.head, state: "timeout" });
  const verify = () => verifyPrivateDirectory(runtime.recordsDirectory);
  const parent = verify();
  const relative = file => typeof file === "string" && file.split("/").every(part =>
    /^[a-z0-9][a-z0-9._-]*$/i.test(part));
  const entrypoint = path.relative(runtime.packageRoot, runtime.entrypoint).split(path.sep).join("/");
  const pins = Object.entries(runtime.files ?? {});
  need(path.isAbsolute(runtime.packageRoot) && relative(entrypoint) && pins.length && pins.length <= 100 &&
    runtime.files[entrypoint] === runtime.sha256 && pins.every(([file, digest]) =>
      relative(file) && /^[a-f0-9]{64}$/.test(digest)) &&
    new Set(pins.map(([file]) => file.toLowerCase())).size === pins.length,
  "Pinned delivery package inventory is incomplete");
  const scratch = path.join(runtime.recordsDirectory, "pr-watch-" + randomUUID());
  mkdirSync(scratch, { mode: 0o700 });
  const owned = verifyPrivateDirectory(scratch);
  try {
    for (const [file, digest] of pins) {
      const bytes = readBytes(path.join(runtime.packageRoot, file), 256 * 1024);
      need(createHash("sha256").update(bytes).digest("hex") === digest, "Pinned delivery package bytes changed");
      const target = path.join(scratch, file);
      mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 });
      publishBytes(target, bytes);
    }
    const record = path.join(scratch, ".watch-input.json");
    const remaining = deadline - Date.now();
    if (remaining <= 0) return timeout();
    publishBytes(record, Buffer.from(JSON.stringify({ ...input, timeoutMs: remaining }) + "\n"), { beforePublish: verify });
    if (deadline <= Date.now()) return timeout();
    const result = spawnSync(process.execPath, [path.join(scratch, entrypoint), ...args, "--input", record, "--json"], {
      encoding: "utf8", windowsHide: true, timeout: Math.max(1, deadline - Date.now()), maxBuffer: 1024 * 1024,
    });
    if (result.error) {
      if (result.error.code === "ETIMEDOUT") {
        return timeout();
      }
      throw result.error;
    }
    need(result.status === 0 || result.status === 1, "Delivery watch process did not settle normally");
    const observation = JSON.parse(result.stdout);
    need((observation.state === "complete") === (result.status === 0), "Delivery watch status disagrees with readback");
    return observation;
  } finally {
    need(sameNode(parent, verify()) && sameNode(owned, verifyPrivateDirectory(scratch)),
      "Delivery watch scratch custody changed");
    rmSync(scratch, { recursive: true, force: false });
  }
}

export async function settleExactPullRequest({ binding, runtime, deadline, requiredChecks, requireDeepReview,
  runWatch = invokeDeliveryWatch, now = Date.now,
  pause = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  need(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(binding.repository) &&
    Number.isSafeInteger(binding.number) && binding.number > 0 && sha(binding.head) &&
    runtime?.verified === true && path.isAbsolute(runtime.entrypoint) && /^[a-f0-9]{64}$/.test(runtime.sha256) &&
    Number.isSafeInteger(deadline) && deadline > now() && deadline - now() <= 600000,
  "Invalid exact-head watch binding");
  const checks = requiredInventory(requiredChecks, requireDeepReview);
  while (now() < deadline) {
    const result = await runWatch({
      runtime,
      args: ["pr-watch", "--settle-all"],
      input: { repository: binding.repository, number: binding.number, head: binding.head,
        requiredChecks: checks, timeoutMs: deadline - now(), intervalMs: 1000 },
    });
    if (now() >= deadline) break;
    need(prIdentity(result, binding), "Watch produced a mismatched PR identity");
    if (result.state === "unverified" && result.detail === "Check missing or ambiguous") {
      await pause(Math.min(1000, deadline - now()));
      continue;
    }
    if (result.state !== "complete") return result;
    need(completeInventory(result, checks), "Watch did not prove the required exact-head check inventory");
    return result;
  }
  return { ...binding, state: "timeout" };
}

export async function verifiedSquashArguments({ binding, authority, settlement, readIdentity }) {
  need(authority?.verified === true && authority.action === "protected-squash" &&
    prIdentity(authority, binding) && prIdentity(settlement, binding) && settlement.state === "complete" &&
    /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(binding.repository) &&
    Number.isSafeInteger(binding.number) && binding.number > 0 && sha(binding.head) &&
    settlement.reviewThreads?.totalUnresolved === 0, "Protected squash authority or exact-head settlement is missing");
  need(typeof authority.requireDeepReview === "boolean" &&
    completeInventory(settlement, requiredInventory(authority.requiredChecks, authority.requireDeepReview)),
  "Protected squash is missing the adopted exact-head check inventory");
  const before = await readIdentity();
  const after = await readIdentity();
  const valid = value => prIdentity(value, binding) && value.verified === true &&
    Number.isSafeInteger(value.accountId) && value.accountId > 0 && value.accountId === authority.accountId &&
    typeof value.gitEmail === "string" && /^[^\s@<>]+@[^\s@<>]+$/.test(value.gitEmail) &&
    Array.isArray(value.emails) && value.emails.filter(item =>
      item.email?.toLowerCase() === value.gitEmail.toLowerCase()).length === 1 &&
    value.emails.some(item => item.verified === true && item.email === value.gitEmail);
  need(valid(before) && valid(after) && before.accountId === after.accountId && before.gitEmail === after.gitEmail,
    "Configured Git email is unverified or identity changed");
  return ["gh", "pr", "merge", String(binding.number), "--repo", binding.repository, "--squash",
    "--match-head-commit", binding.head, "--author-email", after.gitEmail];
}
