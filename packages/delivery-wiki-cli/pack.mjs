import { copyFile, lstat, mkdir, readFile, readdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const packageRoot = fileURLToPath(new URL(".", import.meta.url));
const canonical = fileURLToPath(new URL("../../skills/delivery-operations/wiki-delivery-sync/", import.meta.url));
const dist = path.join(packageRoot, "dist");
const output = path.join(dist, "wiki-delivery-sync");
const manifest = JSON.parse(await readFile(path.join(packageRoot, "package.json"), "utf8"));
const metadata = await readFile(path.join(canonical, "SKILL.md"), "utf8");
if (/^version: ([0-9.]+)$/m.exec(metadata)?.[1] !== manifest.version) throw new Error("Wiki skill and npm versions differ");

async function copy(relative) {
  const source = path.join(canonical, relative);
  const target = path.join(output, relative);
  const info = await lstat(source);
  if (info.isFile()) {
    await copyFile(source, target);
  } else if (info.isDirectory()) {
    await mkdir(target);
    for (const name of (await readdir(source)).sort()) {
      if (!/^[a-z0-9][a-z0-9_.-]*$/i.test(name)) throw new Error(`Invalid package file: ${name}`);
      await copy(path.join(relative, name));
    }
  } else throw new Error(`Expected a regular canonical package file: ${relative}`);
}

await mkdir(dist, { recursive: true });
if (!(await lstat(dist)).isDirectory()) throw new Error("Package dist must be a regular directory");
await rm(output, { recursive: true, force: true });
await mkdir(output);
for (const name of ["SKILL.md", "assets", "references", "scripts", "templates"]) await copy(name);
