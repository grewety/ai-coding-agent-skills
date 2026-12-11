#!/usr/bin/env node
/**
 * Copy this checkout's complete skill packages into local agent profiles.
 *
 * Usage:
 *   node scripts/install-local-skills.mjs [--profile <name>]... [--client <name>]... [--update] [--dry-run]
 */
import { execFile } from "node:child_process";
import { constants } from "node:fs";
import { access, cp, lstat, mkdir, mkdtemp, readdir, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { parse } from "yaml";
import { discoverSkillPackages } from "./build-well-known-skills.mjs";
import { checkRegistration, loadHubLock, recordLocalInstall, removeRegistration } from "./hermes-skill-provenance.mjs";

const scriptRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const identityFiles = new Set(["config.yaml", ".env", "SOUL.md", "profile.yaml", "auth.json", "state.db"]);
const profileNamePattern = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const sharedStorage = ".agents";
const runFile = promisify(execFile);
const clientDefinitions = [
  { name: "claude-code", detectionDirectories: [".claude"], dedicatedStorage: ".claude", supportsSharedAgentsSkills: false },
  { name: "codex", detectionDirectories: [".codex"], dedicatedStorage: ".codex", supportsSharedAgentsSkills: true },
  { name: "agy", detectionDirectories: [".gemini"], dedicatedStorage: path.join(".gemini", "config"),
    supportsSharedAgentsSkills: true, minimumSharedVersion: "1.5.20", explicit: true },
  { name: "grok", detectionDirectories: [".grok"], dedicatedStorage: ".grok",
    supportsSharedAgentsSkills: false, secondaryStorage: [".claude"], reusePortableFrom: "claude-code", explicit: true },
  { name: "opencode", detectionDirectories: [".opencode", path.join(".config", "opencode")],
    dedicatedStorage: path.join(".config", "opencode"), secondaryStorage: [".claude"], supportsSharedAgentsSkills: true, observeOnly: true },
  { name: "pi", detectionDirectories: [".pi"], dedicatedStorage: path.join(".pi", "agent"), supportsSharedAgentsSkills: true, observeOnly: true },
  { name: "kilo", detectionDirectories: [".kilo", ".kilocode"], dedicatedStorage: ".kilo", legacyStorage: ".kilocode",
    supportsSharedAgentsSkills: false, observeOnly: true },
];
const installClients = new Map(clientDefinitions.filter(({ observeOnly }) => !observeOnly).map((definition) => [definition.name, definition]));
const retiredPackages = [
  "application-records",
  "phased-plan-closeout",
  "phased-plan-design",
  "phased-plan-execution",
  "phased-plan-next",
  "phased-plan-overview",
  "phased-plan-refactoring",
].map((name) => ({ name, relativePath: path.join("software-development", name) }));

async function directoryExists(directory) {
  const info = await lstat(directory).catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  return Boolean(info?.isDirectory());
}

async function isHermesProfile(directory) {
  if (!(await directoryExists(directory))) return false;
  for (const name of identityFiles) {
    const info = await lstat(path.join(directory, name)).catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (info?.isFile()) return true;
  }
  return false;
}

function validateProfileName(name) {
  if (name === "default") return;
  if (!profileNamePattern.test(name)) {
    throw new Error(`Invalid profile name: ${name}`);
  }
}

async function profilesAt(hermesHome, requestedProfiles) {
  if (requestedProfiles?.length) {
    const unique = [...new Set(requestedProfiles)];
    const profiles = [];
    for (const name of unique) {
      validateProfileName(name);
      const home = name === "default" ? hermesHome : path.join(hermesHome, "profiles", name);
      if (!(await isHermesProfile(home))) {
        throw new Error(`Profile '${name}' is not a local Hermes profile at ${home}`);
      }
      profiles.push({ name, home });
    }
    return profiles;
  }

  const profiles = [];
  if (await isHermesProfile(hermesHome)) profiles.push({ name: "default", home: hermesHome });
  const namedProfiles = path.join(hermesHome, "profiles");
  if (await directoryExists(namedProfiles)) {
    for (const entry of await readdir(namedProfiles, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith(".") || !profileNamePattern.test(entry.name)) continue;
      const home = path.join(namedProfiles, entry.name);
      if (await isHermesProfile(home)) profiles.push({ name: entry.name, home });
    }
  }
  profiles.sort((left, right) => left.name.localeCompare(right.name));
  return profiles;
}

async function detectedClient(userHome, definition) {
  for (const relative of definition.detectionDirectories) {
    const directory = path.join(userHome, relative);
    await assertDirectoryChain(userHome, directory);
    if (await directoryExists(directory)) return true;
  }
  return false;
}

async function probeClientVersion(name, checkout) {
  const executable = process.platform === "win32" ? `${name}.exe` : name;
  for (const directory of (process.env.PATH ?? "").split(path.delimiter)) {
    if (!path.isAbsolute(directory)) continue;
    const candidate = path.join(directory, executable);
    const resolved = await realpath(candidate).catch((error) => {
      if (error.code === "ENOENT" || error.code === "ENOTDIR") return null;
      throw error;
    });
    if (!resolved || within(checkout, resolved)) continue;
    await access(resolved, constants.X_OK);
    const { stdout } = await runFile(resolved, ["--version"], {
      cwd: path.dirname(resolved), timeout: 3000, maxBuffer: 4096, windowsHide: true,
    });
    return stdout;
  }
  return null;
}

async function checkClientVersion(definition, resolveClientVersion) {
  const minimum = definition.minimumSharedVersion;
  try {
    const value = await resolveClientVersion(definition.name);
    const match = typeof value === "string" && /^(?:(?:agy|antigravity)(?:\s+version)?\s+)?v?(\d+\.\d+\.\d+)(?:\+[\w.-]+)?$/i.exec(value.trim());
    if (!match) return { minimum, qualified: false, reason: value == null ? "executable missing" : "unverified version output" };
    const version = match[1];
    const parts = version.split(".").map(Number);
    if (!parts.every(Number.isSafeInteger)) return { minimum, qualified: false, reason: "unverified version output" };
    const baseline = minimum.split(".").map(Number);
    const difference = parts.map((part, index) => part - baseline[index]).find((part) => part !== 0) ?? 0;
    return { minimum, version, qualified: difference >= 0 };
  } catch {
    return { minimum, qualified: false, reason: "version query failed" };
  }
}

async function clientsAt(userHome, requestedClients, resolveClientVersion) {
  const names = requestedClients?.length ? [...new Set(requestedClients)] :
    [...installClients.values()].filter(({ explicit }) => !explicit).map(({ name }) => name);
  const clients = [];
  for (const name of names) {
    const definition = installClients.get(name);
    if (!definition) throw new Error(`Unknown client: ${name}`);
    if (!(await detectedClient(userHome, definition))) {
      if (requestedClients?.length) throw new Error(`Client '${name}' is not detected under ${userHome}`);
      continue;
    }
    const versionCheck = definition.minimumSharedVersion ? await checkClientVersion(definition, resolveClientVersion) : null;
    const supportsSharedAgentsSkills = definition.supportsSharedAgentsSkills && (versionCheck?.qualified ?? true);
    const portableStorage = supportsSharedAgentsSkills ? sharedStorage : definition.dedicatedStorage;
    const storageDirectory = path.join(userHome, portableStorage);
    clients.push({
      ...definition,
      name,
      home: userHome,
      supportsSharedAgentsSkills,
      portableStorage,
      versionCheck,
      storageDirectory,
      skillsDirectory: path.join(storageDirectory, "skills"),
      backupDirectory: path.join(storageDirectory, ".skills-backups"),
    });
  }
  return clients;
}

async function existing(pathname) {
  return (await lstat(pathname).catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  })) !== null;
}

async function assertDirectoryChain(base, destination) {
  const relative = path.relative(base, destination);
  if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error(`Destination escapes installation root: ${destination}`);
  let current = base;
  let lastDirectory = path.dirname(base);
  for (const part of ["", ...relative.split(path.sep).filter(Boolean)]) {
    current = path.join(current, part);
    const info = await lstat(current).catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (!info) break;
    if (info.isSymbolicLink()) throw new Error(`Refusing symlink destination: ${current}`);
    if (!info.isDirectory()) throw new Error(`Destination must be a directory: ${current}`);
    lastDirectory = current;
  }
  return lastDirectory;
}

function within(base, destination) {
  const relative = path.relative(base, destination);
  return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function pathKey(destination) {
  return process.platform === "win32" ? destination.toLowerCase() : destination;
}

async function canonicalDestination(base, destination) {
  const ancestor = await assertDirectoryChain(base, destination);
  return path.join(await realpath(ancestor), path.relative(ancestor, destination));
}

async function declaredClient(skill) {
  const source = await readFile(path.join(skill.directory, "SKILL.md"), "utf8");
  // Canonical discovery has already checked the frontmatter envelope.
  const fields = parse(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(source)[1]);
  const metadata = fields.metadata;
  if (!metadata || !Object.hasOwn(metadata, "local-install-client")) return undefined;
  const client = metadata["local-install-client"];
  if (typeof client !== "string" || !installClients.has(client)) {
    throw new Error(`Invalid metadata.local-install-client for ${skill.name}: expected a supported native client name`);
  }
  return client;
}

function nativeTarget(client, storage, userHome) {
  const directory = path.join(userHome, storage);
  return {
    kind: "client",
    name: client.name,
    client,
    base: userHome,
    skillsDirectory: path.join(directory, "skills"),
    backupDirectory: path.join(directory, ".skills-backups"),
    stagingDirectory: directory,
  };
}

function addOperation(operations, entry) {
  const { target } = entry;
  const key = pathKey(entry.canonical);
  const prior = operations.get(key);
  if (!prior) {
    operations.set(key, entry);
    return;
  }
  if (target.profile || prior.profile || target.key !== prior.target.key || entry.backup !== prior.backup ||
      (entry.skill ?? entry.legacy).name !== (prior.skill ?? prior.legacy).name) {
    throw new Error(`Incompatible install targets share a destination: ${entry.destination}`);
  }
  if (!prior.clients.some(({ name }) => name === target.client.name)) prior.clients.push(target.client);
}

function staleStorage(client, selectedStorage) {
  if (selectedStorage === sharedStorage) return client.dedicatedStorage;
  if (client.reusePortableFrom && selectedStorage !== client.dedicatedStorage) return client.dedicatedStorage;
  if (client.supportsSharedAgentsSkills || client.minimumSharedVersion) return sharedStorage;
  return null;
}

async function discoveryConflicts(plan, userHome, update) {
  const warnings = [];
  const blockers = [];
  const nativePlan = plan.filter(({ client }) => client);
  if (!nativePlan.length) return { warnings, blockers };
  const projected = new Set(nativePlan.map(({ canonical }) => pathKey(canonical)));
  const available = async (directory) => {
    const canonical = await canonicalDestination(userHome, directory);
    return projected.has(pathKey(canonical)) || await existing(directory);
  };
  for (const { clients, skill, target, destination } of nativePlan) {
    for (const client of clients) {
      const selectedStorage = path.relative(userHome, target.stagingDirectory);
      const offRoute = staleStorage(client, selectedStorage);
      if (offRoute && offRoute !== selectedStorage) {
        const competing = path.join(userHome, offRoute, "skills", skill.name);
        const canonical = await canonicalDestination(userHome, competing);
        if (await existing(competing)) {
          const message = `${client.name}: stale off-route copy of ${skill.name} at ${competing}; planned destination: ${destination}`;
          if (!update && !projected.has(pathKey(canonical))) blockers.push(`${message} (requires --update; off-route copy is preserved)`);
          else warnings.push(message);
        }
      }
      for (const storage of client.secondaryStorage ?? []) {
        if (storage === selectedStorage) continue;
        const competing = path.join(userHome, storage, "skills", skill.name);
        try {
          if (await available(competing)) warnings.push(`${client.name}: duplicate discovery of ${skill.name} at ${destination} and ${competing}`);
        } catch (error) {
          warnings.push(`${client.name}: could not inspect secondary discovery path ${competing}: ${error.message}`);
        }
      }
    }
  }
  const packages = [...new Set(nativePlan.map(({ skill }) => skill.name))];
  for (const observer of clientDefinitions.filter(({ observeOnly, supportsSharedAgentsSkills }) => observeOnly && supportsSharedAgentsSkills)) {
    try {
      if (!(await detectedClient(userHome, observer))) continue;
      for (const name of packages) {
        const paths = [];
        for (const storage of [sharedStorage, observer.dedicatedStorage, ...(observer.secondaryStorage ?? [])]) {
          const directory = path.join(userHome, storage, "skills", name);
          if (await available(directory)) paths.push(directory);
        }
        if (paths.length > 1) warnings.push(`${observer.name}: duplicate discovery of ${name} at ${paths.join(" and ")}`);
      }
    } catch (error) {
      warnings.push(`${observer.name}: could not inspect secondary discovery: ${error.message}`);
    }
  }
  return { warnings, blockers };
}

/**
 * Resolve the platform's default Hermes profile root.
 */
export async function resolveHermesHome({ hermesHome, platform = process.platform, localAppData = process.env.LOCALAPPDATA, home = os.homedir() } = {}) {
  if (hermesHome !== undefined) return path.resolve(hermesHome);
  if (platform === "win32" && localAppData && path.isAbsolute(localAppData)) {
    const native = path.join(localAppData, "Hermes");
    if (await directoryExists(native)) return native;
  }
  return path.join(home, ".hermes");
}

export async function installLocalSkills({
  root = scriptRoot,
  hermesHome,
  userHome,
  profiles: requestedProfiles,
  clients: requestedClients,
  dryRun = false,
  update = false,
  purge = false,
  resolveClientVersion,
  reportPlan,
} = {}) {
  const packages = await discoverSkillPackages({ root });
  const checkout = await realpath(root);
  const source = await realpath(path.join(root, "skills"));
  const packageClients = new Map();
  for (const skill of packages) packageClients.set(skill.name, await declaredClient(skill));
  const user = path.resolve(userHome === undefined ? os.homedir() : userHome);
  const hasSelectors = requestedProfiles?.length || requestedClients?.length;
  const selectProfiles = hasSelectors ? requestedProfiles?.length : hermesHome !== undefined || userHome === undefined;
  const selectClients = hasSelectors ? requestedClients?.length : userHome !== undefined || hermesHome === undefined;
  const home = selectProfiles ? await resolveHermesHome({ hermesHome }) : null;
  const profiles = selectProfiles ? await profilesAt(home, requestedProfiles) : [];
  const clients = selectClients ? await clientsAt(user, requestedClients, resolveClientVersion ?? ((name) => probeClientVersion(name, checkout))) : [];
  if (!profiles.length && !clients.length) {
    const roots = [home, selectClients && user].filter(Boolean).join(" and ");
    throw new Error(`No local Hermes profiles or supported client configurations found under ${roots}`);
  }
  const collisions = [];
  const installs = new Map();
  const retirements = new Map();
  const batch = randomUUID();
  const locks = new Map();

  const profileTargets = profiles.map((profile) => ({
      key: `profile:${profile.name}`,
      kind: "hermes",
      name: profile.name,
      profile,
      home: profile.home,
      base: home,
      skillsDirectory: path.join(profile.home, "skills"),
      backupDirectory: path.join(profile.home, ".skills-backups"),
      stagingDirectory: profile.home,
  }));
  async function checkedPath(target, destination, operation) {
    const canonical = await canonicalDestination(target.base, destination);
    if (within(source, canonical) || within(canonical, source)) {
      throw new Error(`${operation} destination must not overlap canonical skill source: ${destination}`);
    }
    if (within(checkout, canonical)) throw new Error(`${operation} destination must not be inside project checkout: ${destination}`);
    return canonical;
  }

  async function addInstall(target, skill) {
    const lock = target.profile && locks.get(target.profile.name);
    if (lock) checkRegistration(lock, skill, { allowLegacy: update });
    const relativePath = target.profile ? skill.relativePath : skill.name;
    const destination = path.join(target.skillsDirectory, relativePath);
    const canonical = await checkedPath(target, destination, "Installation");
    const present = await existing(destination);
    const backup = present ? path.join(target.backupDirectory, batch, relativePath) : null;
    if (backup && update) await checkedPath(target, backup, "Backup");
    const client = target.client;
    addOperation(installs, { target, profile: target.profile, client, clients: client ? [client] : [],
      skill, relativePath, destination, canonical, action: present ? "update" : "install", backup });
  }

  for (const profile of profiles) {
    await assertDirectoryChain(home, path.join(profile.home, "skills", ".hub"));
    const lock = await loadHubLock(profile.home);
    locks.set(profile.name, lock);
  }
  for (const target of profileTargets) {
    for (const skill of packages) await addInstall(target, skill);
  }
  const selectedClients = new Map(clients.map((client) => [client.name, client]));
  for (const client of clients) {
    const compatible = selectedClients.get(client.reusePortableFrom);
    for (const skill of packages) {
      const declared = packageClients.get(skill.name);
      if (declared && declared !== client.name) continue;
      const storage = declared ? client.dedicatedStorage : compatible?.portableStorage ?? client.portableStorage;
      const target = nativeTarget(client, storage, user);
      const canonicalStorage = await checkedPath(target, target.stagingDirectory, "Staging");
      target.key = `client:${pathKey(canonicalStorage)}`;
      await addInstall(target, skill);
    }
  }
  const plan = [...installs.values()];
  if (!update) {
    for (const { target, clients: attributed, relativePath, action, destination } of plan) {
      if (action !== "update") continue;
      const label = attributed.length ? attributed.map(({ name }) => name).join(", ") : target.name;
      collisions.push(`${label}: ${relativePath.split(path.sep).join("/")} at ${destination}`);
    }
  }
  const { warnings, blockers } = await discoveryConflicts(plan, user, update);
  collisions.push(...blockers);
  if (purge) {
    const targets = [...profileTargets];
    for (const client of clients) {
      const storage = new Set([client.portableStorage]);
      if (client.minimumSharedVersion) storage.add(client.dedicatedStorage);
      for (const directory of storage) {
        const target = nativeTarget(client, directory, user);
        target.key = `client:${pathKey(await canonicalDestination(user, target.stagingDirectory))}`;
        targets.push(target);
      }
    }
    for (const target of targets) {
      const lock = target.profile ? locks.get(target.profile.name) : null;
      for (const legacy of retiredPackages) {
        const relativePath = target.kind === "hermes" ? legacy.relativePath : legacy.name;
        const destination = path.join(target.skillsDirectory, relativePath);
        const canonical = await checkedPath(target, destination, "Retirement");
        if (!(await existing(destination))) continue;
        const registration = lock?.data.installed[legacy.name];
        if (registration) checkRegistration(lock, legacy, { allowLegacy: true });
        const backup = path.join(target.backupDirectory, batch, relativePath);
        await checkedPath(target, backup, "Backup");
        const registrationBackup = registration
          ? path.join(target.backupDirectory, batch, "retired-hermes-registrations", `${relativePath}.json`)
          : null;
        if (registrationBackup) await checkedPath(target, path.dirname(registrationBackup), "Registration backup");
        if (installs.has(pathKey(canonical))) throw new Error(`Installation and retirement share a destination: ${destination}`);
        const client = target.client;
        addOperation(retirements, { target, profile: target.profile, client, clients: client ? [client] : [],
          legacy, relativePath, destination, canonical, backup, registration, registrationBackup });
      }
    }
  }
  const purgePlan = [...retirements.values()];
  reportPlan?.({ clients, plan, collisions, warnings });
  if (!dryRun && collisions.length) {
    throw new Error(`Refusing to overwrite existing skill packages:\n${collisions.map((entry) => `- ${entry}`).join("\n")}\nUse --update to back up and replace eligible local copies.`);
  }

  const backups = [];
  let installed = 0;
  let updated = 0;
  let purged = 0;
  if (!dryRun) {
    const staging = new Map();
    try {
      // Same-filesystem staging allows package-directory renames. Finish copying
      // every package before touching any installed package.
      for (const target of new Map(plan.map(({ target }) => [target.key, target])).values()) {
        await assertDirectoryChain(target.base, target.stagingDirectory);
        await mkdir(target.stagingDirectory, { recursive: true });
        await assertDirectoryChain(target.base, target.stagingDirectory);
        staging.set(target.key, await mkdtemp(path.join(target.stagingDirectory, ".skills-staging-")));
      }
      for (const { target, skill, relativePath } of plan) {
        for (const file of skill.files) {
          const stagedFile = path.join(staging.get(target.key), relativePath, file);
          await mkdir(path.dirname(stagedFile), { recursive: true });
          await cp(path.join(skill.directory, file), stagedFile, { errorOnExist: true, force: false, verbatimSymlinks: true });
        }
      }
      for (const entry of plan) {
        const { target, profile, client, skill, relativePath, destination, action, backup } = entry;
        await assertDirectoryChain(target.base, destination);
        if (backup) await assertDirectoryChain(target.base, path.dirname(backup));
        if (await existing(destination) !== (action === "update")) throw new Error(`Destination changed during installation: ${destination}`);
        await mkdir(path.dirname(destination), { recursive: true });
        if (backup) {
          await mkdir(path.dirname(backup), { recursive: true, mode: 0o700 });
          await rename(destination, backup);
          backups.push({ target: target.name, profile: profile?.name, client: client?.name,
            clients: entry.clients.map(({ name }) => name), skill: skill.name, path: backup });
        }
        const staged = path.join(staging.get(target.key), relativePath);
        let activated = false;
        try {
          await rename(staged, destination);
          activated = true;
          if (profile) {
            await assertDirectoryChain(home, path.join(profile.home, "skills", ".hub"));
            await recordLocalInstall(locks.get(profile.name), skill, destination, { allowLegacy: update });
          }
        } catch (error) {
          if (activated) await rename(destination, staged);
          if (backup && !(await existing(destination))) {
            await rename(backup, destination);
            backups.pop();
          }
          throw error;
        }
        if (action === "update") updated++;
        else installed++;
      }
      for (const entry of purgePlan) {
        const { target, profile, client, legacy, destination, backup, registration, registrationBackup } = entry;
        await assertDirectoryChain(target.base, destination);
        await assertDirectoryChain(target.base, path.dirname(backup));
        if (!(await existing(destination))) throw new Error(`Retirement destination changed during installation: ${destination}`);
        await mkdir(path.dirname(backup), { recursive: true, mode: 0o700 });
        await rename(destination, backup);
        const packageBackupIndex = backups.length;
        backups.push({ kind: "retired-package", target: target.name, profile: profile?.name, client: client?.name,
          clients: entry.clients.map(({ name }) => name), skill: legacy.name, path: backup });
        try {
          if (registration) {
            await mkdir(path.dirname(registrationBackup), { recursive: true, mode: 0o700 });
            await writeFile(registrationBackup, JSON.stringify(registration, null, 2) + "\n", { flag: "wx", mode: 0o600 });
            backups.push({ kind: "retired-registration", target: target.name, profile: profile.name, skill: legacy.name, path: registrationBackup });
            await removeRegistration(locks.get(profile.name), legacy, { allowLegacy: true });
          }
        } catch (error) {
          if (!(await existing(destination)) && (await existing(backup))) {
            await rename(backup, destination);
            backups.splice(packageBackupIndex, 1);
          }
          throw error;
        }
        purged++;
      }
    } catch (error) {
      throw new Error(`Installation stopped: ${error.message}. Earlier packages may already be installed, updated, or purged. Preserved backup locations: ${backups.map((entry) => entry.path).join(", ") || "none"}`, { cause: error });
    } finally {
      for (const directory of staging.values()) await rm(directory, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
    }
  }

  return { packages, profiles, clients, plan, purgePlan, backups, warnings, collisions, installed, updated, purged, copied: installed + updated };
}

function usage() {
  return `Usage: node scripts/install-local-skills.mjs [options]

Copies eligible complete packages from this checkout into local Hermes profiles
and user-global agent skill directories.

Options:
  --profile <name>      Install only this profile; repeat for multiple profiles.
  --client <name>       Install only this detected client (claude-code, codex, agy, grok).
  --all                 Install every recognized target within home-root scope.
  --update              Also replace existing packages, preserving full backups.
  --purge               Retire only this project's known historical packages.
  --hermes-home <path>  Override the Hermes base.
  --user-home <path>    Override the user home for native clients.
  --dry-run             Validate sources, profiles, and collisions without copying.
  --help                Show this message.

With no selectors or home overrides, detected Hermes, Claude Code and Codex
targets are selected. Antigravity and Grok require explicit --client selection.
Codex detection requires .codex. Portable Codex and Antigravity packages share
.agents/skills when Antigravity verifies at 1.5.20 or newer. An older or
unverified Antigravity uses .gemini/config/skills. Grok reuses Claude Code's
planned portable copies when both clients are selected.
On Windows, an existing LOCALAPPDATA/Hermes takes precedence over ~/.hermes.
With no selectors, --hermes-home alone selects only Hermes profiles, and
--user-home alone selects only native clients; both roots enable both families.
--all follows the same home-root isolation and cannot be combined with selectors.
--profile and --client select only the named targets and may be combined, including
to opt in to the other family. An omitted root then uses its normal user-home
default: --user-home does not rebase Hermes, and HERMES_HOME is not used.

Without --update, existing destinations and stale off-route copies block
installation. Updates leave off-route copies in place and replace entire packages,
including stale support files; old packages remain under each target's
.skills-backups/<batch>/ path. Unrelated skills are untouched. Stop affected
agents before updating. Do not run concurrent installers. This local copy does
not run the Hermes Skills Hub security scanner or establish cross-host execution
compatibility; review the checkout before using it. Hermes copies record
community/unscanned provenance and an installed-content hash for the public
well-known source, so later hermes skills update uses the internet source and
normal scanning. Unpublished local versions may be replaced by older published
content. Do not run this installer concurrently with Hermes skill updates.`;
}

function parseArgs(args) {
  const profiles = [];
  const clients = [];
  let hermesHome;
  let userHome;
  let dryRun = false;
  let update = false;
  let purge = false;
  let all = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--help") return { help: true };
    if (arg === "--profile") {
      const name = args[++index];
      if (!name) throw new Error("--profile requires a profile name");
      profiles.push(name);
    } else if (arg === "--client") {
      const name = args[++index];
      if (!name) throw new Error("--client requires a client name");
      clients.push(name);
    } else if (arg === "--hermes-home") {
      hermesHome = args[++index];
      if (!hermesHome) throw new Error("--hermes-home requires a path");
    } else if (arg === "--user-home") {
      userHome = args[++index];
      if (!userHome) throw new Error("--user-home requires a path");
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--update") {
      update = true;
    } else if (arg === "--purge") {
      purge = true;
    } else if (arg === "--all") {
      all = true;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  if (all && (profiles.length || clients.length)) throw new Error("--all cannot be combined with --profile or --client");
  return { profiles: profiles.length ? profiles : undefined, clients: clients.length ? clients : undefined, hermesHome, userHome, dryRun, update, purge };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(usage());
    return;
  }
  const result = await installLocalSkills({
    ...options,
    reportPlan({ clients, warnings }) {
      for (const client of clients) {
        const check = client.versionCheck;
        if (!check) continue;
        const observed = check.version ?? check.reason;
        console.log(`agy version check: ${observed}, minimum ${check.minimum}, portable route ${client.skillsDirectory}`);
      }
      for (const warning of warnings) console.warn(`Warning: ${warning}`);
    },
  });
  const action = options.dryRun ? "Would install" : "Installed";
  for (const entries of Map.groupBy(result.plan, ({ target }) => target.key).values()) {
    const { target } = entries[0];
    const clients = [...new Set(entries.flatMap((entry) => entry.clients.map(({ name }) => name)))];
    const label = clients.length ? clients.join(", ") : target.name;
    const installs = entries.filter((entry) => entry.action === "install").length;
    if (options.update || installs !== entries.length) {
      console.log(`${action} ${installs} and ${options.dryRun ? "update" : "updated"} ${entries.length - installs} skill packages in ${label}.`);
    } else {
      console.log(`${action} ${installs} skill package${installs === 1 ? "" : "s"} into ${label}.`);
    }
    console.log(`Destination: ${target.skillsDirectory}`);
  }
  if (options.dryRun && result.collisions.length) {
    for (const collision of result.collisions) console.error(`Blocked: ${collision}`);
    console.error("Use --update to back up and replace eligible local copies.");
    process.exitCode = 1;
  }
  if (options.purge) {
    const verb = options.dryRun ? "Would purge" : "Purged";
    for (const entries of Map.groupBy(result.purgePlan, ({ target }) => target.key).values()) {
      const { target } = entries[0];
      const clients = [...new Set(entries.flatMap((entry) => entry.clients.map(({ name }) => name)))];
      console.log(`${verb} ${entries.length} historical skill package${entries.length === 1 ? "" : "s"} from ${clients.join(", ") || target.name}: ${target.skillsDirectory}`);
    }
  }
  for (const backup of result.backups) console.log(`Backup: ${backup.path}`);
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
