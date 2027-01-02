# Spec Delta

## ADDED Requirements

### Requirement: Private project train controls
Both delivery-wiki and the managed wiki runtime SHALL expose `train-pause` and `train-resume` with `--vault <dir> --project <name> [--records-root <dir>] [--json]` and command help. They SHALL operate on one verified project on the executing host, resolve records consistently with fleet and keep private paths, hostnames, raw arguments and grant contents out of diagnostics and results on both streams. Both entry points SHALL use identical output and exit behavior.

#### Scenario: JSON success
- **WHEN** either control succeeds with `--json` through either entry point
- **THEN** exit with code 0, leave stderr empty and write exactly one newline-terminated line to stdout containing only the JSON object specified by the pause marker lifecycle requirement.

#### Scenario: Human success
- **WHEN** a control succeeds without `--json` through either entry point
- **THEN** exit zero with empty stderr and exactly one newline-terminated stdout line `<project>: <action>` using the validated project and the same action as JSON (`paused`, `already-paused`, `resumed` or `already-resumed`).

#### Scenario: Control failure
- **WHEN** either control fails through either entry point, with or without `--json`
- **THEN** exit nonzero with empty stdout and exactly one newline-terminated stderr line `Train control failed.` without additional diagnostics.

#### Scenario: Override visibility in help and guides
- **WHEN** an operator consults either command’s help in `wiki-help.mjs`, the wiki skill’s `SKILL.md`, `packages/delivery-wiki-cli/README.md` or `docs/delivery-operations.md`
- **THEN** each SHALL explicitly state that an unbound `--records-root` override applies only to the named directory for that invocation and that `fleet-status` does not observe the override.

#### Scenario: Explicit selection
- **WHEN** a caller supplies a canonical private root matching the effective platform or plain binding, or a valid sole explicit root without a configured binding
- **THEN** only that root is selected, and the unused default stays untouched.

#### Scenario: Untrusted selection
- **WHEN** arguments are malformed, duplicated or unknown, the vault or registered project is invalid, bindings conflict or a path is linked, redirected or ambiguous
- **THEN** exit nonzero with a sanitized failure and perform no mutation.

#### Scenario: Unsafe private evidence
- **WHEN** a required directory, a marker targeted by the command or a grant required for resume fails ownership, privacy, type or identity checks, including a reparse point, multiply linked file or unsafe POSIX mode
- **THEN** reject the operation before mutation even if another target is valid. Require owner-only 0700 directories and 0600 files for private records on POSIX and verified private access on Windows.

### Requirement: Idempotent pause marker lifecycle
Pause SHALL atomically create an exclusive regular `wave-train.pause` under the selected records root. It SHALL ignore `grant.json` and depend only on the verified vault, registered project, private records directory and standard marker checks. Resume SHALL remove only that marker and any distinct valid `pause-<id>` selected by the project's grant. JSON success SHALL contain exactly schema_version 1, project, paused and action. The paused flag describes marker state alone.

#### Scenario: Pause despite invalid grant
- **WHEN** the vault, project and private directory are valid, the standard marker is absent and `grant.json` is malformed or names another project
- **THEN** train-pause succeeds with action `paused`, creates only `wave-train.pause` and leaves the grant and any grant-specific marker untouched.

#### Scenario: Pause and repeat
- **WHEN** project alpha has no standard marker and pause runs twice with JSON
- **THEN** the first result is `{"schema_version":1,"project":"alpha","paused":true,"action":"paused"}` and the second changes only action to `already-paused`. Preserve existing marker bytes and identity, including on an exclusive-create collision with another valid writer.

#### Scenario: Uninitialized default
- **WHEN** only the default project records directory is absent under a verified parent
- **THEN** resume returns already-resumed without creating anything. Pause may create the private leaf and marker. Missing explicit roots, missing parents and inconclusive reads fail closed.

#### Scenario: Resume with or without a grant
- **WHEN** alpha has one or both selected markers and resume runs twice with JSON
- **THEN** the first result is `{"schema_version":1,"project":"alpha","paused":false,"action":"resumed"}` and the second changes only action to `already-resumed`. Without a grant only the standard marker qualifies. Leave unrelated pause files intact.

#### Scenario: Expired grant
- **WHEN** train-resume finds an expired but otherwise valid project grant naming an existing safe `pause-<id>` marker
- **THEN** remove that marker and any valid standard marker, report `resumed`, preserve `grant.json` byte for byte and keep the expiry gate in force.

#### Scenario: Invalid second target
- **WHEN** a present grant is unreadable, malformed, for another project or names an invalid or unsafe marker
- **THEN** resume fails without removing even a valid standard marker.

#### Scenario: Independent stops and observation
- **WHEN** a caller reads the same initialized default or configured binding through fleet-status immediately after either successful control
- **THEN** train.paused reflects the resulting markers with unchanged read-only, subprocess-free schema v1 behavior. Preserve budget.paused, runner.lock, pending governance, grant expiry and all other gates. Neither control starts a Supervisor, Driver or scheduler.

#### Scenario: Invocation-only override
- **WHEN** either control uses a valid `--records-root` outside `_meta/local.md` in the absence of a configured binding
- **THEN** direct on-disk inspection of that root shows the requested marker state. Leave the default and configuration unchanged. `fleet-status` has no `--records-root` flag and continues to observe its own binding.
