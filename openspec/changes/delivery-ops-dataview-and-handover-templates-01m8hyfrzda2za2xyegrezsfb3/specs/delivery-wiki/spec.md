## MODIFIED Requirements

### Requirement: Scaffold a portable vault

The wiki skill SHALL scaffold and maintain directory-based release lanes, derived vault views, voice guidance, private local settings and per-project navigation. It SHALL preserve existing user content and keep host-local values outside tracked files.

#### Scenario: New project vault
- **WHEN** the operator selects an empty vault root and project
- **THEN** scaffold `index.md`, `hot.md`, `log.md`, `_meta/voice.md`, gitignored `_meta/local.md`, `projects/<repo>/{PROJECT,TRAIN}.md`, project lane directories and navigable `decisions/`, `runbooks/` and monthly activity logs
- **AND** the tracked examples and navigation remain readable in plain Markdown with synthetic values and no private paths

#### Scenario: Existing or public vault
- **WHEN** the selected vault contains some or all of the expected files
- **THEN** preserve unrelated content, report conflicts before overwriting, and verify ignore and tracked-file state before putting local values in `_meta/local.md`
- **AND** keep personal paths, credentials and runtime pins out of tracked content and templates

### Requirement: Keep release lanes and stable brief identity

The wiki skill SHALL maintain `briefs/{now,next,later,parked}` and `briefs/shipped/YYYY-MM` lanes and a one-page Change Brief for each change. It SHALL mint a full lowercase ULID name once for every new brief and retain its basename through lane moves, proposal, issue binding and shipping.

#### Scenario: Create and move a brief
- **WHEN** the operator creates a genuinely new brief with a readable slug
- **THEN** invoke the trusted OpenSpec naming helper once and create `briefs/<lane>/<change_id>.md` without overwriting a collision
- **AND** set the stable identity fields, lane and per-brief `status`, `stage`, `github_issue`, `prs`, `next_action`, `worktree_head` and `updated` fields, with the issue initially null
- **AND** a later move or retry preserves that identity and keeps placement and lane metadata consistent

#### Scenario: Propose from a brief
- **WHEN** an operator authorizes a proposal for the new pre-minted identity
- **THEN** verify filename, frontmatter identity, ULID and absence of a conflicting active or archived change, then supply the exact name to the proposal workflow
- **AND** bind the verified proposal-time issue to the brief after readback, preserving null when issue binding is pending and stopping on conflicting identity or issue state

### Requirement: Distil verified closeout

The wiki skill SHALL derive closeout from verified integration, receipt and archive evidence. It SHALL preserve brief identity, record shipping evidence on the brief and promote only durable decisions. OpenSpec SHALL retain progress, specifications and evidence.

#### Scenario: Verified release
- **WHEN** the immutable delivery records confirm the exact change, shipped commit, receipt and archive
- **THEN** record status `shipped`, shipping date, shipped commit and receipt SHA-256 on the brief and move it to `briefs/shipped/YYYY-MM/<change_id>.md`
- **AND** let the static dashboards derive the updated view and retain durable decisions in `decisions/` when warranted

#### Scenario: Repeated or interrupted closeout
- **WHEN** the same evidence is applied again or an earlier update stopped partway
- **THEN** reconcile placement and frontmatter for the same verified identity without duplicating briefs, shipping entries or activity logs

#### Scenario: Stale or conflicting closeout evidence
- **WHEN** the receipt is absent, changed, or inconsistent with the integrated and archived record
- **THEN** preserve the active brief and existing history and surface the discrepancy before claiming completion

## ADDED Requirements

### Requirement: Document vault tooling and hygiene

The packaged guidance SHALL describe the adopter's compatible vault CLI, read-only views and validation, identity-safe mutations, static dashboards and tracked-content hygiene. It SHALL preserve the native OpenSpec task list as the sole mutable task authority.

#### Scenario: Operate the vault from a terminal
- **WHEN** an adopter uses `brief-new`, `brief-move`, `brief-ship` or `log-new`
- **THEN** the guidance identifies the authorized brief or log write and its identity and evidence requirements
- **AND** `view`, `recap`, `reconcile` and `doctor` describe read-only views or checks, with reconciliation mandatory before governance actions

#### Scenario: Verify tracked hygiene
- **WHEN** the adopter runs the documented `wiki-check` before publishing a vault or accepting a template change
- **THEN** the guidance calls for checking brief filename and frontmatter agreement, uniqueness, placement, shipping evidence, links, Dataview shape and the exclusion of private values from tracked content

### Requirement: Route documentation by intent

The wiki and repository contributor templates SHALL explain where commit-coupled product documentation and cross-project operational material belong. Both SHALL surface conflicts with a numbered Decision Card.

#### Scenario: Placement conflicts with the request or the intended outcome
- **WHEN** a request blurs the default placement boundary or applying the default would conflict with the operator's intent
- **THEN** explain the trade-off and seek a placement decision before editing across scopes
