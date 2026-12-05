import { test } from "node:test";
import assert from "node:assert/strict";
import { execFixtureSync } from "./test-shards.mjs";
import fs, { cp, mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installLocalSkills, resolveHermesHome } from "../scripts/install-local-skills.mjs";
import { checkRegistration, loadHubLock, recordLocalInstall, removeRegistration } from "../scripts/hermes-skill-provenance.mjs";

const script = fileURLToPath(new URL("../scripts/install-local-skills.mjs", import.meta.url));

async function fixture(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "local-profile-skills-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const root = path.join(directory, "repository");
  const source = path.join(root, "skills", "software-development", "demo");
  const hermesHome = path.join(directory, "hermes");
  const userHome = path.join(directory, "user");
  await mkdir(path.join(source, "references"), { recursive: true });
  await writeFile(path.join(source, "SKILL.md"), "---\nname: demo\ndescription: Demo workflow.\nversion: 1.0.0\n---\n# Demo\n");
  await writeFile(path.join(source, "references", "guide.md"), "Reference material.\n");
  await mkdir(path.join(hermesHome, "profiles", "named"), { recursive: true });
  await writeFile(path.join(hermesHome, "config.yaml"), "model: {}\n");
  await writeFile(path.join(hermesHome, "profiles", "named", "profile.yaml"), "name: named\n");
  await mkdir(path.join(hermesHome, "profiles", "ignored"));
  await mkdir(userHome);
  return { directory, root, source, hermesHome, userHome };
}

function installOptions(f, overrides = {}) {
  return { root: f.root, hermesHome: f.hermesHome, userHome: f.userHome, ...overrides };
}

async function sourceAndDestinationMatch(source, destination) {
  assert.deepEqual(await readFile(path.join(destination, "SKILL.md")), await readFile(path.join(source, "SKILL.md")));
  assert.deepEqual(await readFile(path.join(destination, "references", "guide.md")), await readFile(path.join(source, "references", "guide.md")));
}

async function homeIsolationFixture(t) {
  const f = await fixture(t);
  const ambientHome = path.join(f.directory, "ambient-user");
  await mkdir(path.join(ambientHome, ".hermes"), { recursive: true });
  await writeFile(path.join(ambientHome, ".hermes", "config.yaml"), "model: {}\n");
  for (const home of [ambientHome, f.userHome]) {
    await mkdir(path.join(home, ".claude"));
    await mkdir(path.join(home, ".codex"));
  }
  return { ...f, ambientHome };
}

test("native Hermes discovery and explicit Antigravity and Grok copies", async (t) => {
  const f = await homeIsolationFixture(t);
  const localAppData = path.join(f.directory, "appdata");
  const native = path.join(localAppData, "Hermes");
  const windows = { platform: "win32", localAppData, home: f.userHome };
  assert.equal(await resolveHermesHome(windows), path.join(f.userHome, ".hermes"));
  await mkdir(native, { recursive: true });
  assert.equal(await resolveHermesHome(windows), native);
  assert.equal(await resolveHermesHome({ ...windows, hermesHome: f.hermesHome }), f.hermesHome);
  await mkdir(path.join(f.userHome, ".gemini"));
  await mkdir(path.join(f.userHome, ".grok"));
  const defaultClients = await installLocalSkills({ root: f.root, userHome: f.userHome, dryRun: true });
  assert.deepEqual(defaultClients.clients.map(({ name }) => name), ["claude-code", "codex"]);
  const options = { root: f.root, userHome: f.userHome, clients: ["agy", "grok"] };
  await installLocalSkills(options);
  await sourceAndDestinationMatch(f.source, path.join(f.userHome, ".gemini", "config", "skills", "demo"));
  const grok = path.join(f.userHome, ".grok", "skills", "demo");
  await sourceAndDestinationMatch(f.source, grok);
  await assert.rejects(fs.lstat(path.join(f.userHome, ".claude", "skills")), { code: "ENOENT" });
  await assert.rejects(installLocalSkills(options), /Use --update/);
  await writeFile(path.join(grok, "local.md"), "Preserve via backup\n");
  const updated = await installLocalSkills({ ...options, update: true });
  assert.equal(updated.backups.length, 2);
  const backup = updated.backups.find(({client,skill}) => client === "grok" && skill === "demo");
  assert.ok(backup);
  assert.equal(await readFile(path.join(backup.path,"local.md"),"utf8"), "Preserve via backup\n");
  await assert.rejects(fs.lstat(path.join(grok,"local.md")), {code:"ENOENT"});
  await sourceAndDestinationMatch(f.source, grok);
});

test("Windows client-only install never probes ambient Hermes storage", async (t) => {
  const f = await homeIsolationFixture(t);
  const ambient = path.join(f.ambientHome,"AppData","Local");
  const native = path.join(ambient,"Hermes");
  await mkdir(native,{recursive:true});
  await writeFile(path.join(native,"config.yaml"), "model: ambient\n");
  const platform = Object.getOwnPropertyDescriptor(process,"platform");
  const priorAppData = process.env.LOCALAPPDATA;
  const lstat = fs.lstat;
  const blocked = t.mock.method(fs,"lstat",(file,...args) => file === native
    ? Promise.reject(Object.assign(new Error("ambient Hermes access denied"),{code:"EACCES"})) : lstat(file,...args));
  syncBuiltinESMExports();
  try {
    Object.defineProperty(process,"platform",{...platform,value:"win32"});
    process.env.LOCALAPPDATA = ambient;
    await assert.rejects(resolveHermesHome(), {code:"EACCES"});
    const result = await installLocalSkills({root:f.root,userHome:f.userHome,clients:["codex"],dryRun:true});
    assert.deepEqual(result.clients.map(({name}) => name),["codex"]);
    assert.equal(blocked.mock.calls.filter(({arguments:args}) => args[0]===native).length,1);
  } finally {
    Object.defineProperty(process,"platform",platform);
    if(priorAppData===undefined) delete process.env.LOCALAPPDATA; else process.env.LOCALAPPDATA=priorAppData;
    blocked.mock.restore();
    syncBuiltinESMExports();
  }
});

test("an explicit home root alone isolates API installation to its target family", async (t) => {
  for (const option of ["hermesHome", "userHome"]) await t.test(option, async (t) => {
    const f = await homeIsolationFixture(t);
    t.mock.method(os, "homedir", () => f.ambientHome);

    const result = await installLocalSkills({ root: f.root, [option]: f[option] });

    assert.deepEqual(result.profiles.map(({ name }) => name), option === "hermesHome" ? ["default", "named"] : []);
    assert.deepEqual(result.clients.map(({ name }) => name), option === "userHome" ? ["claude-code", "codex"] : []);
    for (const directory of [".hermes", ".claude", ".codex", ".agents"]) {
      await assert.rejects(stat(path.join(f.ambientHome, directory, "skills")), { code: "ENOENT" });
    }
    for (const entry of result.plan) await sourceAndDestinationMatch(f.source, entry.destination);
  });
});

test("CLI home-root isolation applies to --all and explicit selectors opt in to other targets", async (t) => {
  const f = await homeIsolationFixture(t);
  const hermes = ["--hermes-home", f.hermesHome];
  const user = ["--user-home", f.userHome];
  const profiles = ["default", "named"];
  const clients = ["claude-code", "codex"];
  const cases = [
    [[], ["default", ...clients]],
    [hermes, profiles],
    [[...hermes, "--all"], profiles],
    [user, clients],
    [[...user, "--all"], clients],
    [[...hermes, "--client", "codex"], ["codex"]],
    [[...user, "--profile", "default"], ["default"]],
    [[...hermes, "--profile", "named", "--client", "codex"], ["named", "codex"]],
    [[...user, "--profile", "default", "--client", "claude-code"], ["default", "claude-code"]],
    [[...hermes, ...user], [...profiles, ...clients]],
  ];
  for (const [args, expected] of cases) await t.test(args.join(" ") || "default roots", () => {
    const output = execFixtureSync(process.execPath, [script, ...args, "--dry-run"], {
      cwd: f.root, encoding: "utf8", env: { ...process.env, HOME: f.ambientHome, USERPROFILE: f.ambientHome },
    });
    assert.deepEqual([...output.matchAll(/Would install 9 skill packages into ([\w-]+)\./g)].map((match) => match[1]), expected);
  });
});

test("installs every complete package into default and recognized named profiles", async (t) => {
  const f = await fixture(t);
  const result = await installLocalSkills(installOptions(f));

  assert.deepEqual(result.profiles.map((profile) => profile.name), ["default", "named"]);
  assert.equal(result.copied, 2);
  for (const profile of ["default", "named"]) {
    await sourceAndDestinationMatch(
      f.source,
      path.join(f.hermesHome, ...(profile === "default" ? [] : ["profiles", profile]), "skills", "software-development", "demo"),
    );
  }
  await assert.rejects(stat(path.join(f.hermesHome, "profiles", "ignored", "skills")));
});

test("installs complete packages into existing global Claude Code and Codex directories", async (t) => {
  const f = await fixture(t);
  await mkdir(path.join(f.userHome, ".claude"));
  await mkdir(path.join(f.userHome, ".codex"));

  const result = await installLocalSkills(installOptions(f));

  assert.deepEqual(result.clients.map((client) => client.name), ["claude-code", "codex"]);
  for (const destination of [path.join(f.userHome, ".claude", "skills", "demo"), path.join(f.userHome, ".agents", "skills", "demo")]) {
    await sourceAndDestinationMatch(f.source, destination);
  }
  await assert.rejects(stat(path.join(f.root, ".claude", "skills")));
  await assert.rejects(stat(path.join(f.root, ".agents", "skills")));
});

test("omits absent native clients without creating their configuration directories", async (t) => {
  const f = await fixture(t);

  const result = await installLocalSkills(installOptions(f));

  assert.deepEqual(result.clients, []);
  await assert.rejects(stat(path.join(f.userHome, ".claude")));
  await assert.rejects(stat(path.join(f.userHome, ".agents")));
});

test("limits native installation to an explicitly selected detected client", async (t) => {
  const f = await fixture(t);
  await mkdir(path.join(f.userHome, ".claude"));
  await mkdir(path.join(f.userHome, ".codex"));

  const result = await installLocalSkills(installOptions(f, { clients: ["codex"] }));

  assert.deepEqual(result.profiles, []);
  assert.deepEqual(result.clients.map((client) => client.name), ["codex"]);
  await sourceAndDestinationMatch(f.source, path.join(f.userHome, ".agents", "skills", "demo"));
  await assert.rejects(stat(path.join(f.userHome, ".claude", "skills", "demo")));
  await assert.rejects(stat(path.join(f.hermesHome, "skills", "software-development", "demo")));
});

test("preflights a native client collision before changing Hermes profiles", async (t) => {
  const f = await fixture(t);
  const collision = path.join(f.userHome, ".claude", "skills", "demo");
  await mkdir(collision, { recursive: true });
  await writeFile(path.join(collision, "SKILL.md"), "Operator edits.\n");

  await assert.rejects(installLocalSkills(installOptions(f)), /claude-code: demo/);

  assert.equal(await readFile(path.join(collision, "SKILL.md"), "utf8"), "Operator edits.\n");
  await assert.rejects(stat(path.join(f.hermesHome, "skills", "software-development", "demo")));
});

test("native client dry runs write nothing and explicit updates preserve full backups", async (t) => {
  const f = await fixture(t);
  await mkdir(path.join(f.userHome, ".claude"));
  const options = installOptions(f, { clients: ["claude-code"] });
  const destination = path.join(f.userHome, ".claude", "skills", "demo");

  const preview = await installLocalSkills({ ...options, dryRun: true });
  assert.equal(preview.copied, 0);
  await assert.rejects(stat(destination));

  await installLocalSkills(options);
  await writeFile(path.join(destination, "references", "guide.md"), "Local edits.\n");
  await writeFile(path.join(destination, "obsolete.md"), "Removed upstream.\n");
  const result = await installLocalSkills({ ...options, update: true });

  assert.equal(result.installed, 0);
  assert.equal(result.updated, 1);
  assert.equal(result.backups.length, 1);
  await sourceAndDestinationMatch(f.source, destination);
  assert.equal(await readFile(path.join(result.backups[0].path, "references", "guide.md"), "utf8"), "Local edits.\n");
  assert.equal(await readFile(path.join(result.backups[0].path, "obsolete.md"), "utf8"), "Removed upstream.\n");
});

test("purges only the seven historical packages with explicit authority and preserves their backup", async (t) => {
  const f = await fixture(t);
  const historical = [
    "application-records",
    "phased-plan-closeout",
    "phased-plan-design",
    "phased-plan-execution",
    "phased-plan-next",
    "phased-plan-overview",
    "phased-plan-refactoring",
  ];
  const skills = path.join(f.hermesHome, "skills", "software-development");
  for (const name of historical) {
    const directory = path.join(skills, name);
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, "SKILL.md"), `---\nname: ${name}\ndescription: Historical workflow.\nversion: 1.0.0\n---\n# Historical\n`);
  }
  await writeFile(path.join(skills, "phased-plan-next", "local-notes.md"), "Preserve local edits.\n");
  const unrelated = path.join(f.hermesHome, "skills", "software-development", "personal-workflow");
  await mkdir(unrelated);
  await writeFile(path.join(unrelated, "SKILL.md"), "Personal skill.\n");
  const registration = {
    source: "well-known",
    identifier: "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/phased-plan-next",
    install_path: "software-development/phased-plan-next",
  };
  await mkdir(path.join(f.hermesHome, "skills", ".hub"), { recursive: true });
  await writeFile(path.join(f.hermesHome, "skills", ".hub", "lock.json"), JSON.stringify({ version: 1, installed: { "phased-plan-next": registration } }));
  const options = installOptions(f, { profiles: ["default"] });

  await installLocalSkills(options);
  for (const name of historical) await stat(path.join(skills, name));

  const preview = await installLocalSkills({ ...options, update: true, purge: true, dryRun: true });
  assert.equal(preview.purged, 0);
  assert.deepEqual(preview.purgePlan.map((entry) => entry.legacy.name), historical);
  for (const name of historical) await stat(path.join(skills, name));

  const result = await installLocalSkills({ ...options, update: true, purge: true });

  assert.equal(result.purged, historical.length);
  assert.deepEqual(result.purgePlan.map((entry) => entry.legacy.name), historical);
  for (const name of historical) await assert.rejects(stat(path.join(skills, name)));
  assert.equal(await readFile(path.join(unrelated, "SKILL.md"), "utf8"), "Personal skill.\n");
  const packageBackup = result.backups.find((backup) => backup.skill === "phased-plan-next" && backup.target === "default");
  assert.equal(await readFile(path.join(packageBackup.path, "local-notes.md"), "utf8"), "Preserve local edits.\n");
  const registrationBackup = result.backups.find((backup) => backup.kind === "retired-registration" && backup.skill === "phased-plan-next");
  assert.deepEqual(JSON.parse(await readFile(registrationBackup.path, "utf8")), registration);
  const lock = JSON.parse(await readFile(path.join(f.hermesHome, "skills", ".hub", "lock.json"), "utf8"));
  assert.equal(lock.installed["phased-plan-next"], undefined);
});

test("purge rollback reports only preserved backups and warns of earlier partial changes", async (t) => {
  for (const failure of ["registration backup", "registration removal"]) await t.test(failure, async (t) => {
    const f = await fixture(t);
    const options = installOptions(f, { profiles: ["default"] });
    await installLocalSkills(options);
    const skills = path.join(f.hermesHome, "skills", "software-development");
    await writeFile(path.join(skills, "demo", "SKILL.md"), "Local demo edits.\n");
    for (const name of ["application-records", "phased-plan-next"]) {
      await mkdir(path.join(skills, name));
      await writeFile(path.join(skills, name, "SKILL.md"), `Local ${name} edits.\n`);
    }
    const lockFile = path.join(f.hermesHome, "skills", ".hub", "lock.json");
    const lock = JSON.parse(await readFile(lockFile, "utf8"));
    const registration = {
      source: "well-known",
      identifier: "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/phased-plan-next",
      install_path: "software-development/phased-plan-next",
    };
    lock.installed["phased-plan-next"] = registration;
    await writeFile(lockFile, JSON.stringify(lock));

    // Fail deterministically at real I/O boundaries, before or after the
    // registration backup exists; the package has already been moved away.
    const originalWriteFile = fs.writeFile;
    let registrationBackup;
    t.mock.method(fs, "writeFile", async (file, ...args) => {
      if (String(file).includes(`${path.sep}retired-hermes-registrations${path.sep}`)) {
        registrationBackup = file;
        if (failure === "registration backup") throw new Error("Injected registration backup failure");
      } else if (registrationBackup && path.basename(file).startsWith(".lock-")) {
        throw new Error("Injected registration removal failure");
      }
      return originalWriteFile(file, ...args);
    });
    syncBuiltinESMExports();
    t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });

    let stopped;
    await assert.rejects(installLocalSkills({ ...options, update: true, purge: true }), (error) => {
      stopped = error;
      assert.equal(error.cause.message, `Injected ${failure} failure`);
      return true;
    });
    await sourceAndDestinationMatch(f.source, path.join(skills, "demo"));
    await assert.rejects(stat(path.join(skills, "application-records")), { code: "ENOENT" });
    assert.equal(await readFile(path.join(skills, "phased-plan-next", "SKILL.md"), "utf8"), "Local phased-plan-next edits.\n");
    assert.deepEqual(JSON.parse(await readFile(lockFile, "utf8")).installed["phased-plan-next"], registration);
    const batch = path.dirname(path.dirname(path.dirname(registrationBackup)));
    await assert.rejects(stat(path.join(batch, "software-development", "phased-plan-next")), { code: "ENOENT" });

    await t.test("only existing backup paths are reported", async () => {
      const reported = stopped.message.split("Preserved backup locations: ")[1].split(", ");
      const expected = ["demo", "application-records"].map((name) => path.join(batch, "software-development", name));
      if (failure === "registration removal") expected.push(registrationBackup);
      assert.deepEqual(reported, expected);
      for (const file of reported) await stat(file);
      assert.equal(await readFile(path.join(expected[0], "SKILL.md"), "utf8"), "Local demo edits.\n");
      assert.equal(await readFile(path.join(expected[1], "SKILL.md"), "utf8"), "Local application-records edits.\n");
      if (failure === "registration removal") assert.deepEqual(JSON.parse(await readFile(registrationBackup, "utf8")), registration);
    });
    await t.test("failure text includes earlier purges", () => {
      assert.match(stopped.message, /Earlier packages may already be installed, updated, or purged\./);
    });
  });
});

test("purge refuses a historical package with another Hermes source registration", async (t) => {
  const f = await fixture(t);
  const destination = path.join(f.hermesHome, "skills", "software-development", "phased-plan-next");
  await mkdir(destination, { recursive: true });
  await writeFile(path.join(destination, "SKILL.md"), "Historical package.\n");
  await mkdir(path.join(f.hermesHome, "skills", ".hub"), { recursive: true });
  await writeFile(path.join(f.hermesHome, "skills", ".hub", "lock.json"), JSON.stringify({
    version: 1,
    installed: { "phased-plan-next": { source: "github", identifier: "other/project", install_path: "software-development/phased-plan-next" } },
  }));

  await assert.rejects(installLocalSkills(installOptions(f, { profiles: ["default"], purge: true })), /Conflicting Hermes hub registration/);

  await stat(destination);
});

test("purge uses a flat native client path and leaves no Hermes registration", async (t) => {
  const f = await fixture(t);
  await mkdir(path.join(f.userHome, ".claude"));
  const destination = path.join(f.userHome, ".claude", "skills", "phased-plan-next");
  await mkdir(destination, { recursive: true });
  await writeFile(path.join(destination, "SKILL.md"), "Historical package.\n");
  await writeFile(path.join(destination, "local-notes.md"), "Preserve native edits.\n");

  const result = await installLocalSkills(installOptions(f, { clients: ["claude-code"], purge: true }));

  assert.equal(result.purged, 1);
  await assert.rejects(stat(destination));
  const backup = result.backups.find((entry) => entry.kind === "retired-package");
  assert.equal(await readFile(path.join(backup.path, "local-notes.md"), "utf8"), "Preserve native edits.\n");
  assert.equal(result.backups.some((entry) => entry.kind === "retired-registration"), false);
  await assert.rejects(stat(path.join(f.userHome, ".claude", "skills", ".hub")));
});

test("limits installation to explicitly selected profiles", async (t) => {
  const f = await fixture(t);
  const result = await installLocalSkills(installOptions(f, { profiles: ["named"] }));

  assert.deepEqual(result.profiles.map((profile) => profile.name), ["named"]);
  assert.equal(result.copied, 1);
  await sourceAndDestinationMatch(f.source, path.join(f.hermesHome, "profiles", "named", "skills", "software-development", "demo"));
  await assert.rejects(stat(path.join(f.hermesHome, "skills", "software-development", "demo")));
});

test("preflights collisions across every selected profile before copying", async (t) => {
  const f = await fixture(t);
  const existing = path.join(f.hermesHome, "skills", "software-development", "demo");
  await mkdir(existing, { recursive: true });
  await writeFile(path.join(existing, "SKILL.md"), "Operator edits.\n");

  await assert.rejects(
    installLocalSkills(installOptions(f)),
    /Refusing to overwrite existing skill packages:[\s\S]*default: software-development\/demo/,
  );
  assert.equal(await readFile(path.join(existing, "SKILL.md"), "utf8"), "Operator edits.\n");
  await assert.rejects(stat(path.join(f.hermesHome, "profiles", "named", "skills", "software-development", "demo")));
});

test("CLI accepts repeated --profile arguments and reports a dry run", async (t) => {
  const f = await fixture(t);
  const output = execFixtureSync(
    process.execPath,
    [script, "--hermes-home", f.hermesHome, "--profile", "default", "--profile", "named", "--dry-run"],
    { cwd: f.root, encoding: "utf8" },
  );

  assert.match(output, /Would install 9 skill packages into default\./);
  assert.match(output, /Would install 9 skill packages into named\./);
  await assert.rejects(stat(path.join(f.hermesHome, "profiles", "named", "skills", "software-development", "demo")));
});

test("CLI installs only a selected detected native client", async (t) => {
  const f = await fixture(t);
  await mkdir(path.join(f.userHome, ".codex"));
  const output = execFixtureSync(
    process.execPath,
    [script, "--hermes-home", f.hermesHome, "--user-home", f.userHome, "--client", "codex", "--dry-run"],
    { cwd: f.root, encoding: "utf8" },
  );

  assert.match(output, /Would install 9 skill packages into codex\./);
  await assert.rejects(stat(path.join(f.userHome, ".agents", "skills", "demo")));
  await assert.rejects(stat(path.join(f.hermesHome, "skills", "software-development", "demo")));
});

test("update replaces complete packages, backs up local edits, and installs missing skills", async (t) => {
  const f = await fixture(t);
  await installLocalSkills(installOptions(f, { profiles: ["default"] }));
  const destination = path.join(f.hermesHome, "skills", "software-development", "demo");
  await writeFile(path.join(destination, "references", "guide.md"), "Local edits.\n");
  await writeFile(path.join(destination, "obsolete.md"), "Removed upstream.\n");
  const unrelated = path.join(f.hermesHome, "skills", "personal");
  await mkdir(unrelated);
  await writeFile(path.join(unrelated, "SKILL.md"), "Unrelated user skill.\n");

  const result = await installLocalSkills(installOptions(f, { update: true }));
  assert.equal(result.installed, 1);
  assert.equal(result.updated, 1);
  assert.equal(result.copied, 2);
  assert.equal(result.backups.length, 1);
  await sourceAndDestinationMatch(f.source, destination);
  await sourceAndDestinationMatch(f.source, path.join(f.hermesHome, "profiles", "named", "skills", "software-development", "demo"));
  await assert.rejects(stat(path.join(destination, "obsolete.md")));
  assert.equal(await readFile(path.join(result.backups[0].path, "references", "guide.md"), "utf8"), "Local edits.\n");
  assert.equal(await readFile(path.join(result.backups[0].path, "obsolete.md"), "utf8"), "Removed upstream.\n");
  assert.equal(await readFile(path.join(unrelated, "SKILL.md"), "utf8"), "Unrelated user skill.\n");
});

test("CLI update supports dry-run and updates all nine complete packages in selected scratch profiles", async (t) => {
  const f = await fixture(t);
  const args = [script, "--hermes-home", f.hermesHome, "--profile", "default", "--profile", "named"];
  execFixtureSync(process.execPath, args, { encoding: "utf8" });
  for (const home of [f.hermesHome, path.join(f.hermesHome, "profiles", "named")]) {
    const obsolete = path.join(home, "skills/software-development/git-commit-message/scripts");
    await mkdir(obsolete, { recursive: true });
    await writeFile(path.join(obsolete, "handoff.mjs"), "Obsolete dispatch helper.\n");
    await writeFile(path.join(obsolete, "herdr-pane-state.mjs"), "Obsolete pane monitor.\n");
  }
  const before = await readdir(f.hermesHome);
  const preview = execFixtureSync(process.execPath, [...args, "--update", "--dry-run"], { encoding: "utf8" });
  assert.match(preview, /Would install 0 and update 9 skill packages in default/);
  assert.match(preview, /Would install 0 and update 9 skill packages in named/);
  assert.deepEqual(await readdir(f.hermesHome), before);
  const output = execFixtureSync(process.execPath, [...args, "--update"], { encoding: "utf8" });
  assert.match(output, /Installed 0 and updated 9 skill packages in default/);
  assert.match(output, /Installed 0 and updated 9 skill packages in named/);
  assert.match(output, /Backup:/);
  for (const home of [f.hermesHome, path.join(f.hermesHome, "profiles", "named")]) {
    const sourceDir = fileURLToPath(new URL("../skills/software-development/git-commit-message/", import.meta.url));
    const destination = path.join(home, "skills/software-development/git-commit-message");
    assert.deepEqual(await readFile(path.join(destination, "SKILL.md")), await readFile(path.join(sourceDir, "SKILL.md")));
    assert.equal(await stat(path.join(destination, "scripts")).then(() => true, () => false), false);
    for (const [name, file] of [["release-train-supervisor", "scripts/handover-write.mjs"],
      ["wiki-delivery-sync", "templates/log.md"]]) {
      assert.deepEqual(await readFile(path.join(home, "skills/delivery-operations", name, file)),
        await readFile(new URL(`../skills/delivery-operations/${name}/${file}`, import.meta.url)));
    }
    assert.ok((await readdir(home)).every((name) => !name.startsWith(".skills-staging-")));
  }
});

test("update preflights symlink destinations and backup parents before changing any profile", async (t) => {
  for (const relative of ["skills", "skills/software-development", "skills/software-development/demo", ".skills-backups", "skills/.hub"]) {
    await t.test(relative, async (t) => {
      const f = await fixture(t);
      const outside = path.join(f.directory, "outside");
      await mkdir(outside);
      const link = path.join(f.hermesHome, relative);
      await mkdir(path.dirname(link), { recursive: true });
      await symlink(outside, link);
      if (relative === ".skills-backups") {
        const destination = path.join(f.hermesHome, "skills/software-development/demo");
        await mkdir(destination, { recursive: true });
        await writeFile(path.join(destination, "SKILL.md"), "Local copy");
      }
      await assert.rejects(installLocalSkills(installOptions(f, { update: true })), /symlink/);
      assert.deepEqual(await readdir(outside), []);
      await assert.rejects(stat(path.join(f.hermesHome, "profiles/named/skills")));
    });
  }
});

test("installer refuses destinations overlapping canonical skill source", async (t) => {
  const f = await fixture(t);
  await writeFile(path.join(f.root, "config.yaml"), "model: {}\n");
  const before = await readFile(path.join(f.source, "SKILL.md"));
  await assert.rejects(installLocalSkills(installOptions(f, { hermesHome: f.root, update: true })), /overlap/);
  assert.deepEqual(await readFile(path.join(f.source, "SKILL.md")), before);
});

test("local installs register the public update source and the exact installed hash without scanner claims", async (t) => {
  const f = await fixture(t);
  await installLocalSkills(installOptions(f));
  for (const home of [f.hermesHome, path.join(f.hermesHome, "profiles", "named")]) {
    const lock = JSON.parse(await readFile(path.join(home, "skills/.hub/lock.json"), "utf8"));
    const entry = lock.installed.demo;
    assert.equal(lock.version, 1);
    assert.equal(entry.source, "well-known");
    assert.equal(entry.identifier, "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/demo");
    assert.equal(entry.metadata.update_source, "https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/demo");
    assert.equal(entry.install_path, "software-development/demo");
    assert.deepEqual(entry.files, ["references/guide.md", "SKILL.md"]);
    assert.equal(entry.trust_level, "community");
    assert.equal(entry.scan_verdict, "unscanned");
    assert.deepEqual(entry.scan_provenance, {});
    assert.equal(entry.metadata.install_method, "local-checkout");
    assert.equal(entry.metadata.source_revision, undefined);
    const actualHash = execFixtureSync("python3", ["-c", "import hashlib,pathlib,sys; p=pathlib.Path(sys.argv[1]); h=hashlib.sha256(); [(h.update(f.relative_to(p).as_posix().encode()+b'\\0'),h.update(f.read_bytes())) for f in sorted(p.rglob('*'),key=lambda f:f.relative_to(p).as_posix()) if f.is_file()]; print('sha256:'+h.hexdigest()[:16])", path.join(home, "skills", entry.install_path)], { encoding: "utf8" }).trim();
    assert.equal(entry.content_hash, actualHash);
  }
});

test("updates refresh provenance, preserve unrelated entries, and dry-run leaves the lock unchanged", async (t) => {
  const f = await fixture(t);
  const options = installOptions(f, { profiles: ["default"] });
  await installLocalSkills(options);
  const file = path.join(f.hermesHome, "skills/.hub/lock.json");
  const old = JSON.parse(await readFile(file, "utf8"));
  const originalHash = old.installed.demo.content_hash;
  old.installed.personal = { source: "github", identifier: "someone/else/personal", install_path: "personal" };
  old.installed.demo.scan_verdict = "safe";
  old.installed.demo.scan_provenance = { scanner_version: "previous-scanner" };
  old.installed.demo.metadata.source_revision = "old-upstream-revision";
  await writeFile(file, JSON.stringify(old));
  await writeFile(path.join(f.source, "references/guide.md"), "New source bytes.\n");
  await installLocalSkills({ ...options, update: true, dryRun: true });
  assert.equal(await readFile(file, "utf8"), JSON.stringify(old));
  await installLocalSkills({ ...options, update: true });
  const updated = JSON.parse(await readFile(file, "utf8"));
  assert.deepEqual(updated.installed.personal, old.installed.personal);
  assert.notEqual(updated.installed.demo.content_hash, originalHash);
  assert.equal(updated.installed.demo.scan_verdict, "unscanned");
  assert.deepEqual(updated.installed.demo.scan_provenance, {});
  assert.equal(updated.installed.demo.metadata.source_revision, undefined);
  assert.equal(updated.installed.demo.installed_at, old.installed.demo.installed_at);
});

test("malformed, unsupported and conflicting hub records fail before any profile is changed", async (t) => {
  for (const [name, raw] of [
    ["malformed", "not json"],
    ["unsupported", JSON.stringify({ version: 2, installed: {} })],
    ["other source", JSON.stringify({ version: 1, installed: { demo: { source: "github", identifier: "another/repo/demo", install_path: "software-development/demo" } } })],
    ["other path", JSON.stringify({ version: 1, installed: { demo: { source: "well-known", identifier: "well-known:https://grewety.github.io/ai-coding-agent-skills/.well-known/skills/demo", install_path: "other/demo" } } })],
  ]) await t.test(name, async (t) => {
    const f = await fixture(t);
    const directory = path.join(f.hermesHome, "profiles/named/skills/.hub");
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, "lock.json"), raw);
    await assert.rejects(installLocalSkills(installOptions(f, { update: true })), /hub lock|hub registration/);
    await assert.rejects(stat(path.join(f.hermesHome, "skills")));
    assert.equal(await readFile(path.join(directory, "lock.json"), "utf8"), raw);
  });
});

test("hub lock symlinks are refused without modifying their target", async (t) => {
  const f = await fixture(t);
  const target = path.join(f.directory, "external-lock.json");
  await writeFile(target, '{"version":1,"installed":{}}');
  await mkdir(path.join(f.hermesHome, "skills/.hub"), { recursive: true });
  await symlink(target, path.join(f.hermesHome, "skills/.hub/lock.json"));
  await assert.rejects(installLocalSkills(installOptions(f)), /symlink/);
  assert.equal(await readFile(target, "utf8"), '{"version":1,"installed":{}}');
});

test("registration refuses a hub lock changed by another writer", async (t) => {
  const f = await fixture(t);
  const result = await installLocalSkills(installOptions(f, { profiles: ["default"] }));
  const lock = await loadHubLock(f.hermesHome);
  const changed = JSON.stringify({ ...lock.data, external_writer: true });
  await writeFile(lock.file, changed);
  await assert.rejects(recordLocalInstall(lock, result.packages[0], f.source), /lock changed/);
  assert.equal(await readFile(lock.file, "utf8"), changed);
});

const legacyUrl = "https://forgegod.github.io/ai-coding-agent-skills/.well-known/skills";
const currentUrl = "https://grewety.github.io/ai-coding-agent-skills/.well-known/skills";
const legacyEntry = (name, overrides = {}) => ({
  source: "well-known", identifier: `well-known:${legacyUrl}/${name}`,
  install_path: `software-development/${name}`, ...overrides,
});

async function seedNamedLock(f, installed) {
  const file = path.join(f.hermesHome, "profiles/named/skills/.hub/lock.json");
  await mkdir(path.dirname(file), { recursive: true });
  const raw = JSON.stringify({ version: 1, installed });
  await writeFile(file, raw);
  return { file, raw };
}

test("orphaned legacy registration requires explicit update across profiles", async (t) => {
  const f = await fixture(t);
  const { file, raw } = await seedNamedLock(f, { demo: legacyEntry("demo") });
  await assert.rejects(installLocalSkills(installOptions(f)), /legacy well-known registration requires explicit --update/);
  assert.equal(await readFile(file, "utf8"), raw);
  await assert.rejects(stat(path.join(f.hermesHome, "skills")), { code: "ENOENT" });
  await installLocalSkills(installOptions(f, { update: true }));
  await sourceAndDestinationMatch(f.source, path.join(f.hermesHome, "profiles/named/skills/software-development/demo"));
  assert.equal(JSON.parse(await readFile(file, "utf8")).installed.demo.identifier, `well-known:${currentUrl}/demo`);
});

test("legacy update previews without changes and preserves complete backup and unrelated provenance", async (t) => {
  const f = await fixture(t);
  const destination = path.join(f.hermesHome, "profiles/named/skills/software-development/demo");
  await cp(f.source, destination, { recursive: true });
  await writeFile(path.join(destination, "references/guide.md"), "Local edits.\n");
  await writeFile(path.join(destination, "obsolete.md"), "Obsolete.\n");
  const personal = { source: "github", identifier: "other/personal", install_path: "personal" };
  const entry = legacyEntry("demo", { installed_at: "2020-01-01", scan_verdict: "safe", scan_provenance: { old: true }, source_revision: "old", metadata: { source_revision: "old" } });
  const { file, raw } = await seedNamedLock(f, { demo: entry, personal });
  const options = installOptions(f, { update: true });
  await installLocalSkills({ ...options, dryRun: true });
  assert.equal(await readFile(file, "utf8"), raw);
  assert.equal(await readFile(path.join(destination, "references/guide.md"), "utf8"), "Local edits.\n");
  assert.equal(await readFile(path.join(destination, "obsolete.md"), "utf8"), "Obsolete.\n");
  const result = await installLocalSkills(options);
  await sourceAndDestinationMatch(f.source, destination);
  await assert.rejects(stat(path.join(destination, "obsolete.md")), { code: "ENOENT" });
  const backup = result.backups.find((item) => item.target === "named" && item.skill === "demo");
  assert.equal(await readFile(path.join(backup.path, "references/guide.md"), "utf8"), "Local edits.\n");
  assert.equal(await readFile(path.join(backup.path, "obsolete.md"), "utf8"), "Obsolete.\n");
  const updated = JSON.parse(await readFile(file, "utf8")).installed;
  assert.deepEqual(updated.personal, personal);
  assert.equal(updated.demo.installed_at, entry.installed_at);
  assert.equal(updated.demo.scan_verdict, "unscanned");
  assert.deepEqual(updated.demo.scan_provenance, {});
  assert.equal(updated.demo.source_revision, undefined);
  assert.equal(updated.demo.metadata.source_revision, undefined);
  assert.equal(updated.demo.identifier, `well-known:${currentUrl}/demo`);
  assert.equal(updated.demo.metadata.update_source, `${currentUrl}/demo`);
});

test("purge backs up legacy retired package and exact registration while preserving unrelated data", async (t) => {
  const f = await fixture(t);
  const base = path.join(f.hermesHome, "profiles/named/skills/software-development");
  const retired = path.join(base, "phased-plan-next");
  await mkdir(retired, { recursive: true });
  await writeFile(path.join(retired, "SKILL.md"), "Historical.\n");
  await writeFile(path.join(retired, "local.md"), "Local edits.\n");
  await mkdir(path.join(base, "personal"));
  await writeFile(path.join(base, "personal/SKILL.md"), "Personal.\n");
  const registration = legacyEntry("phased-plan-next", { metadata: { note: "keep" } });
  const personal = { source: "github", identifier: "other/personal", install_path: "personal" };
  const { file } = await seedNamedLock(f, { "phased-plan-next": registration, personal });
  const result = await installLocalSkills(installOptions(f, { profiles: ["named"], purge: true }));
  await assert.rejects(stat(retired), { code: "ENOENT" });
  assert.equal(await readFile(path.join(base, "personal/SKILL.md"), "utf8"), "Personal.\n");
  const packageBackup = result.backups.find((item) => item.kind === "retired-package");
  const registrationBackup = result.backups.find((item) => item.kind === "retired-registration");
  assert.match(packageBackup.path, /\.skills-backups/);
  assert.match(registrationBackup.path, /\.skills-backups/);
  assert.equal(await readFile(path.join(packageBackup.path, "SKILL.md"), "utf8"), "Historical.\n");
  assert.equal(await readFile(path.join(packageBackup.path, "local.md"), "utf8"), "Local edits.\n");
  assert.deepEqual(JSON.parse(await readFile(registrationBackup.path, "utf8")), registration);
  const installed = JSON.parse(await readFile(file, "utf8")).installed;
  assert.equal(installed["phased-plan-next"], undefined);
  assert.deepEqual(installed.personal, personal);
});

test("conflicting identifiers, sources and legacy paths block all selected profiles", async (t) => {
  for (const mode of ["default", "update", "purge"]) for (const conflict of ["source", "identifier", "legacy path"]) await t.test(`${mode}: ${conflict}`, async (t) => {
    const f = await fixture(t);
    const name = mode === "purge" ? "phased-plan-next" : "demo";
    const overrides = conflict === "source" ? { source: "github" } : conflict === "identifier" ? { identifier: "well-known:https://example.org/other" } : { install_path: `other/${name}` };
    const { file, raw } = await seedNamedLock(f, { [name]: legacyEntry(name, overrides) });
    if (mode === "purge") {
      const retired = path.join(f.hermesHome, "profiles/named/skills/software-development", name);
      await mkdir(retired, { recursive: true });
      await writeFile(path.join(retired, "SKILL.md"), "Historical.\n");
    }
    await assert.rejects(installLocalSkills(installOptions(f, { update: mode === "update", purge: mode === "purge" })), /Conflicting Hermes hub registration/);
    assert.equal(await readFile(file, "utf8"), raw);
    await assert.rejects(stat(path.join(f.hermesHome, "skills")), { code: "ENOENT" });
    if (mode === "purge") assert.equal(await readFile(path.join(f.hermesHome, "profiles/named/skills/software-development", name, "SKILL.md"), "utf8"), "Historical.\n");
  });
});

test("provenance helpers require explicit legacy authority and exact source and path", async (t) => {
  const f = await fixture(t);
  const skill = { name: "demo", relativePath: path.join("software-development", "demo"), files: ["SKILL.md"] };
  for (const [label, entry, allowed] of [
    ["legacy", legacyEntry("demo"), true],
    ["other identifier", legacyEntry("demo", { identifier: "well-known:https://example.org/demo" }), false],
    ["other source", legacyEntry("demo", { source: "github" }), false],
    ["other path", legacyEntry("demo", { install_path: "other/demo" }), false],
  ]) await t.test(label, async () => {
    const { file, raw } = await seedNamedLock(f, { demo: entry });
    const lock = await loadHubLock(path.join(f.hermesHome, "profiles/named"));
    assert.throws(() => checkRegistration(lock, skill), /Conflicting/);
    await assert.rejects(recordLocalInstall(lock, skill, f.source), /Conflicting/);
    await assert.rejects(removeRegistration(lock, skill), /Conflicting/);
    if (allowed) {
      checkRegistration(lock, skill, { allowLegacy: true });
      await recordLocalInstall(lock, skill, f.source, { allowLegacy: true });
      assert.equal(lock.data.installed.demo.identifier, `well-known:${currentUrl}/demo`);
      await writeFile(file, raw);
      const again = await loadHubLock(path.join(f.hermesHome, "profiles/named"));
      assert.deepEqual(await removeRegistration(again, skill, { allowLegacy: true }), entry);
      assert.equal(again.data.installed.demo, undefined);
    } else {
      assert.throws(() => checkRegistration(lock, skill, { allowLegacy: true }), /Conflicting/);
      await assert.rejects(recordLocalInstall(lock, skill, f.source, { allowLegacy: true }), /Conflicting/);
      await assert.rejects(removeRegistration(lock, skill, { allowLegacy: true }), /Conflicting/);
      assert.equal(await readFile(file, "utf8"), raw);
    }
  });
});
