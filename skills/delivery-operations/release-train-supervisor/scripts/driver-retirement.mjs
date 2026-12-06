import { lstatSync, renameSync } from "node:fs";
import path from "node:path";
import { sameNode, verifyPrivateDirectory } from "./record-io.mjs";

function requireProof(condition, message) {
  if (!condition) throw new Error(message);
}

export async function retireDriver({ binding, authority, observe, run, quarantine }) {
  const { adapter, runtime, worktree, head, branch, change } = binding;
  const fields = ["adapter", "runtime", "worktree", "head", "branch", "change", "terminal", "dispatch"];
  const matches = observation => observation?.verified === true &&
    fields.every(field => observation[field] === binding[field]);
  requireProof(["orca", "herdr-core", "git-only"].includes(adapter) &&
    [runtime, branch, change].every(value => typeof value === "string" && value.trim()) &&
    /^[a-f0-9]{40}$/.test(head) && path.isAbsolute(worktree) &&
    matches(authority) && authority.action === "retire" &&
    (adapter === "git-only" || typeof binding.terminal === "string" && binding.terminal.trim()) &&
    (adapter !== "orca" || typeof binding.dispatch === "string" && binding.dispatch.trim()),
  "Retirement authority or asset binding is unverified");

  async function readback() {
    const state = await observe();
    requireProof(matches(state) && state.ownerVerified === true &&
      ["present", "absent"].includes(state.git) &&
      (state.git === "absent" || state.linked === true && state.clean === true) &&
      (adapter !== "git-only" || state.nonOrcaHost === true) &&
      (adapter !== "orca" || state.branchRetention === true &&
        ["present", "absent"].includes(state.orca)), "Retirement custody, cleanliness or registry is unverified");
    return state;
  }

  async function perform(argv, settled, message) {
    await run(argv);
    const state = await readback();
    requireProof(settled(state), message);
    return state;
  }

  let state = await readback();
  if (quarantine) moveScratch(quarantine, authority, false);
  if (adapter === "orca") {
    requireProof(["running", "settled"].includes(state.worker) &&
      ["present", "absent"].includes(state.terminalState), "Orca worker or terminal state is uncertain");
    if (state.worker === "running") {
      state = await perform(["orca", "orchestration", "worker-stop", "--dispatch", binding.dispatch, "--json"],
        current => current.worker === "settled", "Orca worker did not settle");
    }
    if (state.terminalState === "present") {
      state = await perform(["orca", "terminal", "close", "--terminal", binding.terminal, "--json"],
        current => current.worker === "settled" && current.terminalState === "absent", "Orca terminal did not close");
    }
    requireProof(state.terminalState === "absent" && state.worker === "settled", "Orca terminal custody is uncertain");
    if (state.orca === "present") {
      requireProof(state.git === "present", "Orca registration lacks the bound Git worktree");
      state = await perform(["orca", "worktree", "rm", "--worktree", "path:" + worktree, "--json"],
        current => current.orca === "absent" && current.git === "absent", "Orca and Git removal disagree");
    }
    requireProof(state.git === "absent", "Git worktree is still registered with no matching Orca entry");
  } else {
    if (adapter === "herdr-core") {
      requireProof(["running", "stopped", "absent"].includes(state.terminalState), "Core terminal state is uncertain");
      if (state.terminalState === "running") {
        state = await perform(["hc", "kill", binding.terminal],
          current => ["stopped", "absent"].includes(current.terminalState), "Core terminal did not stop");
      }
      if (state.terminalState === "stopped") {
        state = await perform(["hc", "rm", binding.terminal],
          current => current.terminalState === "absent", "Core terminal was not removed");
      }
    }
    if (state.git === "present") {
      state = await perform(["git", "worktree", "remove", "--", worktree],
        current => current.git === "absent", "Git worktree was not removed");
    }
  }
  if (quarantine) moveScratch(quarantine, authority, true);
  return { retired: true, adapter, worktree };
}

function moveScratch({ source, destination, verifyWindows }, authority, apply) {
  const proof = authority.quarantine;
  requireProof(proof?.source === source && proof.destination === destination &&
    path.isAbsolute(source) && path.isAbsolute(destination) &&
    path.dirname(source) !== path.dirname(destination) &&
    path.basename(source) === path.basename(destination), "Scratch quarantine is unverified");
  const sourceParent = verifyPrivateDirectory(path.dirname(source), verifyWindows);
  const destinationParent = verifyPrivateDirectory(path.dirname(destination), verifyWindows);
  requireProof(sourceParent.dev === destinationParent.dev, "Scratch quarantine must stay on the same filesystem");
  const identity = file => lstatSync(file, { bigint: true, throwIfNoEntry: false });
  const expected = { dev: BigInt(proof.device), ino: BigInt(proof.inode) };
  const present = identity(source);
  if (!present) {
    requireProof(sameNode(expected, verifyPrivateDirectory(destination, verifyWindows)), "Scratch settlement is unverified");
    return;
  }
  requireProof(sameNode(expected, verifyPrivateDirectory(source, verifyWindows)) && !identity(destination) &&
    sameNode(sourceParent, verifyPrivateDirectory(path.dirname(source), verifyWindows)) &&
    sameNode(destinationParent, verifyPrivateDirectory(path.dirname(destination), verifyWindows)),
  "Scratch custody or quarantine destination changed");
  if (!apply) return;
  renameSync(source, destination);
  requireProof(!identity(source) && sameNode(expected, verifyPrivateDirectory(destination, verifyWindows)),
    "Scratch quarantine did not reconcile");
}
