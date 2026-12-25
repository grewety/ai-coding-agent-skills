## MODIFIED Requirements

### Requirement: Exclusive wave claim
Train SHALL reconcile uncertain launches first and claim each wave durably, exclusively and atomically before dispatch. ≤1 successor per claim. POSIX sync requires the same canonical directory. Review SHALL hash only stable regular Git configs up to 1 MiB.
#### Scenario: Final-wave race
- WHEN two continuations vie for last wave
- THEN one durable winner; claimant alone may dispatch once
#### Scenario: Lost acknowledgement
- WHEN dispatch ack lost
- THEN hold claim. Block until actual launch reconciled
