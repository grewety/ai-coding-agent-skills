# Spec Delta

## Purpose

Bound the exception to normal Claude authentication and preserve spend across runs.

## MODIFIED Requirements

### Requirement: Private host authentication for Direct-CLI reviewers
Live Claude/Codex/Pi SHALL use approved normal host auth except for an eligible terminal schema 4 Claude apiKeyFailover. Grok Level 1 SHALL support native auth or explicit XAI_API_KEY. Never export/output auth paths, credentials or private config. Check metadata credential-free. Bind runtime controls independently.
#### Scenario: Host profile
- **WHEN** supported pinned client has approved host login but no shell key
- **THEN** use native home or supported auth path in fresh sessions with read-only/ambient tooling/workspace/settlement controls
- **AND** Claude Level 2 OAuth bars ANTHROPIC_API_KEY and ANTHROPIC_AUTH_TOKEN and needs structured whole-file reads
#### Scenario: Auth and role boundaries
- **WHEN** qualified Level 1 Grok uses a key
- **THEN** allow XAI_API_KEY with required controls, bounded disposable profile and no arbitrary config. Keep others' required disposable profiles/approved auth. Bar Hermes/hermes-dev


#### Scenario: Credential isolation
- **WHEN** schema 4 Claude OAuth or failover runs, including with no authentication.home
- **THEN** strip ANTHROPIC_API_KEY and ANTHROPIC_AUTH_TOKEN from free stages, metadata probes and unrelated children. Preserve schema 3 behavior
- **AND** keep the opaque whole-host configurationSha256 pin. Exclude key and locator values and their individual hashes from environmentRootsSha256, expectations, receipts, exports and diagnostics

#### Scenario: Late private file access
- **WHEN** all free stages prove quota exhaustion and a paid reservation is durable
- **THEN** accept only an absolute owner-private regular file outside repository, export and evidence roots, at most 16 KiB, single link, no symlink traversal, POSIX 0600 or owner-private Windows ACL
- **AND** load exactly one literal ANTHROPIC_API_KEY assignment into a disposable Claude child with --max-budget-usd and no OAuth state, token or provider overrides

#### Scenario: Offline operation
- **WHEN** preparing, checking, admitting, probing or verifying
- **THEN** never stat or read the key file. Verify eligible receipts after file deletion and reject unauthorized host locator changes

## ADDED Requirements

### Requirement: Independent USD failover accounting

Paid review SHALL require positive decimal limits precise to millionths of USD with 0 < maxBudgetUsd <= 10 and maxBudgetUsd <= maxRunUsd <= maxChangeUsd <= 25. Explicit and automatic runs SHALL share one change balance.

#### Scenario: Reserve and settle exactly once
- **WHEN** a packet qualifies for paid review
- **THEN** atomically reserve maxBudgetUsd against both aggregate limits before accessing credentials or launching. Reject missing, invalid or exhausted limits
- **AND** settle proven billed USD even under token accounting, retaining the full reservation on uncertainty without duplicate debit or relaunch on retry

#### Scenario: Independent history
- **WHEN** paid activity occurs
- **THEN** anchor ordered sibling records under the verified ledger root and bind their cumulative commitment into the immutable primary settlement and next admission
- **AND** keep paid launches and telemetry outside primary accounting. Leave the change identity anchor unchanged and avoid failover ledger access for free-only hosts

#### Scenario: Lost or inconsistent custody
- **WHEN** a record, pair, directory or anchor is missing, replaced, truncated or rolled back, or a concurrent or interrupted update cannot be verified
- **THEN** block further spending and reject unverifiable replay even after admission regeneration. Never restore consumed authority by changing host or retrying
