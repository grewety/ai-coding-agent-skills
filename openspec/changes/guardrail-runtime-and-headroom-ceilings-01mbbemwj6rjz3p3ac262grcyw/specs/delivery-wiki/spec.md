## MODIFIED Requirements

### Requirement: Ship a complete modular wiki runtime
Include all internal modules in skill/npm/starter vault. Scripts SHALL warn from 50,000 bytes and fit 120,000 bytes. Wiki SHALL warn from 46 files and fit 150 files.
#### Scenario: Exercise a packaged runtime
- WHEN packaged init then wiki command
- THEN all modules present; keep flags/output/exit codes/path checks
#### Scenario: Preview an upgrade from the previous runtime inventory
- WHEN prior inventory proved
- THEN accept, preview new managed modules, resolve unowned clashes pre-write

### Requirement: Candidate policy headroom observations

Heartbeat SHALL classify headroom using validated `scripts/limits.json` and candidate-gate rules (with valid explicit project warning overrides taking precedence) across the five policy metrics (`skill-files`, `script-bytes`, `spec-bytes`, `skill-md-bytes`, `skill-md-lines`), while retaining live `pitfalls-count`. Only `check-candidate.mjs` and `delivery-status.mjs` flag >900-line scripts; observations stay advisory.

#### Scenario: Exercise policy boundaries

- **WHEN** a supported measurement is one unit below warning, at warning, at maximum or one unit above maximum
- **THEN** classify it as clear, warning, warning or over-limit respectively. Apply one package inventory rule, the same byte thresholds for root and package scripts, uniform skill byte and physical-line rules and the spec byte rules. Omit reviewer character warnings under the new policy.
- **AND** heartbeat skips the advisory for scripts above 900 physical lines. With the standard byte threshold, a 901-line script below 50,000 bytes produces no heartbeat warning.

#### Scenario: Honor an override and an external store

- **WHEN** the project provides a valid warning override alongside tracked `scripts/limits.json` and uses a verified external spec store
- **THEN** the valid explicit project override sets the **warning** threshold for the warning metrics it covers, while the tracked repository or platform maximum in `scripts/limits.json` always remains authoritative for `over-limit` classification (a project override never raises or replaces an authoritative maximum), and measure that store's canonical specs once using bounded link-free traversal. Keep the pitfall warning at 13 active rules by default and the integer improvement target strictly below 85% of the effective warning.

#### Scenario: Use built-in warnings when repository policy is absent

- **WHEN** `scripts/limits.json` is absent from the bound checkout
- **THEN** use built-in defaults tested for parity with the candidate gate. Warn from 46 files per package, 50,000 bytes per script and 45,000 bytes per spec. The respective inclusive maxima are 150 files, 120,000 bytes and 100,000 bytes.
- **AND** for every `SKILL.md`, warn from 20,400 bytes and at 500 physical lines. The inclusive maxima are 24,000 bytes and 500 physical lines.
- **AND** apply valid project overrides only to their warning thresholds. Classify measurements above the applicable maximum as `over-limit` and keep heartbeat reporting advisory.
- **AND** built-in heartbeat defaults omit the advisory for scripts above 900 physical lines. Only the candidate gate and local preflight report it. Without a byte threshold override, a 901-line script below 50,000 bytes produces no heartbeat warning.

#### Scenario: Present repository policy is unavailable

- **WHEN** `scripts/limits.json` is present but unreadable, symlinked or otherwise unsafe, oversized, malformed JSON, schema-invalid, or carries legacy-only schema keys (`expandedPackages`, `defaultPackageFileMax`, `defaultScriptWarnBytes`, `defaultScriptMaxBytes`, `reviewerSkillMaxChars`, `reviewerSkillWarnChars`, `reviewerDistributionMaxChars`) in a live checkout
- **THEN** mark affected policy measurements `unavailable`. Preserve independently supported valid project overrides, the pitfall count and other observations, reserving legacy-schema parsing strictly for pinned historical replay.
