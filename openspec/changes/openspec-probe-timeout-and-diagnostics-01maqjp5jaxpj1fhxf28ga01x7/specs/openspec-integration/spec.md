## ADDED Requirements

### Requirement: Bounded Supervisor readiness probes
The wiki Supervisor SHALL allow 15000 ms per offline OpenSpec JSON readiness command by default, retain 3000 ms for lightweight discovery and fail closed on timeout with the logical command and effective budget in milliseconds.

#### Scenario: Healthy preview on a slow filesystem
- **WHEN** doctor, env-probe or wave-plan readiness lint checks a valid installation and the clean update preview needs 3100 ms
- **THEN** each invoked OpenSpec `version --json`, `config list --json`, `workset list --json` and `update --dry-run --json` receives 15000 ms and readiness succeeds
- **AND** ordinary tool discovery and diagnostic `--version` probes retain 3000 ms

#### Scenario: Timeout at any readiness step
- **WHEN** any of those four checks returns `error.code` equal to `ETIMEDOUT`, even with plausible stdout
- **THEN** readiness fails and identifies the timed-out OpenSpec command and effective milliseconds, including any test override
- **AND** the diagnostic omits executable paths, member paths, child output and raw error details

#### Scenario: Legacy version fallback times out
- **WHEN** OpenSpec reports that the version subcommand is unsupported and the diagnostic `openspec --version` fallback returns `ETIMEDOUT`
- **THEN** readiness fails and identifies `openspec --version` as timed out after 3000 ms by default or the effective test override
- **AND** the diagnostic omits private paths and child output, and fallback output cannot establish readiness

#### Scenario: A completed response fails admission
- **WHEN** a command exits unsuccessfully or returns malformed JSON, unverified installation evidence, conflicting worksets, skill drift or an unsafe preview
- **THEN** readiness still fails with its applicable non-timeout diagnosis
- **AND** a prompting preview remains blocked except for the verified OpenSpec 2.4.2 tracked Windsurf routes case with only the legacy-artifacts note, empty changes and failures and absent or empty global changes
