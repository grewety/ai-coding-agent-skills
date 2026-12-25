## MODIFIED Requirements

### Requirement: Exclusive wave claim
Train SHALL reconcile uncertain launches first and claim each remaining wave durably, exclusively and atomically before dispatch. POSIX sync requires the same canonical directory. Review SHALL hash only stable regular Git configs up to 1 MiB.
#### Scenario: Final-wave race
- WHEN two continuations vie for the last wave
- THEN one durable winner may dispatch once
#### Scenario: Lost acknowledgement
- WHEN dispatch acknowledgement is lost
- THEN hold the claim until launch is reconciled
