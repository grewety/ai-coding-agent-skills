import { lstat } from "node:fs/promises";
import path from "node:path";
import { absolute, fields, need, relative, separate, within } from "./review-inputs.mjs";
import { checkoutProtectedPaths, privateCheckoutIdentity } from "./worker-runtime-policy.mjs";
import { pinnedFile } from "./implementer-state.mjs";
import { requestBytes, safePath } from "./worker-handoff.mjs";

export const agyRoute = "agy-bubblewrap-workspace-write";
const runtime = "/worker-runtime";
const home = runtime + "/home";
const xdg = runtime + "/xdg";
const executable = runtime + "/agy";
const systemRoots = ["/usr", "/bin", "/lib", "/lib64", "/etc/ssl/certs",
  "/etc/resolv.conf", "/etc/hosts", "/etc/nsswitch.conf"];
const isolatedRoots = [runtime, "/proc", "/dev"];
export const agyVersionFlags = ["--input-format", "--output-format", "--settings", "--disable-slash-commands", "--model", "--effort"];

export async function bindAgyContainment(state, excluded) {
  fields(state, ["schemaVersion", "role", "auth", "disableHostDiscovery", "permissionMode", "bubblewrap"],
    "agy containment configuration");
  fields(state.bubblewrap, ["path", "sha256"], "agy Bubblewrap pin");
  need(state.schemaVersion === 1 && state.role === "implementer" && state.auth === "dedicated-native-home" &&
    state.disableHostDiscovery === true && state.permissionMode === "strict-file-tools" &&
    excluded.every((root) => separate(root, state.bubblewrap.path)), "Unsupported agy auth, discovery or containment pin");
  await pinnedFile(state.bubblewrap, { executable: true });
  return state.bubblewrap;
}

async function absent(filename) {
  try { await lstat(filename); }
  catch (error) { if (error.code === "ENOENT") return true; throw error; }
  return false;
}

export async function agyWriteRoots(request) {
  const { workspace } = request.identity;
  await privateCheckoutIdentity(workspace);
  const roots = new Set();
  for (const name of request.mutablePaths) {
    const file = path.join(workspace, name);
    need(relative(name) && !/[()*?\[\]\\]/.test(file) && within(workspace, file),
      "agy cannot encode the exact mutable path");
    await safePath(file, true);
    if (!await absent(file)) {
      const st = await lstat(file);
      need(st.isFile() && st.nlink === 1, "Unsafe agy mutable file or alias");
    }
    roots.add(path.dirname(file));
  }
  return [...roots].sort();
}

export async function agySandbox(request, role, registry, bubblewrap, writable, protectedFiles = []) {
  const { workspace } = request.identity;
  const gitPaths = await checkoutProtectedPaths(workspace);
  const hidden = [registry, ...request.evidenceRoots, ...protectedFiles, ...gitPaths.slice(1)];
  need(absolute(workspace) && [workspace, ...hidden, role.home, role.xdg].every((target) =>
    [...systemRoots, ...isolatedRoots].every((root) => separate(root, target))) &&
    [workspace, role.home, role.xdg].every((target) => target !== "/tmp" && !within(target, "/tmp")),
  "agy workspace, profile or protected state overlaps a sandbox mount");
  need(hidden.every((target) => [role.home, role.xdg].every((profile) => separate(target, profile))),
    "agy profile overlaps protected runtime state");
  need(hidden.filter((target) => !gitPaths.includes(target)).every((target) => separate(target, workspace)),
    "agy protected state overlaps its workspace");
  // A nested Git directory would be part of the checkout bind. Only the root
  // marker has a defined mask here.
  need((await lstat(path.join(workspace, ".git"))).isFile() &&
    gitPaths.slice(1).every((target) => separate(workspace, target)), "agy requires a linked Git worktree");
  need(!/[()*?\[\]\\]/.test(workspace), "agy cannot encode the exact workspace path");
  for (const name of [".agents", ".agent", ".agy", ".gemini", ".antigravity", ".mcp.json"]) {
    need(await absent(path.join(workspace, name)), "agy workspace has ambient agent configuration: " + name);
  }
  const configRoot = path.join(role.home, ".gemini", "antigravity-cli");
  for (const name of ["settings.json", "mcp.json", "plugins", "skills", "agents", "hooks"]) {
    need(await absent(path.join(configRoot, name)), "agy dedicated home has ambient agent configuration: " + name);
  }
  // The client uses its own provider connection. Only file tools are permitted
  // and the kernel mount namespace also constrains native writes.
  const args = ["--unshare-user", "--disable-userns", "--unshare-pid", "--unshare-ipc", "--unshare-uts",
    "--die-with-parent", "--cap-drop", "ALL",
    "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp", "--dir", runtime,
    ...systemRoots.flatMap((name) => ["--ro-bind-try", name, name]),
    "--ro-bind", role.executable.path, executable,
    "--bind", role.home, home, "--bind", role.xdg, xdg, "--dir", runtime + "/session",
    "--ro-bind", workspace, workspace];
  const bindWrite = async (dir) => {
    need(within(workspace, dir), "agy write root escapes its exact workspace");
    await safePath(dir);
    need((await lstat(dir)).isDirectory(), "agy write root is not a directory");
    args.push("--bind", dir, dir);
  };
  const planning = path.join(workspace, "openspec");
  const activeChanges = path.join(planning, "changes");
  const planningWrites = writable.filter((dir) => within(planning, dir));
  need(planningWrites.every((dir) => dir !== planning && !within(activeChanges, dir)), "agy write root would expose protected OpenSpec state");
  for (const dir of writable.filter((dir) => !within(planning, dir))) await bindWrite(dir);
  args.push("--ro-bind", "/dev/null", path.join(workspace, ".git"));
  await safePath(planning);
  args.push("--ro-bind", planning, planning);
  for (const dir of planningWrites) await bindWrite(dir);
  const env = { PATH: "/usr/bin:/bin", HOME: home, XDG_CONFIG_HOME: xdg,
    XDG_RUNTIME_DIR: runtime + "/session", XDG_CACHE_HOME: "/tmp", XDG_STATE_HOME: "/tmp", XDG_DATA_HOME: "/tmp",
    TMPDIR: "/tmp", LANG: "C.UTF-8", LC_ALL: "C.UTF-8" };
  return { command: bubblewrap.path, cwd: workspace, env, args: [...args, "--chdir", workspace, "--"], executable };
}

export async function buildAgyLaunch(request, role, registry, pilot, protectedFiles) {
  const writable = await agyWriteRoots(request);
  const { executable, args, ...launch } = await agySandbox(request, role, registry, pilot.containment, writable, protectedFiles);
  const settings = { agentMode: "", toolPermission: "strict", allowNonWorkspaceAccess: false, permissions: {
    allow: request.mutablePaths.map((name) => "write_file(" + path.join(launch.cwd, name) + ")"),
    ask: [],
    deny: ["command(*)", "unsandboxed(*)", "read_url(*)", "execute_url(*)", "download_url(*)", "mcp(*)",
      "read_file(" + runtime + ")", "write_file(" + runtime + ")"],
  } };
  return { ...launch, protocol: "agy",
    args: [...args, executable, "--input-format", "stream-json", "--output-format", "stream-json",
      "--disable-slash-commands", "--settings", JSON.stringify(settings), ...pilot.args],
    input: Buffer.from(JSON.stringify({ event: "user", message: { content: requestBytes(request).toString("utf8") } }) + "\n") };
}
