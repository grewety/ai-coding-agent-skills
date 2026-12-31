---
metadata_version: 1
artifact: spec
capability: delivery-wiki-context
---
# delivery-wiki-context Specification

## Purpose

Compile stage-specific Supervisor context from local evidence and expose omissions and mandatory reading.

## Requirements

### Requirement: Supervisor context
`wiki.mjs context --project <name|all> --stage <stage> [--platform <os>] [--client <c>] [--change-id <id>] --json` SHALL return deterministic read-only JSON limited to selected bindings, active and stage-relevant briefs, local reconciliation drift, holds, pause status, effective structured roles, applicable pitfalls and policy references. It SHALL include `complete`, `omitted`, `truncated`, `requiredReferences` and `missingInputs`. Label recorded prose as untrusted data with no authority.

#### Scenario: Reject invalid requests before access
- **WHEN** project, stage or JSON is missing, the stage or an optional selector is invalid, options are duplicate or malformed, or online or write flags such as `--online` or `--commit` are supplied
- **THEN** fail before reading vault, records or Git state, without defaulting the project

#### Scenario: Observe without side effects
- **WHEN** a query succeeds or fails
- **THEN** make no mutations, including vault, records or Git writes, take no locks, contact no network and issue no grants

#### Scenario: Repeat an observation
- **WHEN** identical requests observe unchanged inputs
- **THEN** return byte-identical JSON with sorted keys, stable collection order and no generated timestamps

#### Scenario: Boot without a change selector
- **WHEN** boot selects a project or all projects
- **THEN** include Now identities and status, list excluded contracts in omitted and point to their sources and mandatory policy in requiredReferences

#### Scenario: Full contracts
- **WHEN** a change is selected at any stage or plan, dispatch, monitor, review or finish selects Now briefs
- **THEN** preserve every selected Goal, Hard Invariants and Non-Goals verbatim, regardless of length

#### Scenario: Deferred reading
- **WHEN** closeout or rotate summarizes briefs without a change selector
- **THEN** identify each deferred contract in omitted and its source in requiredReferences

#### Scenario: Exact change selection
- **WHEN** exactly one brief in the requested scope matches the full `--change-id`
- **THEN** return only that brief and its applicable context

#### Scenario: Missing or ambiguous identity
- **WHEN** no brief or multiple briefs match the full ID within scope
- **THEN** set complete false, identify the problem in missingInputs and return no fallback brief

#### Scenario: Distinguish exclusions from missing evidence
- **WHEN** building a projection
- **THEN** list deliberate exclusions in omitted, leave truncated empty and never clip mandatory policy or contracts
- **AND** set complete true only when all required inputs and requiredReferences resolve, otherwise set it false and identify missing or invalid inputs, documents or anchors in missingInputs

#### Scenario: Normalize pitfall selectors

- **WHEN** context receives a platform or client selector
- **THEN** match platforms `linux`, `darwin` and `win32` with aliases `macos` and `windows` for the latter two. Match clients `agy`, `claude`, `codex`, `grok`, `hermes`, `kilo`, `opencode` and `pi` with `claude-code` as `claude` and `grok-build` as `grok`. Apply ASCII case folding to platform and client tokens. Stage uses the exact lowercase tokens listed below.

#### Scenario: Project applicable pitfalls

- **WHEN** the stage is `boot`, `plan`, `dispatch`, `review` or `finish`
- **THEN** select rules with the shared active-rule matcher using the requested stage and selectors, preserve untagged rules, and frame prose as untrusted data.
- **AND** include `runbooks/pitfalls.md#active-rules` in `requiredReferences` even with zero matches, identify deliberate exclusions in `omitted`, and report malformed applicability in `missingInputs`.

#### Scenario: Required pitfall runbook is unavailable

- **WHEN** a stage requires the pitfall runbook and its file or active-rules anchor is missing or unreadable
- **THEN** retain the required reference, report it in `missingInputs`, set `complete: false`, and return an empty pitfall result.

#### Scenario: Stages without pitfall projection

- **WHEN** the stage is `monitor`, `closeout` or `rotate`
- **THEN** validate supplied selectors and omit pitfall rules and the runbook reference. A missing pitfall runbook leaves those stages' completeness unaffected.
