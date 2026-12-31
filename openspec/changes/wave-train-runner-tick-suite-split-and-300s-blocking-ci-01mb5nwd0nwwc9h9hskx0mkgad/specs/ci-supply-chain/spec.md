## MODIFIED Requirements

### Requirement: Preserve the required aggregate verification check

The workflow SHALL keep the `verify` job ID and check name, depend on classification and both validation paths, and always evaluate results including failures and skips. It SHALL pass only when classification succeeds and the selected job succeeds while the other job is skipped and any required timing evidence is valid and within the limit. The two-minute aggregate job SHALL have only `actions: read`. A classification output other than the exact string `true` or `false` SHALL fail the check.

#### Scenario: Verification evaluates all runner results

- **WHEN** a verification workflow selects native verification
- **THEN** the Ubuntu, macOS and Windows runners each install dependencies, run the full test suite and build with Node 22 under read-only contents permissions
- **AND** the aggregate check evaluates the matrix result even if the matrix fails or is skipped

#### Scenario: Exactly one selected path succeeds

- **WHEN** classification succeeds with `true` and fast verification succeeds while native verification is skipped, or classification succeeds with `false` and native verification succeeds while fast verification is skipped
- **AND** timing evidence is inapplicable or valid with every selected duration at or below the limit
- **THEN** the required aggregate check succeeds

#### Scenario: Results are incomplete or inconsistent

- **WHEN** classification fails, is skipped or is cancelled, its output is missing or invalid, the selected job fails, is cancelled or is skipped, or the inactive job reports any result other than skipped
- **THEN** the required aggregate check fails

### Requirement: Route eligible pull requests and main pushes to focused verification

For pull requests, the workflow SHALL select fast verification only for a successfully classified, nonempty pull-request diff confined to `README.md`, `AGENTS.md`, `.github/AGENTS.md`, `openspec/` descendants or `docs/` descendants, matched case-sensitively. It SHALL classify the complete NUL-delimited diff from the verified event commits' merge base to their head.

Main pushes SHALL select native verification unless verified as eligible for focused verification under the same allowlist.

#### Scenario: An archive-only pull request qualifies

- **WHEN** a pull request moves OpenSpec records, including a nested `.openspec.yaml`, within `openspec/` and changes only allowlisted paths
- **THEN** the classifier outputs `true` and only the Ubuntu fast verification job runs

#### Scenario: A path leaves the allowlist

- **WHEN** the PR adds, modifies or deletes any disallowed path, or moves a file between an allowlisted and a disallowed path in either direction
- **THEN** the classifier outputs `false` and the full native matrix runs

#### Scenario: A comparison cannot establish eligibility

- **WHEN** the PR diff is empty, the classifier cannot verify the event commits or checkout, or it receives malformed paths or incomplete diff output
- **THEN** a recoverable error produces `false` and selects native verification
- **AND** an unsuccessful classifier job or missing output cannot make the aggregate check succeed

#### Scenario: A superseded pull-request run is cancelled during classification

- **WHEN** a pull-request run is cancelled before verification starts and its classifier is cancelled
- **THEN** the cancelled run starts neither fast nor native verification

#### Scenario: A path contains special characters

- **WHEN** a changed Git path includes a newline, whitespace or non-ASCII bytes
- **THEN** classification treats it as one path and checks its exact location

#### Scenario: A main push changes documentation only

- **WHEN** a non-force push to `refs/heads/main` has valid nonzero 40-character hexadecimal previous and head SHAs
- **AND** the checkout matches the event head and Git verifies that the previous SHA is its ancestor
- **AND** the complete NUL-delimited `before..sha` diff is nonempty and confined to the same case-sensitive allowlist
- **THEN** the classifier outputs `true` and only the Ubuntu fast verification job runs

#### Scenario: A main push cannot qualify for fast verification

- **WHEN** a push fails any eligibility check, checkout or Git fails, or diff output is malformed or incomplete
- **THEN** the classifier outputs `false` and the selected full native matrix runs

#### Scenario: Fast verification executes the local checks

- **WHEN** an eligible pull request or main push reaches fast verification
- **THEN** Ubuntu installs locked repository dependencies, verifies CLI version 2.4.2, runs OpenSpec 2.4.2 strict validation for all changes and specs, checks repository metadata with issue links required, unconditionally runs all 22 offline OpenSpec metadata, OpenSpec references, documentation, docs site, OpenSpec policy context, Wave-Train watchdog, Wave-Train runner derivation, Wave-Train runner tick, runner tick custody, runner tick closeout, runner tick recovery, runner tick guards, runner tick settlement, CI supply-chain, skills, Claude packaging, OpenSpec Delivery, change guard, OpenSpec orchestration core, low-touch review, native installation and terminal adapter suites, and builds the distribution

### Requirement: Report observed Blacksmith native PR job time

The workflow SHALL report elapsed time and enforce the job ceiling in `verify` exactly when classification succeeds, EVENT_NAME equals `pull_request`, FAST_PATH equals `false` and USE_BLACKSMITH equals `true`. The timing step SHALL use environment inputs without interpolation in its run script. Native jobs SHALL retain their action inventory and time out after 15 minutes on Blacksmith or 40 on hosted runners.

#### Scenario: Routing survives unavailable limits

- **WHEN** checkout or reading `scripts/limits.json` fails
- **THEN** classification emits an empty limit without disrupting fallback routing
- **AND** only the eligible timing route rejects a missing, malformed or out-of-range limit (integer 1 through 300)

#### Scenario: Timing is inapplicable

- **WHEN** a fast PR uses the owner matrix, a fork or hosted route runs, a push runs, or classification fails
- **THEN** verification makes no jobs request and preserves ordinary aggregate result checks

#### Scenario: Resolve partial and aggregate-only reruns

- **WHEN** verification reads all pages of the run jobs endpoint with `filter=all&per_page=100`
- **THEN** it deduplicates by job ID before choosing the highest run_attempt separately for each native job name
- **AND** it retains untouched earlier jobs and rejects distinct duplicate IDs at the newest attempt for a name
- **AND** before examining times it requires exactly the 15 unique `Verify skills (${label})` names from the fixed Blacksmith matrix, rejecting missing or extra shards and ignoring non-matrix jobs

#### Scenario: Completion is delayed

- **WHEN** a selected job has null completed_at
- **THEN** verification refreshes the complete inventory up to five times at three-second intervals without falling back to an older completion
- **AND** HTTP errors, invalid response schemas, missing or extra shards and unusable or reversed timestamps fail verification with specific diagnostics

#### Scenario: Elapsed job duration reaches the ceiling

- **WHEN** valid job timestamps are compared with the pinned ciBlacksmithJobMaxSeconds of 300
- **THEN** 299 and 300 seconds pass the timing check
- **AND** any excess, including 300.001 or 301 seconds on even one selected job, SHALL fail required `verify` without rounding or grace
- **AND** before failing, record the peak, limit and every offending job name, attempt and elapsed time in GITHUB_STEP_SUMMARY

#### Scenario: Preserve native command and permission boundaries

- **WHEN** offline checks inspect ci.yml
- **THEN** only verify declares job permissions, exactly actions: read, and verify-native retains the existing numeric shard command
