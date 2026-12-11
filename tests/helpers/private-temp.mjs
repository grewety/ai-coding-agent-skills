import { rmSync } from "node:fs";
import { chmod, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { syncBuiltinESMExports } from "node:module";
import { privateTemporaryDirectory } from "../../skills/software-development/openspec-delivery/scripts/agent-configuration.mjs";

async function restoreWritable(directory) {
  await chmod(directory, 0o700);
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await restoreWritable(file);
    else if (process.platform === "win32" && entry.isFile()) await chmod(file, 0o600);
  }
}

export function makePrivateTempDir(prefix, t) {
  const root = privateTemporaryDirectory(prefix);
  t?.after(async () => {
    await restoreWritable(root);
    await rm(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
  });
  return root;
}

export async function withFixtureTempDir(t, directory, run) {
  const tmpdir = t.mock.method(os, "tmpdir", () => directory);
  syncBuiltinESMExports();
  try {
    return await run();
  } finally {
    tmpdir.mock.restore();
    syncBuiltinESMExports();
  }
}

let privateFixtureParent;
export function withPrivateFixtureParent(t, run) {
  if (process.platform !== "win32") return run();
  if (!privateFixtureParent) {
    privateFixtureParent = makePrivateTempDir("fixtures-");
    // The Git fixture cache removes its read-only entries in an earlier exit handler.
    process.once("exit", () => {
      try {
        rmSync(privateFixtureParent, { recursive: true, force: true, maxRetries: 6, retryDelay: 50 });
      } catch {
        // Cleanup is best effort once the process is exiting.
      }
    });
  }
  return withFixtureTempDir(t, privateFixtureParent, run);
}
