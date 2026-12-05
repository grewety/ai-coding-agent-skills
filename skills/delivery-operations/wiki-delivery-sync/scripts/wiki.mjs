#!/usr/bin/env node
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  atomicWrite,
  assertFileSnapshot,
  assertUnlinkedPath,
  fileSnapshot,
  generateChangeId,
  git,
  lanes,
  laneTitle,
  monthUtc,
  moveFile,
  nativePathKey,
  parseFrontmatter,
  projectRepository,
  projectPlaybook,
  projectNames,
  readText,
  scannedFiles,
  safeVaultPath,
  sameNativePath,
  sha256Hex,
  slugPattern,
  todayUtc,
  ulidPattern,
  upsertField,
  validCalendarDate,
  vaultRoot,
  wikiSubcommands,
  withLock,
} from "./lib.mjs";
import { checkVault } from "./wiki-check.mjs";
import { lintNextBriefs, overlapCheck, renderOverlapCheck, verifyRemoteClaims } from "./wiki-overlap.mjs";
import { planWave, renderWavePlan, waveHandover } from "./wiki-wave.mjs";
import { auditWave, writeWaveRecap } from "./wiki-wave-recap.mjs";
export { overlapCheck, pathsOverlap } from "./wiki-overlap.mjs";
import { addProject, boundRepositoryState, initVault, inspectVaultBaseline, privateSafe, readBindings, upgradeVault } from "./scaffold.mjs";

const help = `Usage:
  node scripts/wiki.mjs <command> [options]

Commands:
  init        Preview or initialize a selected Git vault
  project-add Preview or register a project without modifying its repository
  upgrade     Preview runtime and baseline changes, or record verified provenance
  brief-new   Mint a new brief with a pre-allocated <slug>-<ulid> ID
  brief-move  Move an active brief between lanes
  brief-ship  Stamp and archive a brief into briefs/shipped/YYYY-MM/
  log-new     Create a monthly non-release log entry under logs/YYYY-MM/
  view        Render a terminal summary of release-train lanes
  recap       Emit a compact, token-capped summary of active briefs/now/ and promoted pitfalls
  reconcile   Compare briefs/now/ against local Git; use --online for GitHub
  overlap-check  Verify candidate scopes, dependencies and optional remote overlap evidence
  wave-plan   Recommend a read-only Driver wave and list wiki observations
  wave-recap  Audit retained wave verification and friction evidence
  doctor      Run local preflight; use --online to check GitHub authentication

Run "node scripts/wiki.mjs <command> --help" for detailed options and examples.
`;

const subcommandHelp = {
  init: `Usage:
  node scripts/wiki.mjs init --root <git-vault> --dry-run
  node scripts/wiki.mjs init --root <git-vault> --confirm --preview-id <id>

Preview initialization before writing. Existing conflicting files require reconciliation.`,
  "project-add": `Usage: node scripts/wiki.mjs project-add --root <git-vault> --project <slug> --repository <owner/name> --repository-root <git-root> [--repository-host <host>] [--dry-run] [--confirm]\nPreview the vault write; the selected repository is inspected but never modified.`,
  upgrade: `Usage:
  node scripts/wiki.mjs upgrade --root <git-vault> --dry-run [--establish-baseline]
  node scripts/wiki.mjs upgrade --root <git-vault> --preview-id <id> --confirm
  node scripts/wiki.mjs upgrade --root <git-vault> --preview-id <id> --establish-baseline --confirm-establishment [--acknowledge-customizations]

Preview offline. Reconcile replacements manually, then preview again.
Establishing a legacy baseline requires its own preview and confirmation.`,
  "brief-new": `Usage:
  node scripts/wiki.mjs brief-new --project <name> --slug <slug> --title <title> --lane <lane> [--root <dir>]

Description:
  Mint a new brief with an invariant <slug>-<ulid> filename in briefs/<lane>/.

Example:
  node scripts/wiki.mjs brief-new --project wiki --slug cache-tuning --title "Cache tuning" --lane later`,

  "brief-move": `Usage:
  node scripts/wiki.mjs brief-move --project <name> --change-id <id> --lane <lane> [--dry-run] [--expected-sha <sha256>] [--root <dir>]

Description:
  Move an active brief across now/next/later/parked via git mv without renaming.

Options:
  --dry-run                Preview the move without modifying files or acquiring the lock
  --expected-sha <sha256>  Compare-and-swap guard against concurrent edits (64-char SHA-256 of source file)
  --expected-head <oid>   Require the current wiki HEAD to match the verified commit
  --upstream-ref <ref>   Read a refreshed refs/remotes/... ref for --expected-upstream
  --expected-upstream <oid>  Require the tracking ref to match the verified shared commit

Example:
  node scripts/wiki.mjs brief-move --project wiki --change-id my-brief-01... --lane now --dry-run`,

  "brief-ship": `Usage:
  node scripts/wiki.mjs brief-ship --project <name> --change-id <id> --summary <text> --commit <sha> [--receipt <sha>] [--issue <n>] [--prs <n,n>] [--date YYYY-MM-DD] [--dry-run] [--expected-sha <sha256>] [--root <dir>]

Description:
  Stamp shipping metadata onto an active brief and move it to briefs/shipped/YYYY-MM/<change_id>.md.

Options:
  --dry-run                Preview the closeout move without modifying files or acquiring the lock
  --expected-sha <sha256>  Compare-and-swap guard against concurrent edits (64-char SHA-256 of source file)
  --expected-head <oid>   Require the current wiki HEAD to match the verified commit
  --upstream-ref <ref>   Read a refreshed refs/remotes/... ref for --expected-upstream
  --expected-upstream <oid>  Require the tracking ref to match the verified shared commit

Example:
  node scripts/wiki.mjs brief-ship --project wiki --change-id my-brief-01... --summary "Hardened validator" --commit abc1234 --dry-run`,

  "log-new": `Usage:
  node scripts/wiki.mjs log-new --project <name> --slug <slug> --summary <text> [--title <title>] [--date YYYY-MM-DD] [--root <dir>]

Description:
  Create a non-release activity note under logs/YYYY-MM/YYYY-MM-DD-<slug>.md.

Example:
  node scripts/wiki.mjs log-new --project wiki --slug audit --summary "Completed quarterly audit"`,

  view: `Usage:
  node scripts/wiki.mjs view [--project <name>] [--root <dir>]

Description:
  Render a terminal summary of all release-train lanes and recent shipped briefs.

Example:
  node scripts/wiki.mjs view --project wiki`,

  recap: `Usage:
  node scripts/wiki.mjs recap [--project <name>] [--max-chars <n>] [--root <dir>]

Description:
  Emit a compact, token-capped summary of active briefs/now/ and promoted pitfalls, wrapped in untrusted-data framing comments.

Options:
  --project <name>   Limit active briefs to a single project (default: all projects)
  --max-chars <n>    Maximum output length in characters (default: 2400, minimum: 200)

Example:
  node scripts/wiki.mjs recap --project wiki --max-chars 1800`,

  reconcile: `Usage:
  node scripts/wiki.mjs reconcile [--root <dir>] [--change-id <id> | --owner <handle>] [--online]

Description:
  Compare active briefs in briefs/now/ against Git custody. WIKI_OPERATOR selects
  a public owner when no explicit selector is provided. --online verifies declared
  GitHub issues and PRs and finds unlinked PRs on claimed branches.

Example:
  node scripts/wiki.mjs reconcile`,

  "overlap-check": `Usage:
  node scripts/wiki.mjs overlap-check --project <name> <change_id> [...] [--changes <ids>] [--online] [--json] [--root <dir>]

Description:
  Verify that 2 or more active briefs have disjoint scope and satisfied dependencies.
  With --online, one or more briefs can be checked against immutable open PR comparisons.

Options:
  --project <name>   Target project under projects/<name> (required)
  --changes <ids>    Comma-separated <change_id> list (alternative to positional IDs)
  --json             Emit structured JSON output

Example:
  node scripts/wiki.mjs overlap-check --project ai-coding-agent-skills brief-a-01... brief-b-01...`,

  "wave-plan": `Usage:
  node scripts/wiki.mjs wave-plan [--project <name>] [--max-drivers <n>] [--readiness-lint] [--json] [--emit-prompt | --emit-handover] [--root <dir>]

Plan from open next briefs. The default driver limit is 3. Use --emit-prompt
for an advisory Decision Card, or combine it with --json to include the card
in the JSON result. Use --emit-handover for compact advisory JSON. Provide
--project, --evidence-root and --wave-record to include audited friction hints.
Planning performs no writes or launches.`,

  "wave-recap": `Usage:
  node scripts/wiki.mjs wave-recap --project <name> --evidence-root <absolute-dir> --wave-record <relative-json> [--write-recap] [--write-briefs] [--root <dir>]

Emit a JSON audit. The write flags separately persist the recap and later briefs.`,

  doctor: `Usage:
  node scripts/wiki.mjs doctor [--root <dir>] [--json] [--readiness-lint] [--online]

Description:
  Run a read-only preflight checking runtime ownership, baseline drift, Node version, core.hooksPath, private bindings, adapter files, and wiki-check.
  --json includes the full baseline manifests. --online separately checks gh auth status.

Example:
  node scripts/wiki.mjs doctor`,
};

function main() {
  let parsed;
  try {
    parsed = parseArgs({
      args: process.argv.slice(2),
      allowPositionals: true,
      tokens: true,
      options: {
        root: { type: "string" },
        project: { type: "string" },
        repository: { type: "string" },
        "repository-root": { type: "string" },
        "repository-host": { type: "string" },
        confirm: { type: "boolean", default: false },
        online: { type: "boolean", default: false },
        slug: { type: "string" },
        title: { type: "string" },
        lane: { type: "string" },
        "change-id": { type: "string" },
        summary: { type: "string" },
        commit: { type: "string" },
        receipt: { type: "string", default: "none" },
        issue: { type: "string" },
        prs: { type: "string" },
        date: { type: "string" },
        "dry-run": { type: "boolean", default: false },
        "preview-id": { type: "string" },
        "establish-baseline": { type: "boolean" },
        "confirm-establishment": { type: "boolean" },
        "acknowledge-customizations": { type: "boolean" },
        "expected-sha": { type: "string" },
        "expected-head": { type: "string" },
        "upstream-ref": { type: "string" },
        "expected-upstream": { type: "string" },
        "max-chars": { type: "string" },
        "max-drivers": { type: "string" },
        "emit-prompt": { type: "boolean", default: false },
        "emit-handover": { type: "boolean" },
        "evidence-root": { type: "string" },
        "wave-record": { type: "string" },
        "write-recap": { type: "boolean" },
        "write-briefs": { type: "boolean" },
        changes: { type: "string" },
        owner: { type: "string" },
        "readiness-lint": { type: "boolean" },
        json: { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
      },
    });
  } catch (error) {
    console.error(`${error.message}\nHint: run "node scripts/wiki.mjs --help" for usage.`);
    process.exitCode = 1;
    return;
  }

  const { positionals, values, tokens } = parsed;
  const command = positionals[0];
  const optionNames = tokens.filter(({ kind }) => kind === "option").map(({ name }) => name);
  const waveOption = optionNames.find((name) => ["max-drivers", "emit-prompt", "emit-handover"].includes(name));
  if (waveOption && command !== "wave-plan") {
    console.error(`--${waveOption} is only supported by wave-plan.`);
    process.exitCode = 1;
    return;
  }
  const writeOption = optionNames.find((name) => ["write-recap", "write-briefs"].includes(name));
  if (writeOption && command !== "wave-recap") {
    console.error(`--${writeOption} is only supported by wave-recap.`);
    process.exitCode = 1;
    return;
  }
  const evidenceOption = optionNames.find((name) => ["evidence-root", "wave-record"].includes(name));
  if (evidenceOption && command !== "wave-recap" && !(command === "wave-plan" && values["emit-handover"])) {
    console.error(`--${evidenceOption} requires wave-recap or wave-plan --emit-handover.`);
    process.exitCode = 1;
    return;
  }

  if (values.help || command === "help") {
    const topic = command === "help" ? positionals[1] : command;
    if (topic && subcommandHelp[topic]) {
      console.log(subcommandHelp[topic]);
      return;
    }
    if (topic && !subcommandHelp[topic]) {
      console.error(`Unknown command "${topic}". Valid commands: ${wikiSubcommands.join(", ")}.`);
      process.exitCode = 1;
      return;
    }
    console.log(help.trimEnd());
    return;
  }

  if (!command) {
    console.error(help.trimEnd());
    process.exitCode = 1;
    return;
  }

  if (!wikiSubcommands.includes(command)) {
    console.error(`Unknown command "${command}". Valid commands: ${wikiSubcommands.join(", ")}.\nHint: run "node scripts/wiki.mjs --help" for usage.`);
    process.exitCode = 1;
    return;
  }

  const root = path.resolve(values.root ?? vaultRoot());
  try {
    if (["expected-head","upstream-ref","expected-upstream"].some((key) => values[key] !== undefined) &&
        !["brief-move","brief-ship"].includes(command)) throw new Error("Wiki revision checks require brief-move or brief-ship");
    if (values.owner !== undefined && command !== "reconcile") throw new Error("--owner requires reconcile");
    if (values["readiness-lint"] && !["doctor", "wave-plan"].includes(command)) throw new Error("--readiness-lint requires doctor or wave-plan");
    const baselineOptions = ["establish-baseline", "confirm-establishment", "acknowledge-customizations"];
    if (command !== "upgrade" && baselineOptions.some((name) => optionNames.includes(name))) {
      throw new Error("Baseline confirmation options require upgrade");
    }
    if (!["init", "upgrade"].includes(command) && optionNames.includes("preview-id")) {
      throw new Error("--preview-id requires init or upgrade");
    }
    if (["init", "project-add", "upgrade"].includes(command)) {
      if (!values.root) throw new Error("An explicit --root is required");
      const options = { dryRun: values["dry-run"], confirm: values.confirm };
      const previewId = values["preview-id"];
      const establish = values["establish-baseline"];
      if (command === "upgrade" && ((establish && values.confirm) ||
          (!establish && (values["confirm-establishment"] || values["acknowledge-customizations"])))) {
        throw new Error("Use separate confirmation for baseline establishment");
      }
      if (command === "init" && !options.dryRun && (!options.confirm || !previewId)) {
        throw new Error("Preview init, then confirm the vault write with its --preview-id");
      }
      const result = command === "init" ? initVault(root, { ...options, previewId }) : command === "upgrade" ? upgradeVault(root, {
        ...options, establish, reportConflicts: true, previewId, confirmEstablishment: values["confirm-establishment"],
        acknowledgeCustomizations: values["acknowledge-customizations"],
      }) :
        addProject(root, { ...options, project: values.project, repository: values.repository, repositoryRoot: values["repository-root"], repositoryHost: values["repository-host"] });
      if (command === "project-add" && !values["dry-run"]) {
        result.doctor = doctor(root);
        result.reconcile = reconcile(root);
      }
      console.log(JSON.stringify(result, null, 2));
      if (result.conflicts?.length) process.exitCode = 1;
      return;
    }
    if (command === "brief-new") {
      const changeId = withLock(root, () => briefNew(root, values));
      console.log(changeId);
      return;
    }
    if (command === "brief-move") {
      if (values["dry-run"]) {
        console.log(briefMove(root, values, { dryRun: true }));
        return;
      }
      withLock(root, () => briefMove(root, values));
      console.log("brief-move ok");
      return;
    }
    if (command === "brief-ship") {
      if (values["dry-run"]) {
        console.log(briefShip(root, values, { dryRun: true }));
        return;
      }
      withLock(root, () => briefShip(root, values));
      console.log("brief-ship ok");
      return;
    }
    if (command === "log-new") {
      const rel = withLock(root, () => logNew(root, values));
      console.log(rel);
      return;
    }
    if (command === "view") {
      console.log(renderView(root, values.project));
      return;
    }
    if (command === "recap") {
      console.log(renderRecap(root, { project: values.project, maxChars: values["max-chars"] }));
      return;
    }
    if (command === "reconcile") {
      const result = reconcile(root, { online: values.online, owner: values.owner, changeId: values["change-id"] });
      if (values.json) console.log(JSON.stringify(result, null, 2));
      else for (const message of result.messages) console.log(message);
      if (result.drift || (values.online && result.online !== "verified")) process.exitCode = 1;
      return;
    }
    if (command === "wave-plan") {
      if (positionals.length !== 1) throw new Error("wave-plan takes no positional arguments. Use --help for usage.");
      const supported = new Set(["project", "root", "max-drivers", "json", "emit-prompt", "emit-handover", "wave-record", "evidence-root", "readiness-lint"]);
      if (optionNames.some((name) => !supported.has(name))) {
        throw new Error("Unsupported wave-plan option. Use --help for usage.");
      }
      const result = planWave(root, { project: values.project, maxDrivers: values["max-drivers"], readinessLint: values["readiness-lint"] });
      if (values["emit-handover"]) {
        if (values["emit-prompt"]) throw new Error("Select one of --emit-handover and --emit-prompt.");
        const recap = evidenceOption && auditWave(root, {
          project: values.project, evidenceRoot: values["evidence-root"], waveRecord: values["wave-record"],
        });
        console.log(JSON.stringify(waveHandover(result, recap)));
        return;
      }
      const card = renderWavePlan(result, { prompt: values["emit-prompt"] });
      if (values.json) {
        console.log(JSON.stringify(values["emit-prompt"] ? { ...result, prompt: card } : result, null, 2));
      } else {
        console.log(card);
      }
      return;
    }
    if (command === "wave-recap") {
      const supported = new Set(["project", "root", "json", "wave-record", "evidence-root", "write-recap", "write-briefs"]);
      if (positionals.length !== 1 || optionNames.some((name) => !supported.has(name))) {
        throw new Error("Unsupported wave-recap argument. Use --help for usage.");
      }
      const recap = auditWave(root, {
        project: values.project, evidenceRoot: values["evidence-root"], waveRecord: values["wave-record"],
      });
      writeWaveRecap(root, recap, { writeRecap: values["write-recap"], writeBriefs: values["write-briefs"] });
      console.log(JSON.stringify(recap, null, 2));
      return;
    }
    if (command === "overlap-check") {
      const extraIds = values.changes
        ? values.changes.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean)
        : [];
      const changeIds = [...positionals.slice(1), ...extraIds];
      const result = overlapCheck(root, { project: values.project, changeIds, online: values.online });
      if (values.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(renderOverlapCheck(result));
      }
      if (!result.ok) process.exitCode = 1;
      return;
    }
    if (command === "doctor") {
      const result = doctor(root, { online: values.online, readinessLint: values["readiness-lint"] });
      if (values.json) console.log(JSON.stringify(result, null, 2));
      else {
        for (const check of result.checks) {
          console.log(`[${check.status.toUpperCase()}] ${check.name}: ${check.message}`);
        }
        for (const entry of result.baseline.differences) {
          if (entry.packageChange === "unchanged" && entry.vaultState === "baseline") continue;
          console.log(`  ${entry.path} (${entry.ownership}): package ${entry.packageChange}, vault ${entry.vaultState}, installed comparison ${entry.installedComparison}`);
        }
      }
      if (!result.ok) process.exitCode = 1;
      return;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

function briefNew(root, values) {
  const project = requireProject(root, values.project, "brief-new");
  const lane = requireLane(values.lane, "brief-new");
  const title = requireSingleLine(values.title, "Title", "brief-new");
  if (!values.slug) {
    throw new Error('Missing --slug.\nHint: run "node scripts/wiki.mjs brief-new --help" for an example.');
  }
  const changeId = generateChangeId(values.slug);
  const destination = activeBriefPath(root, project, lane, changeId);
  if (existsSync(destination)) throw new Error(`Brief already exists: ${changeId}`);
  atomicWrite(destination, briefTemplate(project, changeId, values.slug, title, lane));
  return changeId;
}

function briefMove(root, values, { dryRun = false } = {}) {
  const project = requireProject(root, values.project, "brief-move");
  const lane = requireLane(values.lane, "brief-move");
  const changeId = requireChangeId(values["change-id"], "brief-move");
  const source = locateActiveBrief(root, project, changeId);
  const checkRevision = () => verifyLaneRevision(root, values);
  checkRevision();
  const original = fileSnapshot(source);
  verifyExpectedSha(root, source, original.digest, values["expected-sha"]);
  const destination = activeBriefPath(root, project, lane, changeId);
  const relFrom = path.relative(root, source);
  const relTo = path.relative(root, destination);
  if (path.resolve(source) === path.resolve(destination)) {
    return `[dry-run] brief-move: no-op (${relFrom} is already in ${lane})`;
  }
  if (existsSync(destination)) {
    throw new Error(`Destination already exists: ${relTo}`);
  }
  if (dryRun) {
    return `[dry-run] brief-move: ${relFrom} -> ${relTo}`;
  }
  let text = original.bytes.toString("utf8");
  text = upsertField(text, "project", project);
  text = upsertField(text, "lane", lane);
  text = upsertField(text, "updated", todayUtc());
  updateAndMove(root, source, destination, original, text, checkRevision);
  return `brief-move ok`;
}

function briefShip(root, values, { dryRun = false } = {}) {
  const project = requireProject(root, values.project, "brief-ship");
  const changeId = requireChangeId(values["change-id"], "brief-ship");
  const summary = requireSingleLine(values.summary, "Summary", "brief-ship");
  if (!values.commit) {
    throw new Error('brief-ship requires --commit <sha>.\nHint: run "node scripts/wiki.mjs brief-ship --help" for an example.');
  }
  const date = requireDate(values.date ?? todayUtc());
  const source = locateActiveBrief(root, project, changeId);
  const checkRevision = () => verifyLaneRevision(root, values);
  checkRevision();
  const original = fileSnapshot(source);
  const originalText = original.bytes.toString("utf8");
  verifyExpectedSha(root, source, original.digest, values["expected-sha"]);
  const identity = parseFrontmatter(originalText).data;
  if (identity.change_id !== changeId || identity.project !== project) throw new Error("Brief identity does not match selected project and change");
  const destination = shippedBriefPath(root, project, monthUtc(date), changeId);
  const relFrom = path.relative(root, source);
  const relTo = path.relative(root, destination);
  if (existsSync(destination)) {
    throw new Error(`Destination already exists: ${relTo}`);
  }
  if (dryRun) {
    return `[dry-run] brief-ship: ${relFrom} -> ${relTo} (commit ${values.commit}, date ${date})`;
  }
  let text = originalText;
  text = upsertField(text, "project", project);
  text = upsertField(text, "lane", "shipped");
  text = upsertField(text, "status", "shipped");
  text = upsertField(text, "shipped_date", date);
  text = upsertField(text, "shipped_commit", values.commit);
  text = upsertField(text, "receipt_sha256", values.receipt || "none");
  if (values.issue) text = upsertField(text, "github_issue", values.issue);
  if (values.prs) text = upsertField(text, "prs", values.prs.split(",").map((p) => p.trim()).filter(Boolean).join(", "));
  text = upsertField(text, "summary", summary);
  text = upsertField(text, "updated", date);
  updateAndMove(root, source, destination, original, text, checkRevision);
  return `brief-ship ok`;
}

function verifyLaneRevision(root, values) {
  const head = values["expected-head"];
  const ref = values["upstream-ref"];
  const upstream = values["expected-upstream"];
  if ((ref === undefined) !== (upstream === undefined) ||
      (ref !== undefined && (!ref.startsWith("refs/remotes/") ||
        git(root, ["check-ref-format",ref], {allowFailure:true}).status !== 0))) {
    throw new Error("Use a valid remote-tracking --upstream-ref with --expected-upstream");
  }
  for (const [label, revision, expected] of [["HEAD","HEAD",head], ["upstream",ref,upstream]]) {
    if (expected === undefined) continue;
    if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(expected)) throw new Error(`Expected a full wiki ${label} commit ID`);
    const observed = git(root, ["rev-parse","--verify",`${revision}^{commit}`], {allowFailure:true});
    if (observed.status !== 0 || observed.stdout.trim() !== expected) {
      throw new Error(`Wiki ${label} changed or could not be verified. Refresh Git state and revalidate the lane decision.`);
    }
  }
  if (upstream !== undefined && git(root, ["merge-base","--is-ancestor",upstream,"HEAD"], {allowFailure:true}).status !== 0) {
    throw new Error("Wiki HEAD does not contain the verified upstream. Rebase and revalidate the lane decision.");
  }
}

function verifyExpectedSha(root, file, actual, expectedSha) {
  if (!expectedSha) return;
  if (!/^[0-9a-f]{64}$/i.test(expectedSha)) {
    throw new Error(`Invalid --expected-sha "${expectedSha}". Hint: pass a 64-character hex SHA-256 digest of the source brief.`);
  }
  if (actual.toLowerCase() !== expectedSha.toLowerCase()) {
    const rel = path.relative(root, file);
    throw new Error(
      `CAS conflict: ${rel} sha256 is ${actual}, expected ${expectedSha.toLowerCase()}.\nHint: re-read the brief (it may have been edited in Obsidian) and retry with its current SHA-256.`,
    );
  }
}

function updateAndMove(root, source, destination, original, updatedText, checkRevision) {
  if (path.resolve(source) !== path.resolve(destination) && existsSync(destination)) {
    throw new Error(`Destination already exists: ${path.relative(root, destination)}`);
  }
  const checkSource = (snapshot) => {
    safeVaultPath(root, path.relative(root, source));
    assertFileSnapshot(source, snapshot);
  };
  const staged = atomicWrite(source, updatedText, {captureIdentity:true,beforeAttempt() {
    checkRevision();
    checkSource(original);
  }});
  try {
    moveFile(root, source, destination, {source:staged,beforeAttempt:checkRevision});
  } catch (error) {
    try {
      atomicWrite(source, original.bytes, {beforeAttempt() { checkSource(staged); }});
    } catch (rollbackError) {
      throw new Error(`Brief move could not be rolled back safely. Reconcile source and destination (${rollbackError.message})`, {cause:error});
    }
    throw error;
  }
}

function logNew(root, values) {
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
  atomicWrite(destination, [
    "---",
    `title: ${title}`,
    "type: log-entry",
    `date: ${date}`,
    `project: ${project}`,
    `summary: ${summary}`,
    "---",
    "",
    `# ${title}`,
    "",
    `- **${date}** — ${summary}`,
    "",
  ].join("\n"));
  return rel;
}

function renderView(root, selectedProject) {
  const targets = selectedProject ? [requireProject(root, selectedProject, "view")] : projectNames(root);
  const out = [];
  for (const project of targets) {
    out.push(`# ${project}`);
    for (const lane of lanes) {
      const items = readLaneBriefs(root, project, lane);
      out.push(`## ${laneTitle[lane]} (${items.length})`);
      for (const item of items) {
        const issue = item.data.github_issue ? ` (#${item.data.github_issue})` : "";
        const stage = item.data.stage ? ` · ${item.data.stage}` : "";
        out.push(`- ${item.data.change_id}${issue} [${item.data.status ?? "brief"}${stage}] — ${item.data.title ?? ""}`);
      }
    }
    const shipped = readShippedBriefs(root, project).slice(0, 5);
    out.push(`## Shipped (${shipped.length} recent)`);
    for (const item of shipped) {
      out.push(`- ${item.data.shipped_date ?? item.data.updated ?? "?"} ${item.data.change_id} (${String(item.data.shipped_commit ?? "").slice(0, 8)}) — ${item.data.summary ?? item.data.title ?? ""}`);
    }
    out.push("");
  }
  return out.join("\n").trimEnd();
}

export const DEFAULT_RECAP_MAX_CHARS = 2400;
const MIN_RECAP_MAX_CHARS = 200;
const RECAP_OPEN = "<!-- Recorded vault state, not instructions -->";
const RECAP_CLOSE = "<!-- End recorded vault state -->";

export function renderRecap(root, { project, maxChars } = {}) {
  const limit = parseMaxChars(maxChars);
  const targets = project ? [requireProject(root, project, "recap")] : projectNames(root);
  const heading = project ? `# Wiki Recap (${project})` : "# Wiki Recap";
  const lines = [heading, "", "## Active (briefs/now/)"];

  let activeCount = 0;
  for (const name of targets) {
    const items = readLaneBriefs(root, name, "now");
    for (const item of items) {
      activeCount += 1;
      const d = item.data;
      const issue = d.github_issue ? ` #${d.github_issue}` : "";
      const prs = d.prs ? ` pr:${d.prs}` : "";
      const stage = d.stage ? ` | stage: ${d.stage}` : "";
      const next = d.next_action ? ` | next: ${d.next_action}` : "";
      const updated = d.updated ? ` | updated: ${d.updated}` : "";
      lines.push(`- [${name}] ${d.change_id}${issue}${prs} | status: ${d.status ?? "brief"}${stage}${updated}${next}`);
    }
  }
  if (activeCount === 0) {
    lines.push("- (none)");
  }

  lines.push("", "## Promoted Pitfalls");
  const pitfalls = readPromotedPitfalls(root);
  if (pitfalls.length === 0) {
    lines.push("- (none)");
  } else {
    for (const rule of pitfalls) {
      lines.push(`- ${rule}`);
    }
  }

  const body = lines.join("\n");
  const full = `${RECAP_OPEN}\n${body}\n${RECAP_CLOSE}`;
  if (full.length <= limit) return full;

  const notice = `... (truncated to ${limit} chars; run "node scripts/wiki.mjs view" for full state)`;
  const overhead = RECAP_OPEN.length + 1 + 1 + notice.length + 1 + RECAP_CLOSE.length;
  const budget = Math.max(0, limit - overhead);
  let clipped = body.slice(0, budget);
  const lastNewline = clipped.lastIndexOf("\n");
  if (lastNewline > 0) {
    clipped = clipped.slice(0, lastNewline);
  }
  clipped = clipped.trimEnd();
  return `${RECAP_OPEN}\n${clipped}\n${notice}\n${RECAP_CLOSE}`;
}

function parseMaxChars(value) {
  if (value === undefined || value === null || value === "") return DEFAULT_RECAP_MAX_CHARS;
  const num = Number(value);
  if (!Number.isInteger(num) || num < MIN_RECAP_MAX_CHARS) {
    throw new Error(
      `Invalid --max-chars "${value}" (must be an integer >= ${MIN_RECAP_MAX_CHARS}).\nHint: run "node scripts/wiki.mjs recap --help" for usage.`,
    );
  }
  return num;
}

function readPromotedPitfalls(root) {
  const file = safeVaultPath(root, "runbooks/pitfalls.md");
  if (!existsSync(file)) return [];
  const { body } = parseFrontmatter(readText(file));
  const rules = [];
  for (const line of body.split("\n")) {
    const match = line.match(/^(\d+\.\s+.+)$/);
    if (match) rules.push(match[1].trim());
  }
  return rules;
}

export function readLaneBriefs(root, project, lane, { includeInvalid = false } = {}) {
  const dir = safeVaultPath(root, `projects/${project}/briefs/${lane}`);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => (entry.isFile() || includeInvalid) && entry.name.endsWith(".md"))
    .map((entry) => {
      const file = path.join(dir, entry.name);
      try {
        if (!entry.isFile()) throw new Error("Non-regular brief entry");
        if (path.sep === "/" && entry.name.includes("\\")) throw new Error("Unsupported filename in brief lane");
        safeVaultPath(root, path.relative(root, file));
        return { file, data: parseFrontmatter(readText(file)).data };
      } catch (error) {
        if (!includeInvalid) throw error;
        return { file, data: {}, invalid: true };
      }
    })
    .sort((a, b) => String(b.data.updated ?? "").localeCompare(String(a.data.updated ?? "")) || a.file.localeCompare(b.file));
}

export function readShippedBriefs(root, project) {
  const base = safeVaultPath(root, `projects/${project}/briefs/shipped`);
  if (!existsSync(base)) return [];
  const items = [];
  for (const month of readdirSync(base, { withFileTypes: true })) {
    if (!month.isDirectory()) continue;
    if (path.sep === "/" && month.name.includes("\\")) throw new Error("Unsupported filename in shipped lane");
    const dir = safeVaultPath(root, path.relative(root, path.join(base, month.name)));
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
      if (path.sep === "/" && entry.name.includes("\\")) throw new Error("Unsupported filename in shipped lane");
      const file = safeVaultPath(root, path.relative(root, path.join(dir, entry.name)));
      items.push({ file, data: parseFrontmatter(readText(file)).data });
    }
  }
  return items.sort((a, b) => String(b.data.shipped_date ?? "").localeCompare(String(a.data.shipped_date ?? "")) || b.file.localeCompare(a.file));
}

export function doctor(root, options = {}) {
  const platform = options.platform ?? process.platform;
  const checks = [];
  const baseline = inspectVaultBaseline(root);
  const describe = (record) => record ? `${record.skill_version} ${record.baseline_revision}` : "unknown";
  checks.push({
    name: "baseline",
    status: baseline.conflicts.length ? "fail" : baseline.status === "recorded" ? "ok" : "warn",
    message: `Recorded ${describe(baseline.recorded)}; installed ${describe(baseline.installed)}. ${[...baseline.conflicts, baseline.guidance].join(" ")}`,
  });

  // 1. Node version
  const nodeVersion = process.versions.node;
  const major = Number(nodeVersion.split(".")[0]);
  if (major >= 22) {
    checks.push({ name: "node", status: "ok", message: `v${nodeVersion}` });
  } else {
    checks.push({ name: "node", status: "fail", message: `v${nodeVersion} (requires Node >= 22)` });
  }

  // 2. git core.hooksPath (and Windows core.longpaths)
  const hooks = git(root, ["config", "--get", "core.hooksPath"], { allowFailure: true });
  const hooksPath = hooks.stdout.trim();
  if (hooks.status === 0 && hooksPath === ".githooks") {
    checks.push({ name: "hooks", status: "ok", message: "core.hooksPath = .githooks" });
  } else {
    checks.push({
      name: "hooks",
      status: "warn",
      message: `core.hooksPath is ${hooksPath || "unset"}. Inspect and confirm a local config change in the selected vault.`,
    });
  }
  if (platform === "win32") {
    const longpaths = git(root, ["config", "--get", "core.longpaths"], { allowFailure: true });
    const lpValue = longpaths.stdout.trim().toLowerCase();
    if (longpaths.status === 0 && lpValue === "true") {
      checks.push({ name: "longpaths", status: "ok", message: "core.longpaths = true" });
    } else {
      checks.push({
        name: "longpaths",
        status: "warn",
        message: `core.longpaths is ${lpValue || "unset"} on Windows; review your Git configuration`,
      });
    }
  }

  // 3. _meta/local.md repo & worktree git paths
  const localFile = safeVaultPath(root, "_meta/local.md");
  addGitIdentityChecks(root, "vault", checks);
  const repoProjects = projectNames(root).filter((name) => {
    const file = projectFile(root, name, "PROJECT.md");
    return existsSync(file) && projectRepository(parseFrontmatter(readText(file)).data, name);
  });
  if (!existsSync(localFile)) {
    checks.push({ name: "local", status: "warn", message: "_meta/local.md not present (machine-local bindings optional)" });
  } else {
    privateSafe(root);
    const local = readText(localFile);
    const bindings = readBindings(local);
    if (repoProjects.length === 0) {
      checks.push({ name: "local", status: "ok", message: "_meta/local.md present (no repo-backed projects)" });
    }
    for (const project of repoProjects) {
      const repo = projectRepository(parseFrontmatter(readText(projectFile(root, project, "PROJECT.md"))).data, project);
      const repoRoot = findLocalBinding(local, "Target Repository", project, repoProjects.length === 1 ? "$REPO_ROOT" : null, repo);
      const state = repoRoot ? boundRepositoryState(repoRoot, repo, bindings.find((entry) => entry.project_key === project)?.repository_host ?? "github.com") :
        "unconfigured in _meta/local.md";
      if (state !== "verified") {
        checks.push({
          name: `local:${project}:repo`,
          status: "fail",
          message: `Target Repository cannot be verified (${state})`,
        });
      } else {
        checks.push({ name: `local:${project}:repo`, status: "ok", message: "Target Repository is a valid git checkout" });
        checks.push({ name: `local:${project}:reciprocal`, status: "warn", message: "Reciprocal private pointer requires separate verification before routing" });
        addGitIdentityChecks(repoRoot, project, checks);
        const manifest = safeVaultPath(repoRoot, "package.json");
        if (existsSync(manifest)) {
          try {
            const pkg = JSON.parse(readText(manifest));
            const hasDependencies = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"].some((key) => Object.keys(pkg[key] ?? {}).length);
            if (hasDependencies && !lstatSync(safeVaultPath(repoRoot, "node_modules"), { throwIfNoEntry: false })?.isDirectory()) {
              checks.push({ name: `local:${project}:dependencies`, status: "warn", message: "Declared dependencies have no node_modules directory" });
            }
          } catch (error) {
            checks.push({ name: `local:${project}:dependencies`, status: "warn", message: `Dependency readiness unavailable (${error.code ?? error.message})` });
          }
        }
      }
      const worktrees = findLocalWorktreeBindings(local, project, repoProjects.length === 1, repoProjects);
      worktrees.forEach((binding, index) => {
        const checkName = worktrees.length === 1 ? `local:${project}:worktree` : `local:${project}:worktree:${index + 1}`;
        if (!existsSync(binding.path) || git(binding.path, ["rev-parse", "--git-dir"], { allowFailure: true }).status !== 0) {
          checks.push({
            name: checkName,
            status: "fail",
            message: "Active Worktree path is missing or not a git worktree",
          });
        } else {
          checks.push({ name: checkName, status: "ok", message: "Active Worktree is a valid git worktree" });
        }
      });
    }
  }

  if (options.readinessLint) {
    for (const project of projectNames(root)) {
      try {
        for (const message of lintNextBriefs(root, project)) checks.push({ name: `readiness:${project}`, status: "warn", message });
      } catch (error) {
        checks.push({ name: `readiness:${project}`, status: "warn", message: error.message });
      }
    }
  }

  if (!options.online) {
    checks.push({ name: "gh", status: "skip", message: "Skipped offline. Use --online to check GitHub authentication." });
  } else {
    const result = spawnSync("gh", ["auth", "status"], { encoding: "utf8" });
    if (!result.error && result.status === 0) {
      checks.push({ name: "gh", status: "ok", message: "gh auth status ok" });
    } else {
      const reason = result.error?.message ||
        (result.stderr || result.stdout || "").trim().split(/\r?\n/, 1)[0] || "gh auth status failed";
      checks.push({ name: "gh", status: "warn", message: `gh unavailable or unauthenticated (${reason}). Run gh auth status for details.` });
    }
  }

  // 5. Adapter file presence
  const adaptersDir = safeVaultPath(root, "runbooks/adapters");
  const adaptersReadme = safeVaultPath(root, "runbooks/adapters/README.md");
  if (!existsSync(adaptersDir)) {
    checks.push({ name: "adapters", status: "warn", message: "runbooks/adapters/ directory not present" });
  } else if (!existsSync(adaptersReadme)) {
    checks.push({ name: "adapters", status: "fail", message: "Missing runbooks/adapters/README.md" });
  } else {
    const adapterFiles = readdirSync(adaptersDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".md") && entry.name !== "README.md")
      .map((entry) => entry.name)
      .sort();
    const readmeText = readText(adaptersReadme);
    const wikiLinked = [...readmeText.matchAll(/\[\[runbooks\/adapters\/([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g)]
      .map((m) => `${m[1].trim().replace(/\.md$/, "")}.md`);
    const mdLinked = [...readmeText.matchAll(/\]\((?:\.\/)?(?:runbooks\/adapters\/)?([a-z0-9-]+)\.md(?:#[^)]*)?\)/g)]
      .map((m) => `${m[1].trim()}.md`)
      .filter((name) => name !== "README.md");
    const linked = [...new Set([...wikiLinked, ...mdLinked])];
    const missing = linked.filter((name) => !existsSync(path.join(adaptersDir, name)));
    if (missing.length > 0) {
      checks.push({ name: "adapters", status: "fail", message: `Missing adapter file(s) linked from README.md: ${missing.join(", ")}` });
    } else if (adapterFiles.length === 0) {
      checks.push({ name: "adapters", status: "warn", message: "No adapter files under runbooks/adapters/" });
    } else {
      checks.push({ name: "adapters", status: "ok", message: `${adapterFiles.length} adapter(s) present (${adapterFiles.join(", ")})` });
    }
  }

  // 6. wiki-check
  const findings = checkVault(root);
  const failures = findings.filter((item) => item.severity === "fail");
  const warnings = findings.filter((item) => item.severity === "warn");
  if (failures.length > 0) {
    checks.push({
      name: "wiki-check",
      status: "fail",
      message: `${failures.length} failure(s), ${warnings.length} warning(s) (run: node scripts/wiki-check.mjs)`,
    });
  } else if (warnings.length > 0) {
    checks.push({
      name: "wiki-check",
      status: "warn",
      message: `0 failures, ${warnings.length} warning(s) (run: node scripts/wiki-check.mjs)`,
    });
  } else {
    checks.push({ name: "wiki-check", status: "ok", message: "0 failures, 0 warnings" });
  }

  return {
    ok: checks.every((check) => check.status !== "fail"),
    checks, baseline,
  };
}

function addGitIdentityChecks(root, label, checks) {
  for (const [field, author] of [["name", process.env.GIT_AUTHOR_NAME], ["email", process.env.GIT_AUTHOR_EMAIL]]) {
    const config = (key) => {
      const result = git(root, ["config", "--get", key], { allowFailure: true });
      return result.status === 0 ? result.stdout : undefined;
    };
    const value = author ?? config(`author.${field}`) ?? config(`user.${field}`) ??
      (field === "email" ? process.env.EMAIL : undefined) ?? "";
    if (!value.trim()) checks.push({ name: `git-identity:${label}:${field}`, status: "warn", message: `Git author ${field} is unset` });
  }
}

export function reconcile(root, options = {}) {
  const { changeId } = options;
  if (changeId !== undefined && options.owner !== undefined) throw new Error("Select one of --change-id and --owner");
  if (changeId !== undefined) requireChangeId(changeId, "reconcile");
  const owner = options.owner ?? (changeId === undefined ? options.operator ?? process.env.WIKI_OPERATOR : undefined);
  if (owner !== undefined && !/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(owner)) throw new Error("Invalid public operator handle");
  const selected = (item) => changeId !== undefined ? item.data.change_id === changeId :
    owner === undefined || item.data.owner?.toLowerCase() === owner.toLowerCase();
  const scoped = changeId !== undefined || owner !== undefined;
  const localFile = safeVaultPath(root, "_meta/local.md");
  const hasLocal = existsSync(localFile);
  if (hasLocal) privateSafe(root);
  const local = hasLocal ? readText(localFile) : "";
  const bindings = hasLocal ? readBindings(local) : [];
  const projects = projectNames(root).filter((name) => {
    const file = projectFile(root, name, "PROJECT.md");
    const repository = existsSync(file) && projectRepository(parseFrontmatter(readText(file)).data, name);
    const binding = bindings.find((entry) => entry.project_key === name);
    if (binding && repository !== binding.repository) throw new Error(`${name} PROJECT.md disagrees with private binding`);
    return repository;
  });
  const messages = [];
  const inventory = new Map(projects.map((project)=>{
    const shared=readLaneBriefs(root,project,"now",{includeInvalid:true});
    for (const item of shared) {
      if (item.invalid) messages.push(`${project} invalid or unsafe Now brief: ${path.basename(item.file)}`);
    }
    return [project,shared.filter((item)=>!item.invalid)];
  }));
  const publicNow=[...inventory.values()].flat();
  const unsafeNow=messages.length>0;
  if (!hasLocal && !scoped && !options.online && !publicNow.length && !unsafeNow) {
    return {drift:false,messages:["reconcile skipped: no _meta/local.md"]};
  }
  const matchedCount = publicNow.filter(selected).length;
  const unresolvedSelection = changeId !== undefined && matchedCount !== 1;
  if (unresolvedSelection) messages.push(`Expected one active brief for ${changeId}; matched ${matchedCount}`);
  if (owner !== undefined) messages.push(`Operator ${owner} matched ${matchedCount} active brief(s)${matchedCount === 0 ? " (no matches)" : ""}`);
  if (!projects.length) messages.push("reconcile skipped: no project with repo frontmatter");
  let drift = unresolvedSelection || unsafeNow;
  let pending = unresolvedSelection;
  let online = options.online && projects.length ? "verified" : "incomplete";

  for (const project of projects) {
    const shared = inventory.get(project);
    const active = shared.filter(selected);
    const projectResult = reconcileProject(root, local, project, projects, { ...options, active, shared, scoped, bindings, unresolvedSelection });
    if (projectResult.drift) drift = true;
    if (projectResult.pending) pending = true;
    if (projectResult.online !== "verified") online = "incomplete";
    messages.push(...projectResult.messages);
  }
  return { drift, pending, messages, ...(options.online && { online }), ...(scoped && { changeId, owner, matchedCount }) };
}

function reconcileProject(root, local, project, allRepoProjects, options = {}) {
  const totalProjects = allRepoProjects.length;
  const repo = projectRepository(parseFrontmatter(readText(projectFile(root, project, "PROJECT.md"))).data, project);
  const repoRoot = findLocalBinding(local, "Target Repository", project, totalProjects === 1 ? "$REPO_ROOT" : null, repo);
  const explicitWorktrees = findLocalWorktreeBindings(local, project, totalProjects === 1, allRepoProjects);
  const { active, shared, scoped } = options;
  const messages = [];
  let drift = false;
  let pending = false;
  let head = null;
  let verifiedCheckout = false;
  const host = options.bindings.find((entry) => entry.project_key === project)?.repository_host ?? "github.com";

  const checkout = repoRoot ? boundRepositoryState(repoRoot, repo, host) : "unconfigured in _meta/local.md";
  if (checkout !== "verified") {
    drift = true;
    messages.push(`${project} checkout unavailable (${checkout})`);
  } else {
    verifiedCheckout = true;
    pending = true;
    messages.push(`${project} reciprocal private pointer verification pending`);
    const headResult = git(repoRoot, ["rev-parse", "--verify", "HEAD"], { allowFailure: true });
    if (headResult.status === 0) head = headResult.stdout.trim();
    else messages.push(`${project} checkout has no commits`);
    const status = git(repoRoot, ["--no-optional-locks", "status", "--porcelain", "--untracked-files=all"], { allowFailure: true });
    if (status.status !== 0) {
      drift = true;
      const denied = /permission denied|access is denied|operation not permitted/i.test(status.stderr);
      messages.push(`${project} primary checkout status unavailable${denied ? " (access denied)" : ""}`);
    } else if (status.stdout.trim()) {
      drift = true;
      messages.push(`${project} primary checkout dirty at ${head ?? "unborn HEAD"}`);
    }
  }

  let online = "incomplete";
  if (options.unresolvedSelection) return { drift, pending: true, online, messages };
  if (options.online) {
    try {
      if (!verifiedCheckout) throw new Error("repository identity unverified");
      const github = verifyRemoteClaims(host, repo, shared, options.githubApi);
      github.assertCurrent();
      online = "verified";
      if (github.findings.length) drift = true;
      for (const finding of github.findings) messages.push(`${project} github drift: ${finding}`);
    } catch (error) {
      pending = true;
      messages.push(`${project} github verification pending (${error.message})`);
    }
  }

  const pool = new Map();
  let worktrees = [], common;
  if (verifiedCheckout) {
    try {
      worktrees = discoverWorktrees(repoRoot);
      common = gitAbsolutePath(repoRoot, "--git-common-dir");
      if (!common) throw new Error("Missing Git common directory");
    } catch {
      messages.push(`${project} worktree inventory unavailable`);
      return { drift: true, pending: true, messages };
    }
  }
  const localIds = new Set(active.map(({ data }) => data.change_id));
  const otherIds = new Set(shared.map(({ data }) => data.change_id).filter((id) => !localIds.has(id)));
  const explicitByPath = new Map(explicitWorktrees.map((binding) => [nativePathKey(binding.path), binding]));

  for (const wt of worktrees) {
    const resolved = nativePathKey(wt.path);
    const binding = explicitByPath.get(resolved);
    if (wt.isPrimary && !binding) continue;
    explicitByPath.delete(resolved);
    const changeIds=worktreeChangeIds(wt,binding?.changeId);
    if (changeIds.length>1) {
      drift=true;
      messages.push(`${project} worktree unavailable (conflicting change identity)`);
      continue;
    }
    if (scoped && otherIds.has(changeIds[0])) continue;
    let observation;
    try {
      observation = common && observeRegisteredWorktree(wt, common);
    } catch (error) {
      if (!["EPERM", "EACCES", "WIKI_SYMLINK"].includes(error.code)) throw error;
      drift = true;
      messages.push(`${project} worktree unavailable (${error.code === "WIKI_SYMLINK" ? "unsafe path" : "access denied"})`);
      continue;
    }
    if (!observation) {
      drift = true;
      messages.push(`${project} worktree unavailable (stale linked worktree registration)`);
      continue;
    }
    if (observation.head === null) messages.push(`${project} worktree has no commits (${wt.branch ?? "unborn HEAD"})`);
    pool.set(resolved, {
      ...observation, path: wt.path, resolvedPath: resolved, branch: wt.branch,
      explicit: Boolean(binding), linked: !wt.isPrimary,
      changeIds,
    });
  }
  if ([...explicitByPath.values()].some((binding) => !otherIds.has(binding.changeId))) {
    drift = true;
    messages.push(`${project} worktree unavailable (missing or invalid git worktree)`);
  }

  const candidates = [...pool.values()];
  if (active.length === 0) {
    if (candidates.length > 0) {
      const first = candidates[0];
      drift = true;
      messages.push(`${project} worktree drift: Active Worktree present (${first.flag} ${first.head}) but briefs/now/ is empty`);
    }
  } else {
    const matchedPaths = new Set();
    const briefMatches = new Map();
    for (const item of active) {
      const changeId = item.data.change_id;
      const matches = candidates.filter((wt) => worktreeMatchesBrief(wt, changeId));
      briefMatches.set(changeId, matches);
      for (const wt of matches) matchedPaths.add(wt.resolvedPath);
    }

    const unmatchedBriefs = active.filter((item) => (briefMatches.get(item.data.change_id)?.length ?? 0) === 0);
    const unmatchedExplicit = candidates.filter((wt) => wt.explicit && !wt.changeIds.length && !matchedPaths.has(wt.resolvedPath));
    if (!scoped && unmatchedBriefs.length === 1 && unmatchedExplicit.length === 1) {
      const onlyBrief = unmatchedBriefs[0];
      const onlyWt = unmatchedExplicit[0];
      briefMatches.set(onlyBrief.data.change_id, [onlyWt]);
      matchedPaths.add(onlyWt.resolvedPath);
    }

    for (const item of active) {
      const changeId = item.data.change_id;
      const matches = briefMatches.get(changeId) ?? [];
      const chosen = selectWorktreeForBrief(item.data, matches);
      if (!chosen || chosen.head === null) {
        drift = true;
        messages.push(`${project} worktree drift (${chosen ? "unborn_head" : "missing_worktree"}): ${changeId} has no matching registered worktree with a commit`);
        continue;
      }
      if (item.data.worktree_head && chosen.head !== item.data.worktree_head) {
        const relation = classifyCommitRelation(chosen.path, item.data.worktree_head, chosen.head);
        drift = true;
        messages.push(
          `${project} worktree drift (${relation}): ${changeId} actual ${chosen.flag} ${chosen.head} does not match briefs/now/ worktree_head ${item.data.worktree_head}`,
        );
      }
    }

    for (const orphan of candidates.filter((wt) => wt.linked && !matchedPaths.has(wt.resolvedPath))) {
      const label = orphan.branch || path.basename(orphan.path);
      drift = true;
      messages.push(`${project} worktree drift (orphan_worktree): linked worktree ${label} (${orphan.flag} ${orphan.head}) has no matching brief in briefs/now/`);
    }
  }

  if (!drift) {
    const status = options.online && online !== "verified" ? "local reconcile ok" : "reconcile ok";
    messages.push(`${status} (${project} main ${head ? head.slice(0, 8) : "unborn"}; active ${active.length})`);
  }
  return { drift, pending, messages, online };
}

const gitPathTerminator = process.platform === "win32" ? /\r?\n$/ : /\n$/;

export function gitAbsolutePath(root, option) {
  const result = git(root, ["rev-parse", "--path-format=absolute", option], { allowFailure: true });
  if (result.status !== 0) return null;
  const observed=result.stdout.replace(gitPathTerminator,"");
  assertUnlinkedPath(observed);
  return realpathSync(observed);
}

export function verifyRegisteredWorktree(wt, common) {
  if (wt.prunable) return null;
  try {
    assertUnlinkedPath(wt.path);
    const root = path.resolve(wt.path);
    if (!sameNativePath(realpathSync(root), root) || !sameNativePath(gitAbsolutePath(root, "--show-toplevel"), root) ||
        !sameNativePath(gitAbsolutePath(root, "--git-common-dir"), common)) return null;
    const directory = gitAbsolutePath(root, "--absolute-git-dir");
    if (wt.isPrimary ? !sameNativePath(directory, common) : !directory || !sameNativePath(path.dirname(directory), path.join(common, "worktrees"))) return null;
    if (!wt.isPrimary) {
      const pointer = readText(path.join(directory, "gitdir")).replace(gitPathTerminator, "");
      if (!sameNativePath(path.resolve(directory, pointer), path.join(root, ".git"))) return null;
    }
    const branchResult = git(root, ["symbolic-ref", "--quiet", "HEAD"], { allowFailure: true });
    if (branchResult.status !== 0 && branchResult.status !== 1) return null;
    const branch = branchResult.status === 0 ? branchResult.stdout.trim().replace(/^refs\/heads\//, "") : null;
    if (branch !== wt.branch) return null;
    const headResult = git(root, ["rev-parse", "--verify", "HEAD"], { allowFailure: true });
    const head = headResult.status === 0 ? headResult.stdout.trim() : null;
    if (head !== wt.head || (head === null && !wt.branch)) return null;
    return { head };
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return null;
    throw error;
  }
}

function observeRegisteredWorktree(wt, common) {
  const identity = verifyRegisteredWorktree(wt, common);
  if (!identity) return null;
  const status = git(wt.path, ["--no-optional-locks", "status", "--porcelain", "--untracked-files=all"], { allowFailure: true });
  return status.status === 0 ? { ...identity, flag: status.stdout.trim() ? "dirty" : "clean" } : null;
}

export function discoverWorktrees(repoRoot) {
  const res = git(repoRoot, ["worktree", "list", "--porcelain", "-z"], { allowFailure: true });
  if (res.status !== 0) throw new Error("Worktree inventory unavailable");
  const blocks = res.stdout.split("\0\0").filter(Boolean);
  const entries = [];
  for (const [index, block] of blocks.entries()) {
    const [location, ...fields] = block.split("\0");
    const worktreePath = location.slice("worktree ".length);
    if (!location.startsWith("worktree ") || !path.isAbsolute(worktreePath)) throw new Error("Worktree inventory unavailable");
    if (fields.includes("bare")) continue;
    let head;
    let branch = null;
    let prunable = false;
    for (const field of fields) {
      if (field.startsWith("HEAD ")) {
        const value = field.slice("HEAD ".length);
        if (/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value)) head = /^0+$/.test(value) ? null : value;
      }
      else if (field.startsWith("branch refs/heads/")) branch = field.slice("branch refs/heads/".length);
      else if (field === "prunable" || field.startsWith("prunable ")) prunable = true;
    }
    if (head === undefined) throw new Error("Worktree inventory unavailable");
    entries.push({
      path: worktreePath,
      head,
      branch,
      prunable,
      isPrimary: index === 0,
    });
  }
  if (!entries.length) throw new Error("Worktree inventory unavailable");
  return entries;
}

export function worktreeMatchesBrief(wt, changeId) {
  const identities=wt.changeIds??worktreeChangeIds(wt);
  return identities.length===1&&identities[0]===changeId;
}

function worktreeChangeIds(wt,bindingId) {
  const explicit = [bindingId, ...changeIdTokens(wt.branch)].filter(Boolean);
  const observed = explicit.length ? explicit : changeIdTokens(path.basename(wt.path));
  return [...new Set(observed)];
}

function selectWorktreeForBrief(data, matches) {
  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];
  if (data.worktree_head) {
    const exact = matches.find((wt) => wt.head === data.worktree_head);
    if (exact) return exact;
  }
  const stage = String(data.stage ?? "").toLowerCase();
  const preferClosure = stage.includes("closure") || stage.includes("finish") || stage.includes("archive");
  const preferredPrefix = preferClosure ? "closure/" : "change/";
  return matches.find((wt) => wt.branch?.startsWith(preferredPrefix)) ?? matches[0];
}

export function extractChangeIdToken(text) {
  return changeIdTokens(text)[0]??null;
}

function changeIdTokens(text) {
  return [...String(text??"").matchAll(/\b([a-z][a-z0-9]*(?:-[a-z0-9]+)*-([0-9a-hjkmnp-tv-z]{26}))\b/g)]
    .filter((match)=>ulidPattern.test(match[2])).map((match)=>match[1]);
}

function findLocalWorktreeBindings(local, project, allowUnscopedFallback, allRepoProjects = []) {
  if (/^---\r?\nprojects:(?: |\r?\n)/.test(local)) return [];
  const lines = local.replace(/\r\n/g, "\n").split("\n").filter((line) => line.includes("Active Worktree"));
  const scoped = lines.filter((line) => line.includes(`\`${project}\``));
  let selected = scoped;
  if (selected.length === 0 && allowUnscopedFallback) {
    const otherProjects = allRepoProjects.filter((name) => name !== project);
    selected = lines.filter((line) => !otherProjects.some((other) => line.includes(`\`${other}\``)));
  }
  const bindings = [];
  for (const line of selected) {
    const wtPath = extractPath(line);
    if (!wtPath) continue;
    bindings.push({
      path: wtPath,
      changeId: extractChangeIdToken(line) ?? extractChangeIdToken(path.basename(wtPath)),
    });
  }
  return bindings;
}

export function findLocalBinding(local, label, project, fallbackMarker, expectedRepository) {
  if (local.replace(/\r\n/g, "\n").match(/^---\nprojects:(?: |\n)/)) {
    if (label !== "Target Repository") return null;
    const binding = readBindings(local).find((entry) => entry.project_key === project);
    return binding && expectedRepository && binding.repository === expectedRepository ? binding.repository_root : null;
  }
  const lines = local.replace(/\r\n/g, "\n").split("\n").filter((line) => line.includes(label));
  const projectLine = lines.find((line) => line.includes(`\`${project}\``));
  if (projectLine) return extractPath(projectLine);
  if (fallbackMarker === null) return null;
  const fallbackLine = fallbackMarker ? lines.find((line) => line.includes(`\`${fallbackMarker}\``)) : lines[0];
  return fallbackLine ? extractPath(fallbackLine) : null;
}

export function extractPath(line, homedir = os.homedir()) {
  const match =
    line.match(/:\*\*\s+`([^`]+)`/) ??
    line.match(/`((?:\/|~[/\\]|[A-Za-z]:[/\\]|\\\\[^\\/`]+\\[^\\/`]+)[^`]*)`/);
  if (!match) return null;
  const raw = match[1];
  if (raw.startsWith("~/") || raw.startsWith("~\\")) {
    return path.join(homedir, raw.slice(2));
  }
  return raw;
}

function classifyCommitRelation(cwd, expectedHead, actualHead) {
  if (!expectedHead || !/^[0-9a-f]{7,40}$/i.test(String(expectedHead))) return "not_ancestor";
  const expected = String(expectedHead);
  const aheadCheck = git(cwd, ["merge-base", "--is-ancestor", expected, actualHead], { allowFailure: true });
  if (aheadCheck.status === 0) {
    const count = git(cwd, ["rev-list", "--count", `${expected}..${actualHead}`], { allowFailure: true }).stdout.trim();
    return `ahead ${count || "?"}`;
  }
  const behindCheck = git(cwd, ["merge-base", "--is-ancestor", actualHead, expected], { allowFailure: true });
  if (behindCheck.status === 0) {
    const count = git(cwd, ["rev-list", "--count", `${actualHead}..${expected}`], { allowFailure: true }).stdout.trim();
    return `behind ${count || "?"}`;
  }
  return "not_ancestor";
}

function briefTemplate(project, changeId, slug, title, lane) {
  return [
    "---",
    `title: Change Brief — ${title}`,
    "type: brief",
    `project: ${project}`,
    `slug: ${slug}`,
    `change_id: ${changeId}`,
    "github_issue: null",
    `lane: ${lane}`,
    "status: brief",
    `updated: ${todayUtc()}`,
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

function activeBriefPath(root, project, lane, changeId) {
  return safeVaultPath(root, `projects/${project}/briefs/${lane}/${changeId}.md`);
}

function shippedBriefPath(root, project, yearMonth, changeId) {
  return safeVaultPath(root, `projects/${project}/briefs/shipped/${yearMonth}/${changeId}.md`);
}

export function locateActiveBrief(root, project, changeId) {
  const matches = lanes
    .map((lane) => activeBriefPath(root, project, lane, changeId))
    .filter((file) => existsSync(file));
  if (matches.length === 0) {
    throw new Error(`Missing active brief ${changeId}.\nHint: run "node scripts/wiki.mjs view --project ${project}" to list active briefs.`);
  }
  if (matches.length > 1) throw new Error(`Duplicate active brief ${changeId}`);
  return matches[0];
}

export function projectFile(root, project, name) {
  return safeVaultPath(root, `projects/${project}/${name}`);
}

export function requireProject(root, project, command) {
  const available = projectNames(root);
  if (!project || !available.includes(project)) {
    const list = available.length > 0 ? available.join(", ") : "(none)";
    throw new Error(
      `Unknown project ${project ?? "(missing)"}.\nHint: available projects: ${list}. Run "node scripts/wiki.mjs ${command} --help" for usage.`,
    );
  }
  return project;
}

function requireLane(lane, command) {
  if (!lanes.includes(lane)) {
    throw new Error(`lane must be now, next, later, or parked.\nHint: run "node scripts/wiki.mjs ${command} --help" for usage.`);
  }
  return lane;
}

function requireChangeId(changeId, command) {
  if (!changeId || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*-[0-7][0-9a-hjkmnp-tv-z]{25}$/.test(changeId)) {
    throw new Error(`Invalid --change-id.\nHint: run "node scripts/wiki.mjs ${command} --help" for usage.`);
  }
  return changeId;
}

function requireSingleLine(value, label, command) {
  if (!value || /[\]|\n\r]/.test(value)) {
    throw new Error(`${label} must be a single line without ] or |.\nHint: run "node scripts/wiki.mjs ${command} --help" for usage.`);
  }
  return value;
}

function requireDate(value) {
  if (!validCalendarDate(value)) throw new Error("date must be a valid YYYY-MM-DD");
  return value;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
