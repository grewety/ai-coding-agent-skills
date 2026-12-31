---
metadata_version: 1
artifact: spec
capability: release-train-handover-contracts
---
# release-train-handover-contracts Specification

## Purpose

Let a Driver or Supervisor discover what the installed validator accepts and prepare an example without touching live records or acquiring authority.

## Requirements

### Requirement: Inspect effective record contracts offline

The packaged `handover-write.mjs` SHALL export JSON-serializable Driver and decision descriptors derived from the same definitions used for validation. Each descriptor MUST identify required, optional and conditional fields, nested constraints, enums, formats, limits, normalization and effective context checks. It MUST describe only enforced transitions.

#### Scenario: Aggregate and per-kind results agree

- **WHEN** an operator runs `--schema` and then `describe --kind driver --json` and `describe --kind decision --json`
- **THEN** the aggregate contains `driver` and `decision` entries equal to the respective descriptions and exported descriptors
- **AND** the Driver states include `completed` and exclude `done`, and the decision actions and grant constraints match the reader

#### Scenario: Driver checkpoint conditions

- **WHEN** a checkpoint supplies either plan field or uses `freeze-ready`
- **THEN** the descriptor and writer require both `planCommit` and `planDigest`, with commit equal to head at `freeze-ready`
- **AND** a missing field or mismatched freeze head fails before replacing any existing record

#### Scenario: Completion and shipment

- **WHEN** a Driver prepares a `shipped` checkpoint
- **THEN** the descriptor and writer require `completed`, a valid head and passing `pages_parity` and `local_sync` gates
- **AND** completion clears the blocker and no Driver freshness window is imposed

#### Scenario: Decision binding and precedence

- **WHEN** the reader checks an approval, approval with execution, or finish decision
- **THEN** `approve` and `approve-and-run` require a plan pair and expected stage `freeze-ready`, and `finish` requires a candidate and expected stage `finish-ready`
- **AND** malformed or incomplete required identities are invalid, while a different change or a supplied plan, stage or candidate differing from the expected value yields mismatch before freshness evaluation

#### Scenario: Freshness boundaries

- **WHEN** a structurally valid matching decision is checked at a fixed UTC instant
- **THEN** elapsed time from zero through the maximum age inclusive is current, and future or older decisions are stale
- **AND** the default is 360 seconds and only positive integer windows through 86,400 seconds are accepted

### Requirement: Generate non-authorizing templates

The writer SHALL emit deterministic, structurally valid synthetic JSON records for `--template driver` and `--template decision`. Templates and handovers MUST remain untrusted data and confer no approval, grant or permission to act.

#### Scenario: Use examples without live identities

- **WHEN** both templates are passed unchanged to their respective structural checks
- **THEN** both pass with explicit synthetic placeholders and fixed timestamps
- **AND** replacing the placeholders with matching fixture identities, plan pair, head and fixed check time supports a valid freeze checkpoint and a current approval observation without granting execution

### Requirement: Isolate queries from operational modes

All three query forms MUST run without Git, clocks, credentials, records, filesystem writes, external commands or reporting. The packaged guide SHALL use tested query invocations in place of duplicated field lists and distinguish the absolute records root from its existing private change directory.

#### Scenario: Query from an empty directory

- **WHEN** each valid query runs twice outside a checkout with no records configuration and live dependencies disabled
- **THEN** each invocation succeeds with identical JSON for the same arguments and no attempted live access

#### Scenario: Reject ambiguous invocations

- **WHEN** a query includes a payload, publication, decision read, reporting option, conflicting mode, unsupported kind or duplicate option
- **THEN** the CLI exits unsuccessfully before accessing records, changing files or contacting an adapter
- **AND** standalone legacy writes still consume JSON payloads and standalone reads retain their existing status semantics
