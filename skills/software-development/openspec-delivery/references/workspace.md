# Automatic workspace lifecycle

## External Git store

For an explicitly selected zero-footprint fork, keep two canonical absolute
checkout roots. Pass the product as `repo` in delivery JSON or `--repo` to the
guard. Use `--openspec-store STORE` or `openspecStore` for the other repository.
Both must be real, disjoint Git roots with separate Git common directories.
No links, traversal, ignored build output or conflicting active change is allowed.
Use a fresh clean checkout for each. Native OpenSpec commands run in STORE.
Never bind the product checkout or add product-side OpenSpec files.

Pin the product `base` and `storeParentSha` before drafting. STORE must already
track `openspec/config.yaml` and `.openspec-store/store.yaml`. Require one
literal top-level `id: fork-store` with lowercase alphanumeric segments
separated by single hyphens. Pass `--store-target SHA_OR_REF` (JSON
`storeTarget`) on every external operation. Use the independently verified
integrated commit or branch such as `refs/remotes/origin/main`. The store
parent must be its ancestor. Clean clones at the same revisions share the
same plan digest.

Run `delivery-cli.mjs proposal --input INPUT --openspec-store STORE --store-target SHA_OR_REF` to inspect
the draft. The authorized Driver commits only the new change in STORE, leaving
the product at base. Add `--store-plan SHA` (JSON `storePlan`) to `freeze` to
verify this single-parent commit. Retain the returned digest independently.
Use the same selectors with `status` and `evaluate`, supplying product `head`
and approved `planDigest`. These checks grant no execution or publication.
See [policy](delivery-policy.md#external-planning) and
[closeout](integration.md#external-store-closeout).

For `--integration-mode external-upstream`, use a clean dedicated product
worktree. Under separate authority refresh the verified upstream branch and
rebase the feature branch onto `upstream/<default>`. Never merge
`upstream/<default>` into the feature branch. Keep `base..head` linear.
`submittedPaths` inspects every parent edge, so a merge importing unrelated
upstream paths can fail scope checks. No edge may change `openspec`,
`.openspec.yaml`, `AGENTS.md` or `_meta` at any depth, even temporarily.
Keep inherited delivery files untouched. Recheck the PR base and follow
[submission and renewal](integration.md#submit-and-renew) before handoff.

Load before setup, bootstrap, integrated verification or retirement. Use the
host's `terminal` tool for commands, resolving scripts from this loaded package.
The helper is read-only. It returns exact argument arrays, not authority, locks,
remote truth, test results or proof of ownership. Keep operator-serialized starts.

Both Git helpers share the [Git child environment contract](workspace.md#git-environment).
Only allowlisted runtime locations and configuration selectors are forwarded;
forbidden overrides fail even when empty. Configuration remains trusted, not
sandboxed. Install the complete package including `scripts/git-environment.mjs`.
On Windows, Git's `worktree --porcelain` paths are normalized after parsing before
canonical-path checks; user-supplied workspace paths remain strict.

## Prepare or reuse

1. Read root/owning contracts, native artifacts, target policy, `git status --short`,
   current branch/full HEAD, `git worktree list --porcelain`, and local/remote refs.
   When invoked inside the worker, derive a retained source/primary checkout from
   that inventory; do not pass the worker as its own creation/retirement source.
   Pin repository, selected full name, plan/base SHA, target branch and authority.
   Check actual remote heads before publication; cached remote refs alone are not
   remote proof. A remote error is not absence. Confirm one orchestrator, no worker
   still editing, and an approved plan before implementation, not before drafting.
2. For an authorized new proposal: generate the full name once, then prepare its
   checkout before `openspec new change`. No proposal files are needed by this
   helper. Native OpenSpec still scaffolds inside that workspace. This is selected
   project policy, not a patched adapter or another propose skill.
3. Through `terminal`, substitute literal values in:

   ```text
   node <this-skill-dir>/scripts/change-workspace.mjs prepare --repo <canonical-source-root> --change <full-name> --base <full-base-sha>
   ```

   The default destination is the sibling `<source-directory>--<full-name>`; no
   operator path entry is needed. Optional `--workspace <absolute-path>` selects
   another absent path with an existing canonical parent, outside all checkouts
   and auto-pruned scratch/cache trees. Optional `--branch <confirmed-legacy-branch>`
   preserves an existing project mapping; never invent one to evade a collision.
   New branches are `change/<full-name>`. Source and worker planning-directory
   ancestors must be regular directories, not symlinks. A registered worktree is reused,
   never reset. An unregistered existing branch, stale base, locked/prunable tree,
   symlink, occupied path, or primary checkout used as the worker blocks creation.
4. For `action: create`, recheck the base/ownership immediately before executing
   exactly the returned `argv` with an argument-array subprocess, no shell eval or
   string join. Only execute under the invocation's setup authority. A failure
   means inspect actual refs/registration before retrying; never invent a suffix.
   Worktree creation can run Git post-checkout hooks: inspect the configured
   hooks path and require the project's trust/approval before execution. A preview
   is not a sandbox and never silently disables project hooks. Read back any
   hook-created changes as well as the branch/registration.
   For `reuse`, inspect reported HEAD/dirty state and existing artifacts first.
   Dirty work is not discarded: resume only if its owner/scope and interrupted
   step are verified; otherwise stop. Bootstrap residue is not implementation.
5. Read back before editing/dispatch:

   ```text
   node <this-skill-dir>/scripts/change-workspace.mjs locate --repo <canonical-source-root> --change <full-name> --base <full-base-sha>
   ```

   Repeat any confirmed `--branch`/`--workspace` selectors. Verify branch, base,
   HEAD, canonical root and common Git directory. The selected change must exist
   there before implementation. Committed plans must be reachable in that branch;
   a clean base that lacks the selected plan is not a ready implementation tree.
   Never silently copy a dirty proposal or cherry-pick it across checkouts. A
   draft trapped in another tree needs a bounded preservation/transfer decision.

## Bootstrap without an operator checklist

Read the project manifest, lockfiles, version pins, exported scripts, container
recipes and CI. Execute the existing documented reproducible bootstrap in the
workspace automatically under local execution authority. For example, use the
project's lockfile installation only when that is its established recipe. Do
not invent scripts, share a mutable dependency directory, copy secrets, import a
real agent profile or relax a dependency/ADR decision. An install script is code:
respect host approval, network and project trust controls. If a bootstrap would
change tracked inputs, need new credentials/system installation, or leave its
established recipe, stop with that specific decision. Preserve gate failures.
Record bootstrap commands/environment/results separately from acceptance gates.

For example, an owning branch can contain the committed plan while a lagging
target does not. Inspect the owner and require plan reachability there; absence
from that target is not plan absence and a clean lagging base is not ready for
implementation. Incomplete authorized bootstrap remains bootstrap, not accepted
implementation. Preserve its residue and report the missing prerequisite rather
than treating setup authority as implementation authority. Covered plan drift
refuses continuation until separately approved recovery; an identity-only
`--plan` equal to `--head` check grants neither approval nor commit authority and
resets neither restrictions nor the correction/re-review budget.

A common Git directory is shared across worktrees: refs, objects and config are
not isolated. Ports, databases, build outputs and caches may also be shared;
isolate mutable resources per change. An independent clone is supported by the
candidate/evidence guard but is not a linked worktree and cannot use this
creation/retirement helper; inspect its own refs/base/plan and follow project
clone policy. Do not force common-directory constraints into cross-clone review.
Concurrent agent sessions also need distinct host session/profile identities;
worktrees do not isolate those identities. Never copy credentials to simulate it.

## Integration and closure workspaces

Reuse the implementation branch through review. Do not reset/rebase it after
merge. To run integrated gates, create a separate temporary detached worktree
at the exact read-back target SHA using `git worktree add --detach -- <path> <sha>`
after the same canonical absent-path and ownership checks. Record full HEAD and
verify it again after the gates. This tree is read-only for product inputs.

For record-only closure, derive `closure/<full-name>` from the verified target,
not a stale implementation branch. Read existing closure PRs/refs first and
resume one confirmed path. Use `prepare ... --base <verified-target-sha>
--branch closure/<full-name> --workspace <sibling-closure-path>` from that clean,
verified checkout. This is the same change, not a new identity. Add only the
receipt/evidence and byte-identical archive movement; never fold product fixes
or current-spec sync into the record-only closure. Before retiring this closure
worktree, invoke the helper from a retained clean checkout, not the tree being
removed. Keep its recorded original base and confirmed branch selector.

## Retire only after verified closure

`finish` includes clean-worktree retirement unless the operator says to retain
it. Branch deletion remains excluded. First read back the actual implementation
merge, closure merge, containing target, receipt/archive and issue state. The
helper's target ancestry check cannot establish any of these external facts.

1. Stop writers/services. Preserve required evidence outside generated/ignored
   outputs; inspect `git status --short --ignored` and submodule status. A clean
   tracked diff alone does not account for ignored valuable files or nested repos.
   Unknown/valuable ignored files block removal; dependencies may be regenerated
   only after they are identified as disposable. Never use `--force`.
2. Through `terminal`:

   ```text
   node <this-skill-dir>/scripts/change-workspace.mjs retire --repo <retained-clean-root> --change <full-name> --base <original-base-sha> --head <captured-worktree-head> --target <read-back-containing-closure-sha>
   ```

   Supply the confirmed closure `--branch`/`--workspace` when retiring that tree.
   Require clean source and worker, exact HEAD, and worker ancestry in the actual
   containing closure revision. Execute returned `argv` without modification;
   no force, ref deletion, primary checkout removal or broad prune.
3. Read `git worktree list --porcelain`, retained refs, filesystem absence and
   retained-checkout status. Report removals and retained branch names separately.
   A detached verification tree is removed without force only after the same
   ignored-file/evidence checks, clean exact SHA readback and ownership proof;
   verify its absence too. Its registration is not inferred from a branch name.
4. If already absent, inspect registration and recoverable refs/evidence; report
   cleanup already complete. Do not create a replacement to make `locate` pass.
   A failed cleanup leaves accepted source evidence valid but cleanup pending.

## Read-only reconciliation and disposable gates

```sh
node <workspace-helper> reconcile --repo <primary> --change <name> --base <base-sha>
```

Reconciliation reports the registered implementation branch, any separate
closure worktree, and detached checkout inventory. An optional
`--verification-workspace <path> --verification-sha <sha>` binds an exact
registered detached checkout. The equivalent JSON interface and its optional
role selectors are in [guard.md#delivery-runtime](guard.md#delivery-runtime). Reuse only
the verified dedicated implementation checkout. Resolve stale ownership
before dispatch.

Provision a separate disposable checkout for exact-revision acceptance gates
only within the authorized workspace/Git scope. Keep the candidate's
implementation checkout clean. In the disposable checkout, establish
ignored-file-aware cleanliness before any bootstrap, then permit only the
approved generated outputs. Retain the gate record outside both workspaces
and preserve failed attempts. See [guard.md](guard.md) and
[integration.md#lossless-evidence-retention](integration.md#lossless-evidence-retention) for the capture and verification
commands. The Driver owns worktree provisioning and cleanup.


<a id="git-environment"></a>

# Git child environment contract

`change-guard.mjs` and `change-workspace.mjs` use the same package-local
`scripts/git-environment.mjs` constructor for every Git subprocess. It reads
inherited names first, then only present allowlisted values. It does not copy the
whole environment, read unrelated values, or silently ignore a forbidden override.

## Refused names

Presence of any of these names fails before Git launches, even with an empty value;
the value is not read to decide presence:

- `GIT_DIR`, `GIT_WORK_TREE`, `GIT_COMMON_DIR`, `GIT_INDEX_FILE`.
- `GIT_OBJECT_DIRECTORY`, `GIT_ALTERNATE_OBJECT_DIRECTORIES`, `GIT_NAMESPACE`.
- `GIT_GRAFT_FILE`, `GIT_SHALLOW_FILE`, `GIT_REPLACE_REF_BASE`.
- `GIT_CONFIG_COUNT`, `GIT_CONFIG_PARAMETERS`.

## Forwarded values

Only present values from this explicit allowlist reach Git:

| Platforms | Names |
| --- | --- |
| All | `PATH`, `HOME`, `XDG_CONFIG_HOME`, `TMPDIR`, `TMP`, `TEMP` |
| Windows only | `SystemRoot`, `WINDIR`, `ComSpec`, `PATHEXT`, `USERPROFILE`, `APPDATA`, `LOCALAPPDATA` |
| All: trusted Git configuration selectors | `GIT_CONFIG_GLOBAL`, `GIT_CONFIG_SYSTEM`, `GIT_CONFIG_NOSYSTEM` |

Absent selectors stay absent, retaining Git's normal configuration discovery.
Present selectors retain their exact values, including deliberate empty values;
Git interprets them. The helpers neither disable all global/system configuration
nor drop fixture selectors and accidentally restore host configuration. Test with
synthetic config files and isolated home/config directories, never host credentials.

On Windows, name matching is case-insensitive and duplicate aliases for an
allowlisted name are refused before any value read; the child receives canonical
names from the table. Linux and macOS matching is case-sensitive. Other inherited
values, including credentials, `NODE_OPTIONS`, loader injection variables and Git
execution/trace overrides, are neither read nor forwarded by the constructor.
This concerns the Git child, not how the parent Node process was launched.

Windows otherwise injects `HOMEDRIVE`, `HOMEPATH`, `LOGONSERVER`, `SYSTEMDRIVE`,
`USERDOMAIN` and `USERNAME` into a spawned process even when Node is given a narrow
environment. The constructor sets those names to fixed empty values on Windows so
their inherited values do not reach Git. They are platform-neutralization controls,
not forwarded runtime inputs.

## Fixed controls and trust boundary

Regardless of inherited values, children receive `GIT_NO_REPLACE_OBJECTS=1`,
`GIT_OPTIONAL_LOCKS=0` and `LC_ALL=C`. Git arguments retain `--no-optional-locks`
and `-c core.fsmonitor=false`. Replacement-ref/graft, topology, identity, ancestry,
cleanliness and workspace-path checks remain in force; a refusal never authorizes
repair or discarding work. Workspace paths still reject all C0 code units (below
32) and DEL (127), along with non-absolute/non-normalized paths, symlink aliases
and workspace overlap.

This is not a sandbox. Executable search paths, home/config locations, selected
configuration files and repository configuration remain trusted inputs. Git may
interpret configuration that invokes other programs; the allowlist does not claim
to prohibit all subprocess execution. Previewed worktree mutations remain
separately authorized orchestrator actions, not operations executed by these
read-only helpers; inspect trusted hooks before executing a preview.

## Verification limits

Run the repository's focused fixtures through the host terminal:

```sh
node --test tests/git-environment.test.mjs tests/openspec-workspace.test.mjs tests/openspec-integration.test.mjs
```

Synthetic getters check value-read boundaries and case simulations check matching.
Instrumented child processes record their actual inherited environment, then run
real Git with the helper's unchanged arguments and that environment. On macOS, the
Node observer's `process.env` can contain `__CF_USER_TEXT_ENCODING` after
CoreFoundation startup even when the helper omitted it. The comparison removes only
that observer self-injection. It is not an allowlisted forward and the constructor
must not add it. Workspace fixtures resolve `os.tmpdir()` with `realpath` before
calling the helper, because `/var` and `/tmp` are symlink aliases on macOS and a
non-canonical parent is refused. Real fixtures
exercise isolated global/system selection, absent/empty selectors, default home
configuration, dirty-work preservation and integrity controls. Exhaustive UTF-16
code-unit comparisons establish equivalence of the numeric path predicate, not
filesystem portability.

Git for Windows emits worktree porcelain paths with `/` separators. The workspace
helper normalizes only that Git-returned path before its canonical-path checks; it
does not relax normalized/canonical requirements for user-supplied workspace paths.

Record native Linux, macOS and Windows commands/results separately. WSL runs Linux
Node/Git, not native Windows; case simulation and package validation do not prove
native platform behavior. The fixture uses a native `.cmd` fsmonitor command on
Windows and a shell command on POSIX hosts. Symlink tests require Windows symlink
privilege; missing privilege leaves native Windows coverage incomplete rather than
turning those tests into skips. Missing native platform evidence blocks hardening
completion. Require complete-package safe community verdicts from the unchanged
trusted scanner with negative controls, plus independent exact-candidate review;
a passing prototype or this fixture suite alone is not acceptance.

## Change names and branches

### Activation and authority

This procedure applies only when the target project's contributor instructions
explicitly select it. Installation does not activate it. Read those instructions
before the upstream propose workflow invokes `openspec new change`; artifact
context from `openspec/config.yaml` alone is not a pre-creation hook. Do not modify
installed adapters or add a competing propose skill. OpenSpec owns scaffolding.

The operator still types `/openspec-propose add-dark-mode` on a host
that uses slash invocation. The agent handles the identifier; the operator
does not have to type or memorize a ULID. Natural-language requests first yield
a readable lowercase kebab-case slug. Do not silently repair an explicit invalid
identifier; ask for a corrected slug.

### New proposal

1. Confirm this is new work, not a resume or retry. Inspect visible existing
   changes and related requests for the same work. A local inventory cannot see
   unpushed proposals in another clone. If intent is unclear, ask whether to
   resume the existing change or propose an independent one.
2. Resolve `<naming>` to this package's `scripts/change-name.mjs`. Use the host's
   terminal tool to run the following read-only command (Node 22+, no dependencies):

   ```sh
   node <naming> generate --slug add-dark-mode
   ```

   Require exit zero and JSON `ok: true`. Retain its `name`, `path` and `branch`.
   The helper uses a cryptographic random source for the ULID randomness and
   emits lowercase Crockford base32. It never fabricates randomness with a model.
   Slugs must start with a letter, use lowercase kebab-case, and be at most 173
   characters so the hyphen and ULID fit OpenSpec's 200-character full-name limit.
   `archive` is reserved. A slug already ending in a ULID is refused:
   resolve that full name instead, never append another suffix.
3. Pass the returned full `name` verbatim to `openspec new change <full-name>`,
   then continue the native propose procedure with that same name. Read back the
   exact created directory. If creation fails or its outcome is unknown, inspect
   that path before retrying with the same name. Never silently generate a new
   identity to escape a collision or a partial operation.
4. The canonical directory is `openspec/changes/<slug>-<ulid>/`. Its full name
   is immutable; editing the proposal's display title does not rename it. Issues,
   PRs, dependencies, evidence and handoffs all reuse the full name. No second
   identifier field, allocator, or registry is needed.

Generation emits a candidate identity only. It does not reserve the name, inspect
Git, create a folder or branch, write a ticket, commit, or authorize execution.
A supplied full name is never normalized or silently given a different suffix.
For an explicitly supplied new full name, confirm its valid lowercase ULID and
absence before using it unchanged; the automatic generation path is for slugs.

### Resume and short names

Use an explicitly selected change first. Otherwise, verified current context may
supply the full name (for example, an existing `change/<full-name>` branch with
its matching package). Conflicting context requires a question, not guessing.
Resolve the name against the selected checkout through the host terminal tool:

```sh
node <naming> resolve --repo <absolute-repo> --name add-dark-mode
```

The read-only resolver examines active directories under `openspec/changes/`.
It matches either an exact name or the exact slug followed by a valid lowercase
ULID; `add-dark-mode-extra` is not a fuzzy match. It does not search the network,
other worktrees, or archived packages. Missing roots are errors, not empty success.
Symlinked discovery paths, malformed options, and malformed active directory
names are refused with `code: "invalid-input"`. This includes unrelated malformed
directories: preserve them and ask for operator reconciliation, never silently
delete or rename them to make lookup pass. Missing roots also return `invalid-input`.
Results are a local snapshot, not a lock or proof that the proposal is complete.

- One match: reuse the returned full name and read its actual proposal.
- Multiple matches: exit nonzero with `code: "ambiguous"` and `matches`. Show the
  full names and proposal summaries, then ask the operator. Never choose newest.
- No match: exit nonzero with `code: "not-found"`. Do not create a change on resume.
  Check whether the change must be fetched or was archived, under separate authority.
- An explicitly selected full directory name can use `--exact` to disable slug
  matching, including when a legacy unsuffixed name shares a slug with new names.
  Do not use `--exact` to bypass an unresolved operator choice.

Existing unsuffixed names remain valid and unchanged. Never rename an existing
change, branch or archived package to bring it into this convention. If an existing
branch differs from the derived convention, use its confirmed actual mapping;
the resolver's `branch` field is a naming suggestion, not inspected Git state.

### Branch lifecycle

For new changes the branch is `change/<full-name>`, using the same suffix as the
folder. Keep it through specification, implementation and review. No phase numbers,
per-person IDs, or renaming from proposal to feature status. Work on the same change
reuses its identity and coordinates one writer; independent changes get independent
identities. Unique names do not resolve semantic overlap between specifications.

Create or switch branches only with operator authority. Before doing so, inspect
local/remote refs and worktree ownership. Reuse the confirmed existing branch or
stop for reconciliation; never force/reset a conflicting branch or generate a new
suffix to bypass ownership. Creation, push, integration and deletion have separate
authority boundaries. The naming helper performs none of them.

### Verification

Check that the returned name, created directory, authorized branch and later links
share the exact full name. Read back the directory/branch after an authorized write.
A helper test proves deterministic formatting and selection, not model compliance,
upstream slash-command execution, distributed locking or installed-profile updates.
