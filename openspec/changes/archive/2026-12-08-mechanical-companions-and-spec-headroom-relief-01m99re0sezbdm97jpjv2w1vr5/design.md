---
metadata_version: 1
artifact: design
change: mechanical-companions-and-spec-headroom-relief-01m99re0sezbdm97jpjv2w1vr5
---

## Decisions

- Keep all four current specs in place. Compact prose and normalize scenario markup while preserving ordered requirement and scenario headings, the sequence of normative clauses and their meaning. R1 adds one Supervisor retrospective scenario without removing or renaming existing headings.
- Keep identity frontmatter intact. Focus the two delta specs on the companion and Supervisor contracts. Copy their modified requirement blocks from the resulting current specs so archive promotion cannot restore longer wording.
- Keep the retrospective mandatory for manual and automated waves. The Friction Miner supplies a separate evidence recap for adopted Wave-Trains. Existing authority governs wiki writes and promotion.
- OpenSpec 2.3.0 rebuilds both affected delta targets byte-for-byte in memory. This exercises the promotion logic used by archive without moving the change.
- Use the phase brief's targeted suites and local gates. Review and publication are subsequent Supervisor phases.

## Size and structure audit

Compare exact UTF-8 byte lengths and ordered heading lines against `origin/main` at `946b60ba7040dd9cbf7d39d00a90a95a73ad4c7a`. The audit compares raw YAML frontmatter and the ordered WHEN, THEN and AND markers of the existing scenarios.

| Capability | Before bytes | After bytes | Before requirements | After requirements | Before scenarios | After scenarios |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `openspec-integration` | 44975 | 37985 | 43 | 43 | 101 | 101 |
| `release-train-supervision` | 44952 | 37878 | 44 | 44 | 96 | 97 |
| `contained-independent-review` | 44806 | 37966 | 40 | 40 | 95 | 95 |
| `delivery-wiki` | 44320 | 37951 | 35 | 35 | 100 | 100 |

R1 restored the flagged normative constraints. The count of each prohibition is at least its count on `origin/main`.

| Capability | SHALL NOT before | SHALL NOT after | MUST NOT before | MUST NOT after |
| --- | ---: | ---: | ---: | ---: |
| `openspec-integration` | 0 | 0 | 2 | 2 |
| `release-train-supervision` | 3 | 3 | 0 | 0 |
| `contained-independent-review` | 1 | 1 | 0 | 0 |
| `delivery-wiki` | 0 | 0 | 0 | 0 |
