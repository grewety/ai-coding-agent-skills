import { copyFile, lstat, mkdir, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { discoverSkillPackages } from "../../scripts/build-well-known-skills.mjs";
import { canonicalSkillVersion } from "../../scripts/build-distribution.mjs";

export async function preparePackage(root) {
  const packageRoot = path.join(root, "packages/delivery-wiki-cli");
  const dist = path.join(packageRoot, "dist");
  const manifest = JSON.parse(await readFile(path.join(packageRoot, "package.json"), "utf8"));
  const skill = (await discoverSkillPackages({ root })).find(({ name }) => name === "wiki-delivery-sync");
  if (!skill || skill.relativePath.split(path.sep).join("/") !== "delivery-operations/wiki-delivery-sync" ||
      await canonicalSkillVersion(skill.directory) !== manifest.version) throw new Error("Missing canonical wiki skill or mismatched npm version");
  await mkdir(dist, { recursive: true });
  if (!(await lstat(dist)).isDirectory()) throw new Error("Package dist must be a regular directory");
  const output = path.join(dist, skill.name);
  await rm(output, { recursive: true, force: true });
  for (const file of skill.files) {
    const target = path.join(output, file);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(path.join(skill.directory, file), target);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await preparePackage(fileURLToPath(new URL("../..", import.meta.url)));
}
