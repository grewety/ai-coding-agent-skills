import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const need = (condition, message) => { if (!condition) throw new Error(message); };
const sha = (value) => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);

// This observes an already existing PR. It never starts checks or changes remote state.
export async function watchPullRequest(input, { observe = observePullRequest, now = Date.now,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = {}) {
  const { repository, number, head, timeoutMs, intervalMs } = input;
  need(typeof repository === 'string' && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository) &&
    Number.isSafeInteger(number) && number > 0 && sha(head), 'Invalid PR identity');
  need(Number.isSafeInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 600000 &&
    Number.isSafeInteger(intervalMs) && intervalMs >= 1000 && intervalMs <= 60000, 'Invalid finite watch bounds');
  const deadline = now() + timeoutMs;
  let observations = 0;
  for (;;) {
    const remaining = deadline - now();
    if (remaining <= 0) return { schemaVersion: 1, state: 'timeout', repository, number, head, observations };
    let result;
    try { result = await observe({ repository, number, timeoutMs: Math.min(remaining, 30000) }); }
    catch (error) { return { schemaVersion: 1, state: 'unverified', repository, number, head, observations, detail: String(error.message) }; }
    observations++;
    if (now() >= deadline) return { schemaVersion: 1, state: 'timeout', repository, number, head, observations };
    if (!result || !sha(result.head) || !Array.isArray(result.checks))
      return { schemaVersion: 1, state: 'unverified', repository, number, head, observations };
    if (result.head !== head) return { schemaVersion: 1, state: 'changed-head', repository, number, head, observedHead: result.head, observations };
    if (!['OPEN', 'CLOSED', 'MERGED'].includes(result.prState)) return { schemaVersion: 1, state: 'unverified', repository, number, head, observations };
    if (result.prState !== 'OPEN') return { schemaVersion: 1, state: 'closed', repository, number, head, observations, prState: result.prState };
    if (!result.checks.length || result.checks.some((check) => !['pending', 'success', 'failure'].includes(check)))
      return { schemaVersion: 1, state: 'unverified', repository, number, head, observations };
    if (result.checks.includes('failure')) return { schemaVersion: 1, state: 'failure', repository, number, head, observations };
    if (result.checks.every((check) => check === 'success')) return { schemaVersion: 1, state: 'complete', repository, number, head, observations };
    const delay = Math.min(intervalMs, Math.max(0, deadline - now()));
    if (delay) await sleep(delay);
  }
}

async function observePullRequest({ repository, number, timeoutMs }) {
  const { stdout } = await exec('gh', ['pr', 'view', String(number), '--repo', repository, '--json', 'headRefOid,state,statusCheckRollup'],
    { timeout: timeoutMs, maxBuffer: 1024 * 1024, windowsHide: true });
  const value = JSON.parse(stdout);
  need(Array.isArray(value.statusCheckRollup), 'Missing check rollup');
  const checks = value.statusCheckRollup.map((item) => {
    if (item.__typename === 'StatusContext') return ({ SUCCESS: 'success', FAILURE: 'failure', ERROR: 'failure', PENDING: 'pending', EXPECTED: 'pending' })[item.state];
    if (item.__typename !== 'CheckRun') return undefined;
    if (item.status !== 'COMPLETED') return ['QUEUED', 'IN_PROGRESS', 'PENDING', 'WAITING', 'REQUESTED'].includes(item.status) ? 'pending' : undefined;
    return ({ SUCCESS: 'success', FAILURE: 'failure', CANCELLED: 'failure', TIMED_OUT: 'failure', ACTION_REQUIRED: 'failure', STARTUP_FAILURE: 'failure', STALE: 'failure' })[item.conclusion];
  });
  return { head: value.headRefOid, prState: value.state, checks };
}
