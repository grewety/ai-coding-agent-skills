import { chmodSync, readdirSync, rmSync, statSync } from "node:fs";
import { chmod, cp, mkdir, mkdtemp, realpath, readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";

const templates = new Map();
const templateDirectories = new Set();
async function permissions(directory, writable) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (writable) await chmod(file, 0o700);
      await permissions(file, writable);
      if (!writable) await chmod(file, 0o500);
    } else if (entry.isFile()) {
      const mode = (await stat(file)).mode & 0o777;
      await chmod(file, writable ? mode | 0o200 : mode & ~0o222);
    }
  }
}

export async function copyGitTemplate(key, destination, initialize) {
  if (!templates.has(key)) templates.set(key, (async () => {
    const shared = process.env.AI_SKILLS_GIT_TEMPLATES;
    if (shared) {
      const name = createHash("sha256").update(key).digest("hex");
      const ready = path.join(shared, name), lock = ready + ".lock";
      let owner = false;
      for (let attempt = 0; attempt < 3000; attempt++) {
        try {
          const metadata = JSON.parse(await readFile(path.join(ready, "meta.json"), "utf8"));
          return { directory: path.join(ready, "repo"), value: metadata.value };
        } catch (error) { if (error.code !== "ENOENT") throw error; }
        try { await mkdir(lock, { mode: 0o700 }); owner = true; break; }
        catch (error) { if (error.code !== "EEXIST") throw error; }
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      if (!owner) throw new Error("Timed out waiting for Git fixture template");
      try {
        // A previous builder may have published between our read and lock.
        try {
          const metadata = JSON.parse(await readFile(path.join(ready, "meta.json"), "utf8"));
          return { directory: path.join(ready, "repo"), value: metadata.value };
        } catch (error) { if (error.code !== "ENOENT") throw error; }
        const staging = await mkdtemp(path.join(shared, "staging-"));
        const repo = path.join(staging, "repo");
        await mkdir(repo, { mode: 0o700 });
        const value = await initialize(repo);
        await permissions(repo, false);
        await chmod(repo, 0o500);
        await writeFile(path.join(staging, "meta.json"), JSON.stringify({ value }), { mode: 0o400 });
        await rename(staging, ready);
        return { directory: path.join(ready, "repo"), value };
      } finally { await import("node:fs/promises").then(fs => fs.rm(lock, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 })); }
    }
    const directory = await mkdtemp(path.join(await realpath(tmpdir()), "git-fixture-template-"));
    templateDirectories.add(directory);
    const value = await initialize(directory);
    await permissions(directory, false);
    await chmod(directory, 0o500);
    return { directory, value };
  })());
  const { directory, value } = await templates.get(key);
  await cp(directory, destination, { recursive: true });
  await chmod(destination, 0o700);
  await permissions(destination, true);
  return value;
}

process.once("exit", () => {
  const unlock = (directory) => {
    chmodSync(directory, 0o700);
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) unlock(file);
      else if (entry.isFile()) chmodSync(file, (statSync(file).mode & 0o777) | 0o200);
    }
  };
  for (const directory of templateDirectories) {
    unlock(directory);
    rmSync(directory, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  }
});
