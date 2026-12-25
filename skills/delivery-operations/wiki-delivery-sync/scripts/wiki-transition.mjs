import { lstatSync, unlinkSync } from "node:fs";
import path from "node:path";
import { assertFileSnapshot, atomicWrite, git, gitAbsolutePath, safeVaultPath, sameNativePath } from "./lib.mjs";
import { checkVault } from "./wiki-check.mjs";

const gitScoped = (root, args, options) => git(root, ["--literal-pathspecs", ...args], options);
const revision = (root) => git(root, ["rev-parse", "--verify", "HEAD"]).stdout.trim();

export function briefResult(project, changeId, lane) {
  const hints = {
    later: "capability-wireframes for a human-facing UI, or wiki-delivery-sync brief-move --lane next when ready.",
    next: "wiki-delivery-sync with wiki.mjs wave-plan --readiness-lint to inspect the queue.",
    now: `openspec-delivery ${changeId} to check the active change and its grants.`,
    parked: "wiki-delivery-sync to review why this brief is parked before resuming.",
    contributed: "release-train-supervisor to monitor upstream feedback before closeout.",
    shipped: "wiki-delivery-sync with wiki.mjs wave-plan to inspect the next wave.",
  };
  return { project, change_id: changeId, lane, nextHint: hints[lane] };
}

export function prepareTransition(root, values, files, defaultMessage, source, claimFixture) {
  if (!values.commitTransition) return null;
  if (!sameNativePath(gitAbsolutePath(root, "--show-toplevel"), root)) throw new Error("Select the wiki Git root");
  const paths = files.map((file) => path.relative(root, file).split(path.sep).join("/"));
  const destination = files.at(-1);
  const head = revision(root);
  const status = gitScoped(root, ["status", "--porcelain", "--no-renames", "--untracked-files=all", "--ignored", "--", ...paths]);
  if (status.stdout) throw new Error("Wiki commit target has existing staged, unstaged, untracked or ignored changes");
  const existing = gitScoped(root, ["ls-files", "-v", "-z", "--", ...paths]).stdout.split("\0").filter(Boolean);
  if (existing.length !== Number(Boolean(source)) || (source && existing[0] !== `H ${paths[0]}`)) {
    throw new Error("Wiki commit target does not match the tracked source and new destination");
  }
  const message = values.message ?? defaultMessage;
  if (!message.trim() || /[\x00-\x1f\x7f]/.test(message)) throw new Error("Expected a single-line wiki commit message");

  return (written, checkRevision) => {
    const destinationPath = paths.at(-1);
    let intent = false;
    try {
      const failures = checkVault(root, { claimFixture, owner: values.owner }).filter(({ file }) => paths.includes(file));
      if (failures.length) {
        throw new Error("Strict wiki-check rejected the transition: " + failures.map(({ file, message }) => `${file}: ${message}`).join("; "));
      }
      if (revision(root) !== head) throw new Error("Wiki HEAD changed during transition");
      for (const relative of paths) safeVaultPath(root, relative);
      assertFileSnapshot(destination, written);
      if (source && lstatSync(files[0], { throwIfNoEntry: false })) throw new Error("Wiki source reappeared during transition");
      if (gitScoped(root, ["diff", "--cached", "--name-only", "-z", "--", ...paths]).stdout) {
        throw new Error("Wiki commit target index changed during transition");
      }
      checkRevision?.();
      gitScoped(root, ["add", "--intent-to-add", "--", destinationPath]);
      intent = true;
      const env = values.owner === undefined ? undefined : { WIKI_OPERATOR: values.owner };
      gitScoped(root, ["commit", "--only", "-m", message, "--", ...paths], { env });
    } catch (error) {
      try {
        if (revision(root) !== head) throw new Error("Wiki HEAD changed");
        for (const relative of paths) safeVaultPath(root, relative);
        assertFileSnapshot(destination, written);
        if (gitScoped(root, ["diff", "--cached", "--name-only", "-z", "--", ...paths]).stdout) {
          throw new Error("Wiki commit target index changed");
        }
        if (source) atomicWrite(files[0], source.bytes, { createOnly: true });
        if (intent) gitScoped(root, ["reset", "--quiet", "HEAD", "--", destinationPath]);
        unlinkSync(destination);
      } catch (rollback) {
        throw new Error(`Wiki transition needs reconciliation: ${error.message}; rollback stopped: ${rollback.message}`, { cause: error });
      }
      throw error;
    }
  };
}
