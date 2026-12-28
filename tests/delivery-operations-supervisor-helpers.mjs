import fs from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  boot, commitFixture, date, exampleId, gitIn, loadWiki, markdown, read, registerProject, repoPair, run,
  skills, write,
} from "./delivery-operations-fixture.mjs";

export function openSpecReports(windows, version = "2.4.2") {
  return {
    "version --json": { schemaVersion: 1, version, install: windows ?
      { scope: "global", packageManager: "npm" } : { scope: "standalone", packageManager: null } },
    "config list --json": {}, "workset list --json": { worksets: [], status: [] },
    "update --dry-run --json": { notes: [], asks: false, changes: [], failures: [] },
  };
}

export function offlineOpenSpec(home, { calls = [] } = {}) {
  const reports = openSpecReports(false, "2.5.0");
  return {
    platform: "linux", home, env: { PATH: "/fixture" },
    filesystem: { statSync: file => ({ isFile: () => file === "/fixture/openspec" }),
      realpathSync: file => file, accessSync() {} },
    command(file, argv, options) {
      calls.push({ file, argv, options });
      const report = reports[argv.join(" ")];
      if (!report || options.env.OPENSPEC_NO_UPDATE_CHECK !== "1") return { status: 1 };
      return { status: 0, stdout: JSON.stringify(report) };
    },
  };
}

export async function protectClaimFixture(remote) {
  const hook = path.join(remote, "hooks", "pre-receive");
  await writeFile(hook, [
    "#!/bin/sh",
    "while read old new ref; do",
    '  [ "$ref" = refs/heads/claims ] || continue',
    '  [ "$new" != 0000000000000000000000000000000000000000 ] || exit 1',
    '  git merge-base --is-ancestor "$old" "$new" || exit 1',
    "done",
    "",
  ].join("\n"), { mode: 0o755 });
  return hook;
}

export function claimFixtureProvider(remote, now = Date.now) {
  return {
    defaultBranch: "main",
    now,
    protection: () => fs.existsSync(path.join(remote, "hooks", "pre-receive"))
      ? { oid: gitIn(remote, "rev-parse", "refs/heads/claims"), time: now() }
      : null,
    inFlight: () => ({ branch: null, branchTime: null, pulls: [], issue: null }),
  };
}

export const loadSupervisor = (name) => import(new URL(`release-train-supervisor/scripts/${name}.mjs`, skills));

export function decisionInput(letter = "A") {
  return { changeId: exampleId, gateType: "finish", summary: "Review the verified candidate",
    dangerTag: "Door: one-way · Blast radius: example publication",
    options: [
      { code: letter + "1", label: "Authorize exact candidate", recommended: true, outcome: "proceed" },
      { code: letter + "2", label: "Keep candidate local", recommended: false, outcome: "halt" },
    ] };
}

export async function waveFixture(t) {
  const { root, vault: primary, repo } = await repoPair(t);
  gitIn(repo, "symbolic-ref", "HEAD", "refs/heads/main");
  gitIn(primary, "symbolic-ref", "HEAD", "refs/heads/main");
  commitFixture(repo);
  const { initVault, addProject } = await loadWiki("scaffold");
  boot(initVault, primary);
  await registerProject(root, primary, () => addProject(primary, {
    project: "alpha", repository: "team/alpha", repositoryRoot: repo, confirm: true,
  }));
  gitIn(primary, "add", "--all");
  commitFixture(primary);
  const vault = path.join(root, "linked-wiki");
  gitIn(primary, "worktree", "add", "-qb", "wave-fixture", vault);
  const cli = path.join(vault, "scripts/wiki.mjs");
  const invoke = (...args) => run(process.execPath, [cli, "--root", vault, ...args]);
  const id = (slug) => `${slug}-01arz3ndektsv4rrffq69g5fav`;
  const put = async (slug, props = {}, placement = {}) => {
    const { project = "alpha", lane = "next", body = "# Test brief\n" } = placement;
    const changeId = id(slug);
    const file = `projects/${project}/briefs/${lane}/${changeId}.md`;
    await mkdir(path.dirname(path.join(vault, file)), { recursive: true });
    await write(vault, file, markdown({
      data: { type: "brief", project, slug, change_id: changeId, lane, status: "ready",
        updated: date, depends_on: "none", scope_paths: `src/${slug}.mjs`, ...props },
      body,
    }));
    return changeId;
  };
  const plan = (...args) => JSON.parse(invoke("wave-plan", "--json", ...args));
  return { root, vault, primary, repo, cli, invoke, put, plan, id };
}

export const recommendedIds = (plan) => plan.recommendation.briefs.map(({ changeId }) => changeId);

export const blockersFor = (plan, changeId) => plan.excluded.find(({ brief }) => brief.changeId === changeId)?.blockers ?? [];

export async function loadBootstrappedWiki(script) {
  const module = await loadWiki(script);
  return script === "scaffold" ? { ...module, initVault: (root) => boot(module.initVault, root) } : module;
}
