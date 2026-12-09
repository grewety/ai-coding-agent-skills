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

To create a vault, choose a [wiki quick start](../README.md#start-a-delivery-wiki). For project registration, upgrade and local checks, use the [portable bootstrap runbook](../skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md). The [operations guide](delivery-operations.md) covers wave coordination and authority.

## Stage 1: One repository

> Inspect this repository and propose an OpenSpec setup. Preview the intended
> changes and obtain my confirmation before writing the repository.

## Stage 2: Delivery wiki

> Inspect my selected vault and repository. Preview the vault registration and
> any proposed repository onboarding separately, and ask for confirmation for
> each root before writing. Keep local bindings ignored and untracked.
> Follow [local environment onboarding](../skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md)
> to inspect this host, review the private note with me and report the resulting configuration.
> Show me Workspace & Multiplexer Setup, including any Worktrunk findings, and use
> the [optional workspace playbook](../skills/delivery-operations/wiki-delivery-sync/references/workspace-multiplexer-onboarding.md)
> only after I opt in. Preview the portable lifecycle hooks for my selected worktree owner.

## Stage 3: Optional review

> Inspect available independent reviewer routes and propose qualification.
> Do not run external review, change a profile, or spend funds without a
> separate grant.

Keep implementation tasks in native OpenSpec `tasks.md`, not in a second wiki
checklist. Route commit-coupled documentation to the product repository and
cross-project coordination to the wiki; ask when the intended placement is unclear.
