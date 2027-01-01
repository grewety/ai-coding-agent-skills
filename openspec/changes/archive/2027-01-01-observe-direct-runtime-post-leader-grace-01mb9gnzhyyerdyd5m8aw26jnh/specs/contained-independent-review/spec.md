## ADDED Requirements

### Requirement: Bounded settlement of direct runtime metadata probes

Direct runtime observation SHALL allow a successful help or version leader's transient descendants to settle naturally within a single window of at most 250 ms, capped by the original probe deadline. Only a metadata probe with exit code zero qualifies for this added grace. The supervisor SHALL retain custody, enforce capture limits and require verified tree and pipe quiescence.

#### Scenario: Transient interop helper
- **WHEN** a Linux metadata leader reports valid help or version output, exits zero and a helper exits naturally (or terminates from `SIGPIPE` after the leader closes its internal pipe) about 50 ms later within both limits
- **THEN** the supervisor reports `outcome=exit`, code zero and `quiescent=true` after reaping the tree and draining streams
- **AND** observation still checks the version and required flags

#### Scenario: Descendant exceeds the window
- **WHEN** a descendant remains alive at grace expiry before the probe deadline, or terminates from a non-`SIGPIPE` signal such as `SIGKILL`, even outside the original process group
- **THEN** the supervisor reports `surviving-descendants`, terminates and reaps the tree and rejects the observation even when cleanup proves quiescence

#### Scenario: Earlier failure
- **WHEN** the original timeout, cancellation or capture quota intervenes during settlement
- **THEN** the supervisor preserves that failure and cleans up without extending the deadline or accepting partial evidence

#### Scenario: No new grace for other launches
- **WHEN** a Linux review packet, supervisor self-test, parser check or failed metadata leader leaves a live child
- **THEN** the subreaper applies zero grace, rejects the surviving tree and reaps it
- **AND** the parser check still requires its expected nonzero status and diagnostic when settled

#### Scenario: Native platform safeguards
- **WHEN** observation runs under macOS noFork or the Windows metadata adapter
- **THEN** the macOS process creation restriction remains enforced and Windows still requires complete Job enumeration and settled streams within existing limits
- **AND** full review containment and receipt admission remain unchanged on every platform
