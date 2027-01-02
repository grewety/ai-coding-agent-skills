## MODIFIED Requirements

### Requirement: Historical candidate headroom provenance

Wave recap SHALL classify `headroom_near_miss` from measurements and policy verified against the retained wave and exact candidate. Existing version 1 records remain readable. Preserve the seven retrospective questions, causal reasoning, hosted CI timing in Q1 and existing write authority.

#### Scenario: Replay a verified candidate

- **WHEN** the adopting workflow supplies valid `candidate_headroom` evidence via `--evidence-root` and the current checkout or limits have changed
- **THEN** apply the recorded policy and overrides to the pinned measurement, retain its provenance and distinguish warnings from over-limit results. The runtime SHALL document the evidence schema in `wave-friction.md`.

#### Scenario: Distinguish unavailable from measured zero

- **WHEN** `candidate_headroom` is absent or the measurement, candidate binding or digest is invalid
- **THEN** report classified headroom as `unavailable` without scanning a current checkout. Retain verified log counts of legacy near-miss events in the friction summary as reported events. Actionable signals, provisional hints and `--write-briefs` candidates require verified candidate measurements. A verified empty observation yields measured zero.

#### Scenario: Document a multi-change wave in wave-friction.md

- **WHEN** a wave integrates several changes
- **THEN** `wave-friction.md` SHALL document one version 1 `candidate_headroom` pin for the final integrated revision containing all shipped members, keyed by the last integrated member's `change_id` and bound to the candidate and policy digests.
- **AND** include only that member's projected spec rows in the pin. Read earlier unarchived members' projections from the retained candidate report's `archive_projection` details. Replay remains read-only and preserves existing captures.
