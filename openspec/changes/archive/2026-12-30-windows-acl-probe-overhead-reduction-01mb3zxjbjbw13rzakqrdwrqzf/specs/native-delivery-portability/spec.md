# Spec Delta

## ADDED Requirements

### Requirement: Verify resident Windows record custody

Verification of a resident Windows private record reader SHALL demonstrate fresh custody decisions, isolated replies and bounded cleanup. Performance evidence SHALL count cold PowerShell launches per process alongside matched hosted elapsed time.

#### Scenario: A warm reader observes changed custody
- **WHEN** a private directory or leaf passes and its owner becomes unauthorized or an explicit or inherited Allow grants another principal access
- **THEN** the next probe on the same reader rejects the target
- **AND** restoring safe custody permits a fresh probe while a reparse point on the leaf or any directory ancestor still causes rejection

#### Scenario: The reader loses synchronization
- **WHEN** a request stalls, the transport fails, output is malformed or unsolicited, or the system root changes
- **THEN** the affected request fails closed and the reader is retired within bounded time
- **AND** no late reply can authorize a subsequent probe

#### Scenario: A short-lived caller exits
- **WHEN** a Windows caller exits with an idle or stalled reader
- **THEN** the caller exits within a bounded interval and verification finds no surviving PowerShell child
- **AND** importing the module alone or using POSIX custody starts no reader

#### Scenario: Repeated checks amortize startup
- **WHEN** baseline and candidate run the same tick suite on the same Windows runner class
- **THEN** measurements show reduced elapsed time and fewer cold launches for repeated healthy checks
- **AND** counts include the first startup in each short-lived tick process
