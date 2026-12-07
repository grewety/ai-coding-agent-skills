#!/usr/bin/env node
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  atomicWrite,
  discoverWorktrees,
  gitAbsolutePath,
  observeRegisteredWorktree,
  verifyRegisteredWorktree,
  assertFileSnapshot,
  fileSnapshot,
  generateChangeId,
  git,
  lanes,
  monthUtc,
  moveFile,
  nativePathKey,
  parseFrontmatter,
  projectRepository,
  projectNames,
  readText,
  safeVaultPath,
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
import { doctor } from "./wiki-check.mjs";
import { checkLaneCustody, claimProjectConfigured, claimProjection, requireIntakeOwner, runClaim } from "./wiki-claims.mjs";
export { doctor } from "./wiki-check.mjs";
import { overlapCheck, renderOverlapCheck, verifyRemoteClaims } from "./wiki-overlap.mjs";
import { planWave, renderRecap, renderView, renderWavePlan, waveHandover, watchClaim } from "./wiki-wave.mjs";
export { DEFAULT_RECAP_MAX_CHARS, renderRecap } from "./wiki-wave.mjs";
import { auditWave, writeWaveRecap } from "./wiki-wave-recap.mjs";
export { discoverWorktrees, gitAbsolutePath, verifyRegisteredWorktree } from "./lib.mjs";
export { overlapCheck, pathsOverlap } from "./wiki-overlap.mjs";
import { addProject, boundRepositoryState, initVault, privateSafe, readBindings, upgradeVault } from "./scaffold.mjs";

const help = `Usage:
  node scripts/wiki.mjs <command> [options]

Commands:
  init        Preview or initialize a selected Git vault
  project-add Preview or register a project without modifying its repository
  upgrade     Preview runtime and baseline changes, or record verified provenance
  brief-new   Mint a new brief with a pre-allocated <slug>-<ulid> ID
  brief-claim Verify or update protected brief custody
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
  node scripts/wiki.mjs brief-new --project <name> --slug <slug> --title <title> --lane <later|parked> [--owner <handle>] [--root <dir>]

Description:
  Mint a new brief with an invariant <slug>-<ulid> filename in briefs/<lane>/.

Example:
  node scripts/wiki.mjs brief-new --project wiki --slug cache-tuning --title "Cache tuning" --lane later`,

  "brief-claim": `Usage:
  node scripts/wiki.mjs brief-claim <acquire|renew|steal|revoke|release|gc|verify|inspect|settle|card|owner|watch>
    --project <name> --change-id <id> [--owner <handle>] [--state <lease-class>] [--ttl <90m|6h>]
    [--operation <action>] [--new-owner <handle>] [--card <file> --confirm] [--clock-override] [--root <dir>]
  node scripts/wiki.mjs brief-claim card --project <name> --operation roster --owners <handles> [--owner <handle>]
  node scripts/wiki.mjs brief-claim roster --project <name> --owners <handles> --card <file> --confirm [--owner <handle>]
  node scripts/wiki.mjs brief-claim verify --project <name> --operation roster --card <file> --confirm [--owner <handle>]

Claims use the protected canonical ledger. inspect reads holder status and refreshes
private evidence. settle uses a fresh observation to resolve an uncertain append or
retire a superseded local checkpoint. Neither appends to the ledger.
watch runs timer-driven renewals. card prints JSON for operator review before a
confirmed ownership or roster edit, takeover or revocation. Include the confirming
operator in the first roster and use the exact same card to apply and verify it.
Exit 1 with already-published marks a lifecycle refusal. Custody codes are claimed (2),
foreign-claim (3), owner-mismatch (4), pending-unverifiable (5), dependency-blocked (6),
ttl-invalid (7), cas-conflict (8), claim-lost (9) and needs-operator-card (10).`,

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
  node scripts/wiki.mjs recap [--project <name>] [--max-chars <n>] [--online] [--root <dir>]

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
  node scripts/wiki.mjs wave-plan [--project <name>] [--max-drivers <n>] [--readiness-lint] [--online] [--json] [--emit-prompt | --emit-handover] [--root <dir>]

Plan from open next briefs. The default driver limit is 3. Use --emit-prompt
for an advisory Decision Card, or combine it with --json to include the card
in the JSON result. Use --emit-handover for compact advisory JSON. Provide
--project, --evidence-root and --wave-record to include audited friction hints.
Online planning refreshes private evidence. Planning performs no authoritative writes or launches.`,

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
        "new-owner": { type: "string" },
        owners: { type: "string" },
        "clock-override": { type: "boolean" },
        card: { type: "string" },
        operation: { type: "string" },
        state: { type: "string" },
        ttl: { type: "string" },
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
    if (values.owner !== undefined && !["brief-new", "brief-claim", "brief-move", "brief-ship", "reconcile", "overlap-check", "wave-plan"].includes(command)) {
      throw new Error("--owner requires a brief custody or planning command");
    }
    if (command !== "brief-claim" && ["card", "new-owner", "owners", "operation", "state", "ttl"].some((key) => values[key] !== undefined)) {
      throw new Error("Claim transition options require brief-claim");
    }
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
    if (command === "brief-claim") {
      if (positionals.length !== 2) throw new Error("Select one brief-claim action");
      const options = { ...values, action: positionals[1] };
      if (options.action === "watch") {
        watchClaim(root, options, { onEvent: (event) => console.log(JSON.stringify(event)) }).catch((error) => {
          console.error(error.message);
          process.exitCode = error.exitCode ?? 1;
        });
      } else {
        console.log(JSON.stringify(runClaim(root, options), null, 2));
      }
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
      console.log(renderRecap(root, { ...values, maxChars: values["max-chars"] }));
      return;
    }
    if (command === "reconcile") {
      const result = reconcile(root, { ...values, changeId: values["change-id"] });
      if (values.json) console.log(JSON.stringify(result, null, 2));
      else for (const message of result.messages) console.log(message);
      if (result.drift || (values.online && result.online !== "verified")) process.exitCode = 1;
      return;
    }
    if (command === "wave-plan") {
      if (positionals.length !== 1) throw new Error("wave-plan takes no positional arguments. Use --help for usage.");
      const supported = new Set(["project", "root", "max-drivers", "json", "emit-prompt", "emit-handover", "wave-record", "evidence-root", "readiness-lint", "online", "owner", "clock-override"]);
      if (optionNames.some((name) => !supported.has(name))) {
        throw new Error("Unsupported wave-plan option. Use --help for usage.");
      }
      const result = planWave(root, { ...values, maxDrivers: values["max-drivers"], readinessLint: values["readiness-lint"] });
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
      const result = overlapCheck(root, { ...values, changeIds });
      if (values.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(renderOverlapCheck(result));
      }
      if (!result.ok) process.exitCode = 1;
      return;
    }
    if (command === "doctor") {
      const result = doctor(root, { ...values, readinessLint: values["readiness-lint"] });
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
    process.exitCode = error.exitCode ?? 1;
  }
}

function briefNew(root, values) {
  const project = requireProject(root, values.project, "brief-new");
  const lane = requireLane(values.lane, "brief-new");
  if (!["later", "parked"].includes(lane)) throw new Error("New briefs must enter Later or Parked");
  const owner = requireIntakeOwner(root, project, values.owner);
  const title = requireSingleLine(values.title, "Title", "brief-new");
  if (!values.slug) {
    throw new Error('Missing --slug.\nHint: run "node scripts/wiki.mjs brief-new --help" for an example.');
  }
  const changeId = generateChangeId(values.slug);
  const destination = activeBriefPath(root, project, lane, changeId);
  if (existsSync(destination)) throw new Error(`Brief already exists: ${changeId}`);
  atomicWrite(destination, briefTemplate(project, changeId, values.slug, title, lane, owner), { createOnly: true });
  return changeId;
}

export function briefMove(root, values, { dryRun = false, fixture } = {}) {
  const project = requireProject(root, values.project, "brief-move");
  const lane = requireLane(values.lane, "brief-move");
  const changeId = requireChangeId(values["change-id"], "brief-move");
  const source = locateActiveBrief(root, project, changeId);
  const checkRevision = () => verifyLaneRevision(root, values);
  const original = fileSnapshot(source);
  const checkLocal = () => { checkRevision(); verifyExpectedSha(root, source, original.digest, values["expected-sha"]); };
  const destination = activeBriefPath(root, project, lane, changeId);
  const relFrom = path.relative(root, source);
  const relTo = path.relative(root, destination);
  checkLaneCustody(root, values, parseFrontmatter(original.bytes.toString("utf8")).data.owner, { dryRun, checkLocal, fixture });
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

export function briefShip(root, values, { dryRun = false, fixture } = {}) {
  const project = requireProject(root, values.project, "brief-ship");
  const changeId = requireChangeId(values["change-id"], "brief-ship");
  const summary = requireSingleLine(values.summary, "Summary", "brief-ship");
  if (!values.commit) {
    throw new Error('brief-ship requires --commit <sha>.\nHint: run "node scripts/wiki.mjs brief-ship --help" for an example.');
  }
  const date = requireDate(values.date ?? todayUtc());
  const source = locateActiveBrief(root, project, changeId);
  const checkRevision = () => verifyLaneRevision(root, values);
  const original = fileSnapshot(source);
  const originalText = original.bytes.toString("utf8");
  const checkLocal = () => { checkRevision(); verifyExpectedSha(root, source, original.digest, values["expected-sha"]); };
  const identity = parseFrontmatter(originalText).data;
  if (identity.change_id !== changeId || identity.project !== project) throw new Error("Brief identity does not match selected project and change");
  const destination = shippedBriefPath(root, project, monthUtc(date), changeId);
  const relFrom = path.relative(root, source);
  const relTo = path.relative(root, destination);
  if (existsSync(destination)) {
    throw new Error(`Destination already exists: ${relTo}`);
  }
  if (!/^(?:[a-f0-9]{7,40}|[a-f0-9]{64})$/i.test(values.commit) ||
      !/^(?:none|[a-f0-9]{64})$/i.test(values.receipt ?? "none")) throw new Error("Invalid shipment commit or receipt");
  const custody = checkLaneCustody(root, values, identity.owner, { dryRun, ship: true, checkLocal, fixture });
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
  try {
    updateAndMove(root, source, destination, original, text, checkRevision);
  } catch (error) {
    throw new Error(`Shipment interrupted after retaining publication-pending custody at ${custody.head}. Reconcile before resuming the shipment.`, { cause: error });
  }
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
  const claims = Object.create(null);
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
    if (claimProjectConfigured(root, project)) {
      const readIds = new Set(active.map(({ data }) => data.change_id));
      if (options.online && !scoped) {
        for (const { data } of readLaneBriefs(root, project, "next")) readIds.add(data.change_id);
      }
      const observed = claimProjection(root, project, [...readIds], options);
      Object.assign(claims, observed);
      for (const [id, observation] of Object.entries(observed)) {
        messages.push(`${project} claim ${id}: ${observation.result}`);
        for (const item of observation.dependencies?.observations ?? []) {
          messages.push(`${project} prerequisite ${item.changeId}: ${item.observation}`);
        }
        if (observation.result === "claim-lost") drift = true;
        if (observation.result === "pending-unverifiable") {
          pending = true;
          online = "incomplete";
        }
      }
    }
  }
  return { drift, pending, messages, ...(Object.keys(claims).length && { claims }),
    ...(options.online && { online }), ...(scoped && { changeId, owner, matchedCount }) };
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

export function findLocalWorktreeBindings(local, project, allowUnscopedFallback, allRepoProjects = []) {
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

function briefTemplate(project, changeId, slug, title, lane, owner) {
  return [
    "---",
    `title: Change Brief — ${title}`,
    "type: brief",
    `project: ${project}`,
    `slug: ${slug}`,
    `change_id: ${changeId}`,
    "github_issue: null",
    `lane: ${lane}`,
    `owner: ${owner}`,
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
