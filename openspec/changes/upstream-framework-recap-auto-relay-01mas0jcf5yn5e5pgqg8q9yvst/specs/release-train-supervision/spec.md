## ADDED Requirements

### Requirement: Private opt-in for framework feedback

The Supervisor SHALL preserve the seven-question retrospective, Friction Miner and retained recap before successors. It SHALL classify findings as project-local or reusable framework feedback. External writes and pane notifications each MUST have explicit Wave-Train grant coverage and a verified private binding in gitignored `_meta/local.md` under `## Upstream Framework Feedback Binding (Private)` with `skills_wiki_root`, `skills_project_key`, `skills_herdr_match` and `skills_lane: later`.

#### Scenario: Missing opt-in
- **WHEN** the binding is absent, incomplete, tracked or selects another lane, or neither action is authorized
- **THEN** the Supervisor keeps the recap local without writing upstream or sending a message

#### Scenario: Mixed findings with write permission only
- **WHEN** a wave identifies a project configuration error and a reusable tooling defect and only external Later intake is granted
- **THEN** only the sanitized tooling finding is eligible for upstream intake
- **AND** the Supervisor records any new relative path as unnotified without sending

### Requirement: Deduplicated Later intake

Before minting, the Supervisor SHALL compare each eligible finding against the bound project's `briefs/{now,next,later,shipped}/` and the current batch by slug or normalized friction ID or hash. It MUST exclude machine-local paths, usernames, secrets and private identifiers from tracked records, briefs and messages. It SHALL use `wiki.mjs brief-new` for Later only and run the target vault's strict wiki check after creation.

#### Scenario: Upstream custody after intake
- **WHEN** a Later brief has been created
- **THEN** the downstream Supervisor MUST NOT commit or push the external vault or edit upstream product code
- **AND** upstream review, promotion and execution SHALL remain with the upstream Supervisor under its own grants.

#### Scenario: Replay after a move or rename
- **WHEN** a slug matches a Now brief or a renamed Shipped brief has the same normalized friction identity
- **THEN** the Supervisor skips that finding and sends nothing for it

#### Scenario: Strict check fails
- **WHEN** the strict check fails after creating a novel Later brief
- **THEN** the Supervisor retains the relative path and failure for reconciliation and sends no success handoff

### Requirement: Live nonblocking Herdr notification

For a successful batch with notification authority the Supervisor SHALL use fresh `hc ls --json` results matching `skills_herdr_match`, exclude finished panes, prefer live `sup-*` Supervisors over Drivers and never hardcode terminal addresses. It SHALL send at most one concise `hc send` naming only newly created relative brief paths and the `wiki-check --strict` result. It MUST continue local work without waiting for acknowledgement, subject to existing local gates.

#### Scenario: Two new briefs and several roles
- **WHEN** two new briefs pass strict validation and a live matching Supervisor, a live Driver and a finished Supervisor appear
- **THEN** one combined informational handoff goes to the live Supervisor and local work resumes immediately

#### Scenario: Rotation or delivery uncertainty
- **WHEN** no unique authorized live target remains or sending fails
- **THEN** the wave record lists the unnotified relative paths and reason
- **AND** the Supervisor continues the local Wave-Train without polling, retrying or blocking on the pane
