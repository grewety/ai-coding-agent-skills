## ADDED Requirements

### Requirement: Candidate policy headroom observations

Heartbeat SHALL classify repository headroom using the bound product checkout's validated `scripts/limits.json` and candidate-gate measurement rules. Valid explicit project thresholds take precedence for the warning metrics they cover. Observations remain advisory.

#### Scenario: Exercise policy boundaries

- **WHEN** a supported measurement is one unit below warning, at warning, at maximum or one unit above maximum
- **THEN** classify it as clear, warning, warning or over-limit respectively. Apply the expanded and default package rules for file count and script bytes, the universal skill document byte and physical-line rules, the reviewer character rules and the spec byte rules.

#### Scenario: Honor an override and an external store

- **WHEN** the project provides a valid warning override and uses a verified external spec store
- **THEN** honor the override, retain the authoritative maximum where defined, and measure that store's canonical specs once using bounded link-free traversal. Keep the pitfall warning at 13 active rules by default and the integer improvement target strictly below 85% of the effective warning.

#### Scenario: Use built-in warnings when repository policy is absent

- **WHEN** `scripts/limits.json` is absent from the bound checkout
- **THEN** use the built-in warning defaults of 46 files, 49,500 B per script and 38,250 B per spec, with valid explicit project overrides taking precedence.

#### Scenario: Present repository policy is unavailable

- **WHEN** `scripts/limits.json` is present but unreadable, symlinked or otherwise unsafe, oversized, malformed JSON or schema-invalid
- **THEN** mark affected policy measurements `unavailable`. Preserve independently supported valid project overrides, the pitfall count and other observations.

### Requirement: Historical candidate headroom provenance

Wave recap SHALL classify `headroom_near_miss` from measurements and policy verified against the retained wave and exact candidate. Existing version 1 records remain readable. Preserve the seven retrospective questions, causal reasoning, hosted CI timing in Q1 and existing write authority.

#### Scenario: Replay a verified candidate

- **WHEN** the adopting workflow supplies valid `candidate_headroom` evidence via `--evidence-root` and the current checkout or limits have changed
- **THEN** apply the recorded policy and overrides to the pinned measurement, retain its provenance and distinguish warnings from over-limit results. The runtime SHALL document the evidence schema in `wave-friction.md`.

#### Scenario: Distinguish unavailable from measured zero

- **WHEN** `candidate_headroom` is absent or the measurement, candidate binding or digest is invalid
- **THEN** report classified headroom as `unavailable` without scanning a current checkout. Retain verified log counts of legacy near-miss events in the friction summary as reported events. Actionable signals, provisional hints and `--write-briefs` candidates require verified candidate measurements. A verified empty observation yields measured zero.

### Requirement: Filter displayed active pitfalls

`wiki.mjs pitfalls [--platform <os>] [--client <c>] [--stage <s>] --json` SHALL return deterministic, advisory active rules framed as untrusted data. A rule MAY declare an optional structured `applies_to` mapping with platform, client and stage values.

#### Scenario: Select intersecting dimensions

- **WHEN** multiple selectors are supplied
- **THEN** require a match across supplied dimensions that the rule constrains, allow any listed value within one dimension, include untagged rules, and preserve runbook order. An omitted selector leaves that dimension unrestricted.

#### Scenario: Read legacy and tagged rules safely

- **WHEN** a legacy numbered-list runbook or an Active Rules runbook contains prose, continuations or examples
- **THEN** use the same parsed active rules for display, count and audit. Treat code examples as inert, report malformed applicability without quoting untrusted tag values, and exclude malformed rules from display. Frame rule prose so it cannot impersonate instructions or end the framing.

#### Scenario: Reject invalid query options

- **WHEN** a selector is malformed, repeated or supplied to an unsupported command
- **THEN** fail before reading vault state and preserve the existing defaults of other commands.

#### Scenario: Render the compact recap

- **WHEN** compact recap includes promoted pitfalls
- **THEN** use the shared active-rule display projection with unrestricted selectors, preserving untrusted framing within the output budget.

### Requirement: Audit all active pitfalls

Whole-runbook audit and pruning SHALL use the complete active-rule set, including rules with malformed applicability. Existing tracking-link, shipped-fix, external-rule and write protections apply independently of relevance.

#### Scenario: Hide a rule from display while retaining its audit result

- **WHEN** a rule is outside the chosen applicability, lacks a tracking tag, refers to verified shipped fixes or carries an external marker
- **THEN** compute the same active count, excess-rule and untracked checks, shipped-fix results, `needs_pruning` and pruning eligibility as the unfiltered audit. Preserve external rules and require the existing explicit write flag and vault lock for pruning.

### Requirement: Distribute the shared pitfall runtime

The wiki skill, plugin, npm CLI and starter vault SHALL ship the common pitfall support and retain verified runtime upgrades.

#### Scenario: Load a new runtime or upgrade an owned prior runtime

- **WHEN** a consumer installs the new package or authorizes a previewed upgrade from the verified previous complete inventory
- **THEN** resolve the helper inside the runtime, track it in ownership and baseline verification, and preserve unmanaged vault files. Refuse ambiguous ownership or an unowned destination.
