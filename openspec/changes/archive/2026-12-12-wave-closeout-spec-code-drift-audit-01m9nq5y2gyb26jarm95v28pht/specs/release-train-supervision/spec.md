## ADDED Requirements

### Requirement: Independent wave drift review

At wave closeout the Supervisor SHALL route each requested capability to one fresh read-only Direct-CLI reviewer within existing grants and automatic caps.

#### Scenario: Compare shipped behavior
- WHEN a request names a canonical spec and relevant code or documentation
- THEN verify repo-relative citations for spec-ahead, code-ahead or contradiction findings before confirming work for the brief-first path

#### Scenario: Insufficient review budget
- WHEN a review cannot fit the remaining caps
- THEN report incomplete coverage and do not claim a clean audit or expand spend
