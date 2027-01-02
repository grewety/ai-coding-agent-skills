## ADDED Requirements

### Requirement: Bind external decision routes to host custody
A grant-pinned host.json or qualified runner-host.mjs SHALL optionally declare externalPush containing only webhook or Hermes transport and a compatible channel kind with channelBinding and responderBinding digests. Literal endpoints and credentials SHALL stay outside host configuration and ledgers.

#### Scenario: Supervisor or recovery CLI enrolls a card
- **WHEN** either decision-gate entry point receives create --dispatch or explicit external dispatch
- **THEN** verify exactly one private host under --claim-dir (default to --records-root only when omitted), matching --host-sha256 and grant.json, the grant-selected decision records root and the same project in request, host and grant
- **AND** reject mismatches before enrollment or send. Persist enrollment and route together on opted-in creation, preserve plain create and support custom hosts importing the runner without hanging

#### Scenario: Creation fails custody verification
- **WHEN** either CLI receives create --dispatch with a missing or invalid effective claim directory, grant.decisionRecordsRoot mismatch, --host-sha256 mismatch or project mismatch
- **THEN** reject the command without persisting a card or sending

#### Scenario: Verified creation without enrollment
- **WHEN** custody verifies for create --dispatch but the custom probe fails or times out at 2000 ms, externalPush is absent or gateType is ineligible
- **THEN** persist the plain unenrolled card, preserve local attention and the recovery pause and return success with the respective non-fatal push error `probe-failed`, `external-push-unconfigured` or `ineligible-gate-type`
- **AND** omit pushEnrolled and pushState and make no claim or send

#### Scenario: Hold creation during a tick
- **WHEN** reaping, card reconciliation, observation timeout, inspection, policy or scope checks raise a new slot hold
- **THEN** propagate verified enrollment and bindings through creation and preserve durable local holds if push discovery fails
- **AND** reconcile direct ticks only after lease release. Missing child credentials leave the attempt available to the parent

### Requirement: Bound host discovery and slot observation
The runner SHALL protect native reaping and refuse advancement after incomplete or overdue observation.

#### Scenario: Slow custom host
- **WHEN** discovering opt-in before observation
- **THEN** parse verified JSON directly or use the same verified custom host probe as watchdog reconciliation in a separate Node process with stripped environment, bounded output and termination at 2000 ms
- **AND** disable enrollment for the tick on error or timeout and continue observation and teardown, including hosts without custom containment hooks

#### Scenario: Mixed checkpoint order
- **WHEN** a custom slot precedes native slots
- **THEN** observe non-tick, consumed, subreaper and job slots first using checkpoint containment alone, then custom slots with only the remaining monotonic budget of 60000 ms on POSIX or 180000 ms on Windows
- **AND** check elapsed slot and pass time immediately after each observation. Refuse advancement even when the final synchronous observer exceeds its allowance before cancellation fires
