# Getting started with a delivery wiki

Start with one small change in one Git repository. This walkthrough follows
a documentation correction from a one-page brief to a merged implementation
and archived plan. When you're ready to coordinate several changes, follow the
[autonomous workflow guide](autonomous-workflow-guide.md).

## Try acme-notes

Follow the [sample project walkthrough](../docs-lab/start/quickstart.md) for a README link change.

1. From the workspace parent `/work`, check Node, Git and OpenSpec versions as described below. These checks leave the checkout untouched.
2. Before project initialization, install the `openspec-development` skills. For personal Codex discovery each package goes under `~/.agents/skills/`. Add `autonomous-orchestration` for review, `delivery-operations` for the optional wiki or `intent-driven-testing` for executable scenarios.
3. In a new adopting checkout at `/work/acme-notes`, authorized `openspec init --scope project --tools codex` creates `openspec/config.yaml` and project workflows under `.agents/skills/`. Review and commit setup separately.
4. Optionally bootstrap a sibling vault from `/work` as in Stage 2. In `/work/delivery-wiki`, approved registration adds `projects/acme-notes/PROJECT.md`, `TRAIN.md`, brief lanes and a private binding or binding proposal.
5. In the Driver’s linked worktree, inspect `openspec/changes/<change_id>/` for `proposal.md`, `design.md`, delta specs and `tasks.md`. Approved implementation edits the link in `README.md` and its test.

Copy the [host setup prompt](../docs-lab/start/environment-preparation.md#host-setup-prompt) and [private note example and prompt](../docs-lab/multi-repo/delivery-wiki-and-skills.md#private-vault-example). For supervised terminals use the [Orca prompt](../docs-lab/customize/reviewer-and-worker-backends.md#orca-setup-prompt) or [Herdr prompt](../docs-lab/customize/reviewer-and-worker-backends.md#herdr-setup-prompt).

For example, after registration the ignored vault `_meta/local.md` can contain this binding. Keep generated frontmatter intact when editing the body. Never commit private paths or store secrets here.

```yaml
---
projects:
  - repository: example/acme-notes
    project_key: acme-notes
    project_path: projects/acme-notes
    repository_root: "/work/acme-notes"
---
```

Copy this request before adding a terminal supervisor.

> Start read-only. For https://orca.dev/ check the installed orca-cli and orchestration guides. For https://herdr.dev/ verify tab, pane and agent discovery and the selected Windows Core profile where applicable. Preview changes and ask before installation or live tests. Verify the exact worktree, native terminal readback and monitoring in an approved test session. Report gaps and do not dispatch.

## What goes where

| Layer | What it holds |
| --- | --- |
| Product repository | The product, tests and OpenSpec files. The active change contains its plan and authoritative `tasks.md`. The shipped requirements live in current specs. |
| Operational Delivery Wiki | A separate Git repository of Markdown files, also called a vault. It holds project notes, candidate briefs, coordination and shipped summaries. An ignored `_meta/local.md` binds a wiki project to a local checkout. |
| Local host state | Private configuration, grants, checkpoints and evidence outside both repositories. Cache space holds scratch files and worktrees. Let the delivery tooling resolve the host roots, including XDG paths on POSIX and Local AppData on Windows. |

```mermaid
flowchart LR
  W["Delivery wiki: intent and coordination"] -->|"verified brief"| R["Product repository: OpenSpec, code and tests"]
  R -->|"verified shipment"| W
  H["Private host state: grants and evidence"] -.->|"binds the local run"| R
  H -.->|"records wave custody"| W
```

```mermaid
flowchart LR
  B["One-page brief"] --> P["Frozen OpenSpec plan"]
  P --> L["Local build and independent review"]
  L --> M["Authorized protected merge"]
  M --> A["Integration readback and archive"]
```

| Role | What they do |
| --- | --- |
| Operator | The human who sets the goal, approves scope and grants local execution, review spend or protected publication as applicable. |
| Supervisor | An optional coordinator who admits briefs, assigns Drivers, watches evidence and sequences eligible merges. |
| Driver | Owns one change and its linked worktree. Writes the plan, source and task progress, runs gates and makes authorized Git changes. |
| Independent Reviewer | Uses a fresh read-only session to evaluate the charter or exact candidate and its evidence. Reports findings to the Driver. |

## Before you start

Check `node --version` and `git --version`. This workflow uses Node 22.20.0+
and OpenSpec 2.4.1. Follow the [OpenSpec installation steps](openspec-installation.md)
and verify `openspec --version`. You can leave
[presets and dedicated stores](openspec-installation.md#optional-presets-and-dedicated-checkouts)
disabled. On Git for Windows, use
`git config --local core.longpaths true` in the selected checkout if you need
long-path support there. This writes the checkout’s Git configuration. For an initial clone, see the Git for Windows setup
options. [Git for Windows long paths](https://gitforwindows.org/git-cannot-create-a-file-or-directory-with-a-long-path.html)

Install the project's selected companion skills using the
[Claude marketplace or ZIP routes](claude-installation.md),
[Hermes installer](package-installation.md#install-with-hermes), or
[native installation guide](package-installation.md#advanced-native-directory-installation).
Use complete packages and check skill discovery in a fresh session. The
project's own instructions select its workflow. Add the optional delivery
operations bundle if you want wiki coordination and a Supervisor.

## Stage 1: One repository

> Inspect this repository and propose an OpenSpec setup. Preview the intended
> changes and obtain my confirmation before writing the repository.

Open the product checkout in your agent and send the prompt above. Review
which files it proposes to create and which delivery rules it proposes to
adopt. After authorized setup, run `openspec list --json` from the checkout
and confirm that it reports the intended project root. Keep the primary
checkout clean so the Driver can use a separate linked worktree.

## Stage 2: Delivery wiki

> Inspect my selected vault and repository. Preview the vault registration and
> any proposed repository onboarding separately, and ask for confirmation for
> each root before writing. Keep local bindings ignored and untracked.
> Follow [local environment onboarding](../skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md)
> to inspect this host, review the private note with me and report the resulting configuration.
> Show me Workspace & Multiplexer Setup, including any Worktrunk findings, and use
> the [optional workspace playbook](../skills/delivery-operations/wiki-delivery-sync/references/workspace-multiplexer-onboarding.md)
> only after I opt in. Preview the portable lifecycle hooks for my selected worktree owner.

1. Pick a vault directory outside the product checkout. Follow the
   [wiki quick start](../README.md#start-a-delivery-wiki) to download and inspect
   `install.sh` (POSIX) or `install.ps1` (PowerShell) before running it. Supply
   `--dir ./delivery-wiki --dry-run` or `-Dir ./delivery-wiki -DryRun` to the
   downloaded script. Alternatively, preview and then run the npm route
   from the workspace parent. npm may cache the package. Confirmation creates the Git vault, starter files, hook configuration and gitignored `_meta/local.md`.

   ```sh
   npx @grewety/delivery-wiki init ./delivery-wiki --dry-run
   npx @grewety/delivery-wiki init ./delivery-wiki
   ```

   The first npm command previews vault setup. Run the second when you've
   approved the chosen directory and scaffold. The hosted scripts verify the
   starter ZIP against the published checksum before extraction or execution.
2. From the new vault root, register the product checkout. In the example, replace `WIKI_SKILL` with
   the complete installed wiki skill directory, `VAULT_ROOT` and `REPO_ROOT`
   with the selected absolute paths, and `OWNER_AND_REPO` with the checkout's
   verified GitHub owner and repository. Use a short local key for `PROJECT_KEY`.

   ```sh
   node "$WIKI_SKILL/scripts/wiki.mjs" project-add --root "$VAULT_ROOT" --project "$PROJECT_KEY" --repository "$OWNER_AND_REPO" --repository-root "$REPO_ROOT" --dry-run
   ```

   After approving the vault registration, repeat with `--confirm` in place
   of `--dry-run`. If it returns a private binding proposal, merge it into the
   ignored local note and retry as directed by the
   [portable bootstrap runbook](../skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md).
   Preview and approve reciprocal product-side onboarding separately.
3. Open a shell at the vault root. Check the baseline and local worktree
   bindings with the following offline commands. Resolve reported issues and
   review the Configuration Overview Report with the Stage 2 prompt.

   ```sh
   node scripts/wiki.mjs doctor
   node scripts/wiki.mjs reconcile
   ```

## Stage 3: Optional review

> Inspect available independent reviewer routes and propose qualification.
> Do not run external review, change a profile, or spend funds without a
> separate grant.

Use this prompt to prepare a reviewer where the workflow calls for one.
For example, the adopting project may require a read-only charter review
before freezing the plan and an exact-revision review before publication.
Qualify the pinned client and agree on the permitted review route and budget.
[Direct-CLI review setup](claude-reviewer.md)

## Ship your first change

1. **Write a one-page brief.** Describe the problem, result, scope and
   acceptance evidence. For an incorrect setup path, identify the guide, the
   expected link target, and the documentation check that will prove it.
   Keep the brief in the wiki if you adopted one and move it to the Next lane
   once eligible under that project's lane rules. On the repo-only route,
   give the same brief directly to the Driver.
2. **Freeze the plan.** Have the Driver resolve the change in an isolated
   worktree, use the project's OpenSpec proposal route, and produce the
   proposal, design, applicable delta specs and native tasks. Review the
   exact plan or Goal Contract, including its scope, test gates and any
   required charter verdict. Record approval and the bounded local execution
   grant separately. Keep progress in `tasks.md`.
3. **Build and review.** Under the local grant the Driver carries out the
   outcome, runs the project gates and prepares the clean candidate. Where the
   project requires independent review, bind it to the exact candidate
   revision and the applicable review authority. The Driver addresses
   findings, renews stale evidence and records local completion through the
   project's task and candidate procedure.
4. **Merge and archive.** After finish readiness, authorize the named
   candidate's protected finish separately. In this distribution's workflow,
   the Driver opens the implementation PR, verifies required checks and
   reviews, and reads back the merge and integrated gates. A protected
   record-only closure PR archives the plan and adds the factual receipt.
   Verify the closure merge before closing the issue or recording the work
   as shipped in the wiki under its own write authority. Use the
   [operator tutorial](openspec-operator-tutorial.md) for phase prompts and the
   [finish runbook](openspec-operator-runbook.md) for exact evidence and recovery.

## Glossary

| Term | Meaning |
| --- | --- |
| Brief | The intended outcome, scope and evidence needed to accept a change. |
| Worktree | A separate directory attached to the same Git repository, usually on its own change branch. |
| Freeze | The point at which the exact plan is retained for approval. A material edit requires fresh approval. |
| Candidate | The exact Git revision proposed for integration. |
| Gate | A required check with retained evidence, such as a test suite or an independent review. |
| Receipt | The repository record of verified integration and its evidence. |
| Wave | A set of eligible changes coordinated together. A bounded Wave-Train can continue to another wave within its grant. |

## Common mistakes and stops

| Symptom | What to do |
| --- | --- |
| A command found the wrong repository or a dirty primary checkout. | Confirm the absolute root, branch and origin. Run `doctor` and `reconcile` from the correct vault and resolve ownership before retrying. |
| A local binding appears in Git status. | Verify ignore coverage and that the note is untracked before adding local paths. Keep bindings and run evidence outside tracked content. |
| The build passed but the review or merge is pending. | Match the gate and review evidence to the exact candidate and check the next phase's authority. |
| A test, approval or terminal handoff stopped the run. | Keep the current worktree and evidence. Read the Driver's private checkpoint, reconcile Git and the active session, then resume the same identity once the blocker is resolved. |

For multi-change coordination, see [delivery operations](delivery-operations.md)
and the [autonomous workflow guide](autonomous-workflow-guide.md).
