---
metadata_version: 1
artifact: design
change: windows-orca-adapter-and-live-verification-01m8y72ya7g5ej3t28ar4dshby
---

## Context

The adapter constructs literal argument arrays after admission and exposes a discovery-only CLI. The Supervisor owns observation verification, the durable journal, and operation execution under its held grant. Native Windows with Orca 1.4.251 exposed differences in executable lookup, terminal send receipts, default launch surface and wait capability.

## Goals / Non-Goals

Preserve explicit adapter selection, host and Driver binding, literal SHA-256 request custody, duplicate prevention, independent monitoring and same-session approval qualification. Keep Herdr and Direct-CLI reviewer execution unchanged. Exclude structured Chat, remote paired servers, same-session independent reviewer qualification and Orca vendor patches.

## Decisions

1. Use the specified platform's path semantics for both validation and lookup. On Windows, resolve case-insensitive environment keys and apply `PATHEXT` when needed. A literal absolute path may contain spaces. Reject shell arguments, metacharacters, control characters and missing or non-file candidates. Keep lookup and command execution free of shell evaluation and preserve the Linux screen-reader rejection, including resolved aliases.
2. Parse successful send envelopes using `result.send.accepted`, prompt and mutation request IDs, prompt stages, provider and warnings. Treat `input_accepted` and `turn_started` as distinct transport observations. Unknown, incomplete, conflicting or failed receipts stay ambiguous and never confer phase acceptance. Retain a trustworthy original request ID when available, and block retry when identity conflicts or cannot be verified. Send retries use `--retry-request` with that request ID and the original request bytes.
3. Specify `--surface terminal` for terminal-bound agent launches. Require verified absence before a fresh launch. Reconcile an ambiguous launch before acting again, and permit `--retry-launch` only with the original independently verified launch operation ID, bound agent and request bytes, when recovery is safe. A send request ID cannot authorize a launch retry.
4. Use `tui-idle` only for a verified supported TUI agent with non-null `agentWait` evidence bound to its current session. Select `exit` where terminal exit is the relevant verified condition. Otherwise retain the 180–360 second timeout fallback. Preserve independent monitor qualification, same-Supervisor readback and rearm, and native approval/denial checks. Wait and mailbox observations never grant phase authority.

## Verification

Run the focused deterministic adapter tests on native Windows and preserve portable fixtures for both target path semantics. Exercise executable precedence, Windows extension and path handling, invalid overrides, nested receipts and conflicting IDs, no duplicate send or launch, terminal-only launch recovery, and supported, absent and stale wait capabilities. Run the full repository gates from the Goal Contract.

During Phase 2, under the separate bounded live authority, pin native Windows, Orca 1.4.251 and the native client version. Use only a fresh disposable pilot terminal and isolated scratch context with harmless prompts. Record observed outcomes for discovery, launch, `terminal send --wait-submit` (`input_accepted` vs `turn_started`), a supported `terminal wait` or the bounded fallback, `terminal read --screen`, same-session approval/denial attempt, monitor wake/readback/rearm attempt, stale-handle rediscovery after independent owner readback, and clean close of the pilot terminal. Leave all active Driver sessions untouched. Keep the identities, timestamps, outcomes, sanitized evidence and cleanup readback in private per-change records. Stop on identity drift, uncertain mutation, missing authority or deadline. Document any capability without live proof as unqualified with read-only inspection.

## Packaging and Closeout

Check the scoped package against existing size and file limits. Sync the Supervisor package and Claude bundle version references, the owning contributor contracts and installation and workflow guides, and the scoped packaging and inventory tests. Inventory the applicable `PROJECT.md` `parallel_companions` declarations before changes and synchronize any that exist under the authorized scope. After shipment, the separately authorized wiki owner can align the Orca, Antigravity and adapter-index runbooks against the recorded qualification.
