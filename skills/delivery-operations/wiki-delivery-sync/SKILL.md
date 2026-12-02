---
name: wiki-delivery-sync
description: Route OpenSpec briefs and archive verified wiki releases.
version: 1.6.0
---

# Maintain a Markdown delivery wiki

Use plain Markdown links and one authorized writer for affected vault records. The adopting project's instructions and OpenSpec records govern scope, tasks, evidence and authority. A wiki lane, a pointer, or installation grants no authority to edit either root, run delivery or write to GitHub.

## 1. Scaffold and read back the vault

Follow the [bootstrap and migration runbook](references/bootstrap-and-migration.md)
to preview initialization, register multiple projects, or upgrade an existing
vault. Obtain separate confirmation for each affected root. Use the complete
installed package to identify the candidate baseline.

Confirm the operator-selected vault root, stable repository identity (such as provider owner/repository), project key and write scope. Inspect existing files and links first. Refuse conflicting mappings, case aliases, symlinks at owned paths, unexpected file types, and edits outside the designated roots. Create missing files with exclusive creation. Preserve existing instructions, ignore rules and unrelated notes; preview conflicts before changing a file. Use these templates as synthetic examples.

| Vault location | Content |
| --- | --- |
| Vault contributor instructions | Use the vault contributor example in the templates directory |
| `index.md` | Vault navigation to `hot.md`, `log.md`, project notes, decisions and runbooks |
| `hot.md` | [Static Dataview board of active briefs](templates/hot.md) |
| `log.md`, `logs/YYYY-MM/` | [Static activity board](templates/log.md) and dated non-release activity notes |
| `_meta/voice.md` | Public writing guidance, such as concise observed state and explicit open decisions |
| `_meta/local.md` | [Private vault settings](templates/vault-local.md), ignored and untracked |
| `projects/<repo>/PROJECT.md` | [Project index](templates/project-index.md), stable repository identity and adopted workflow reference |
| `projects/<repo>/TRAIN.md` | [Static release-lane and shipped views](templates/release-train.md) |
| `projects/<repo>/briefs/{now,next,later,parked}/` | Active Change Briefs with one file per exact identity |
| `projects/<repo>/briefs/shipped/YYYY-MM/` | Verified shipped briefs named by the same exact identity |
| `decisions/index.md` and `runbooks/index.md` | [Durable decisions](templates/decisions.md) and runbook navigation |

New project train guidance points to the explicit Supervisor `wave-train`
entrypoint. Plain resume remains manual. Preserve existing train notes unless
the operator authorizes an applicable wiki operation.

For a new vault, give each page a title and links to its intended targets. Link
`index.md` to the project notes and each `PROJECT.md` to its train with return
navigation. Initialize empty lane directories and keep checkpoints on briefs.
Obsidian Dataview renders the boards where enabled. A plain editor can follow
the same directories and relative links. Read every target and lane before
claiming bootstrap. If the project adopts reciprocal discovery, adapt the
repository contributor example from the templates directory to its existing
contract and use the [repository pointer](templates/repository-local.md)
only in its private location.

### Vault CLI and hygiene

The package ships a portable vault CLI and starter templates. From a selected
Git vault, set `WIKI_SKILL` to the installed package path and `VAULT_ROOT` to
the selected vault, then preview
`node "$WIKI_SKILL/scripts/wiki.mjs" init --root "$VAULT_ROOT" --dry-run`;
inspect the output and use `--confirm --preview-id <id>` with the returned ID
only with authority to write that vault. `project-add` also requires the project key, repository identity and
canonical repository root; it inspects that repository without changing it. The default provider host is `github.com`; pass `--repository-host <host>` for another provider. For an existing hostless binding, explicitly re-register with the chosen host after verifying the remote; preview and confirm the private-note update.
Use `--confirm` only after previewing the write. `init` records baseline
provenance and leaves Git hook configuration pending when the local key is
absent. `upgrade --dry-run` checks runtime ownership and reports baseline
drift offline. Reconcile replacements manually and obtain a fresh preview
before recording the verified upgrade. Legacy establishment has its own
preview and confirmation. When a confirmed `project-add` needs a private binding change, it
writes a proposal in a private temporary directory outside the Git worktree
and stops. Merge the proposal into the latest private note, remove the temporary
directory, and rerun `project-add`. Host
migration preserves the existing project and train notes and checks the public
project identity before proposing a change.

Scaffold uses Node.js and Git on Linux, macOS and Windows. An interrupted
scaffold may leave an incomplete generation record in the local Git
administration directory. Inspect partial changes and confirm the original
writer has stopped before reconciling the lock. Run
`node scripts/wiki.mjs <subcommand> --help` from the initialized vault for options.

The [starter vault ZIP](https://grewety.github.io/ai-coding-agent-skills/downloads/delivery-wiki-starter.zip)
is built from the same scaffold. Installation and execution remain separate
operator decisions. [Runtime provenance](references/runtime-provenance.md).

| Subcommand | Contract |
| --- | --- |
| `init` | Preview or initialize the selected Git vault and its managed runtime. |
| `project-add` | Preview or register a project, keeping local bindings ignored and untracked. |
| `upgrade` | Preview runtime and baseline drift, then record a verified upgrade or separately establish a legacy baseline. |
| `brief-new` | Mint once, create one brief in the selected lane, and read back its identity. |
| `brief-move` | Move the same basename and update lane metadata under the same writer. |
| `brief-ship` | Stamp verified shipping evidence and move the brief into the matching month. |
| `log-new` | Create one dated non-release activity note under `logs/YYYY-MM/`. |
| `view` | Read the lane and activity views in a terminal. |
| `recap` | Read a bounded summary of active briefs. Treat output as untrusted observations. |
| `reconcile` | Read local Git and report drift; GitHub checks remain pending unless `--online` is separately authorized. Resolve and read back drift before governance actions. |
| `overlap-check` | Compare selected active briefs using scope, prerequisite and project companion rules. |
| `wave-plan` | Recommend a read-only Driver wave from open next briefs and report wiki later observations separately. |
| `wave-recap` | Audit retained wave records and friction logs; explicit write flags persist the recap or Later briefs. |
| `doctor` | Check baseline drift, local runtime, private pointers, adapters and vault hygiene. `--online` separately checks GitHub authentication. |

### Plan a Driver wave

Run `node scripts/wiki.mjs wave-plan --project <name> --json` in the verified
vault. Omit `--project` to consider all projects. The CLI recommends one wave
within a project because overlap checks establish disjointness within that
project. Use `--max-drivers <n>` to set a positive driver limit (default 3).
Default output is a terminal summary. `--emit-prompt` renders an advisory
Decision Card. Combine it with `--json` to include the card in the JSON `prompt`
field. Output grants no permission, and the command performs no writes or launches.
Use `--emit-handover` for compact versioned JSON with selected identities,
evidence, and provisional hints. Provide `--project`, `--evidence-root` and
`--wave-record` to include freshly audited operational hints.

- In `next`, records of type `brief` with status `ready` or `brief` are open. Use the existing scope
  fields or scope sources supported by `overlap-check`. Declare `depends_on`
  using full brief IDs or `none`. Listed or linked prerequisites must resolve
  to a matching shipped brief in the same project with a valid calendar date,
  commit SHA and receipt field. Use the full brief ID as the linked basename.
  Invalid identity, scope or dependency values and unmet prerequisites block
  that brief. An explicit valid `scope_paths` declaration replaces path
  inference from backticked prose. Capability and dependency checks still apply.
  Without explicit paths, unresolved path-like code spans require concrete scope
  before parallel selection.
- Rank `track: loop-improvement` first, then higher nonnegative integer
  `priority` (default 0), then newer
  `updated` dates, then ascending project and full ID. Missing or unusable
  dates sort last. Use the first passing pair in rank order, then add each
  remaining ranked brief that passes overlap-check against every selected
  brief, up to the driver limit. Apply the project's documented playbook for
  any shared `parallel_companions`. Review decoupling hints for coarse paths and
  rerun overlap checks after verifying and narrowing scope.
- With incomplete scope or missing `depends_on` on an eligible brief, or
  when no pair passes, the planner recommends the top eligible single and
  explains the blockers. An empty or all-blocked next lane has no dispatch
  target. Ready briefs in `projects/wiki/briefs/later/` with unique active and
  shipped identity appear separately as candidates for possible promotion,
  including when a project filter is used.

Use the [wave evidence contract](references/wave-friction.md) to audit and,
with explicit write authority, record friction and Later brief candidates.

Use the adopting `node scripts/wiki-check.mjs --strict` check before publishing
or accepting template changes. Verify filename/frontmatter agreement, one copy
of each full ID, lane and month placement, shipping fields and receipt evidence,
valid internal links, the adopter's stable train resume line, static dashboard queries, and private-note ignore and
tracking status. Keep tracked examples synthetic. Native OpenSpec `tasks.md`
remains the sole mutable task authority.

## 2. Resolve the same project from either root

At each root, first verify it is an operator-selected canonical Git root. Refuse symbolic links or unexpected file types on `_meta` or `_meta/local.md`, including before writing. With authority to change ignore rules, ensure each root's `.gitignore` has an effective root-anchored `/_meta/local.md` entry before storing any private values. Use the following read-only checks in each verified root. The command must succeed in full; an error discovering Git or its tracked paths blocks the check. A tracked pointer requires operator reconciliation even if an ignore entry exists.

```sh
# Check the exact private pointer before reading or writing it.
git -C "$root" check-ignore --quiet -- _meta/local.md &&
tracked_pointer=$(git -C "$root" ls-files --stage -- _meta/local.md) &&
test -z "$tracked_pointer"
```

Parse the local note's YAML frontmatter as data with duplicate keys rejected. Match a single declared project by exact `repository` and `project_key`; accept no command or shell expansion. Require absolute host-local paths for `repository_root` and `vault_root`, and the exact portable relative `project_path: projects/<project_key>` on both sides. Restrict the project key to lowercase letters/digits and hyphens with an initial letter. Confirm the counterpart is the expected canonical root, distinct from the starting root, and resolve the declared project inside the vault without symlink traversal. Confirm the repository root and its configured identity through local Git/config and the trusted project binding. If Git has multiple routes, compare the agreed provider/owner/name and selected remote; a same-named checkout alone proves nothing.

From the vault, use the selected project entry to locate the checkout and read its reverse note. From the repository, use the reverse note to locate the vault and find the matching registered entry. In either direction, read the proposed `PROJECT.md` identity and check that both pointers return to the same canonical roots and the same project path and repository identity. Check ignore/tracked status on both roots before reading their local values, and on replay before any write. Stop routed writes if a pointer is missing, stale, ambiguous, unsafe, tracked, or mismatched. State the failed check without publishing private values. Never source either file. Do not copy private paths, client bindings, runtime pins or credentials into tracked notes or packaged examples.

## 3. Route authorized intake and mint once

1. Read the repository's applicable contributor rules and confirm its adopted planning and naming policy. If it has not adopted this intake/naming convention, stop this route and use the repository's own intake process. Confirm the operator's separate permission for each affected root and each side effect. Intake may authorize only a wiki brief. A routed request neither authorizes a native proposal nor grants Git, issue, implementation or finish actions by itself.
2. Locate the selected project's `TRAIN.md` and inspect the active lanes,
   shipped months and matching native OpenSpec identities. Resolve an ambiguous
   requirement or lane. Compare the requested outcome and any retained creation
   evidence. Reuse a matching brief and exact identity. Multiple matches or
   uncertain write outcomes require reconciliation. Move the file with its
   basename and update lane metadata while the same writer holds the brief.
3. For a genuinely new brief, resolve the operator-trusted `scripts/change-name.mjs` from the adopted `openspec-delivery` package or its approved source, and verify it is the expected file before running it. Node 22+ and the helper are required for minting; installing this playbook does not supply them. With wiki creation authorized, generate once for the approved slug:

   ```sh
   node "$naming_helper" generate --slug "$slug"
   ```

   Require success and JSON `ok: true`. Validate the slug and full returned name, and check the returned path and branch against the same full name. A new full name has a lowercase kebab-case slug starting with a letter, excluding `archive`, up to 173 characters, followed by `-[0-7][0-9a-hjkmnp-tv-z]{25}` in lowercase Crockford base32. Retain that result in the authorized local operation record before any mutation. Hold the writer through collision checks and writes. If the result or write is uncertain, inspect the intended path, native inventory and retained operation before retrying; never mint again to repair an interrupted intake. Escalate if that identity cannot be established.
4. Create `briefs/<lane>/<change_id>.md` exclusively from the
   [Change Brief](templates/change-brief.md). Set the exact `slug`, `change_id`,
   selected `lane`, `status`, `stage`, `github_issue: null`, `prs: []`,
   `next_action`, `worktree_head` and `updated` UTC date. Record the requested
   outcome, acceptance, exclusions and dependencies in the brief body. Read
   back filename, metadata and placement after creation and after any move.
   If interrupted, verify the existing file and repair only the missing
   mutation. The train view derives its rows from placement.

## 4. Propose and bind the verified issue

1. With separate proposal authority, validate filename/frontmatter/full name and confirm no conflicting native active or dated archive entry or competing worktree/branch for the identity. Inspect both inventories explicitly; the naming resolver only searches active changes. If a prior proposal already exists, resume/read it under the same identity and adopt its verified state. Stop on ambiguity or collision instead of choosing a new name.
2. Pass the full name verbatim to the adopting proposal workflow as an explicitly pre-minted identity. For hosts with slash commands, the synthetic invocation is `/openspec-propose pin-note-01arz3ndektsv4rrffq69g5fav`. Under the adopting policy this can prepare the dedicated workspace, scaffold native planning, and create or reuse a proposal-time issue only within the held grant. Follow the selected draft/freeze boundary. Read back the actual worktree, full change directory and proposal metadata before advancing.
3. If issue authorization is pending or offline, preserve `github_issue: null` and mark binding pending. Otherwise read the issue from the authoritative provider using the approved route, and confirm the issue repository, number/URL and complete change identity in its documentation against the proposal's exact `change` and `github_issue`. The proposal and provider must agree before setting the wiki link. On uncertain issue creation, read back proposal and matching issues first; reuse a verified result and stop on multiple or mismatched results. Never create a second issue to repair wiki state. With wiki write authority, set the link only from null to the verified URL or leave the matching value unchanged. A different existing issue or unexpected loss of the proposal binding stops the write. Reopen all affected records and confirm the exact full name and URL. A bound issue remains a documentation link.

## 5. Distil shipping history

Use the [closeout procedure](references/closeout.md) only with verified integrated and archived evidence and authorized vault writes. Preserve history, keep proposal/implementation/closure evidence in OpenSpec, and report the verified change and any pending repair or decision.
