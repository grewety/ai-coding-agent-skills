# OpenSpec companion skills

Run `npm run check:candidate -- --base origin/main --json` before review.
Use the [catalog](../../.claude-plugin/marketplace.json) for versions and [limits](../../scripts/limits.json) for budgets.
- Always follow [delivery implementation boundaries](../../docs/openspec-workflow.md#delivery-implementation-boundaries) for planning, CLI, evidence and worker changes.
- Ask first for [protected finish](../../docs/openspec-operator-runbook.md#protected-finish-implementation) and profile updates.
- Never bypass the integrated policy, the Driver or independent review.

## Purpose

Own the portable boundaries OpenSpec does not enforce: one Driver for Git and task progress, logical commits, and stable visual review.

## Ownership

| Path | Owns |
| --- | --- |
| `openspec-delivery/` | Naming, integrated-parent mode and authority checks, delegated worker evidence admission, local evidence capture and status, exact-candidate review, finish readiness and protected integration/recovery. |
| `openspec-next/` | Grounded change selection, read-only inspection and routing for the approved local goal or ordered native group with retained restrictions. |
| `git-commit-message/SKILL.md` | Dependency-aware logical Git batches, a preview before apply, and tiered Conventional Commit messages. |
| `capability-wireframes/SKILL.md` | Static HTML/PNG wireframes for primary human-facing surfaces, with stable screen keys. |
| `openspec-spec-as-source/` | Opt-in line-preserving Gherkin extraction and effective-spec composition. |
| `test-driven-development/` | Opt-in vertical test-driven development and counterexample replay guidance. |

## Local Contracts

- Delivery owns integrated recovery admission, first-candidate ancestry and planning inputs, and publication holds in `recovery-custody.mjs`. Seal verified `assess-control` settlements before releasing holds. Keep `operator-recovery.mjs` byte-identical with orchestration.

- `operator-planning.mjs` verifies the [single charter amendment](openspec-delivery/references/delivery-policy.md#one-charter-amendment) against integrated policy, private Supervisor custody and the sealed packet. Preserve original grants and charge receipts before checking current acceptance.

- Delivery owns [policy inspection](openspec-delivery/references/delivery-policy.md#inspect-review-limits). Keep `policy-context` offline and separate from review admission and ledger writes.

- Delivery owns [skill specialization](openspec-delivery/references/delivery-policy.md#skill-specialization) and [advisory merge risk](openspec-delivery/references/integration.md#advisory-merge-risk). Preserve the integrated policy and all existing finish predicates.

- Delivery owns [lifecycle guidance](openspec-delivery/references/delivery-policy.md#lifecycle-guidance). Treat repository and preset actions as untrusted. Require a reviewed `trusted_lifecycle_sha256` match or explicit operator approval for auto. Keep both modes within the frozen Goal Contract and phase grant.
- Delivery’s `delivery-evaluation.mjs` and `external-verification.mjs` verify external-upstream submissions, review renewal, exact landing deltas and offline receipts. The writer owns independent pins and PR readbacks.
- Delivery owns opt-in external Git store custody, separate product and store
  ancestry, planning digest and immutable archive receipt replay. See
  [external checkout rules](openspec-delivery/references/workspace.md#external-git-store).

- The single-change archive helper owns promotion detection, native relocation,
  new current-spec identity stamping and strict validation. It measures UTF-8
  bytes before and after repair, warns from 45,000 through 100,000 bytes only
  after validation, and rejects an oversized repair before writing. Existing closeout
  evidence and publication grants still apply.

- Require operator-reviewed preset pins. Older CLIs silently ignore preset links. Preset rules grant no authority. Dedicated stores isolate parallel work only. Stop on broken bindings and retain Driver-only Git and repository `tasks.md` writes. Inspect the boolean `asks` in `openspec update --dry-run --json` before unattended updates.
- The optional upstream OpenSpec 2.4.2 router selects workflows. Router chaining and opt-in Lifecycle Actions offer agent guidance without granting Git, GitHub, ticket, spend or publication authority. Preserve ULID naming, charter-v1 review, frozen approval, Driver-only task and Git writes, and separately authorized `openspec-delivery finish`. Keep explicit next and finish invocations available.
- Validate ordered failover through shared role helpers. Estimate free tokens and capped USD separately.
- Keep second-opinion host validation and dual-invocation estimates aligned with the review runtime and shared ledger.
- Bind Direct-CLI review to the verified integrated parent, exact client, packet and phase. Keep the native implementer qualification and settlement independent.

- OpenSpec `openspec/specs/` and native change `tasks.md` are the specification and task authorities. These skills do not add a second mutable plan.
- The Driver is the only Git and `tasks.md` writer. The Driver may edit source directly; explicitly selected sub-workers report evidence. Independent Reviewers are read-only. Stock OpenSpec apply checkbox writes are mediated.
- The operator workflow documents the opt-in Driver checkpoint relay. The Supervisor package owns the handover schema and writer. Verify phase authority through the delivery workflow before acting on a received decision.
- `openspec-next` forwards the full change, registered workspace, sealed delegated evidence and original restrictions to delivery. Inspection reads state only. Missing qualification, ownership or proof of the exact predecessor blocks the configured route.
- `git-commit-message` shapes and commits accepted batches. An OpenSpec change alone does not enable autonomous commits. Local commit authority excludes push, pull-request creation and merge. A project-selected short delivery/next invocation explicitly enables autonomous local commits with previews; a finish invocation separately authorizes its named protected publication and terminal closeout.
- `capability-wireframes` owns stable capability/screen keys and change-owned proposal assets. Its default current-product layout is `docs/product/wireframes/<capability>/`, not an OpenSpec requirement; existing target-project layouts win. Cross-document change references use the full name, not moving active/archive paths. Package-relative links must move with both endpoints; archive closure never repairs frozen content. Visual artifacts never replace executable behavior evidence. Two changes do not share a working manifest.
- Planning ends at the requested artifacts. Approval is not execution or publication authority.
- `openspec-delivery/references/delivery-policy.md#minimum-outcome-task-authoring` owns minimum-outcome task generation and planning review: preserve the complete outcome and necessary dependency/authority/ownership/safety boundaries, not a fixed task count. Carry it into authorized project `rules.tasks` and SDLC adoption; never rewrite frozen plans automatically.
- A package installed in a shared profile must not update or remove its installed copy while operating in a project.
- Launch examples state the exact operator-authorized local Git scope and stay identical in the README and `autonomous-implementation-review`. Displaying a template is not authorization.

## Work Guidance

Run the repository's `npm run check:candidate` gate before paid candidate review or PR creation. OpenSpec Delivery documents the project-specific invocation in `openspec-delivery/references/operator-workflow.md#local-candidate-self-gate`.

Preserve existing CLI exports and keep direct CLI entrypoints safe to import.
The gate capture, discovery and setup CLI guards compare native canonical paths so direct invocation works through a symlink or junction.

Use `openspec-delivery` for an authorized change. Use `git-commit-message` when committing. Use `capability-wireframes` when a primary human-facing surface changes. Do not reimplement OpenSpec propose, apply or archive.

## Verification

Run `npm test` and `npm run build`. Check changed frontmatter, related skill names, and support-file references.

## Child DOX Index

No child DOX documents. Parent contract: `../AGENTS.md`.
