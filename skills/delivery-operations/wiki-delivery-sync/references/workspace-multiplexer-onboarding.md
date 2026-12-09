# Optional workspace setup and portable lifecycle hooks

Offer this playbook only when `env-probe` finds Orca or Herdr and the operator
opts in after reviewing the ignored, untracked `_meta/local.md`. Report an
offline runtime as pending. Preview the exact target, commands, hook source and
local-note diff. Confirm vault registration, each product, each host change and
the private note separately. Verify against installed command help and read back
the same repository, checkout, workspace and settings after each approved step.

## Wiki workspace

Use the wiki primary checkout for Supervisor sessions. Git creates linked
worktrees from tracked files, so the linked vault would lack the gitignored
`_meta/local.md` and its reciprocal project bindings. Keep the note out of
Orca shared directories and `.worktreeinclude`. Never copy it into other
checkouts to repair routing.

- In Orca, after confirming the primary root, use `orca repo add --path <vault_root>`
  (use `orca-ide` where installed). Open the registered primary checkout.
- In POSIX standalone Herdr, use
  `herdr workspace create --cwd <vault_root> --label <wiki-label> --no-focus`.
  In Herdr Desktop on Windows, select the primary checkout in the UI and verify
  the Core terminal's working directory before starting the Supervisor.
- If an optional vault hook is approved, use local checks only. Read
  `git config --get core.hooksPath` and expect `.githooks`. Run
  `node scripts/wiki.mjs recap` or `node scripts/wiki.mjs doctor` without any
  write or GitHub flags. These checks require the vault runtime and Node.
  They leave tracked state untouched. A hooks-path repair is a separate preview.

## Product worktree ownership

Choose one owner per repo. First confirm the adopting policy, canonical primary
checkout, exact change ID, branch, pinned base and existing Git registration.
Preview and confirm registration or visibility edits separately for each product.

**Mode A — Orca-managed.** From the selected repo, preview
`orca worktree create --name <change_id> --no-parent --branch <change_id> --setup run`.
Here the branch argument must match the adopting project's approved mapping.
For a project with the standard mapping use `--branch change/<change_id>`.
Pin the verified `--repo <selector>` and `--base-branch <base>` when needed.
Review Git post-checkout hooks and Orca setup before allowing the create.
Read back the full branch, path, base and common Git directory. Stop if Orca
added a collision suffix. Start OpenSpec Delivery in that exact linked checkout
and use its existing-worktree reuse path with the same confirmed workspace and
branch. Proceed only when the adopter supports that binding and reports reuse.
Keep Orca as owner and confirm retirement separately.

**Mode B — External ADR 005.** Have OpenSpec Delivery and the adopting
`worktree-lifecycle.mjs` own `$CACHE_ROOT/worktrees` where that policy
applies. Expose existing worktrees with
`orca repo set --repo <selector> --external-worktree-visibility show`, after
approval. In POSIX Herdr open the existing checkout with
`herdr worktree open --path <exact_worktree> --no-focus`. In Desktop use the
confirmed local workspace UI. Leave creation and cleanup with the lifecycle owner.

Record a confirmed mode as `- <project-key>: external-adr005` or
`- <project-key>: orca-managed` under `## Workspace & Worktree Policy` in
the vault's private note body. Preserve frontmatter exactly. Record workspace
labels and the active `orca` / `orca-ide` or `herdr` / `hc.exe` binding in
private prose. A detected worktree or visible sidebar row is an observation.

## Portable worktree lifecycle

Define project checks once and call them from the worktree owner or Driver
launcher. Make each command safe to rerun for the same checkout and inputs.

| Stage | Project hook responsibility |
| --- | --- |
| `after_create` | Verify pinned Node and OpenSpec prerequisites. Use the owner's approved dependency setup or install from the lockfile in a private worktree directory. |
| `before_run` | Immediately before Driver launch, check base freshness against the pinned local ref, checkout cleanliness and ignored, untracked, unlinked private pointers. Keep the check read-only. |
| `after_run` | After the Driver exits, verify evidence and handover presence and capture status without changing the checkout. |
| `before_remove` | Check for untracked and ignored data before deregistration. Confirm required preservation or quarantine and fail if anything is unresolved. |

Each hook starts in the linked checkout. The runner sets
`DELIVERY_WORKTREE_PATH` to its canonical root, `DELIVERY_BRANCH` to the
verified branch (empty when detached), `DELIVERY_PROJECT_KEY` and
`DELIVERY_CHANGE_ID` to the supplied values (empty when omitted), and
`DELIVERY_HOOK_STAGE` to the selected stage.

For an approved project, define an explicit JSON file with `schemaVersion: 1`
and a `hooks` object keyed by stage. Each value is argv, for example
`["node", "verify-driver-inputs.mjs"]`, or an object with `command`,
optional `args` and optional `timeoutMs`. The runner invokes argv directly with
a 30-second default and a 300-second hard limit. The captured output limit is
2 MiB. On timeout, the runner sends `SIGKILL` to the direct child. Absent stages
are skipped.
Review the exact commands and their inherited environment before enabling
them. Keep checks and prerequisites in the project scripts.

For manual dispatch or an adapter wrapper, set `<lifecycle-script>` to the
adopting repository's absolute path to `worktree-lifecycle.mjs`.
This command runs only the configured `before_run` hook inside the checkout.

```text
node <lifecycle-script> hook --stage before_run --repo <primary> --worktree <linked> --hooks-file <reviewed-json> --project-key <key> --change-id <id> --json
```

Resolve relative config paths against the primary checkout. Use an explicit
absolute path for a reviewed external file. The file must already exist when
invoking `create --run-hooks`. If setup fails after creation, inspect the
registered checkout and retry `hook --stage after_create` after correcting the
failure. If `before_remove` fails, resolve the preservation issue before retrying.

### Adapter mapping

| Owner | `after_create` | `before_run` and `after_run` | `before_remove` |
| --- | --- | --- | --- |
| Orca | Bind the runner in Worktree Hooks or `orca.yaml` setup. Approve `--setup run` and wait for setup success. | Call the runner around the Driver turn. | Bind the archive hook and explicitly enable archive hooks for the approved removal. |
| Herdr + Worktrunk | When using Worktrunk's background `post-start`, have the setup hook record successful completion for that checkout and its setup inputs. | Require `before_run` to verify setup completion and readiness before dispatch. Stop on missing, stale or failed setup. Invoke `after_run` after the turn. | Bind Worktrunk's blocking `pre-remove` and confirm that the selected removal or merge route executes it. |
| ADR 005 | `create --run-hooks --hooks-file <file>` runs after dependency preparation. | Call `hook --stage before_run` and `hook --stage after_run` in the Driver launcher. | `retire --run-hooks --hooks-file <file>` runs before retirement's final safety checks. |
| Plain Git | Call `hook --stage after_create` after `git worktree add`. | Call the runner around the Driver turn. | Require `hook --stage before_remove` to succeed before `git worktree remove`. |

For Herdr, preview the selected Worktrunk TOML bindings and confirm them with
the operator. The optional `herdr-worktrunk` plugin delegates worktree lifecycle
events to `wt`. Verify the installed versions and exact route before binding
them. Confirm each installation of Worktrunk, `fzf`, or the plugin separately.
The report observes standalone Herdr plugin registrations and verifies a
Worktrunk version banner from a resolved executable. WindowsApps aliases are
skipped. Verify hook execution separately from plugin registration.

## Preview a product setup hook

Inspect the target revision, manifest and lockfile, check tool versions against
the repo's pins, and verify that outputs stay inside the worktree and are ignored.
Confirm the exact repo diff before adding any product file. If the repo prefers
a machine-local hook, preview the exact text to paste once into Orca
**Settings → Repository → Worktree Hooks**. A reviewed `orca.yaml`
`scripts.setup` can instead call a tracked script. Check Orca's shared/local
command source setting and any wait-for-setup policy. Approve hook execution
separately. After an approved standalone `herdr worktree create` or
`git worktree add`, run the same approved command from the verified linked
checkout if that tool did not run setup. Use those create commands only when
the adopting project has authorized that tool as the creator.

| Manifest | Example local pattern after checking the repo's pinned prerequisites |
| --- | --- |
| `package.json` with `pnpm-lock.yaml` | Check `node --version` and `pnpm --version`, then use `pnpm install --offline --frozen-lockfile --ignore-scripts` if the project approves that recipe. |
| `package.json` with `package-lock.json` | Check `node --version` and `npm --version`, then use `npm ci --offline --ignore-scripts` for a worktree-local install. Verify there is no shared dependency link before installing. |
| `pyproject.toml` | Check `python --version` or the host's confirmed launcher. Use `python -m venv .venv` only if absent, verify any existing environment belongs to the worktree, and run the project's approved offline install against its lock or wheel cache. The environment's interpreter is `.venv/bin/python` on POSIX or `.venv\Scripts\python.exe` on Windows. |
| `Cargo.toml` | Verify `cargo --version` and the pinned Rust toolchain is installed. Use `cargo metadata --offline --locked --format-version 1`, then the approved offline build if needed. Keep `target` local. |
| `go.mod` | Set `GOTOOLCHAIN=local`, `GOPROXY=off` and `GOSUMDB=off` in the hook process and verify `go version`. Use the project's approved cached or vendored build with read-only module inputs, leaving generated binaries local. |

If both Node lockfiles exist or no lockfile is present, confirm the package
manager and recipe first. For external lifecycle creation where the helper
exposes `--link-node-modules` or `--copy-node-modules`, preview the exact
source and choose one at creation time. Verify matching locks, runtime/ABI,
ignore status, a valid existing source and link permissions on that host.
Prefer a private copy if processes can write dependencies. Never install into a
shared link, overwrite an unknown destination or run a second create from a hook.
These are lifecycle flags, so check the owning helper's help before using them.
In Orca-managed creation, use Orca's approved shared-directory feature only for
an explicitly approved compatible read-only dependency tree, or use a
worktree-local install. Skip verified existing setup when the project's cache
or fingerprint agrees with the current lock and toolchain. Stop on missing
prerequisites, unsafe paths, cache misses or tracked changes. Hooks require
zero paid calls, Git commits or pushes. Keep shell-specific syntax in a
reviewed wrapper and invoke it with the platform's installed interpreter.
Orca uses Bash on POSIX and a command-script runner on native Windows by default.

## Herdr host setup

On POSIX, use `herdr integration status` to confirm hook state in the
selected profile. For every installed agent CLI explicitly reported missing,
preview the exact `herdr integration install <agent>` command shown in the
overview. Obtain host confirmation before running it and rerun status afterward.
For `omp` and `mastracode`, inspect state tracking. For `codex`, `claude`,
`hermes` and `grok`, verify resumable native session identity separately.
Unknown status needs readback before any installation proposal.

On native Windows, `env-probe` inspects `hc.exe` as Herdr Core and reports
terminal observations only after positive server status. A terminal's cwd
cannot establish Desktop workspace registration or standalone integration
status. Check both in the Desktop UI and use only the integration route
supported by that exact host. Keep a live Core serving its existing sessions.

For standalone Herdr with supported worktree keys, preview a diff against
`~/.config/herdr/config.toml` (or `%APPDATA%\herdr\config.toml` where the
selected Windows standalone version uses it). Example values are placeholders
for collision-checked chords chosen with the operator:

```toml
[keys]
new_worktree = "<new-chord>"
open_worktree = "<open-chord>"
remove_worktree = "<remove-chord>"
```

Use the active config location and merge into its existing `[keys]` table.
Confirm the exact host diff before writing. A removal key can delete a checkout
and needs its own checkout-specific authority at use time. Read back the
bindings without triggering removal. Run the final overview and keep the
report, local labels and pending UI steps in the private operator conversation.

Upstream references

- [Orca CLI](https://orca.dev/docs/cli/reference) and [repository hook settings](https://orca.dev/docs/model/orca-yaml)
- [Herdr CLI](https://github.com/herdrdev/herdr/blob/master/docs/next/website/src/content/docs/cli-reference.mdx) and [Herdr Core commands](https://github.com/herdrdev/herdr-core/blob/master/docs/commands.md)
- [Worktrunk hook reference](https://worktrunk.dev/hook/) and [herdr-worktrunk](https://github.com/devashish2203/herdr-worktrunk)
