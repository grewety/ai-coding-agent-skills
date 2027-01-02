import { inspectPlanning } from "./wiki-briefs.mjs";
import { createHash } from "node:crypto";
import path from "node:path";
import { nextPromotionPolicy, parseFrontmatter, sameNativePath } from "./lib.mjs";
import { inspectVaultBaseline } from "./scaffold.mjs";
import { standaloneRoots, hermesReadiness, boundRepositoryState, privateSafe, diagnoseBindings, mergeStoreOptions, inspectRelationshipHealth, resolveStore, verifyRoot } from "./scaffold-paths.mjs";
import { checkVault } from "./wiki-check.mjs";
import { noteOwnership, setupHints } from "./wiki-runtime.mjs";
import { workspaceOverview } from "./wiki-help.mjs";
import {
  attempt, containsDirectory, controls, directExecutable, executable, localPathMatch,
  privateLeaf, probeContext, readLocalFile, shellName, sshAgent, supervisorReadiness,
  inspectAgyHomes, observeHost,
} from "./wiki-env-probe-host.mjs";

export { noteOwnership, setupHints, supervisorReadiness };

import { credentialPrefix, selfRecords, privateSettings, permissionRemedy } from "./local-config.mjs";
const localNote = "_meta/local.md";
const hostNote = "host.json";
const manifests = ["package.json", "pnpm-lock.yaml", "package-lock.json", "pyproject.toml", "Cargo.toml", "go.mod"];
const reviewerClients = ["claude", "codex", "grok", "pi", "hermes", "opencode", "kilo", "agy"];


function privateFile(base, target, context) {
  const present = context.absolute(base) && Boolean(attempt(() => privateLeaf(context.paths.join(base, target), context)));
  return { present, bytes: present ? attempt(() => readLocalFile(base, target, context)) : null };
}

function inspectLocal(root, context, git, verifyPrivate) {
  const file = root ? context.paths.join(root, ...localNote.split("/")) : null;
  const gitignored = git(["check-ignore", "--quiet", "--", localNote]).status === 0;
  const tracked = git(["ls-files", "--stage", "--", localNote]);
  const untracked = tracked.status === 0 && tracked.stdout === "";
  const info = file ? attempt(() => privateLeaf(file, context), false) : false;
  const safe = gitignored && untracked && attempt(() => {
    verifyPrivate(root);
    return info !== false && (!info || info.isFile());
  }, false);
  const present = Boolean(info);
  const state = { present, gitignored, untracked, safe, frontmatterFormat: present ? "invalid" : "none",
    projectCount: 0, bodyState: safe && !present ? "missing" : "unverified" };
  const bytes = safe && present ? attempt(() => readLocalFile(root, localNote, context)) : null;
  if (present && bytes === null) state.safe = false;
  const result = bytes === null ? null : attempt(() => diagnoseBindings(bytes, root, context.platform));
  if (result && !privateSettings(file, bytes, result.settings, context.readFileBytes)) {
    return { state: { ...state, safe: false }, remedy: permissionRemedy, body: "", projects: [], ownership: new Map() };
  }
  const projects = result?.bindings;
  if (result?.invalidProjects.length) {
    state.invalidProjects = result.invalidProjects;
    state.projectCount = projects.length + state.invalidProjects.length;
  }
  let body = "";
  if (projects && !state.invalidProjects) {
    const normalized = bytes.replace(/\r\n/g, "\n");
    state.frontmatterFormat = /^projects: \[/m.test(normalized.split("\n---\n")[0]) ? "canonical-json" : "block-yaml";
    state.projectCount = projects.length;
    body = normalized.replace(/^---\n[\s\S]*?\n---(?:\n|$)/, "");
    state.bodyState = !body.trim() || body.trim() === "# Private bindings" ? "stub" : "populated";
  }
  return { state, body, document: result, projects: projects ?? [], ownership: noteOwnership(body.trim()) };
}

function hostSummary(configRoot, context) {
  const file = configRoot ? context.paths.join(configRoot, hostNote) : null;
  const { present, bytes } = privateFile(configRoot, hostNote, context);
  const data = bytes ? attempt(() => JSON.parse(bytes)) : null;
  const schemaVersion = Number.isSafeInteger(data?.schemaVersion) && data.schemaVersion > 0 ? data.schemaVersion : null;
  const reviewerClient = reviewerClients.includes(data?.reviewer?.client) ? data.reviewer.client : null;
  const model = data?.reviewer?.model;
  const reviewerModel = reviewerClient && typeof model === "string" &&
    /^[a-z0-9][a-z0-9_.:/@+-]{0,127}$/i.test(model) && !model.includes("://") &&
    !model.split("/").some((part) => part === ".." || credentialPrefix.test(part)) ? model : null;
  const publicFields = { schemaVersion, reviewerClient, reviewerModel };
  const configurationSha256 = schemaVersion ?
    createHash("sha256").update(JSON.stringify(publicFields)).digest("hex") : null;
  return { present, path: file, ...publicFields, configurationSha256 };
}

function orcaProject(root, observation, context) {
  const repos = observation.repos?.filter((row) => !row.sshConnectionId && !row.connectionId &&
    (!row.executionHostId || row.executionHostId === "local") &&
    localPathMatch(row.path ?? row.rootPath, root, context));
  const repo = repos?.length === 1 ? repos[0] : null;
  const visibility = repo?.externalWorktreeVisibility ?? (repo?.externalWorktreeVisibilityLegacy === false ? "inherit" : null);
  const setup = repo?.hookSettings?.scripts?.setup ?? repo?.hooks?.setup ?? repo?.setupScript ?? repo?.worktreeSetupScript;
  const worktrees = typeof repo?.id === "string" && repo.id ? observation.worktrees?.filter((row) =>
    row.repoId === repo.id || (typeof row.id === "string" && row.id.startsWith(repo.id + "::"))) : null;
  return {
    registered: repo ? true : repos?.length === 0 ? false : null,
    externalWorktreeVisibility: ["show", "hide", "inherit"].includes(visibility) ? visibility : null,
    localHookDetected: typeof setup === "string" && setup.trim() !== "",
    worktrees: worktrees ?? null,
  };
}

function trackedOrcaHook(root, context) {
  // Recognize the documented block form conservatively. Script text stays private.
  const config = attempt(() => readLocalFile(root, "orca.yaml", context, 256 * 1024));
  if (!config) return false;
  const scripts = config.split(/^scripts:[ \t]*(?:#.*)?\r?$/m);
  if (scripts.length !== 2) return false;
  const block = scripts[1].split(/^\S/m)[0];
  if (!/^[ \t]+setup:[ \t]+[^#\r\n \t]/m.test(block)) return false;
  const git = executable("git", context);
  return directExecutable(git, context) &&
    context.run(git, ["-C", root, "ls-files", "--error-unmatch", "--", "orca.yaml"], { cwd: root, git: true }).status === 0;
}

function worktreePolicy(root, { wiki, checkoutVerified, configuredMode, worktreesRoot, orca, herdr }, context) {
  const availableRoot = checkoutVerified ? root : null;
  const { registered, externalWorktreeVisibility, localHookDetected, worktrees } =
    orcaProject(availableRoot, orca, context);
  const core = herdr.mode === "windows-core";
  const cwd = (row) => row.cwd ?? row.root_cwd;
  const herdrMatched = herdr.rows?.some((row) => {
    if (core && (row.on || row.machine ||
      (typeof row.address === "string" && row.address.includes("/")))) return false;
    return localPathMatch(cwd(row), availableRoot, context);
  });
  const herdrRegistration = herdrMatched === false && herdr.rows.some((row) => !context.absolute(cwd(row))) ? null : herdrMatched;
  const toolchainManifests = !wiki && availableRoot ? manifests.filter((file) =>
    attempt(() => privateLeaf(context.paths.join(availableRoot, file), context)?.isFile())) : [];
  const worktreePath = (row) => row.path ?? row.worktreePath;
  const detectedModes = new Set();
  for (const row of worktrees ?? []) {
    const file = worktreePath(row);
    if (!context.absolute(file) || localPathMatch(file, root, context)) continue;
    if (row.ownership === "orca-managed" || row.managedByOrca === true ||
        row.isOrcaManaged === true || row.source === "orca") detectedModes.add("orca-managed");
    else if (context.absolute(worktreesRoot) && containsDirectory(worktreesRoot, file, context.paths, true)) {
      detectedModes.add("external-adr005");
    }
  }
  const detectedMode = detectedModes.size === 1 ? [...detectedModes][0] : null;
  const mode = wiki ? "primary-checkout" : configuredMode ?? detectedMode ?? "unconfigured";
  const repoTracked = availableRoot ? trackedOrcaHook(availableRoot, context) : false;
  return {
    mode, modeSource: wiki ? "vault-policy" : configuredMode ? "private-note" : detectedMode ? "runtime-observation" : null,
    recommendedMode: mode === "unconfigured" ? "external-adr005" : null,
    ownershipConflict: !wiki && (detectedModes.size > 1 || Boolean(configuredMode && detectedMode && configuredMode !== detectedMode)),
    ...(wiki ? { linkedWorktreeWarning: Boolean(worktrees && (worktrees.length > 1 || worktrees.some((row) => {
      const file = worktreePath(row);
      return row.isMain === false || (context.absolute(file) && !localPathMatch(file, root, context));
    }))) } : {}),
    orca: { registered: availableRoot ? registered : null, externalWorktreeVisibility,
      localHookDetected, worktreeCount: worktrees?.length ?? null },
    herdr: { registered: availableRoot && !core ? herdrRegistration ?? null : null,
      coreTerminalObserved: availableRoot && core ? herdrMatched ?? null : null },
    toolchainManifests,
    setupHook: {
      repoTracked, localHookDetected,
      recommendedCommands: wiki ? ["git config --get core.hooksPath", "node scripts/wiki.mjs recap", "node scripts/wiki.mjs doctor"] :
        setupHints(toolchainManifests),
    },
  };
}

function reciprocalPointer(root, binding, context, verifyPrivate) {
  const { project_key, project_path, repository, repository_root } = binding;
  return attempt(() => {
    verifyPrivate(repository_root);
    const { bytes } = privateFile(repository_root, localNote, context);
    if (bytes === null) return "pending";
    const { data } = parseFrontmatter(bytes);
    return data.project_key === project_key && data.project_path === project_path && data.repository === repository &&
      context.absolute(data.vault_root) && sameNativePath(data.vault_root, root, context.paths) ? "verified" : "mismatch";
  }, "pending");
}

function vaultObservation(root, context, hooks) {
  const { vaultRoot = verifyRoot, baseline = inspectVaultBaseline, wikiCheck = checkVault, verifyPrivate = privateSafe } = hooks;
  // Invalid roots remain reportable, with all vault-local inspection disabled.
  const canonical = context.absolute(root) ? attempt(() => vaultRoot(root)) : null;
  const gitFile = canonical && executable("git", context);
  const git = (args) => gitFile ? context.run(gitFile, ["-C", canonical, ...args], { git: true, cwd: canonical }) : {};
  const local = inspectLocal(canonical, context, git, verifyPrivate);
  const provenance = canonical ? attempt(() => baseline(canonical)) : null;
  // The strict checker scans tracked text. Never send it an unverified private note.
  const promotionPolicies = [];
  const checks = canonical && local.state.bodyState !== "unverified" ?
    attempt(() => wikiCheck(canonical, { promotionPolicies })) : null;
  const hooksValue = git(["config", "--get", "core.hooksPath"]).stdout?.trim();
  const hooksPath = hooksValue && !controls.test(hooksValue) && !hooksValue.includes("://") ? hooksValue : null;
  const vault = { promotionPolicies, root: canonical ?? root, scaffolded: Boolean(provenance?.runtimeVerified),
    baselineStatus: provenance?.status ?? "unverified", baselineVersion: provenance?.recorded?.skill_version ?? null,
    baselineRevision: provenance?.recorded?.baseline_revision ?? null, hooksPath };
  const baselineRecorded = vault.baselineStatus === "recorded";
  const hooksConfigured = hooksPath === ".githooks";
  const wikiCheckOk = Boolean(checks && checks.length === 0 && local.state.bodyState !== "unverified");
  const pendingActions = [
    local.remedy,
    ...(local.state.invalidProjects ?? []).map(key => key + " checkout unavailable (invalid binding)"),
    !vault.scaffolded && "Preview wiki init or reconcile runtime ownership.",
    !baselineRecorded && "Check baseline provenance with doctor.",
    !hooksConfigured && "Review the vault's core.hooksPath with doctor.",
    !wikiCheckOk && "Resolve findings from wiki-check --strict and recheck private bindings.",
    local.state.bodyState !== "populated" && "Review a private onboarding note with the operator.",
  ].filter(Boolean);
  return { vault, rootVerified: Boolean(canonical), local,
    verification: { wikiCheckOk, hooksConfigured, baselineRecorded, pendingActions } };
}

const supervisorTools = ["command", "write_file", "read_file", "mcp"];

function collectAgySettings(data, { root, bindings, paths, absolute, blocked, interactive, actions, unknown }) {
  const { toolPermission, trustedWorkspaces, allowNonWorkspaceAccess, permissions } = data;
  if (toolPermission === "strict") blocked.add("tool_permission_strict");
  else if (toolPermission !== undefined && toolPermission !== "always-proceed") {
    if (typeof toolPermission !== "string" || !/^[a-z]+(?:-[a-z]+)*$/.test(toolPermission)) unknown.add("invalid_tool_permission");
    else interactive.add("tool_permission_not_always_proceed");
  }
  if (trustedWorkspaces !== undefined) {
    if (!Array.isArray(trustedWorkspaces) || !trustedWorkspaces.every(absolute)) unknown.add("invalid_trusted_workspaces");
    else if (!trustedWorkspaces.some(value => paths.relative(root, value) === "")) interactive.add("wiki_not_trusted");
  }
  if (allowNonWorkspaceAccess !== undefined && typeof allowNonWorkspaceAccess !== "boolean") {
    unknown.add("invalid_workspace_access");
  } else if (allowNonWorkspaceAccess === false && bindings.some(({ repository_root }) =>
    repository_root && !containsDirectory(root, repository_root, paths))) {
    interactive.add("non_workspace_access_disabled");
  }
  if (permissions === undefined) return;
  if (!permissions || typeof permissions !== "object" || Array.isArray(permissions)) {
    unknown.add("invalid_permissions");
    return;
  }
  for (const [effect, rules] of Object.entries(permissions)) {
    const rank = ["allow", "ask", "deny"].indexOf(effect);
    if (rank < 0 || !Array.isArray(rules)) {
      unknown.add("invalid_permissions");
      continue;
    }
    for (const rule of rules) {
      const match = typeof rule === "string" && /^([a-z][a-z0-9_]*)\(([^()\x00-\x1f]+)\)$/.exec(rule);
      if (rule !== "*" && (!match || !match[2].trim() || ![...supervisorTools, "read_url"].includes(match[1]))) {
        unknown.add("invalid_permission_rule");
        continue;
      }
      for (const tool of supervisorTools) {
        if (rule === "*" || tool === match[1]) actions.set(tool, Math.max(rank, actions.get(tool) ?? 0));
      }
    }
  }
}

export function agyReadiness(root, bindings, options, discovery) {
  const context = probeContext(options);
  const { paths, get, windows, absolute } = context;
  const skipped = discovery === "missing" || (discovery === undefined && !executable("agy", context));
  const blocked = new Set();
  const unknown = new Set();
  const interactive = new Set();
  const actions = new Map();
  if (!skipped) {
    const home = get("HOME");
    const profile = get(windows ? "USERPROFILE" : "HOME") ?? options.home ?? context.home;
    const resolvedRoot = paths.resolve(root);
    const roots = { profile, runtime: home || profile };
    const findings = inspectAgyHomes(roots, context, data =>
      collectAgySettings(data, { root: resolvedRoot, bindings, paths, absolute, blocked, interactive, actions, unknown }));
    for (const reason of findings) {
      if (reason === "blocking_pretooluse_hook") blocked.add(reason);
      else unknown.add(reason);
    }
    for (const rank of actions.values()) {
      if (rank === 2) blocked.add("permissions_deny_supervisor_tool");
      if (rank === 1) blocked.add("permissions_ask_supervisor_tool");
    }
  }
  const shared = [...blocked, ...unknown].sort();
  const reasons = [...shared, ...interactive].sort();
  const zeroTouchStatus = skipped ? "skipped" : blocked.size ? "blocked" : unknown.size ? "indeterminate" : "ready";
  const interactiveStatus = interactive.size ? "blocked" : zeroTouchStatus;
  return {
    status: interactiveStatus, interactiveStatus, zeroTouchStatus,
    interactiveReady: interactiveStatus === "ready", zeroTouchReady: zeroTouchStatus === "ready",
    reasons, shared, interactive: [...interactive].sort(), zeroTouch: [],
    counts: { shared: shared.length, interactive: interactive.size, zeroTouch: 0, total: reasons.length },
  };
}

export function checkAgyLaunch(root, bindings, options, args) {
  const result = agyReadiness(root, bindings, options, "launch");
  const mode = args.slice(1, -2).includes("--dangerously-skip-permissions") ? "zeroTouch" : "interactive";
  const status = result[mode + "Status"];
  if (status !== "ready") {
    throw new Error("AgY " + status + ": " + [...result.shared, ...result[mode]].sort().join(","));
  }
}

export function envProbe(root, hooks = {}) {
  const context = probeContext(hooks);
  const { vault, rootVerified, local, verification } = vaultObservation(root, context, hooks);
  const { inventory, multiplexerInventory, orca, herdr, workspaces, worktrunk } = observeHost(context, hooks);
  const { verifyPrivate = privateSafe, repositoryState = boundRepositoryState } = hooks;
  const preview = hooks.openspecStore !== undefined || hooks.openspecStoreRoot !== undefined;
  if (preview || hooks.project !== undefined) {
    const selected = hooks.project === undefined && local.state.projectCount === 1 ? local.projects[0] :
      local.projects.find(entry => entry.project_key === hooks.project);
    if (!selected) throw new Error("Select one bound --project for store preview");
    mergeStoreOptions(selected, hooks);
  }
  const self = local.projects.find(row => row.project_key === "wiki");
  const entries = [{ project_key: "wiki", repository: null, ...self, repository_root: vault.root },
    ...local.projects.filter(row => row.project_key !== "wiki")];
  if (hooks.hermesProject !== undefined && !entries.some(row => row.project_key === hooks.hermesProject)) {
    throw new Error("Unknown Hermes project");
  }
  const projects = entries.map((binding, index) => {
    const { project_key, repository, repository_root, repository_host } = binding;
    const roots = standaloneRoots(project_key, context);
    const wiki = index === 0;
    const checkoutVerified = wiki ? rootVerified : context.absolute(repository_root) &&
      attempt(() => repositoryState(repository_root, repository, repository_host)) === "verified";
    const explicit = hooks.hermesProject === project_key;
    const hermesSupervisor = local.state.bodyState === "unverified" ? { status: explicit ? "fail" : "skip" } :
      hermesReadiness({ vault: vault.root, project: project_key, projects: local.projects, body: local.body,
        verified: rootVerified && local.state.present && checkoutVerified, explicit,
        run: args => directExecutable(inventory.hermes.path, context) &&
          context.run(inventory.hermes.path, args, { runtime: true }) });
    if (hermesSupervisor.status === "fail") verification.pendingActions.push(project_key + " verify Hermes Supervisor binding.");
    const profilePath = (wiki ? "projects/wiki" : binding.project_path) + "/PROJECT.md";
    const relationships = [];
    let profile = {};
    let promotion;
    try {
      if (!rootVerified || !privateLeaf(context.paths.join(vault.root, profilePath), context)?.isFile()) {
        throw new Error("Missing project profile");
      }
      profile = parseFrontmatter(readLocalFile(vault.root, profilePath, context)).data;
      promotion = nextPromotionPolicy(profile);
    } catch {
      promotion = { nextPromotionPolicy: null, error: "Cannot verify next_promotion_policy in PROJECT.md" };
      relationships.push(promotion.error);
    }
    if (wiki) {
      try {
        if (!rootVerified || !local.state.safe || (local.state.present && !local.document) ||
            local.state.invalidProjects?.includes("wiki")) throw new Error();
        const records = selfRecords(vault.root, profile, local.document?.declarations ?? [], local.document?.settings ?? {},
          context, [context.get("RECORDS_ROOT"), context.get("OPENSPEC_DELIVERY_RECORDS_ROOT")]);
        roots.recordsRoot = records.root;
        roots.recordsProvenance = records.provenance;
      } catch {
        roots.recordsRoot = null;
        roots.recordsDiagnostic = "Cannot verify wiki records root";
        verification.pendingActions.push(roots.recordsDiagnostic);
      }
    }
    let store;
    let lifecycle;
    try {
      store = wiki && !self ? {} : resolveStore(vault.root, profile, wiki ? self : binding, hooks.listStores);
      if (!wiki) {
        if (checkoutVerified) {
          const prerequisite = supervisorReadiness(repository_root, hooks, store.openspecStoreRoot);
          if (prerequisite.status === "fail") relationships.push(prerequisite.message);
          const planning = inspectPlanning(store.openspecStoreRoot ?? repository_root, profile, binding);
          lifecycle = planning.lifecycle;
          relationships.push(...planning.findings);
        }
        const issues = inspectRelationshipHealth(vault.root, binding, store, hooks.listStores);
        relationships.push(...issues.map(issue => issue.message));
      }
    } catch (error) {
      relationships.push(error.message);
      store = { invalid: true };
    }
    for (const issue of relationships) verification.pendingActions.push(project_key + " " + issue);
    const reciprocalPointerStatus = !wiki && !checkoutVerified ? "checkout-unverified" :
      store.invalid ? "resolution-failed" : wiki || store.externalStore ? "not-applicable" : reciprocalPointer(vault.root, binding, context, verifyPrivate);
    if (!wiki && !store.invalid && !store.externalStore && reciprocalPointerStatus !== "verified") {
      verification.pendingActions.push(`Verify the reciprocal private pointer for ${project_key}.`);
    }
    const policy = worktreePolicy(repository_root, {
      wiki, checkoutVerified, configuredMode: local.ownership.get(project_key),
      worktreesRoot: roots.worktreesRoot, orca, herdr,
    }, context);
    if (policy.linkedWorktreeWarning) {
      verification.pendingActions.push("Use the delivery wiki's primary checkout. Linked wiki worktrees omit gitignored _meta/local.md.");
    }
    return { project_key, ...promotion, repository, repository_root, hermesSupervisor, reciprocalPointerStatus, relationships,
      ...(wiki && self && { openspec_store: binding.openspec_store, openspec_store_root: binding.openspec_store_root,
        hermes_profile: binding.hermes_profile, repository_host }),
      ...(lifecycle && { lifecycle, skillsScope: lifecycle.skillsScope, operations: lifecycle.operations }),
      ...(store.externalStore && store), ...roots,
      hostConfig: hostSummary(roots.configRoot, context), worktreePolicy: policy };
  });
  return { schemaVersion: 1, platform: { os: context.platform, arch: context.arch, shell: shellName(context) },
    agyReadiness: agyReadiness(vault.root, local.projects, hooks, inventory.agy.status),
    vault, tools: inventory, multiplexers: { ...multiplexerInventory, workspaces, worktrunk },
    ssh: sshAgent(context), projects, localConfig: local.state, verification };
}

export function renderOverview({ vault, localConfig, projects, tools, multiplexers, ssh, platform, verification, agyReadiness }) {
  const display = (value) => JSON.stringify(String(value ?? "unavailable")).slice(1, -1);
  const inventory = (rows) => Object.entries(rows).filter(([, entry]) => entry !== null)
    .map(([name, entry]) => entry.status === "missing" ? `${name} (missing)` :
      `${name}${entry.version ? " " + entry.version : ""}${entry.reachable === true ? " (reachable)" : ""}`);
  const { workspaces, worktrunk, ...multiplexerInventory } = multiplexers;
  return [
    "# Configuration Overview Report",
    "## Vault & Git",
    `- Vault: ${display(vault.root)}. Scaffolded: ${vault.scaffolded ? "yes" : "unverified"}.`,
    `- Baseline: ${display(vault.baselineStatus)}${vault.baselineVersion ? ` (${display(vault.baselineVersion)}, ${display(vault.baselineRevision)})` : ""}.`,
    `- core.hooksPath: ${display(vault.hooksPath ?? "unset")}.`,
    "## Registered Projects",
    ...projects.map((entry) => `- ${entry.project_key}: ${display(entry.repository ?? "vault")} at ${display(entry.repository_root)}. Reciprocal pointer: ${entry.reciprocalPointerStatus}.`),
    ...projects.filter(entry => entry.operations).map(({ project_key, skillsScope, operations }) =>
      `- ${project_key} skillsScope ${skillsScope}, operations ${operations.join(", ") || "none"}.`),
    ...projects.filter(entry => entry.lifecycle).map(({ project_key, lifecycle }) =>
      "- " + project_key + " lifecycle " + lifecycle.status + ", SHA-256 " + (lifecycle.lifecycle_sha256 ?? "unavailable") +
      ", automatic triggers " + lifecycle.auto_triggers.length + "."),
    "## Local Environment & _meta/local.md",
    `- ${platform.os}/${platform.arch}, shell: ${platform.shell ?? "unknown"}, SSH agent: ${ssh.transport ?? "unavailable"}.`,
    `- Private note: ${localConfig.bodyState}, ${localConfig.frontmatterFormat}, ${localConfig.safe ? "ignored and untracked" : "safety unverified"}.`,
    `- CLIs: ${inventory(tools).join(", ")}.`,
    `- agyReadiness: ${JSON.stringify(agyReadiness)}`,
    `- Multiplexers: ${inventory(multiplexerInventory).join(", ")}.`,
    ...projects.flatMap(({ project_key, configRoot, recordsRoot, worktreesRoot, hostConfig }) => [
      `- ${project_key} standalone roots: config ${display(configRoot)}, records ${display(recordsRoot)}, worktrees ${display(worktreesRoot)}.`,
      `  host.json: ${hostConfig.schemaVersion ? `schema ${hostConfig.schemaVersion}, reviewer ${display(hostConfig.reviewerClient)}, model ${display(hostConfig.reviewerModel)}, summary SHA-256 ${hostConfig.configurationSha256}` : hostConfig.present ? "unverifiable" : "absent"}.`,
    ]),
    `- OpenSpec (${tools.openspec.origin}): store, doctor and context ${tools.openspec.ready ? "ready" : "require verified 2.4.2+"}.`,
    ...(tools.openspec.update ? ["- OpenSpec registry status: " + tools.openspec.update] : []),
    "## Workspace & Multiplexer Setup",
    ...workspaceOverview(workspaces, projects),
    ...(worktrunk ? [
      `- Worktrunk (wt): ${worktrunk.installed ? display(worktrunk.version) : "not detected"}.`,
      `- herdr-worktrunk: ${worktrunk.herdrPlugin.detected ? "detected" : "not observed"}.`,
      ...(multiplexerInventory.herdr?.status === "found" || workspaces?.herdr.status === "reachable" ||
          workspaces?.herdr.status === "runtime_unavailable" ? [
        "- Optional Herdr setup: preview wt / herdr-worktrunk bindings for post-start and pre-remove, and confirm any installation separately.",
        "  Plain git worktree and ADR 005 can use the same lifecycle hooks.",
      ] : []),
    ] : []),
    "## Verification & Next Steps",
    `- Strict wiki check: ${verification.wikiCheckOk ? "passed" : "needs attention"}.`,
    ...verification.pendingActions.map((action) => `- [ ] ${action}`),
  ].join("\n");
}

export function initOverview(root, options = {}) {
  const { vault, local, verification } = vaultObservation(root, probeContext(options), options);
  return [
    "Configuration Overview Report",
    `- Vault scaffold: ${vault.scaffolded ? "verified" : "unverified"}. Baseline: ${vault.baselineStatus}. Hooks: ${verification.hooksConfigured ? "configured" : "review with doctor"}.`,
    `- Private bindings: ${local.state.projectCount} registered project(s). Strict wiki check: ${verification.wikiCheckOk ? "passed" : "needs attention"}.`,
    "- Run env-probe --report for the full overview or env-probe --json for the local inventory.",
  ].join("\n");
}
