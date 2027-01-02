#!/usr/bin/env node
import { runRetroNote } from "./session-rotation-adapters.mjs";
export { appendRetroNotes } from "./session-rotation-adapters.mjs";
import { inspectPlanning } from "./wiki-briefs.mjs";
import { recordBriefReview } from "./wiki-review-gates.mjs";
import { existsSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  discoverWorktrees,
  gitAbsolutePath,
  observeRegisteredWorktree,
  verifyRegisteredWorktree,
  git,
  mergeTarget, validateContribution,
  nativePathKey,
  parseFrontmatter,
  projectRepository,
  projectNames,
  readText,
  safeVaultPath,
  vaultRoot,
  wikiSubcommands,
  withLock,
} from "./lib.mjs";
import { runContext } from "./wiki-context.mjs";
import { runPitfalls } from "./wiki-pitfalls.mjs";
import { runFleet } from "./wiki-fleet-status.mjs";
import { runSkillDoctor } from "./wiki-skill-doctor.mjs";
import { doctor as localDoctor, renderDoctor } from "./wiki-check.mjs";
import { renderGrooming, reviewHash, revisit, wavePromotions, resolveReviewBrief, runGrooming } from "./wiki-brief-grooming.mjs";
import { withBriefLock } from "./wiki-vault-lock.mjs";
import { busCommand } from "./wiki-bus.mjs";
import { logNew, runBriefTransition } from "./wiki-transition.mjs";
import { mainHealthChecks as localHealthChecks, canonicalCheckoutRoot, checkoutInventory, primaryCheckoutProblems, readRuntime, storeRuntime } from "./wiki-runtime.mjs";
import { claimProjectConfigured, claimProjection, runClaim } from "./wiki-claims.mjs";
function inspectContribution(repo, number) {
  const [owner, name] = repo.split("/");
  const query = `query($owner:String!, $name:String!, $number:Int!) {
    repository(owner:$owner, name:$name) {
      pullRequest(number:$number) {
        url state isDraft headRefOid headRepository { name } headRepositoryOwner { login }
        baseRefName reviewDecision
        commits(last:1) { nodes { commit { oid statusCheckRollup { contexts(first:100) {
          pageInfo { hasNextPage }
          nodes {
            ... on CheckRun { isRequired(pullRequestNumber:$number) status conclusion }
            ... on StatusContext { isRequired(pullRequestNumber:$number) state }
          }
        } } } } }
      }
    }
  }`;
  const result = spawnSync("gh", ["api", "graphql", "--hostname", "github.com", "-f", "query=" + query,
    "-f", "owner=" + owner, "-f", "name=" + name, "-F", "number=" + number], {
    encoding: "utf8", timeout: 30000, maxBuffer: 2 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) throw new Error("PR observation unavailable");
  const response = JSON.parse(result.stdout);
  const pr = response.data.repository.pullRequest;
  if (response.errors?.length) throw new Error("Incomplete PR observation");
  if (pr.state !== "OPEN") return pr;
  const commit = pr.commits.nodes[0].commit;
  const contexts = commit.statusCheckRollup?.contexts;
  if (commit.oid !== pr.headRefOid || (commit.statusCheckRollup !== null && contexts?.pageInfo?.hasNextPage !== false)) {
    throw new Error("Incomplete check inventory");
  }
  const checks = [];
  for (const check of contexts?.nodes ?? []) {
    if (typeof check.isRequired !== "boolean") throw new Error("Unknown required status");
    if (check.isRequired) checks.push(check.state ?? check.conclusion ?? check.status);
  }
  return { ...pr, checks };
}

function submissionCheck(data, target, fork, branch, observe) {
  validateContribution(data, "contributed", target);
  const pr = observe(target.repo, data.upstream_pr.split("/").at(-1));
  if (pr.url?.toLowerCase() !== data.upstream_pr.toLowerCase() || pr.baseRefName !== branch ||
      pr.headRefOid !== data.contributed_commit.toLowerCase() ||
      (pr.headRepositoryOwner?.login + "/" + pr.headRepository?.name).toLowerCase() !== fork.toLowerCase()) {
    return { status: "fail", message: "upstream PR head or target drift" };
  }
  if (["CLOSED", "MERGED"].includes(pr.state)) return { status: "ok", message: pr.state };
  if (pr.state !== "OPEN" || pr.isDraft !== false || !Array.isArray(pr.checks)) throw new Error("Incomplete PR");
  const failed = pr.checks.some(state => ["FAILURE", "ERROR", "CANCELLED", "TIMED_OUT", "STARTUP_FAILURE", "STALE"].includes(state));
  if (!failed && pr.checks.some(state => !["ACTION_REQUIRED", "EXPECTED", "IN_PROGRESS", "PENDING", "QUEUED",
    "REQUESTED", "WAITING", "SUCCESS", "NEUTRAL", "SKIPPED"].includes(state))) throw new Error("Unknown check status");
  const changes = pr.reviewDecision === "CHANGES_REQUESTED";
  const reason = [changes && "CHANGES_REQUESTED", failed && "failed required check"].filter(Boolean).join(", ");
  return reason ? { status: "fail", message: reason + " (resume-required: contributed -> now)" } :
    { status: "ok", message: "OPEN" };
}

export function mainHealthChecks(root, bindings, options) {
  if (!options.online) return [];
  const targets = new Map();
  const checks = [];
  const api = options.mainCiApi ?? options.githubApi ?? requestGitHub;
  for (const project of projectNames(root)) {
    const file = projectFile(root, project, "PROJECT.md");
    if (!existsSync(file)) continue;
    const profile = parseFrontmatter(readText(file)).data;
    const target = mergeTarget(profile);
    if (!target) continue;
    const fork = projectRepository(profile, project);
    const binding = bindings.find(item => item.project_key === project);
    if (binding && (binding.repository !== fork || (binding.repository_host ?? "github.com") !== "github.com")) {
      checks.push({ name: project, status: "fail", message: "External project binding mismatch" });
      continue;
    }
    const route = { ...target, fork };
    targets.set("github.com/" + fork.toLowerCase(), route);
    try {
      if (!route.branch) {
        const info = api("github.com", "repos/" + target.repo);
        if (info.full_name?.toLowerCase() !== target.repo.toLowerCase() || !info.default_branch) throw new Error();
        route.branch = mergeTarget({ ...profile, upstream_branch: info.default_branch }).branch;
      }
    } catch {
      checks.push({ name: project, status: "warn", message: "Upstream default branch unverified" });
      continue;
    }
    for (const { data } of readLaneBriefs(root, project, "contributed")) {
      if (options.changeId && data.change_id !== options.changeId) continue;
      if (options.owner && options.owner.toLowerCase() !== data.owner?.toLowerCase()) continue;
      const name = project + " " + data.change_id;
      try {
        checks.push({ name, ...submissionCheck(data, target, fork, route.branch, options.observePr ?? inspectContribution) });
      } catch {
        checks.push({ name, status: "warn", message: "Upstream PR verification pending" });
      }
    }
  }
  if (!targets.size || (options.githubApi && !options.mainCiApi && !options.checkMainCi)) {
    return checks.concat(localHealthChecks(root, bindings, options));
  }
  // The installed runtime inventories the wiki and bound origins. Route only the
  // external projects through their upstream target, preserving all other checks.
  const routes = new Map();
  const mainCiApi = (host, endpoint) => {
    const match = /^repos\/([^/]+\/[^/]+)\/actions\/runs\?(.*)$/.exec(endpoint);
    const target = match && targets.get(host + "/" + match[1].toLowerCase());
    if (!target) return api(host, endpoint);
    if (!target.branch) throw new Error("Unverified branch");
    routes.set(host + "/" + target.fork + " ", { label: host + "/" + target.repo + " ", branch: target.branch });
    const query = new URLSearchParams(match[2]);
    query.set("branch", target.branch);
    return api(host, "repos/" + target.repo + "/actions/runs?" + query);
  };
  for (const check of localHealthChecks(root, bindings, { ...options, mainCiApi })) {
    for (const [prefix, route] of routes) {
      if (!check.message.startsWith(prefix)) continue;
      check.message = route.label + check.message.slice(prefix.length).replace(/\bmain\b/, route.branch);
      break;
    }
    checks.push(check);
  }
  return checks;
}

export function doctor(root, options = {}) {
  const report = localDoctor(root, options);
  if (options.online && !report.invalidProject) {
    const local = localWikiBindings(root);
    report.checks.push(...mainHealthChecks(root, local ? readBindings(local) : [], options));
    report.ok &&= report.checks.every((check) => check.status !== "fail");
  }
  return report;
}
import { overlapCheck, renderOverlapCheck, verifyProjectClaims, requestGitHub } from "./wiki-overlap.mjs";
import { planWave, renderRecap, renderView, renderWavePlan, runWaveCommand, watchClaim } from "./wiki-wave.mjs";
export { withVaultLock, requireClean } from "./wiki-vault-lock.mjs";
export { auditWave, RETROSPECTIVE_KEYS } from "./wiki-wave-recap.mjs";
export { DEFAULT_RECAP_MAX_CHARS, renderRecap } from "./wiki-wave.mjs";
import { auditWave, renderWaveRecap, portfolioDigest, renderPortfolioDigest, runWaveRecap, scaffoldRecord } from "./wiki-wave-recap.mjs";
import { heartbeat, observationArgs, validateObservationArgs } from "./wiki-heartbeat.mjs";
import { runIssueIntake } from "./wiki-issue-intake.mjs";
export { discoverWorktrees, gitAbsolutePath, verifyRegisteredWorktree } from "./lib.mjs";
export { overlapCheck, pathsOverlap } from "./wiki-overlap.mjs";
import { diagnoseBindings, inspectRelationshipHealth, resolveStore } from "./scaffold-paths.mjs";
import { runLocalConfig, wikiRecords } from "./local-config.mjs";
import { acquireScaffoldLock, adoptVault, addProject, boundRepositoryState, initVault, privateSafe, readBindings, upgradeVault } from "./scaffold.mjs";

import {
  briefMove, briefNew, briefShip, findLocalBinding, findLocalWorktreeBindings, locateActiveBrief, projectFile, readLaneBriefs,
  requireChangeId, requireProject,
  selectWorktreeForBrief, worktreeChangeIds, worktreeMatchesBrief,
} from "./wiki-briefs.mjs";
export { extractPath, findLocalBinding, findLocalWorktreeBindings, worktreeMatchesBrief } from "./wiki-briefs.mjs";
import { handleCommandHelp, parseWikiArgs, subcommandHelp, waveOptionError } from "./wiki-help.mjs";
import { envProbe, initOverview, renderOverview, supervisorReadiness } from "./wiki-env-probe.mjs";
import { portfolioArgs, portfolioCommands, portfolioPlanOptions, renderPortfolioStatus, runPortfolioCommand } from "./wiki-portfolio.mjs";

export { briefMove, briefNew, briefShip, extractChangeIdToken, locateActiveBrief, projectFile, readLaneBriefs, readShippedBriefs, requireProject } from "./wiki-briefs.mjs";

function checkClaimReadiness(root, project, probe) {
  const local = localWikiBindings(root);
  const binding = local && readBindings(local).find(entry => entry.project_key === project);
  if (!binding) return;
  requireProject(root, project, "brief-claim");
  const profile = parseFrontmatter(readText(projectFile(root, project, "PROJECT.md"))).data;
  const { repository, repository_root: bound, repository_host: host } = binding;
  if (projectRepository(profile, project) !== repository || boundRepositoryState(bound, repository, host) !== "verified") {
    throw new Error("Cannot verify the bound product checkout for this claim");
  }
  const store = resolveStore(root, profile, binding, probe.listStores);
  const readiness = supervisorReadiness(bound, probe, store.openspecStoreRoot);
  if (readiness.status === "fail") throw new Error(readiness.message);
}

export function runWikiCli(argv, { claimProvider, probe = {} } = {}) {
  if (argv[0] === "context") return runContext(argv.slice(1), { localWikiNote, reconcileProject }, subcommandHelp.context);
  if (argv[0] === "pitfalls") return runPitfalls(argv.slice(1), subcommandHelp.pitfalls);
  if (argv[0] === "local-config") return runLocalConfig(argv.slice(1), acquireScaffoldLock, subcommandHelp["local-config"]);
  if (argv[0] === "train-pause" || argv[0] === "train-resume") {
    return import("./wiki-train-control.mjs").then(({ runTrainControl }) => runTrainControl(argv)).catch(() => {
      console.error("Train control failed.");
      process.exitCode = 1;
    });
  }
  if (argv[0] === "fleet-status") return runFleet(argv.slice(1));
  if (argv[0] === "skill-doctor") return runSkillDoctor(argv.slice(1), subcommandHelp["skill-doctor"]);
  if (["inbox-submit", "inbox-drain", "broadcast-release"].includes(argv[0]) && !argv.includes("--help")) {
    try { console.log(JSON.stringify(busCommand(argv))); }
    catch (error) { console.error(error.message); process.exitCode = 1; }
    return;
  }
  let parsed;
  try {
    parsed = parseWikiArgs(argv, portfolioArgs, observationArgs);
  } catch (error) {
    console.error(`${error.message}\nHint: run "node scripts/wiki.mjs --help" for usage.`);
    process.exitCode = 1;
    return;
  }

  const { positionals, values, tokens } = parsed;
  const command = positionals[0];
  if (command === "context" || command === "pitfalls") {
    console.error(subcommandHelp[command]);
    process.exitCode = 1;
    return;
  }
  const optionNames = tokens.filter(({ kind }) => kind === "option").map(({ name }) => name);
  const optionError = waveOptionError(command, values, optionNames);
  if (optionError) {
    console.error(optionError);
    process.exitCode = 1;
    return;
  }

  if (handleCommandHelp(positionals, values.help, [...wikiSubcommands, "adopt"])) return;

  const usesOption = (names) => names.some((name) => optionNames.includes(name));
  const supplied = (names) => names.some((name) => values[name] !== undefined);
  const recordsRoot = () => values["records-root"] ?? process.env.RECORDS_ROOT;
  const print = (result, render) => console.log(values.json || !render ? JSON.stringify(result, null, 2) : render(result));
  const requireCommand = (selected, commands, message) => {
    if (selected && !commands.includes(command)) throw new Error(message);
  };

  try {
    if (command === "retro-note") return print(runRetroNote(values, optionNames, positionals, recordsRoot()));
    if (command === "brief-review-record") {
      const root = path.resolve(values.root ?? vaultRoot());
      return print(recordBriefReview(root, parsed, optionNames, resolveReviewBrief, withBriefLock));
    }
    if (values["scaffold-record"]) {
      if (positionals.length !== 1) throw new Error("Unexpected --scaffold-record arguments");
      return print(scaffoldRecord(values.project));
    }
    const selectedRoot = path.resolve(values.root ?? vaultRoot());
    if (command === "brief-review-hash") {
      const result = reviewHash(selectedRoot, values, optionNames, positionals, subcommandHelp[command]);
      return print(result, record => record.brief_review_sha256);
    }
    const grooming = runGrooming(selectedRoot, parsed, optionNames);
    if (grooming) return print(grooming, renderGrooming);
    if (command === "issue-intake") return runIssueIntake(selectedRoot, parsed, optionNames);
    if (supplied(["manual", "pr", "include-prs", "comment", "prune-evidence"])) throw new Error("Expected issue-intake");
    requireCommand(supplied(["source-origin", "source-ref", "evidence-file", "evidence-sha256"]), ["brief-new"], "Expected brief-new");
    if (command === "heartbeat" || command === "portfolio-digest") {
      validateObservationArgs(command, optionNames, positionals);
      const result = command === "heartbeat" ? heartbeat(selectedRoot, values) : portfolioDigest(selectedRoot, values);
      return print(result, command === "portfolio-digest" && ((digest) =>
        [renderPortfolioDigest(digest).trimEnd(), digest.next_action].filter(Boolean).join("\n\n")));
    }
    if (optionNames.some((name) => name === "input" || (name !== "online" && !(command === "wave-plan" && name === "pause-file") && Object.hasOwn(observationArgs, name)))) {
      throw new Error("Observation options require their respective command.");
    }
    if (portfolioCommands.includes(command)) {
      const result = runPortfolioCommand(selectedRoot, command, values, optionNames, positionals);
      print(result, renderPortfolioStatus);
      if (result.projects?.some(({ error }) => error)) process.exitCode = 1;
      return;
    }
    if (optionNames.some((name) => Object.hasOwn(portfolioArgs, name)) && command !== "wave-plan") {
      throw new Error("Portfolio options require a portfolio command.");
    }
    if (command === "wave-plan" && values.portfolio) {
      if (!values["all-projects"] || positionals.length !== 1 ||
          optionNames.some((name) => !portfolioPlanOptions.includes(name))) throw new Error(subcommandHelp[command]);
      const vault = canonicalCheckoutRoot(selectedRoot);
      const result = planWave(vault, { portfolio: true, inspection: wavePromotions(vault, undefined, true), maxDrivers: values["max-drivers"],
        recordsRoot: recordsRoot(), now: values.now });
      return print(result, renderWavePlan);
    }
    requireCommand(supplied(["merge-authority", "upstream-repository", "upstream-branch"]), ["project-add"], "Topology requires project-add");
    const submission = supplied(["upstream-pr", "contributed-date", "contributed-commit"]);
    if (submission && values.lane !== "contributed") throw new Error("Contribution evidence requires --lane contributed");
    requireCommand(submission, ["brief-new", "brief-move"], "Expected brief-new or brief-move");
    const storeFlags = ["openspec-store", "openspec-store-root"];
    requireCommand(supplied(storeFlags), ["project-add", "env-probe"], "Store options require project-add or env-probe");
    const storeOptions = { openspecStore: values["openspec-store"], openspecStoreRoot: values["openspec-store-root"] };
    if (command === "env-probe") {
      if (positionals.length !== 1 || optionNames.some((name) => !["root", "json", "report", "project", "online", ...storeFlags].includes(name)) ||
          (values.json && values.report)) throw new Error(subcommandHelp[command]);
      return print(envProbe(selectedRoot, { ...storeOptions, project: values.project, online: values.online }), renderOverview);
    }
    if (values.report) throw new Error("--report requires env-probe");
    const root = ["doctor", "reconcile", "wave-plan"].includes(command) ? canonicalCheckoutRoot(selectedRoot) : selectedRoot;
    requireCommand(supplied(["records-root"]), ["project-add", "runtime-state", "view", "reconcile", "brief-new", "brief-ship", "wave-recap"],
      "--records-root requires a command that reads records");
    requireCommand(values.commit || supplied(["message"]), ["brief-new", "brief-move", "brief-ship", "log-new"],
      "--commit and --message require a durable brief or log transition");
    if (values.message !== undefined && !values.commit) throw new Error("--message requires --commit");
    if (values.commit && values["dry-run"]) throw new Error("Select one of --commit and --dry-run");
    requireCommand(supplied(["shipped-commit"]), ["brief-ship"], "--shipped-commit requires brief-ship");
    values.commitTransition = values.commit;
    values.commit = values["shipped-commit"];
    requireCommand(supplied(["expected-head", "upstream-ref", "expected-upstream"]), ["brief-move", "brief-ship"],
      "Wiki revision checks require brief-move or brief-ship");
    requireCommand(supplied(["owner"]), ["brief-new", "brief-claim", "brief-move", "brief-ship", "reconcile", "overlap-check", "wave-plan"],
      "--owner requires a brief custody or planning command");
    requireCommand(supplied(["card", "new-owner", "owners", "operation", "state", "ttl"]), ["brief-claim"],
      "Claim transition options require brief-claim");
    requireCommand(values["readiness-lint"], ["doctor", "wave-plan"], "--readiness-lint requires doctor or wave-plan");
    requireCommand(usesOption(["establish-baseline", "confirm-establishment", "replace-runtime"]), ["upgrade"],
      "Baseline confirmation options require upgrade");
    requireCommand(values["acknowledge-customizations"], ["upgrade", "adopt"], "Expected upgrade or adopt");
    requireCommand(usesOption(["preview-id"]), ["init", "upgrade", "adopt"], "--preview-id requires init, adopt or upgrade");
    if (["init", "project-add", "upgrade", "adopt"].includes(command)) {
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
      const lifecycle = command === "adopt" ? adoptVault : upgradeVault;
      const result = command === "init" ? initVault(root, { ...options, previewId }) :
        command === "project-add" ? addProject(root, {
          recordsRoot: values["records-root"],
          ...options, ...storeOptions, project: values.project, repository: values.repository,
          mergeAuthority: values["merge-authority"], upstreamRepository: values["upstream-repository"],
          upstreamBranch: values["upstream-branch"],
          repositoryRoot: values["repository-root"], repositoryHost: values["repository-host"],
        }) : lifecycle(root, {
          ...options, establish, reportConflicts: true, previewId, confirmEstablishment: values["confirm-establishment"],
          replaceRuntime: values["replace-runtime"], acknowledgeCustomizations: values["acknowledge-customizations"],
        });
      if (command === "project-add" && !values["dry-run"]) {
        result.doctor = doctor(root, { relationships: false });
        result.reconcile = reconcile(root, { relationships: false });
      }
      const overview = command === "init" && !options.dryRun && !result.conflicts?.length ? initOverview(root) : null;
      console.log(JSON.stringify(overview && values.json ? { ...result, overview } : result, null, 2));
      if (overview && !values.json) console.log(overview);
      if (result.conflicts?.length) process.exitCode = 1;
      return;
    }
    if (command === "brief-new") {
      if (values.project === "wiki" && values["source-origin"]) {
        values["records-root"] = wikiRecords(root, recordsRoot()).root;
      }
      return print(withBriefLock(root, values, () => briefNew(root, values)), id => id);
    }
    if (command === "brief-claim") {
      if (positionals.length !== 2) throw new Error("Select one brief-claim action");
      const options = { ...values, action: positionals[1] };
      if (["acquire", "steal"].includes(options.action)) {
        checkClaimReadiness(root, options.project, probe);
      }
      if (options.action === "watch") {
        watchClaim(root, options, { onEvent: (event) => console.log(JSON.stringify(event)) }).catch((error) => {
          console.error(error.message);
          process.exitCode = error.exitCode ?? 1;
        });
      } else {
        print(runClaim(root, options, claimProvider));
      }
      return;
    }
    if (command === "brief-move" || command === "brief-ship") {
      const transition = command === "brief-move" ? briefMove : briefShip;
      const result = runBriefTransition(root, values, transition, withBriefLock, revisit);
      return print(result, message => values["dry-run"] ? message : command + " ok");
    }
    if (command === "log-new") {
      return console.log(withLock(root, () => logNew(root, values)));
    }
    if (command === "runtime-state") {
      const project = requireProject(root, values.project, command);
      const id = requireChangeId(values["change-id"], command);
      const brief = locateActiveBrief(root, project, id);
      const data = parseFrontmatter(readText(brief)).data;
      if (data.project !== project || data.change_id !== id) throw new Error("Runtime brief identity mismatch");
      storeRuntime(runtimeRoot(root, project, recordsRoot(), true), project, id);
      return;
    }
    if (command === "view") {
      const targets = values.project ? [values.project] : projectNames(root);
      return console.log(targets.map(project => {
        try { return renderView(root, project, runtimeRoot(root, project, recordsRoot())); }
        catch (error) {
          if (values.project || project !== "wiki") throw error;
          return renderView(root, project) + "\nwiki runtime unavailable";
        }
      }).join("\n\n"));
    }
    if (command === "recap") return console.log(renderRecap(root, { ...values, maxChars: values["max-chars"] }));
    if (command === "reconcile") {
      const result = reconcile(root, { ...values, changeId: values["change-id"], recordsRoot: recordsRoot(), requireWikiPrimary: true });
      if (values.json) print(result);
      else for (const message of result.messages) console.log(message);
      if (result.drift || (values.online && result.online !== "verified")) process.exitCode = 1;
      return;
    }
    if (command === "wave-plan") {
      return runWaveCommand(root, command, values, positionals, optionNames, { wavePlan, auditWave });
    }
    if (command === "wave-recap") {
      const recap = runWaveRecap(root, values, positionals, optionNames, runtimeRoot(root, values.project, recordsRoot()));
      return print(recap, values.markdown ? renderWaveRecap : undefined);
    }
    if (command === "overlap-check") {
      const extraIds = values.changes ? values.changes.split(/[\s,]+/).filter(Boolean) : [];
      const changeIds = [...positionals.slice(1), ...extraIds];
      const result = overlapCheck(root, { ...values, changeIds });
      print(result, renderOverlapCheck);
      if (!result.ok) process.exitCode = 1;
      return;
    }
    if (command === "doctor") {
      const result = doctor(root, { ...values, readinessLint: values["readiness-lint"] });
      if (values.json) print(result);
      else renderDoctor(result);
      if (!result.ok) process.exitCode = 1;
      return;
    }
  } catch (error) {
    if (values.json && error.refusal) print(error.refusal);
    else console.error(error.message);
    process.exitCode = error.exitCode ?? 1;
  }
}

export function localWikiBindings(root, inventory) {
  return localWikiNote(root, inventory).contents;
}

export function localWikiNote(root, inventory = checkoutInventory(root)) {
  const primary = inventory.worktrees.find(({ isPrimary }) => isPrimary);
  const localFile = "_meta/local.md";
  const localRoot = existsSync(safeVaultPath(root, localFile)) || !primary ? root : primary.path;
  const file = safeVaultPath(localRoot, localFile);
  if (!existsSync(file)) return { file, contents: "" };
  privateSafe(localRoot);
  return { file, contents: readText(file) };
}

export function wavePlan(root, options = {}) {
  const listStores = options.listStores ?? options.fixture?.listStores;
  const warnings = [];
  const inspection = wavePromotions(root, options.project);
  const prerequisites = assertWaveCheckouts(root, inspection, listStores, options, warnings);
  const plan = planWave(root, { ...options, listStores, prerequisites, inspection });
  if (warnings.length) plan.readiness = [...(plan.readiness ?? []), ...warnings];
  return plan;
}

function assertWaveCheckouts(root, { products, repositories }, listStores, options, warnings) {
  const prerequisites = new Map();
  const inventory = checkoutInventory(root);
  const target = options.project;
  const wave = products.has(target) && !options["mid-wave"] && !options.portfolio && !options.heartbeat ? { project: target, warnings } : undefined;
  const problems = primaryCheckoutProblems(inventory, "Wiki", { wave });
  if (problems.length) throw new Error(problems.join("\n"));
  const local = localWikiBindings(root, inventory);
  const bindings = readBindings(local);
  for (const [project, { profile, repo }] of products) {
    const bound = findLocalBinding(local, "Target Repository", project, repositories === 1 ? "$REPO_ROOT" : null, repo);
    const binding = bindings.find(({ project_key }) => project_key === project);
    const host = binding?.repository_host;
    if (!bound || boundRepositoryState(bound, repo, host) !== "verified") throw new Error(`${project} primary checkout binding is missing or unverified`);
    const store = resolveStore(root, profile, binding, listStores);
    const inventory = checkoutInventory(bound);
    const issues = primaryCheckoutProblems(inventory, project, { product: true });
    if (options["emit-rotation"]) {
      const active = options["mid-wave"] ? readLaneBriefs(root, project, "now") : [];
      for (const wt of inventory.worktrees.filter(item => !item.isPrimary)) {
        if (!active.some(({ data }) => worktreeMatchesBrief(wt, data.change_id))) {
          throw new Error("Unexpected linked product worktree for " + project);
        }
      }
    }
    if (issues.length) throw new Error(issues.join("\n"));
    if (options.readinessLint) prerequisites.set(project, supervisorReadiness(bound, options, store.openspecStoreRoot));
  }
  return prerequisites;
}

function runtimeRoot(root, project, explicit, writing = false) {
  if (project !== "wiki") return explicit;
  const records = wikiRecords(root, explicit);
  if (!writing && records.provenance === "default" && !existsSync(records.root)) return undefined;
  return records.root;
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
  const wikiInventory = checkoutInventory(root);
  root = wikiInventory.root;
  const local = localWikiBindings(root, wikiInventory);
  const hasLocal = Boolean(local);
  const { bindings, invalidProjects } = hasLocal ? diagnoseBindings(local) : { bindings: [], invalidProjects: [] };
  let self = false;
  const projects = projectNames(root).filter((name) => {
    const file = projectFile(root, name, "PROJECT.md");
    const profile = existsSync(file) && parseFrontmatter(readText(file)).data;
    if (profile) mergeTarget(profile);
    const repository = profile && projectRepository(profile, name);
    const binding = bindings.find((entry) => entry.project_key === name);
    if (name === "wiki" && !repository && profile?.type === "project") self = true;
    if (binding && repository !== binding.repository) throw new Error(`${name} PROJECT.md disagrees with private binding`);
    return repository;
  });
  const wikiProblems = options.requireWikiPrimary && projects.length ? primaryCheckoutProblems(wikiInventory, "Wiki") : [];
  const messages = [];
  const claims = Object.create(null);
  const observed = self ? [...projects, "wiki"] : projects;
  const inventory = new Map(observed.map((project)=>{
    const shared=readLaneBriefs(root,project,"now",{includeInvalid:true});
    for (const item of shared) {
      if (item.invalid) messages.push(`${project} invalid or unsafe Now brief: ${path.basename(item.file)}`);
    }
    return [project,shared.filter((item)=>!item.invalid)];
  }));
  const publicNow=[...inventory.values()].flat();
  const unsafeNow=messages.length>0;
  if (!hasLocal && !scoped && !options.online && !publicNow.length && !unsafeNow && !wikiProblems.length) {
    return {drift:false,messages:["reconcile skipped: no _meta/local.md"]};
  }
  const waiting = projects.flatMap(project => readLaneBriefs(root, project, "contributed"));
  const matchedCount = [...publicNow, ...waiting].filter(selected).length;
  const unresolvedSelection = changeId !== undefined && matchedCount !== 1;
  if (unresolvedSelection) messages.push(`Expected one active brief for ${changeId}; matched ${matchedCount}`);
  if (owner !== undefined) messages.push(`Operator ${owner} matched ${matchedCount} active brief(s)${matchedCount === 0 ? " (no matches)" : ""}`);
  if (!projects.length) messages.push("reconcile skipped: no project with repo frontmatter");
  messages.push(...wikiProblems);
  let drift = unresolvedSelection || unsafeNow || wikiProblems.length > 0;
  let pending = unresolvedSelection;
  let online = options.online && projects.length ? "verified" : "incomplete";

  if (invalidProjects.length) {
    drift = pending = true;
    online = "incomplete";
    for (const project of invalidProjects) messages.push(`${project} checkout unavailable (invalid binding)`);
  }
  const health = invalidProjects.length ? [] : mainHealthChecks(root, bindings, { ...options, owner });
  for (const check of health) {
    messages.push(check.name + ": " + check.message);
    if (check.status === "fail") drift = true;
    if (check.status === "warn") online = "incomplete";
  }
  if (!projects.length && health.some((check) => check.status === "ok")) online = "verified";
  const runtime = Object.create(null);
  for (const project of observed) {
    if (invalidProjects.includes(project)) continue;
    const shared = inventory.get(project);
    const active = shared.filter(selected);
    const observations = Object.create(null);
    try {
      const records = runtimeRoot(root, project, options.recordsRoot);
      for (const { data } of active) {
        const observation = readRuntime(records, project, data.change_id);
        if (observation) observations[data.change_id] = observation;
      }
    } catch (error) {
      if (project !== "wiki" || options.project === "wiki") throw error;
      messages.push("wiki runtime unavailable");
      drift = pending = true;
      online = "incomplete";
    }
    for (const [id, observation] of Object.entries(observations)) {
      runtime[id] = observation;
      messages.push(`${project} runtime ${id}: ${JSON.stringify(observation)}`);
    }
    if (self && project === "wiki") continue;
    const projectResult = reconcileProject(root, local, project, projects, { ...options, active, shared, scoped, bindings, unresolvedSelection, runtime: observations });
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
  return { drift, pending, messages, ...(Object.keys(runtime).length && { runtime }), ...(Object.keys(claims).length && { claims }),
    ...(options.online && { online }), ...(scoped && { changeId, owner, matchedCount }) };
}

function reconcileProject(root, local, project, allRepoProjects, options = {}) {
  const totalProjects = allRepoProjects.length;
  const profile = parseFrontmatter(readText(projectFile(root, project, "PROJECT.md"))).data;
  const repo = projectRepository(profile, project);
  const explicitWorktrees = findLocalWorktreeBindings(local, project, totalProjects === 1, allRepoProjects);
  const { active, shared, scoped } = options;
  const messages = [];
  let drift = false;
  let pending = false;
  let head = null;
  let primaryBranch = "main";
  let verifiedCheckout = false;
  const binding = options.bindings.find((entry) => entry.project_key === project);
  const repoRoot = binding?.repository_root;
  const host = binding?.repository_host ?? "github.com";

  const checkout = repoRoot ? boundRepositoryState(repoRoot, repo, host) : "unconfigured in _meta/local.md";
  if (checkout !== "verified") {
    drift = true;
    messages.push(`${project} checkout unavailable (${checkout})`);
  } else {
    verifiedCheckout = true;
    if (!options.checkoutOnly) {
      const relationships = [];
      let store;
      try {
        store = resolveStore(root, profile, binding, options.listStores);
        if (options.relationships !== false) {
          const { findings } = inspectPlanning(store.openspecStoreRoot ?? repoRoot, profile, binding);
          messages.push(...findings.map(message => project + " " + message));
          pending = findings.length > 0;
          relationships.push(...inspectRelationshipHealth(root, binding, store, options.listStores));
        }
      } catch (error) {
        messages.push(project + " " + error.message);
        return { drift: true, pending: true, messages };
      }
      for (const issue of relationships) messages.push(project + " " + issue.message);
      pending ||= !store.externalStore;
      messages.push(store.externalStore ? `${project} reciprocal pointer not-applicable (external-store)` :
        `${project} reciprocal private pointer verification pending`);
    }
    const inventory = options.requireWikiPrimary ? checkoutInventory(repoRoot) : null;
    const primary = inventory?.worktrees.find(({ isPrimary }) => isPrimary);
    if (primary?.branch) primaryBranch = primary.branch;
    const headResult = git(primary?.path ?? repoRoot, ["rev-parse", "--verify", "HEAD"], { allowFailure: true });
    if (headResult.status === 0) head = headResult.stdout.trim();
    else messages.push(`${project} checkout has no commits`);
    if (inventory) {
      const problems = primaryCheckoutProblems(inventory, project, { product: true });
      messages.push(...problems);
      drift ||= problems.length > 0;
    }
    const status = inventory ? { status: 0, stdout: "" } : git(repoRoot, ["--no-optional-locks", "status", "--porcelain", "--untracked-files=all"], { allowFailure: true });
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
      const observed = shared.map((item) => {
        const runtime = options.runtime[item.data.change_id];
        if (!runtime) return item;
        // A runtime PR still has to match the verified repository and branch.
        // A local runtime head does not pin the head of that PR.
        const data = { ...item.data };
        if (runtime.prs !== undefined) data.prs = runtime.prs;
        if (runtime.worktree_head !== undefined) delete data.worktree_head;
        return { ...item, data };
      });
      // Waiting PRs were inspected individually. Avoid listing every upstream PR
      // when the project has no active branch claims to reconcile.
      const github = !observed.length && mergeTarget(profile) ? null :
        verifyProjectClaims(host, repo, profile, observed, options.githubApi);
      github?.assertCurrent();
      online = "verified";
      for (const { data } of active) {
        if (!options.runtime[data.change_id]) continue;
        const claim = github.claims.get(data.change_id);
        for (const pull of github.pulls.filter(({ headRepo, headRef }) =>
          headRepo.toLowerCase() === claim.headRepo.toLowerCase() && headRef === claim.branch)) {
          messages.push(`${project} live PR #${pull.number} ${data.change_id}: ${pull.headSha}`);
        }
      }
      if (github?.findings.length) drift = true;
      for (const finding of github?.findings ?? []) messages.push(`${project} github drift: ${finding}`);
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
  const waitingIds = new Set(readLaneBriefs(root, project, "contributed").map(item => item.data.change_id));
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
    if (waitingIds.has(changeIds[0]) || (scoped && otherIds.has(changeIds[0]))) continue;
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
  if ([...explicitByPath.values()].some((binding) => !waitingIds.has(binding.changeId) && !otherIds.has(binding.changeId))) {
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
      if (options.runtime[changeId]) {
        messages.push(`${project} live worktree ${changeId}: ${chosen.flag} ${chosen.head}`);
      }
      if (!options.runtime[changeId]?.worktree_head && item.data.worktree_head && chosen.head !== item.data.worktree_head) {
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
    messages.push(`${status} (${project} ${primaryBranch} ${head ? head.slice(0, 8) : "unborn"}; active ${active.length})`);
  }
  return { drift, pending, messages, online };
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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runWikiCli(process.argv.slice(2));
}
