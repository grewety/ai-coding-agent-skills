---
metadata_version: 1
artifact: design
change: effective-review-policy-resolver-01mb33xjajw7q9e08p75a7edr6
---
# Design

## Context

The guard already binds a policy to a draft or frozen plan. Delivery uses that context during admission. Running admission to answer an inspection question would require unrelated evidence and could reach operational code. A second marker parser would risk diverging on legacy defaults and fenced examples.

## Goals / Non-Goals

Explain the policy and balances that constrain a requested review phase. Preserve existing approval, reviewer qualification, custody and settlement decisions. No launch, authorization, remote lookup, ledger initialization, reconciliation or change to shared modules.

## Decisions

### Resolve identity before reading limits

Extend the command-specific parser in `records-maintenance.mjs` and dispatch through `delivery-cli.mjs`. Accept the minimal flag form without a mandatory input file. Support optional `--input` for existing identity and evidence references. Reject duplicates, conflicting selectors and unsupported flags. Handle `--help` before repository discovery. Keep the guard CLI and existing commands compatible.

Use the current repository and existing project records lookup without creating directories. Resolve the full change identity and pinned target from verified local delivery context. For a new draft verify the declared parent against the integrated target and checkout using `draftPolicyContext`. For a bound plan use `policyContext` with its exact plan and verified target, including when inspecting planning retrospectively. Require the plan binding for execution and finish. Never enable the recovery exception for unintegrated parents. No guessing from branch tips, caller-selected target alone or merge bases. Missing or contradictory identity stops inspection.

Use the guard's committed contract selection and digest, including its supported root fallback. A dirty checkout may fail draft custody checks but can never supply policy. Fail on missing, duplicate or invalid policy markers. Keep the host digest as provenance only and exclude raw configuration, paths and secrets.

### Project the same limits in both views

Start the delivery-local projection with ceilings from the validated `context.lowTouch` policy. Use `reviewAuthority` for phase admission and permitted tightening. Reject excluded phases and retain each integrated ceiling when the helper omits it. Reuse packet and accounting helpers without modifying either copy of `low-touch-policy.mjs`.

Keep review permission separate from accounting. Legacy `explicit` review still reports accounting mode `"usd"` and preserves `maxReviews` and `maxTotalUsd` even when the authority result contains only permission and packet information. An integrated `"unlimited"` budget reports mode `"unlimited"` with `null` token and USD ceilings. Preserve review and round limits and report the optional packet limit when present, otherwise `null`. A brief marked unlimited cannot displace an integrated token budget. Reject unknown accounting modes.

Emit fixed keys for change, phase, accounting mode, limits, remaining and provenance. Name the token dimensions explicitly by invocation, run and change. Use integer millionths for USD arithmetic and label units in both views. Include review, round and packet counts and duration in minutes. Use null for unknown or inapplicable values and label them in human output. Render both views from one object without wall-clock timestamps or unstable ordering.

Validate supplied and discovered records against the same change, plan where applicable, host pin and ledger identity. Reject inconsistent, malformed or stale inputs. Apply the tighter verified grant or brief ceilings. Deduct settled usage and still-held reservations once at their respective scopes, preserving prior phases' change-wide consumption. Report zero at exhaustion. Use verified elapsed observations for time balances. Missing evidence leaves the corresponding balance unknown. Never release a reservation or treat missing usage as zero.

## Risks / Trade-offs

- A read can race a ledger update. Reject inconsistent snapshots and leave recovery to the owning workflow. No locks, writes or automatic retries.
- Use a legacy explicit USD fixture with 7 reviews and USD 18.50 to verify both ceilings survive admission. Use integrated unlimited fixtures with 12 reviews and 4 rounds, once with 20 packets and once without a packet limit. Assert the exact mode, retained counts and null financial and token ceilings in both views.
- Exercise all phases in isolated Git repositories with token and historical USD parents. Include target advancement, forged parent and worktree markers, tighter caps, empty and conflicting records, host pins, pending usage, exhaustion and malformed flags. Compare repeated JSON bytes and human values. Snapshot Git refs, index, worktree, host and records before and after success and failure, including absent directories. Spy on write and launch paths.
- Keep the plain node:test fixture imported by the documentation suite. Verify shard membership stays unchanged. Check every declared mechanical companion, updating affected pins, operator examples, inventories and Unreleased notes together. Preserve unrelated versions and policy markers.
- Before freeze remeasure the 49/60 package files, CLI at 34644 bytes and 568 lines, parser at 31360 bytes and 507 lines, skill at 15303 bytes and 242 lines and current spec at 18266 bytes plus the delta. Check script warning at 46000 bytes and maximum of 50000 bytes and 900 lines, skill warning at 20400 bytes and maximum of 500 lines, and promoted spec warning at 38250 bytes. Extract by responsibility if needed. Keep shared helpers byte-identical.
