import path from "node:path";
import { lstatSync, readdirSync } from "node:fs";
import { gitEnvironment } from "../skills/software-development/openspec-delivery/scripts/git-environment.mjs";
import { run } from "./candidate-subprocess.mjs";
import limits from "./limits.json" with { type: "json" };

export function physicalLines(source) {
  return source.split(/\r\n?|\n/).length - Number(!source || /[\r\n]$/.test(source));
}

const siblings = ["CLAUDE.md", "GEMINI.md"];

export function isInstruction(file) {
  const name = path.posix.basename(file);
  return name === "AGENTS.md" || siblings.includes(name);
}

function indexedLinks(repo) {
  const links = new Set();
  if (!lstatSync(path.join(repo, ".git"), { throwIfNoEntry: false })) return links;
  const index = run("git", ["ls-files", "--stage", "-z"], {
    cwd: repo, env: gitEnvironment(process.env),
  });
  for (const entry of index.toString("utf8").split("\0")) {
    if (entry.startsWith("120000 ")) links.add(entry.slice(entry.indexOf("\t") + 1));
  }
  return links;
}

export function instructionChains(files, identical) {
  const chains = [];
  for (const [file, { bytes }] of files) {
    if (path.posix.basename(file) !== "AGENTS.md") continue;
    const directory = path.posix.dirname(file);
    let chainBytes = bytes;
    for (let parent = directory; parent !== "."; parent = path.posix.dirname(parent)) {
      const ancestor = path.posix.join(path.posix.dirname(parent), "AGENTS.md");
      chainBytes += files.get(ancestor)?.bytes ?? 0;
    }
    const pointers = [];
    for (const name of siblings) {
      const sibling = path.posix.join(directory, name);
      if (!files.has(sibling)) continue;
      const size = files.get(sibling).bytes;
      const withinLimit = size <= limits.agentsSiblingMaxBytes;
      const duplicate = withinLimit && size > 0 && size === bytes && identical(file, sibling);
      pointers.push({ path: sibling, bytes: size, withinLimit, duplicate });
    }
    chains.push({ path: file, bytes, chainBytes, siblings: pointers });
  }
  return chains;
}

export function checkInstructions(repo, { record, fail, warn }, read) {
  const files = new Map();
  const links = indexedLinks(repo);
  function visit(prefix) {
    const directory = path.join(repo, prefix);
    const entries = readdirSync(directory, { withFileTypes: true })
      .sort((a, b) => a.name < b.name ? -1 : a.name === b.name ? 0 : 1);
    const hasGuide = entries.some(entry => entry.name === "AGENTS.md");
    for (const entry of entries) {
      const name = prefix + entry.name;
      if (hasGuide && isInstruction(entry.name)) {
        const stat = lstatSync(path.join(repo, name));
        if (links.has(name) || !stat.isFile()) fail(name + ": expected a regular repository file");
        else files.set(name, { bytes: stat.size });
      } else if (entry.isDirectory() && ![".git", "node_modules", "dist"].includes(entry.name) &&
          !entry.name.startsWith(".env.")) {
        if (!lstatSync(path.join(directory, entry.name, ".git"), { throwIfNoEntry: false })) {
          visit(name + "/");
        }
      }
    }
  }
  visit("");
  // Only compare small, same-size files. Larger siblings fail on size alone.
  const identical = (a, b) => read(repo, a, null).equals(read(repo, b, null));
  for (const chain of instructionChains(files, identical)) {
    record?.(chain);
    const root = chain.path === "AGENTS.md";
    const maximum = root ? limits.agentsRootMaxBytes : limits.agentsChainMaxBytes;
    const threshold = root ? limits.agentsRootTargetBytes : limits.agentsChainWarnBytes;
    const label = root ? chain.path : chain.path + " (cumulative)";
    if (chain.chainBytes > maximum) fail(label + ": " + chain.chainBytes + "/" + maximum + " bytes");
    else if (chain.chainBytes >= threshold) {
      warn(label + ": " + chain.chainBytes + " bytes (headroom warning at " + threshold + ")");
    }
    for (const sibling of chain.siblings) {
      if (!sibling.withinLimit) {
        fail(sibling.path + ": " + sibling.bytes + "/" + limits.agentsSiblingMaxBytes +
          " bytes. Keep shared instructions in " + chain.path + " and use a short pointer.");
      } else if (sibling.duplicate) {
        fail(sibling.path + " duplicates " + chain.path + ". Use a short pointer instead.");
      }
    }
  }
}
