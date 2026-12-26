import { execFileSync } from "node:child_process";
import { lstatSync } from "node:fs";
import path from "node:path";

// Call only after a successful disposable init or clone. Never let Git
// discover an enclosing checkout when a destination is missing.
export function configureFixtureGit(destination, { bare = false } = {}) {
  const root = path.resolve(destination);
  const directory = bare ? root : path.join(root, ".git");
  if (!lstatSync(root).isDirectory() || !lstatSync(directory).isDirectory() ||
      !lstatSync(path.join(directory, "config")).isFile()) {
    throw new Error("Expected a disposable Git directory at " + directory);
  }
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  env.GIT_CONFIG_NOSYSTEM = "1";
  env.GIT_CONFIG_GLOBAL = process.platform === "win32" ? "NUL" : "/dev/null";
  const config = (...args) => execFileSync("git", ["--git-dir", directory, "config", "--local", ...args],
    { cwd: root, env, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", windowsHide: true }).trim();
  config("maintenance.auto", "false");
  config("gc.auto", "0");
  const values = config("--get-regexp", "^(maintenance[.]auto|gc[.]auto)$").split(/\r?\n/).sort();
  if (values.length !== 2 || values[0] !== "gc.auto 0" || values[1] !== "maintenance.auto false") {
    throw new Error("Unexpected maintenance settings in " + directory);
  }
}
