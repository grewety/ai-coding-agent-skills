# Repository agent skills

Run `npm run check:candidate -- --base origin/main --json` before review.
Use the [catalog](../.claude-plugin/marketplace.json) for versions and [limits](../scripts/limits.json) for budgets.

## Purpose

Own optional, versioned agent playbooks that contributors can install and reuse across software projects that use OpenSpec.

## Ownership

| Path | Owns |
| --- | --- |
| `autonomous-ai-agents/` | Optional portable outcome/review core, qualified terminal worker adapters, and operator role/model configuration. |
| `delivery-operations/` | Opt-in Supervisor dispatch, monitoring, recovery, alerts, handoff and evidence-bound wiki upkeep. |
| `software-development/` | OpenSpec delivery modes, observation-driven routing, protected integration, commit batches and wireframes. |

## Local Contracts

- Read [shared delivery and review interfaces](../docs/worker-runtime.md#shared-delivery-and-review-interfaces) before editing shared code. Keep matching modules byte-identical.
- Use [worker-handoff.md](autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md) for portable outcomes and review.

- A skill is an execution aid, not a source of product behaviour, progress, or architectural authority.
- Durable product policy lives in the adopting project's DOX chain. OpenSpec artifacts own specification and task progress. These skills do not replace them.
- Delivery policy is read from the verified integrated plan parent. Keep Goal-First opt-in prospective and preserve existing Task-Guided and frozen approval boundaries. Delivery owns bounded dispatch, exact-candidate evidence and finish readiness. Next routes verified observations and delegates authority checks. Native tasks remain the only mutable progress authority.
- Skills follow the Agent Skills `SKILL.md` format and remain safe to read without a Hermes installation.
- Do not add credentials, profile-local paths, or agent-private state to repository skills.
- Installing a package does not select OpenSpec for a project, transfer another project's records, or grant Git or GitHub authority. GitHub issues and pull requests document and review; they are not the task list.
- Delivery owns protected finish checkpoints, bounded check disposition, per-worktree retirement previews and advisory post-release sync. Next forwards read-only observations and contextual replies to delivery.
- A skill installed in a shared agent profile must not remove or modify its installed package while operating on a target project.

## Work Guidance

Add a skill only when it provides a reusable, checkable procedure beyond this repository's local contracts. Do not add a second specification or progress tracker beside OpenSpec.

## Verification

Run `npm test` and `npm run build` in this repository. Validate changed skill metadata, support-file references, and completion criteria. Before publishing, probe discovery and installation through the public well-known endpoint with Hermes in an isolated scratch home.

## Child DOX Index

| Child | Owns | Read when editing… |
| --- | --- | --- |
| `autonomous-ai-agents/AGENTS.md` | Portable outcome/review core, qualified terminal adapters, operator configuration, and Herdr interaction fallback. | Autonomous orchestration skill or support files. |
| `delivery-operations/AGENTS.md` | Release-train supervision and wiki intake/closeout. | Either delivery operations package or its templates. |
| `software-development/AGENTS.md` | Delivery modes, routing, integration, evidence, commits and wireframes. | OpenSpec delivery/continuation, commits, or wireframe output. |

Parent contract: `../AGENTS.md`.
