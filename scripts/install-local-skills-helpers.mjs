import path from "node:path";

export const profileNamePattern = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
export const sharedStorage = ".agents";

export function validateProfileName(name) {
  if (name === "default") return;
  if (!profileNamePattern.test(name)) {
    throw new Error(`Invalid profile name: ${name}`);
  }
}

export function nativeTarget(client, storage, userHome) {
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

export function staleStorage(client, selectedStorage) {
  if (selectedStorage === sharedStorage) return client.dedicatedStorage;
  if (client.reusePortableFrom && selectedStorage !== client.dedicatedStorage) return client.dedicatedStorage;
  if (client.supportsSharedAgentsSkills || client.minimumSharedVersion) return sharedStorage;
  return null;
}

export function summarizeEntries(entries) {
  const { target } = entries[0];
  const clients = [...new Set(entries.flatMap((entry) => entry.clients.map(({ name }) => name)))];
  const label = clients.length ? clients.join(", ") : target.name;
  const installs = entries.filter((entry) => entry.action === "install").length;
  return { target, label, installs };
}

export function parseArgs(args) {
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
