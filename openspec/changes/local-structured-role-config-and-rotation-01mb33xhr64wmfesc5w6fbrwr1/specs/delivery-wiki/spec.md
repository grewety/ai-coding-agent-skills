## ADDED Requirements

### Requirement: Structured private wiki settings

The wiki SHALL accept optional roles, downstream_wikis and hub_wiki alongside required projects in ignored, untracked, owner-private _meta/local.md. It SHALL preserve legacy binding semantics and treat local preferences and discovery hints as data without authority.

#### Scenario: Existing projects-only vault

- **WHEN** a vault uses canonical inline JSON or block YAML projects with platform overrides and Markdown notes
- **THEN** readers resolve bindings as before and rotation retains existing defaults without interpreting prose

#### Scenario: Structured preferences coexist with project registration

- **WHEN** a project is added to a document with Supervisor agent, model, effort, profile and boolean zero_touch, Driver and planning or mechanical presets, reviewer.second_opinion client, model and effort, downstream wiki identifiers and a hub identifier
- **THEN** registration preserves the optional sections and body without initiating dispatch or release propagation

#### Scenario: Invalid settings in an empty portfolio

- **WHEN** doctor or env-probe encounters duplicate keys, unknown fields, invalid tokens, a nonboolean zero_touch, malformed downstream list or invalid hub identifier even with empty projects
- **THEN** each reports a local configuration failure without exposing private paths, credentials or rejected values

### Requirement: Validated private configuration commands

The wiki SHALL provide local-config show and set using the same schema and privacy checks as configuration readers. Updates SHALL be atomic and owner-private.

#### Scenario: Inspect and change a preference

- **WHEN** an operator sets a Supervisor, Driver or reviewer second-opinion model or effort and runs show
- **THEN** show reflects the validated change without displaying project bindings or prose and unrelated fields and body bytes remain intact

#### Scenario: Unsafe or conflicting edit

- **WHEN** the target is tracked, unignored, linked, insufficiently private or changed during editing, or the requested key or value is invalid
- **THEN** set fails without publishing a replacement or exposing private contents

### Requirement: Supervisor preferences for session rotation

The builder and executor SHALL validate the full document before resolving CLI overrides over roles.supervisor over legacy defaults. They SHALL preserve policy, terminal custody and adapter safeguards. The effective stored agent defaults to agy when roles.supervisor.agent is absent. When --agent differs from that agent after alias normalization, model, effort and profile SHALL come only from explicit flags or target defaults. Switching to Hermes requires an explicit valid --profile.

#### Scenario: Switch away from the implicit agent

- **WHEN** roles.supervisor contains model, effort and profile without an agent and the operator supplies only --agent claude
- **THEN** the builder and CLI discard all three stored client fields and use Claude defaults

#### Scenario: Select the implicit agent explicitly

- **WHEN** roles.supervisor contains model and effort without an agent and the operator supplies only --agent agy
- **THEN** the builder and CLI retain the stored client fields and emit the configured model and effort

#### Scenario: Switch clients for one run

- **WHEN** a stored agy configuration includes model, effort, profile and zero_touch false and the operator selects Claude with only --model or Grok without client flags
- **THEN** Claude receives only the explicit model among those three client fields and Grok receives none
- **AND** both retain zero_touch false unless explicitly overridden

#### Scenario: Select an alias of the stored agent

- **WHEN** the stored agent is claude and --agent claude-code is supplied with only an effort override
- **THEN** the launch retains the stored model and uses the explicit effort

#### Scenario: One-run selection

- **WHEN** an operator overrides only model or effort for agy or Claude
- **THEN** the launch uses --model and --effort for the effective values, retains the other configured field and an explicit false zero_touch, and leaves the note unchanged

#### Scenario: Codex Core launch

- **WHEN** Codex has a model and effort configured
- **THEN** the adapter receives -m and a separate -c model_reasoning_effort assignment before the prompt delimiter while preserving Core startup flags and verification

#### Scenario: Profile-based rotation

- **WHEN** Hermes has a verified effective profile
- **THEN** the launch passes it with -p and retains verified pane delivery of the pointer

#### Scenario: Switch to Hermes

- **WHEN** the operator switches from a different agent to Hermes without an explicit valid --profile
- **THEN** rotation refuses before launch even if the stored profile is valid

#### Scenario: Invalid launch arguments

- **WHEN** a stored or explicit token contains shell syntax, traversal, controls or option injection, a required profile is missing, or agent options are unsupported
- **THEN** rotation refuses without starting a successor or closing the caller even if an override masks a malformed stored token

### Requirement: Independent zero-touch selection

Rotation SHALL select explicit --zero-touch first, then the stored zero_touch boolean, then the legacy default true. Stored true matches the default and grants no additional authority. Stored false narrows the launch. Running rotate SHALL still require a separate Supervisor grant.

#### Scenario: Explicit mode takes precedence across clients

- **WHEN** an authorized rotation supplies --zero-touch false with stored true or --zero-touch true with stored false
- **THEN** the launch uses the explicit boolean even when switching agents and leaves the stored setting unchanged

#### Scenario: Legacy mode without an override

- **WHEN** neither a stored boolean nor an explicit mode is present
- **THEN** rotation uses the legacy true setting without changing the grant requirement
