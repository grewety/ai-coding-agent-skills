import path from "node:path";
import {
  gitValue, readPrivate, requireEvidence, savePrivate, sha256Hex, validCalendarDate,
  wikiClaimFreshness as freshness, wikiGitObjectId as objectId,
} from "./lib.mjs";

export function validShippedBrief(item) {
  const { status, shipped_date: shipped, shipped_commit: commit, receipt_sha256: receipt, summary } = item.data;
  return status === "shipped" && validCalendarDate(shipped) && path.basename(path.dirname(item.file)) === shipped.slice(0, 7) &&
    /^(?:[a-f0-9]{7,40}|[a-f0-9]{64})$/i.test(commit ?? "") &&
    (receipt === "none" || /^[a-f0-9]{64}$/i.test(receipt ?? "")) && Boolean(summary);
}

function pullNumbers(value, project) {
  if (value === "none") return [];
  const tokens = String(value ?? "").split(",").map((part) => part.trim());
  const ids = tokens.map((token) => {
    const plain = /^#?([1-9]\d*)$/.exec(token);
    const full = /^https:\/\/([^/]+)\/([^/]+\/[^/]+)\/pull\/([1-9]\d*)$/.exec(token);
    return Number(plain?.[1] ?? (full && full[1] === project.host && full[2].toLowerCase() === project.repository.toLowerCase() ? full[3] : NaN));
  });
  requireEvidence(ids.every((number) => Number.isSafeInteger(number) && number > 0) &&
    ids.length === new Set(ids).size, "Declared PR inventory is incomplete or ambiguous");
  return ids;
}

function repositoryApi(ledger, project, suffix = "", options) {
  return ledger.api(project.host, "repos/" + project.repository + suffix, options);
}

function defaultBranchEvidence(ledger, project) {
  const repo = repositoryApi(ledger, project).data;
  requireEvidence(repo?.full_name?.toLowerCase() === project.repository.toLowerCase() &&
    typeof repo.default_branch === "string" && repo.default_branch.length, "Target default branch is unverified");
  const branch = repositoryApi(ledger, project, "/branches/" + encodeURIComponent(repo.default_branch)).data;
  requireEvidence(branch?.name === repo.default_branch && objectId.test(branch.commit?.sha), "Target branch tip is unverified");
  return { branch: repo.default_branch, head: branch.commit.sha };
}

function associatedPulls(ledger, project, id, state) {
  const [owner] = project.repository.split("/");
  const query = new URLSearchParams({ state, head: owner + ":change/" + id, per_page: "100" });
  const result = repositoryApi(ledger, project, "/pulls?" + query, { pages: true }).data;
  requireEvidence(Array.isArray(result) && result.every((pull) => Number.isSafeInteger(pull?.number) && pull.head?.ref === "change/" + id &&
    pull.head?.repo?.full_name?.toLowerCase() === project.repository.toLowerCase() &&
    pull.base?.repo?.full_name?.toLowerCase() === project.repository.toLowerCase() && objectId.test(pull.head.sha)),
  "Matching pull requests are unverifiable");
  return result;
}

export function publicationEvidence(ledger, project, item, online) {
  if (item.lane !== "shipped") return { published: false };
  requireEvidence(validShippedBrief(item), "Shipped brief fails validation");
  const key = sha256Hex(project.host + "/" + project.repository.toLowerCase() + "/" + item.data.change_id).slice(0, 40);
  const name = "publication-" + key + ".json";
  const cache = readPrivate(ledger.directory, name);
  if (!online) {
    requireEvidence(cache?.schema === 1 && cache.brief === item.digest && typeof cache.published === "boolean" &&
      typeof cache.branch === "string" && objectId.test(cache.head) && Number.isFinite(cache.observedAt) &&
      Math.abs(ledger.now() - cache.observedAt) <= freshness, "Target publication evidence is missing or stale");
    return cache;
  }
  const numbers = pullNumbers(item.data.prs, project);
  const target = defaultBranchEvidence(ledger, project);
  const commit = repositoryApi(ledger, project, "/commits/" + item.data.shipped_commit, { missing: true });
  let published = false;
  if (!commit.missing) {
    const shippedOid = commit.data?.sha;
    requireEvidence(objectId.test(shippedOid) && shippedOid.startsWith(item.data.shipped_commit.toLowerCase()), "Shipped commit is unverified");
    let prsVerified;
    if (numbers.length) {
      prsVerified = numbers.map((number) => {
        const pull = repositoryApi(ledger, project, "/pulls/" + number).data;
        requireEvidence(pull?.number === number && typeof pull.merged === "boolean" &&
          pull.base?.repo?.full_name?.toLowerCase() === project.repository.toLowerCase(), "Declared PR is unverified");
        return pull.merged;
      }).every(Boolean);
    } else {
      const pulls = repositoryApi(ledger, project, "/commits/" + shippedOid + "/pulls?per_page=100", { pages: true }).data;
      requireEvidence(Array.isArray(pulls), "Commit pull requests are unverifiable");
      prsVerified = pulls.length === 0 && associatedPulls(ledger, project, item.data.change_id, "all").length === 0;
    }
    const compare = repositoryApi(ledger, project, "/compare/" + shippedOid + "..." + target.head).data;
    requireEvidence(["ahead", "behind", "diverged", "identical"].includes(compare?.status) &&
      objectId.test(compare.merge_base_commit?.sha) && compare.base_commit?.sha === shippedOid,
    "Shipped commit reachability is unverified");
    published = prsVerified && compare.merge_base_commit.sha === shippedOid && ["ahead", "identical"].includes(compare.status);
  }
  const observation = {
    schema: 1, brief: item.digest, ...target, published, observedAt: ledger.now(),
    ...(published && item.data.stage === "pr-open" && { observation: "stale-pr-open" }),
  };
  savePrivate(ledger.directory, name, observation);
  return observation;
}

export function inFlightEvidence(ledger, project, item) {
  if (ledger.fixture.inFlight) return ledger.fixture.inFlight(project, item);
  const id = item.data.change_id;
  // Verify access to the project before treating a branch 404 as absence.
  const target = defaultBranchEvidence(ledger, project);
  const branchRefs = new Set(["change/" + id, ...(item.data.head_branch ? [item.data.head_branch] : [])]);
  const branches = [...branchRefs].map((ref) => {
    requireEvidence(gitValue(ledger.root, ["check-ref-format", "refs/heads/" + ref]) !== null, "Change branch name is invalid");
    const branch = repositoryApi(ledger, project, "/branches/" + encodeURIComponent(ref), { missing: true });
    requireEvidence(branch.missing || (branch.data?.name === ref && objectId.test(branch.data.commit?.sha)),
      "Change branch evidence is unverified");
    return { ref, tip: branch.missing ? null : branch.data.commit.sha,
      time: branch.missing ? null : branch.data.commit.commit?.committer?.date ?? null };
  });
  let issue = null;
  if (item.data.github_issue && item.data.github_issue !== "none") {
    const url = "https://" + project.host + "/" + project.repository + "/issues/";
    requireEvidence(item.data.github_issue.toLowerCase().startsWith(url.toLowerCase()), "Issue identity is unverified");
    const number = Number(item.data.github_issue.slice(url.length));
    requireEvidence(Number.isSafeInteger(number) && number > 0, "Invalid issue reference");
    const data = repositoryApi(ledger, project, "/issues/" + number).data;
    requireEvidence(data?.number === number && ["open", "closed"].includes(data.state), "Issue state is unverified");
    issue = { number, state: data.state };
  }
  const pulls = new Map(associatedPulls(ledger, project, id, "open")
    .map((pull) => [pull.number, { number: pull.number, head: pull.head.sha, state: "open" }]));
  const declared = item.data.prs;
  for (const number of (!declared || declared === "[]" ? [] : pullNumbers(declared, project))) {
    const pull = repositoryApi(ledger, project, "/pulls/" + number).data;
    requireEvidence(pull?.number === number && ["open", "closed"].includes(pull.state) && objectId.test(pull.head?.sha) &&
      pull.base?.repo?.full_name?.toLowerCase() === project.repository.toLowerCase(), "Declared PR evidence is unverified");
    pulls.set(number, { number, head: pull.head.sha, state: pull.state });
  }
  return {
    target,
    branch: branches.find(({ tip }) => tip)?.tip ?? null,
    branches,
    pulls: [...pulls.values()].sort((a, b) => a.number - b.number),
    issue,
  };
}
