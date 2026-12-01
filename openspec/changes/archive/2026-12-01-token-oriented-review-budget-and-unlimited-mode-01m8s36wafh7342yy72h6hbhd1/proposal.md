---
metadata_version: 1
artifact: proposal
change: token-oriented-review-budget-and-unlimited-mode-01m8s36wafh7342yy72h6hbhd1
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/139
---

# Proposal

## Why

USD reservations prevent subscription-backed CLI accounts from using contained review without artificial pricing records. Operators need provider-neutral accounting and a bounded way to stop non-converging reviews.

## Goal Contract

```openspec-goal-contract
{"schemaVersion":1,"outcome":"Replace USD-based review spend caps and reservations in autonomous-implementation-review and openspec-delivery with a single, provider-agnostic token-oriented budget model that also supports an explicit unlimited mode for subscription-backed CLI accounts.","scope":["skills/autonomous-ai-agents/autonomous-implementation-review","skills/software-development/openspec-delivery","openspec/specs","tests","docs","README.md","AGENTS.md",".claude-plugin/marketplace.json"],"invariants":["Keep both skill packages within 50 files and core scripts at or below 55000 bytes.","Keep both low-touch-policy.mjs copies byte-identical.","Fail closed on malformed budget configs and retain deterministic maxRounds or maxPackets termination guards in unlimited mode."],"nonGoals":["No USD price tables, currency conversion, or provider-specific billing API scraping."],"adaptableAssumptions":["Existing USD-based records and frozen plans require their original interpretation; new policy may use versioned schemas."],"acceptance":["Token mode enforces per-run and per-change usage with a bounded missing-telemetry fallback.","Unlimited mode requires a deterministic convergence guard and defaults to two rounds.","Out-of-packet notes are warnings without aborting remaining packets, while unsupported findings cannot satisfy review acceptance.","Legacy evidence and previously approved authority remain verifiable under their pinned policy."],"gates":[["npm","test"],["npm","run","build"],["npm","run","validate:openspec","--","--require-issue"],["openspec","validate","token-oriented-review-budget-and-unlimited-mode-01m8s36wafh7342yy72h6hbhd1","--strict"]],"localAuthority":{"commits":true,"stop":"Scope drift, unverified legacy compatibility, failed safety gate or exhausted authority"},"budgets":{"minutes":120,"corrections":2}}
```

## What Changes

- **BREAKING**: introduce versioned `tokens` and `unlimited` admission and ledger semantics for newly adopted policy, replacing USD-based review caps and reservations there.
- Preserve older frozen plans, approvals and evidence under their original pinned interpretation; distinguish this change's Phase 1 USD grant from the proposed future model.
- Keep bounded rounds and packets, conservative telemetry handling, review isolation, complete coverage and exact receipt identity. Unresolved token reservations remain charged to the change across runs, including after a packet guard stops a run.
- Permit an expressly authorized standalone review to bind a versioned token or unlimited budget without an OpenSpec parent; retain legacy standalone USD grant replay under its original rules.
- Record out-of-packet notes as warnings without halting subsequent packets; acknowledgement alone cannot close a potential finding. Require evidence-backed resolution or an independently supported unfounded disposition.

## Scope

The two canonical skill packages, both identical low-touch policy copies, affected current specifications, tests and fixtures, root policy, marketplace version and inventory assertions, README, and affected installation, reviewer and workflow documentation are included. Mechanical companions in the integrated contributor contract are included, along with any other affected literal assertions and guidance. Native proposal artifacts are within planning scope.

## Hard Invariants

The package ceiling is 50 files per skill and every core script is at most 55,000 bytes. Both `low-touch-policy.mjs` copies remain byte-identical. Malformed budget configurations fail closed and unlimited mode retains deterministic round or packet termination. Existing isolation, exact identities, independent review, proof levels, and complete zero-waiver acceptance remain intact.

## Non-Goals

No USD price tables, currency conversion or provider-specific billing API scraping. No publication, integration, installed-profile changes, or review launch is authorized by this draft.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contained-independent-review`: bounded token accounting, unlimited mode and packet citation handling.
- `openspec-integration`: prospective delivery policy and retained legacy authority.

## Impact

Review ledger and admission schemas, direct CLI adapters, prompts and replay, delivery policy and handovers, specifications and documentation require coordinated updates. Previously approved USD-based policies and evidence remain pinned; migration must not silently reinterpret them. Phase 1 is limited to the operator's $10 and three-packet grant and no live review before Supervisor admission.
