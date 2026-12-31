import { existsSync, lstatSync, unlinkSync } from "node:fs";
import path from "node:path";
import { projectFile, readLaneBriefs, requireDate, requireProject, requireSingleLine } from "./wiki-briefs.mjs";
import {
  assertFileSnapshot, atomicWrite, formatYamlScalar, git, gitAbsolutePath, monthUtc, safeVaultPath,
  fileSnapshot, nextPromotionPolicy, parseFrontmatter, upsertField, validateContribution,
  sameNativePath, slugPattern, todayUtc,
} from "./lib.mjs";
import { checkVault } from "./wiki-check.mjs";

const gitScoped = (root, args, options) => git(root, ["--literal-pathspecs", ...args], options);
const revision = (root) => git(root, ["rev-parse", "--verify", "HEAD"]).stdout.trim();

export function stampSubmission(text, values, target) {
  const prior = parseFrontmatter(text).data.upstream_pr;
  const evidence = {
    upstream_pr: values["upstream-pr"] ?? prior,
    contributed_commit: values["contributed-commit"]?.toLowerCase(),
    contributed_date: values["contributed-date"],
    status: "contributed",
  };
  if (prior && prior !== evidence.upstream_pr) throw new Error("Cannot replace the upstream PR thread");
  validateContribution(evidence, "contributed", target);
  const normalized = text.replaceAll("\r\n", "\n");
  const end = normalized.indexOf("\n---\n", 4) + 5;
  let front = normalized.slice(0, end);
  for (const [key, value] of Object.entries(evidence)) front = upsertField(front, key, value);
  return front + normalized.slice(end);
}

export function leaveSubmission(text, lane) {
  const normalized = text.replaceAll("\r\n", "\n");
  const end = normalized.indexOf("\n---\n", 4);
  const front = normalized.slice(0, end).replace(/\ncontributed_(date|commit):[^\n]*/g, "");
  return upsertField(front + normalized.slice(end), "status", lane === "now" ? "active" : lane);
}

export function promotionGuard(root, project, lane, from) {
  const file = projectFile(root, project, "PROJECT.md");
  const original = fileSnapshot(file);
  const profile = parseFrontmatter(original.bytes.toString("utf8")).data;
  const policy = nextPromotionPolicy(profile);
  const gated = policy.nextPromotionPolicy === "after-wave" && lane === "next" &&
    (from === "later" || from === "parked");
  function checkNow() {
    if (!gated) return;
    let reason;
    try {
      const now = readLaneBriefs(root, project, "now", { includeInvalid: true, required: true });
      if (!now.length) return;
      reason = now.some(item => item.invalid) ? "unreadable Now brief" : "Now is occupied";
    } catch {
      reason = "cannot verify Now";
    }
    const error = "next_promotion_policy: after-wave requires an empty Now lane (" + reason + ")";
    throw Object.assign(new Error(error), { refusal: { project, ...policy, reason, error } });
  }
  checkNow();
  return { profile, policy, verify() {
    assertFileSnapshot(projectFile(root, project, "PROJECT.md"), original);
    checkNow();
  } };
}

export function runBriefTransition(root, values, transition, lock, revisit) {
  const preview = values["dry-run"];
  const result = preview ? transition(root, values, { dryRun: true }) :
    lock(root, values, () => transition(root, values));
  if (!values.json) return result;
  if (typeof result === "string") return { message: result, nextHint: null };
  if (result.lane !== "shipped") return result;
  return { ...result, revisitTrigger: result.change_id, ...revisit(root, result.project, result) };
}

export function briefResult(project, changeId, lane) {
  const hints = {
    later: "capability-wireframes for a human-facing UI, or wiki-delivery-sync brief-move --lane next when ready.",
    next: "wiki-delivery-sync with wiki.mjs wave-plan --readiness-lint to inspect the queue.",
    now: `openspec-delivery ${changeId} to check the active change and its grants.`,
    parked: "wiki-delivery-sync to review why this brief is parked before resuming.",
    contributed: "release-train-supervisor to monitor upstream feedback before closeout.",
    shipped: "wiki-delivery-sync with wiki.mjs wave-plan to inspect the next wave.",
  };
  return { project, change_id: changeId, lane, nextHint: hints[lane] };
}

export function prepareTransition(root, values, files, defaultMessage, source, claimFixture) {
  if (!values.commitTransition) return null;
  if (!sameNativePath(gitAbsolutePath(root, "--show-toplevel"), root)) throw new Error("Select the wiki Git root");
  const paths = files.map((file) => path.relative(root, file).split(path.sep).join("/"));
  const destination = files.at(-1);
  const head = revision(root);
  const status = gitScoped(root, ["status", "--porcelain", "--no-renames", "--untracked-files=all", "--ignored", "--", ...paths]);
  if (status.stdout) throw new Error("Wiki commit target has existing staged, unstaged, untracked or ignored changes");
  const existing = gitScoped(root, ["ls-files", "-v", "-z", "--", ...paths]).stdout.split("\0").filter(Boolean);
  if (existing.length !== Number(Boolean(source)) || (source && existing[0] !== `H ${paths[0]}`)) {
    throw new Error("Wiki commit target does not match the tracked source and new destination");
  }
  const message = values.message ?? defaultMessage;
  if (!message.trim() || /[\x00-\x1f\x7f]/.test(message)) throw new Error("Expected a single-line wiki commit message");

  return (written, checkRevision) => {
    const destinationPath = paths.at(-1);
    let intent = false;
    try {
      const options = { claimFixture, owner: values.owner };
      if (values.commit) {
        options.recordsRoot = values["records-root"] ?? process.env.RECORDS_ROOT;
        options.includePostMerge = false;
      }
      const failures = checkVault(root, options).filter(({ file }) => paths.includes(file));
      if (failures.length) {
        throw new Error("Strict wiki-check rejected the transition: " + failures.map(({ file, message }) => `${file}: ${message}`).join("; "));
      }
      if (revision(root) !== head) throw new Error("Wiki HEAD changed during transition");
      for (const relative of paths) safeVaultPath(root, relative);
      assertFileSnapshot(destination, written);
      if (source && lstatSync(files[0], { throwIfNoEntry: false })) throw new Error("Wiki source reappeared during transition");
      if (gitScoped(root, ["diff", "--cached", "--name-only", "-z", "--", ...paths]).stdout) {
        throw new Error("Wiki commit target index changed during transition");
      }
      checkRevision?.();
      gitScoped(root, ["add", "--intent-to-add", "--", destinationPath]);
      intent = true;
      const env = values.owner === undefined ? undefined : { WIKI_OPERATOR: values.owner };
      gitScoped(root, ["commit", "--only", "-m", message, "--", ...paths], { env });
      const committed = gitScoped(root, ["diff", "--name-only", "--no-renames", "-z", head, "HEAD"]).stdout
        .split("\0").filter(Boolean);
      if (committed.length !== paths.length || committed.some(name => !paths.includes(name)) ||
          gitScoped(root, ["status", "--porcelain", "--", ...paths]).stdout) {
        throw new Error("Verify unexpected wiki commit paths or checkout changes");
      }
    } catch (error) {
      try {
        if (revision(root) !== head) throw new Error("Wiki HEAD changed");
        for (const relative of paths) safeVaultPath(root, relative);
        assertFileSnapshot(destination, written);
        if (gitScoped(root, ["diff", "--cached", "--name-only", "-z", "--", ...paths]).stdout) {
          throw new Error("Wiki commit target index changed");
        }
        if (source) atomicWrite(files[0], source.bytes, { createOnly: true });
        if (intent) gitScoped(root, ["reset", "--quiet", "HEAD", "--", destinationPath]);
        unlinkSync(destination);
      } catch (rollback) {
        throw new Error(`Wiki transition needs reconciliation: ${error.message}; rollback stopped: ${rollback.message}`, { cause: error });
      }
      throw error;
    }
  };
}

export function briefTemplate(project, changeId, slug, title, lane, owner, feedback) {
  return [
    "---",
    `title: ${formatYamlScalar("Change Brief — " + title)}`,
    "type: brief",
    `project: ${formatYamlScalar(project)}`,
    `slug: ${formatYamlScalar(slug)}`,
    ...(feedback ? [
      `friction_key: ${formatYamlScalar(feedback.friction_key)}`,
      `feedback_summary: ${formatYamlScalar(feedback.summary)}`,
    ] : []),
    `change_id: ${formatYamlScalar(changeId)}`,
    "github_issue: null",
    "scope_specs: none",
    `lane: ${formatYamlScalar(lane)}`,
    ...(owner === undefined ? [] : [`owner: ${formatYamlScalar(owner)}`]),
    "status: brief",
    "stage: brief",
    "prs: []",
    "next_action: Confirm planning authority",
    "worktree_head: null",
    `updated: ${formatYamlScalar(todayUtc())}`,
    "---",
    "",
    `# Change Brief: ${title}`,
    "",
    "## Goal",
    "",
    "## Scope",
    "",
    "## Hard Invariants",
    "",
    "## Non-Goals",
    "",
    "## Done Looks Like",
    "",
  ].join("\n");
}

export function logNew(root, values) {
  const project = requireProject(root, values.project, "log-new");
  const slug = values.slug;
  if (!slug || !slugPattern.test(slug)) {
    throw new Error('Expected a lowercase kebab-case --slug.\nHint: run "node scripts/wiki.mjs log-new --help" for an example.');
  }
  const summary = requireSingleLine(values.summary, "Summary", "log-new");
  const title = requireSingleLine(values.title ?? summary, "Title", "log-new");
  const date = requireDate(values.date ?? todayUtc());
  const rel = path.posix.join("logs", monthUtc(date), `${date}-${slug}.md`);
  const destination = safeVaultPath(root, rel);
  if (existsSync(destination)) throw new Error(`Log entry already exists: ${rel}`);
  const commit = prepareTransition(root, values, [destination], `wiki: log ${slug}`);
  const written = atomicWrite(destination, [
    "---",
    `title: ${formatYamlScalar(title)}`,
    "type: log-entry",
    `date: ${formatYamlScalar(date)}`,
    `project: ${formatYamlScalar(project)}`,
    `summary: ${formatYamlScalar(summary)}`,
    "---",
    "",
    `# ${title}`,
    "",
    `- **${date}** — ${summary}`,
    "",
  ].join("\n"), { createOnly: true, captureIdentity: Boolean(commit) });
  commit?.(written);
  return rel;
}
