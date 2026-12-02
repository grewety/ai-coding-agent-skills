# Getting started with a delivery wiki

A delivery wiki coordinates work across repositories while each repository keeps
its own OpenSpec records and tasks. A private, ignored binding connects the
vault to local checkouts. Start with one repository and add a wiki or an
independent reviewer only when they help your workflow.

```mermaid
flowchart LR
  R[Product repository] --> W[Delivery wiki]
  W --> P[Private local bindings]
```

```mermaid
flowchart LR
  I[Intent] --> B[Brief] --> S[OpenSpec plan] --> D[Delivery]
```

Node 22+ and Git are required. The optional GitHub CLI and reviewer are not
needed to initialize a local vault. On Windows, inspect `core.longpaths` with
`doctor` and configure it under your own Git policy if necessary.

Download the [starter vault](https://grewety.github.io/ai-coding-agent-skills/downloads/delivery-wiki-starter.zip)
or use the complete `wiki-delivery-sync` package. Initialize a Git repository in
the selected vault, set `WIKI_SKILL` to the installed package path and
`VAULT_ROOT` to that vault, then preview the command below. Running it without
`--dry-run` writes the selected vault on Linux, macOS or Windows. Inspect local Git settings
before configuring `core.hooksPath`.

```sh
node "$WIKI_SKILL/scripts/wiki.mjs" init --root "$VAULT_ROOT" --dry-run
```

For `project-add`, specify `--project`, `--repository` (`owner/name`) and
`--repository-root`. The command inspects the target checkout but does not
write it. The provider host defaults to `github.com`; select another with
`--repository-host`. To update an existing hostless binding, verify its origin
and preview and confirm a re-registration with the selected host. If the private
note must change, merge the proposal from the private temporary directory
into the latest private note, remove the temporary directory, and rerun
`project-add`. Use `upgrade --dry-run` to inspect
managed file changes before reconciling them manually.
See the [operations guide](delivery-operations.md) for workflow boundaries.

With the compatible vault runtime installed, preview the next Driver wave
using `node scripts/wiki.mjs wave-plan --project <name> --emit-prompt`. The
card offers the recommended wave, the top single brief and inspection when
a target is available. If there is no target, it offers inspection and
explains why. The Supervisor verifies current evidence, confirmation and
phase authority before dispatch. See [wave planning](delivery-operations.md#plan-the-next-wave).

For adopting projects, an explicit bounded Wave-Train grant can authorize
successor waves with fresh Supervisor sessions. Use the read-only wave recap
to audit retained evidence and obtain write authority before saving feedback
to the vault. See [bounded continuation](delivery-operations.md#continue-a-bounded-wave-train).

## Stage 1: One repository

> Inspect this repository and propose an OpenSpec setup. Preview the intended
> changes and obtain my confirmation before writing the repository.

## Stage 2: Delivery wiki

> Inspect my selected vault and repository. Preview the vault registration and
> any proposed repository onboarding separately, and ask for confirmation for
> each root before writing. Keep local bindings ignored and untracked.

## Stage 3: Optional review

> Inspect available independent reviewer routes and propose qualification.
> Do not run external review, change a profile, or spend funds without a
> separate grant.

Keep implementation tasks in native OpenSpec `tasks.md`, not in a second wiki
checklist. Route commit-coupled documentation to the product repository and
cross-project coordination to the wiki; ask when the intended placement is unclear.
