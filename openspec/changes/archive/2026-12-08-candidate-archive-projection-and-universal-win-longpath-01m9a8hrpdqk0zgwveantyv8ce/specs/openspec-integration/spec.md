## MODIFIED Requirements

### Requirement: Candidate headroom reporting
Candidate JSON SHALL expose `headroomAlerts` for the package and byte-cap warnings and retain the existing `warnings` field.
The gate SHALL project each active delta's post-archive UTF-8 bytes and warn at 38,250 or fail above 45,000. It SHALL fail on native CI matrix drift from publishing pins or shard coverage.
#### Scenario: Headroom targets met
- WHEN no package or byte-cap warning fires
- THEN the alert array is empty
#### Scenario: Detect pre-push drift
- WHEN a delta reaches a size bound or matrix parity fails
- THEN report the affected spec or matrix before push
