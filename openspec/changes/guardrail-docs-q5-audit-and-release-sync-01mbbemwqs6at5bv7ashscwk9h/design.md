---
metadata_version: 1
artifact: design
change: guardrail-docs-q5-audit-and-release-sync-01mbbemwqs6at5bv7ashscwk9h
---
# Design

## Context

The integrated candidate gate already measures the expanded limits. The reference commit ea91d656 combines runtime and documentation work. Compare individual guidance and test changes with 0ab0492b before porting them. Two wiki requirements already match, so only Historical candidate headroom provenance needs a delta there.

## Goals / Non-Goals

Give a Supervisor the same Q5 decision for the same retained evidence across manual and automated waves. Keep discovery, CLI permissions, shared scripts, replay formats and gate behavior intact. No runtime edits or policy changes are needed.

## Decisions

### Audit retained evidence

Keep the Q5 table and examples indented inside the fifth CommonMark item. Check that Q6 and Q7 continue the list. Record time, spend, headroom, constraint origin and individual decisions before selecting one wave disposition. Keep Q1 hosted CI timings.

Use the final integrated candidate once. Each projected row must match the pin's change ID, so the last integrated member owns the pin and earlier pending projections come from the retained report. Document this in wave-friction.md alongside current skill bytes and lines and replay-only legacy reviewer character counts and package exceptions. Never rebuild history from a later checkout.

Exercise the following cases in isolated fixtures and guidance assertions.

- Clear adopted checks and all five measured recap kinds permit `no_action`. Empty heartbeat signals alone prove nothing. Exclude unadopted checks and their derived measurements as `not_applicable`.
- A complete report failing only the expected limit is measured. A 151-file package outranks a 901-line advisory. A missing adopted metric overrides both with `hold_for_evidence`.
- Preserve hard platform failures with a remediation note even when Q5 says `monitor`. Route a proven obsolete internal cap through wiki intake. A valid domain split takes precedence over that proposal.

### Align guidance with scripts/limits.json

| Measure | Warn from | Inclusive maximum |
| --- | ---: | ---: |
| Package files | 46 | 150 |
| Script bytes | 50,000 | 120,000 |
| Spec bytes including archive projection | 45,000 | 100,000 |
| Cumulative AGENTS.md bytes | 24,576 | 32,768 |
| README UTF-8 bytes | 15,200 | 16,000 |
| SKILL.md bytes | 20,400 | 24,000 |

Check each warning and maximum and their adjacent values. README has a 300-line ceiling. SKILL.md warns at its 500-line maximum. Only candidate and local preflight warn above 900 script lines. Preserve the separate 300-second Blacksmith job cap. Check the README, child instructions, integration and Wave-Train references, installation guides and reviewer and worker guidance for conflicting values.

### Coordinate release pins

| Skill or CLI | Version | Bundle | Version |
| --- | --- | --- | --- |
| openspec-delivery | 1.34.4 | openspec-development | 1.34.4 |
| autonomous-implementation-review | 0.44.6 | autonomous-orchestration | 1.34.6 |
| release-train-supervisor | 1.39.1 | delivery-operations | 1.72.1 |
| wiki-delivery-sync and @grewety/delivery-wiki | 1.52.1 | delivery-operations | 1.72.1 |

Compare frontmatter and CLI metadata with the Claude marketplace, root plugin and all Agents, Codex and Cursor mirrors where each bundle appears. Update current installation examples and test fixtures together. Add a guardrail entry for #1329 and #1335 and check all six historical attributions from the Goal Contract against their introducing versions.

## Risks / Trade-offs

- **adaptableAssumptions** — If #1336 lands first at Supervisor 1.40.0 and delivery-operations 1.73.0, reconcile sibling `parallel_companions` on rebase and use 1.40.1 and 1.73.1 respectively. Preserve sibling guidance and history. Recheck scope, pins and candidate evidence. Stop for review on material drift.
- Packaging can expose contributor instructions. Inspect built inventories and Hermes parity for zero leaked AGENTS.md files. Isolate fixture and AgY homes. Run the Goal Contract gates and retain native verification evidence after implementation authority.
- Phase 1 ends before freeze. Later authorized review requires clean Stage 2 `claude-opus-5-6` and mcode (minimax/MiniMax-M4) results within budget. Require all CI shards, Aikido Security and cubic before integration. Keep archive and issue closure under protected finish.
- After authorized shipment verify Publish skills and pages-parity, reconcile the superseded wiki pin brief, and separately authorize global CLI 1.52.1 and `install:local --update --client claude-code --client codex --client agy` synchronization and retirement of the old harvest workspace.
