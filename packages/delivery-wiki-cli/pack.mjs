import { copyFile, lstat, mkdir, readFile, readdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { discoverSkillPackages } from "../../scripts/build-well-known-skills.mjs";
import { canonicalSkillVersion } from "../../scripts/build-distribution.mjs";

async function checkDirectory(directory, optional = false) {
  const info = await lstat(directory).catch(error => {
    if (optional && error.code === "ENOENT") return null;
    throw error;
  });
  if (info && !info.isDirectory()) throw new Error(`${directory} must be a regular directory`);
}

export async function validatePackage(root) {
  const packageRoot = path.join(root, "packages/delivery-wiki-cli");
  const dist = path.join(packageRoot, "dist");
  await checkDirectory(path.join(root, "skills"));
  await checkDirectory(path.join(root, "packages"));
  await checkDirectory(packageRoot);
  const manifestPath = path.join(packageRoot, "package.json");
  if (!(await lstat(manifestPath)).isFile()) throw new Error("Expected a regular package manifest");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const skill = (await discoverSkillPackages({ root })).find(({ name }) => name === "wiki-delivery-sync");
  if (!skill || skill.relativePath.split(path.sep).join("/") !== "delivery-operations/wiki-delivery-sync" ||
      await canonicalSkillVersion(skill.directory) !== manifest.version) throw new Error("Missing canonical wiki skill or mismatched npm version");
  const output = path.join(dist, skill.name);
  await checkDirectory(dist, true);
  await checkDirectory(output, true);
  return { skill, output };
}

export async function verifyPackage(root) {
  const { skill, output } = await validatePackage(root);
  const missing = new Set(skill.files);
  const entries = await readdir(output, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) continue;
    const target = path.join(entry.parentPath, entry.name);
    const file = path.relative(output, target).split(path.sep).join("/");
    if (!entry.isFile() || !missing.delete(file)) throw new Error("Unexpected CLI package entry: " + file);
    const source = await readFile(path.join(skill.directory, file));
    if (!source.equals(await readFile(target))) throw new Error("CLI package content mismatch: " + file);
  }
  if (missing.size) throw new Error("Missing CLI package files: " + [...missing].join(", "));
}

export async function preparePackage(root) {
  const { skill, output } = await validatePackage(root);
  await rm(output, { recursive: true, force: true });
  for (const file of skill.files) {
    const target = path.join(output, file);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(path.join(skill.directory, file), target);
  }
  await verifyPackage(root);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await preparePackage(fileURLToPath(new URL("../..", import.meta.url)));
}
