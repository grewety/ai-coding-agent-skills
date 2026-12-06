import path from "node:path";
import { readBytes } from "./record-io.mjs";

const inventory = [
  "tests/claude-packaging.test.mjs",
  "tests/well-known-skills.test.mjs",
  "tests/documentation.test.mjs",
  "tests/release-notes.test.mjs",
];
const guides = [
  "README.md", "docs/claude-installation.md", "docs/openspec-installation.md",
  "docs/delivery-operations.md", "docs/openspec-workflow.md",
];

function literalPath(value) {
  return typeof value === "string" && value.split("/").every(part =>
    /^[A-Za-z0-9._-]+$/.test(part) && ![".", "..", ".git"].includes(part.toLowerCase()));
}

export function companionPreflight({ repo, projectFile, skill, scope, trackedPaths,
  mechanicalCompanions = [], parallel = [], distribution = false,
  testFiles = distribution ? inventory : undefined, guideFiles = distribution ? guides : undefined }) {
  if (!path.isAbsolute(repo) || !path.isAbsolute(projectFile) || path.basename(projectFile) !== "PROJECT.md" ||
      !literalPath(skill) || !/^skills\/[^/]+\/[^/]+$/.test(skill) ||
      ![scope, trackedPaths, mechanicalCompanions, parallel, testFiles, guideFiles].every(Array.isArray) ||
      !scope.every(file => literalPath(file.replace(/\/$/, ""))) || !trackedPaths.every(literalPath)) {
    throw new Error("Invalid companion preflight inputs");
  }
  const project = readBytes(projectFile, 1024 * 1024).toString("utf8");
  const yaml = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(project);
  if (!yaml) throw new Error("Expected literal PROJECT.md frontmatter");
  const declaration = [...yaml[1].matchAll(/^parallel_companions:[ \t]*(.*)$/gm)];
  if (declaration.length > 1) throw new Error("Ambiguous PROJECT.md companion declaration");
  if (declaration.length && !declaration[0][1].trim()) {
    throw new Error("Use an explicit inline PROJECT.md companion list");
  }
  const declared = declaration.length ? declaration[0][1].trim().replace(/^(['"])(.*)\1$/, "$2")
    .split(",").map(value => value.trim()).filter(Boolean) : [];
  if (!declared.every(literalPath)) throw new Error("Unsupported PROJECT.md companion declaration");
  const tracked = new Set(trackedPaths);
  function read(file) {
    if (!tracked.has(file)) throw new Error("Untracked companion evidence: " + file);
    return readBytes(path.join(repo, file), 1024 * 1024).toString("utf8");
  }
  const required = new Map();
  function requirePath(file, reason) {
    if (!literalPath(file) || !tracked.has(file)) throw new Error("Unverified companion path: " + file);
    if (!required.has(file)) required.set(file, []);
    required.get(file).push(reason);
  }
  mechanicalCompanions.forEach(file => requirePath(file, "Adopting project mechanical companion"));
  const bundleFile = ".claude-plugin/marketplace.json";
  const bundles = tracked.has(bundleFile)
    ? JSON.parse(read(bundleFile)).plugins.filter(plugin => plugin.skills.includes("./" + skill)) : [];
  if (bundles.length) requirePath(bundleFile, "Marketplace bundles the skill");
  const skillName = path.posix.basename(skill);
  const skillHeader = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(read(skill + "/SKILL.md"));
  const versions = [...(skillHeader?.[1] ?? "").matchAll(/^version:[ \t]*['"]?(\d+\.\d+\.\d+(?:[-+][\w.-]+)?)['"]?[ \t]*\r?$/gm)];
  if (versions.length !== 1) throw new Error("Unverified skill version");
  const labels = [skillName, ...bundles.map(bundle => bundle.name)];
  for (const file of testFiles) {
    if (!literalPath(file)) throw new Error("Invalid test companion path");
    if (labels.some(label => read(file).includes(label))) requirePath(file, "Literal skill or bundle assertion");
  }
  for (const file of guideFiles) {
    if (!literalPath(file)) throw new Error("Invalid guide companion path");
    const text = read(file);
    if (labels.some(label => text.includes(label)) &&
      [versions[0][1], ...bundles.map(bundle => bundle.version)].some(pin =>
        text.includes(pin))) requirePath(file, "Documented skill or bundle version");
  }
  for (const file of declared) {
    if (!tracked.has(file)) throw new Error("Untracked project companion: " + file);
    if (required.has(file)) requirePath(file, "PROJECT.md parallel companion");
  }
  if (!parallel.every(item => literalPath(item?.path) && typeof item.owner === "string" && item.owner.trim())) {
    throw new Error("Invalid parallel ownership readback");
  }
  const observations = [...required].map(([file, reasons]) => ({
    file, reasons,
    scoped: scope.some(entry => entry === file || entry.endsWith("/") && file.startsWith(entry)),
    conflicts: parallel.filter(item => (file === item.path || file.startsWith(item.path + "/")) &&
      !(item.resolved === true && typeof item.reference === "string" && item.reference.trim())).map(item => item.owner),
  }));
  return { ready: observations.every(item => item.scoped && !item.conflicts.length), observations };
}
