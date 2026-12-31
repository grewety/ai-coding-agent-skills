---
metadata_version: 1
artifact: spec
capability: worktree-readonly-review
---
# worktree-readonly-review Specification

## Purpose

Provide a cross-family independent review of a clean worktree revision with a
verifiable write boundary and structured review results.

## Requirements

### Requirement: Independent read-only worktree review

The reviewer SHALL run a fresh, cross-family Direct-CLI review against an exact clean worktree revision, with a bound client and model, a verified read-only boundary, and stdin or file prompt transport. It SHALL handle native POSIX and Windows Git paths, including WSL-linked Git metadata on Windows.

#### Scenario: Review succeeds on a clean exact candidate

- **WHEN** a supported reviewer returns a valid result and the exact worktree revision remains clean
- **THEN** the runner emits a receipt with client, model, session identifier, turns, cost, error status, verdict, findings and coverage limitations

#### Scenario: The worktree changes during review

- **WHEN** revision or workspace integrity differs from the pre-review check
- **THEN** the runner fails the review and withholds an accepted receipt

### Requirement: Deterministic worktree review pre-digest

The repository runner SHALL prepare an exact-candidate prompt from canonical base and head commit IDs. It SHALL read the diff and mechanical inventory from committed objects and identify any supplied candidate-check summary as operator input.

#### Scenario: First-round prompt is reproducible

- **WHEN** the operator prepares a review twice with identical commits and inputs
- **THEN** the prompts contain identical diff statistics, changed paths, skill file and character counts, changed script and current spec sizes, and skill and marketplace version pins
- **AND** a dry run completes without launching a reviewer

### Requirement: Focused delta follow-up

The repository runner SHALL bind a supplied prior verdict to its exact head and require that head to precede the current candidate within the review range.

#### Scenario: Review a correction

- **WHEN** a prior verdict and its head are supplied for a newer candidate
- **THEN** the prompt lists the prior findings as verification items, gives the incremental diff and directs the reviewer to check for regressions

#### Scenario: Reject a mismatched predecessor

- **WHEN** the prior verdict names a different head or falls outside the review range
- **THEN** the runner fails before launching a reviewer

### Requirement: Strict exact-candidate verdict

The repository runner SHALL require a read-only launch and a structured verdict naming the exact candidate with an approve or changes-requested disposition, findings and coverage limitations. It SHALL apply the same strict JSON and schema checks to a standalone verdict and to the verdict extracted from a single JSON fence.

#### Scenario: Return a valid verdict

- **WHEN** the read-only reviewer settles successfully with a valid verdict for the candidate and the workspace identity remains unchanged
- **THEN** the runner emits the validated verdict

#### Scenario: Return a single fenced verdict surrounded by prose

- **WHEN** direct verdict text or a supported Claude or prior-review envelope's result contains one JSON fence with an exact-candidate verdict and surrounding prose
- **THEN** the runner extracts and validates the fenced verdict

#### Scenario: Refuse unsafe or invalid review evidence

- **WHEN** the worktree is dirty without an explicit override, the worktree identity changes, the transport fails or the result is malformed, ambiguous or names a different commit
- **THEN** the runner exits unsuccessfully and withholds the verdict

### Requirement: Claude transcript overage and diagnostics

The runner SHALL accept a rejected Claude rate-limit event only during allowed overage followed by a valid successful result. Rejection diagnostics SHALL report only bounded protocol metadata and SHALL withhold transcript contents and credentials. Unsuccessful result diagnostics SHALL include termination metadata and explain failure fields when present.

#### Scenario: Explicit overage transition

- **WHEN** a Claude rate-limit event has rejected status, allowed overage and a true overage-use flag, and the transcript has a valid successful terminal result
- **THEN** the transition does not invalidate the verdict

#### Scenario: Unrecovered rejection

- **WHEN** any required overage flag is absent or mismatched on a rejected event
- **THEN** the runner withholds the verdict and reports bounded type, subtype, rate-limit status, and available overage flags

#### Scenario: Unsuccessful Claude result

- **WHEN** a Claude result fails protocol validation, including a success subtype with `is_error` set to true
- **THEN** the runner withholds the verdict and reports bounded `is_error`, `stop_reason`, and `terminal_reason` metadata
- **AND** missing or unrecognized fields use fixed labels, with arbitrary strings, objects, and result contents withheld

#### Scenario: Explain an apparent success that fails the envelope checks

- **WHEN** a Claude result reports success but contains an abort, error, nonempty errors or permission denials, or malformed failure fields
- **THEN** the runner withholds the verdict and reports the abort flag, error presence, errors and permission denial counts, and a bounded list of recognized denied tool names when available
- **AND** missing or malformed failure fields use fixed labels
- **AND** failure values and tool names outside the fixed allowlist remain undisclosed

### Requirement: Worktree-scoped checkout integrity

The repository runner SHALL verify the reviewed worktree HEAD, checked-out branch ref, status and content before and after review. The selected base commit SHALL remain unchanged and an ancestor of the candidate.

#### Scenario: A sibling worktree commits

- **WHEN** a sibling branch outside the review range advances during review
- **THEN** an otherwise unchanged candidate remains eligible for a verdict

#### Scenario: The review checkout or base changes

- **WHEN** the checkout HEAD, branch identity or worktree state changes, or the pinned base commit is unavailable or ceases to be an ancestor
- **THEN** the runner fails the review and withholds the verdict

#### Scenario: The base ref advances

- **WHEN** the ref supplied to `--base` moves after the runner resolves it at startup
- **THEN** the runner uses the original commit ID for the diff, review metadata and ancestry checks
- **AND** an otherwise unchanged candidate remains eligible for a verdict

### Requirement: Explicit Claude host OAuth
The runner SHALL accept `--host-auth` for Claude and AgY. Claude SHALL use an isolated profile and plan mode, prefer the trimmed environment token, and check file credential expiry before launch. Expired file credentials SHALL require one bounded, non-interactive refresh and a fresh credential. AgY SHALL use its native host profile, sandboxed plan mode and read-only session settings. Both SHALL enforce pre- and post-review checkout integrity checks.

#### Scenario: Run Claude OAuth on Windows

- **WHEN** the operator opts in on Windows and provides usable Claude OAuth credentials
- **THEN** Claude runs directly under native process supervision without a Codex elevated-sandbox probe
- **AND** the client uses plan mode with only read-only inspection tools and receives the committed diff on stdin as review data
- **AND** an unsettled launch, changed worktree or invalid verdict fails the review

#### Scenario: Run a sandboxed Claude OAuth review

- **WHEN** the operator opts in on Linux and provides usable Claude OAuth credentials
- **THEN** the sandboxed client uses plan mode with editing tools disabled
- **AND** the sandbox probe and recorded review evidence contain no OAuth token

#### Scenario: Use existing host credentials

- **WHEN** the operator opts in without an explicit token
- **THEN** the runner reads the regular credentials file from the selected Claude configuration directory or default host profile
- **AND** it uses the trimmed `claudeAiOauth.accessToken` if `claudeAiOauth.expiresAt` is absent or is a finite epoch-millisecond number strictly later than the current time
- **AND** missing, malformed, or linked credentials fail before the review launches

#### Scenario: Refresh expired file credentials

- **WHEN** the operator opts in without an explicit token and the file token has a valid expiry at or before the current time
- **THEN** the runner attempts one non-interactive Claude refresh with tools and MCP disabled and a ten-second deadline
- **AND** the runner resolves Claude outside the review checkout and its Git metadata and discards all refresh process output
- **AND** the runner proceeds only if the reread credential contains a usable token with a finite future expiry

#### Scenario: Refuse unusable host credentials

- **WHEN** the file token is whitespace-only, its expiry is invalid, or the refresh attempt fails or leaves no usable unexpired credential
- **THEN** the runner stops before launching the review without exposing credential contents
- **AND** a failed refresh reports the platform-specific restricted Claude command or `claude auth login`

#### Scenario: Retry Windows review scratch cleanup

- **WHEN** the Windows reviewer has settled and transient open handles prevent scratch removal
- **THEN** the runner retries recursive removal with six retries and a 50 ms base delay.

#### Scenario: Run a host-authenticated AgY review

- **WHEN** the operator selects `--client agy --host-auth` on a clean checkout
- **THEN** the runner uses the native host profile under process supervision with `--mode plan --sandbox --disable-slash-commands --output-format json` and an ephemeral `--settings` file
- **AND** the read-only settings disable non-workspace access, permit only `read_file(*)` and deny `command(*)`, `write_file(*)`, `read_url(*)`, and `mcp(*)`
- **AND** the runner includes the exact committed base-to-HEAD diff as data in the prompt file
- **AND** the runner requires successful process settlement, a valid exact-HEAD verdict and passing pre- and post-review checkout integrity checks

#### Scenario: Reject a dirty host AgY checkout

- **WHEN** the operator selects `--client agy --host-auth` on a dirty checkout, even with `--allow-dirty`
- **THEN** the runner fails before launching AgY

#### Scenario: Retain scratch after an unsettled AgY launch

- **WHEN** the runner cannot verify that the host-authenticated AgY process tree settled
- **THEN** the runner withholds the verdict and retains the scratch directory and settings
- **AND** scratch is removed after a settled launch, even if the review fails

### Requirement: Prior approval advisories

The runner SHALL accept an exact-candidate approval with an empty findings array or only valid low-severity findings in text, Claude JSON and prior review formats. It SHALL reject approvals containing medium, high or critical findings.

#### Scenario: Follow up on an approved prior review

- **WHEN** a valid approval includes only low findings
- **THEN** the runner accepts the verdict and retains the findings
- **AND** a matched predecessor's findings appear in the follow-up checklist

#### Scenario: Reject contradictory approval

- **WHEN** an approval includes a finding above low severity
- **THEN** the runner rejects the verdict

### Requirement: Review CLI help

The repository runner SHALL support `--help` without resolving the checkout or launching a review.

#### Scenario: Show available options

- **WHEN** the operator invokes the runner with `--help`
- **THEN** the runner prints usage and exits successfully

### Requirement: Direct Windows Claude launch validation
The repository runner SHALL verify permission and tool flags before rewriting the direct Windows Claude arguments and reject dirty checkouts on that route.
#### Scenario: No-Bash transport receives a dirty checkout
- WHEN direct Windows Claude OAuth is selected and the checkout is dirty
- THEN refuse before launch even with `--allow-dirty`
#### Scenario: Claude adapter metadata is incomplete
- WHEN the generated argument vector lacks a permission-mode or tools flag
- THEN refuse before launching the client

### Requirement: Windows native Python supervisor path
The repository runner SHALL use the native extended-length namespace for Windows Python supervisor script paths of 240 characters or longer.
The shared supervisor SHALL keep working directories below 259 characters plain and use the extended-length namespace for longer drive and UNC paths. Reviewer executables follow the shared supervisor's executable rules. The supervisor SHALL forward cancellation and require native settlement.
#### Scenario: Long script path
- WHEN the repository runner invokes its Windows Python supervisor with a long script path
- THEN use the namespaced path, preserving an existing namespace and valid UNC form
#### Scenario: Resolve a Windows working directory
- WHEN a Windows review uses a working directory
- THEN keep it plain below 259 characters and use the extended-length form at or above 259 characters
#### Scenario: Cancel a live Windows review
- WHEN a live Claude, Codex or AgY review uses a long path and receives cancellation
- THEN the native supervisor cancels and settles the process tree at standard or extended deadlines

### Requirement: Candidate report BOM handling

The worktree review CLI SHALL accept at most one leading UTF-8 BOM in the input supplied to `--check-candidate` and SHALL reject any remaining raw BOM with a specific diagnostic before parsing the report.

#### Scenario: Accept one leading BOM

- **WHEN** a candidate report starts with one UTF-8 BOM followed by valid raw or fenced JSON
- **THEN** parse the report after removing the leading BOM
- **AND** accept JSON string values that use the Unicode escape for U+FEFF

#### Scenario: Reject a repeated or misplaced BOM

- **WHEN** a candidate report contains another raw BOM or a raw BOM anywhere other than its first character
- **THEN** reject it with `Unexpected UTF-8 BOM in --check-candidate JSON`

### Requirement: Worktree lifecycle action help

The worktree lifecycle CLI SHALL honor explicit action help before strict action option validation without inspecting or mutating a repository.

#### Scenario: Show help with an option from the other action

- **WHEN** a caller supplies a standalone `--help` or `-h` as an option before any `--` terminator in the arguments to `create` or `retire`
- **THEN** the CLI prints usage and exits successfully even if other action arguments are invalid

#### Scenario: Honor the option terminator

- **WHEN** a help flag appears only after the `--` terminator in the action arguments
- **THEN** the CLI treats it as a positional argument and rejects the invocation

#### Scenario: Reserve known string option values

- **WHEN** a help token appears only as the value following `--repo`, `--worktree`, `--branch` or `--base`
- **THEN** the CLI applies strict action option validation without printing help

#### Scenario: Reject a literal double dash as a string option value

- **WHEN** a caller invokes `create --branch -- --help`
- **THEN** the CLI rejects the ambiguous branch value without printing help

### Requirement: Candidate report JSON diagnostics

The worktree review CLI SHALL remove at most one optional leading UTF-8 BOM, reject any remaining raw BOM, and unwrap a single enclosing JSON fence when present before applying the JSON object check to input supplied to `--check-candidate`. The CLI SHALL require a JSON object and validate the complete payload for JSON syntax and unique keys.

#### Scenario: Check a report after unwrapping its JSON fence

- **WHEN** a candidate report contains a single JSON fence enclosing a valid report object, with or without one leading UTF-8 BOM before the fence
- **THEN** the CLI uses the fenced payload and validates the object

#### Scenario: Reject an empty candidate report

- **WHEN** the candidate report payload is empty or contains only whitespace
- **THEN** the CLI rejects it and identifies the `--check-candidate` path and the empty input

#### Scenario: Reject a non-object JSON report

- **WHEN** the candidate report payload is a valid JSON array, string, number, boolean, or null
- **THEN** the CLI rejects it and identifies the `--check-candidate` path and the JSON object requirement

#### Scenario: Reject leading output in a candidate report

- **WHEN** the payload contains leading output before a valid JSON object, including output that starts with a digit, minus sign, quote, bracket, or JSON literal keyword
- **THEN** the CLI rejects the entire payload
- **AND** identifies the `--check-candidate` path and suggests generating the report with `node scripts/check-candidate.mjs --json`, `node scripts/check-candidate.mjs --out <path>`, or `npm run --silent check:candidate -- --json`

#### Scenario: Reject a JSON-like log banner on its own before the report

- **WHEN** one or more complete banners, each a strict JSON object or a simple closed bare-key banner, precede a valid report object on a separate line, including multi-line banners and closed banners followed by prose
- **THEN** the CLI rejects the entire payload with the leading-output diagnostic

#### Scenario: Reject bracket-tagged log prose before the report

- **WHEN** a bracket tag followed by prose ends in a comma, opening bracket, or opening brace before a valid report object without a subsequent unfinished array fragment
- **THEN** the CLI rejects the entire payload with the leading-output diagnostic

#### Scenario: Reject malformed or duplicate JSON fields

- **WHEN** the payload is a malformed JSON object or array (including an unfinished container holding an otherwise valid object or an unfinished array fragment following a line of bracket-tagged prose), malformed scalar-like input such as `tru`, non-JSON text without a valid JSON object, or JSON containing duplicate keys
- **THEN** the CLI rejects the report with the strict JSON validation diagnostic

### Requirement: Isolated worktree dependencies

The lifecycle CLI SHALL support `create --copy-node-modules` as a mode mutually exclusive with either explicit dependency link option. Copying SHALL require a real primary `node_modules` directory and rebase eligible links. Copied links SHALL resolve within the copy. Dangling or escaping source links SHALL prevent copying before worktree or branch creation. Existing link and skip modes SHALL retain their behavior. Retiring in link/copy-removal mode SHALL verify the primary YAML package witness.

#### Scenario: Make an isolated dependency copy

- **WHEN** a caller creates a worktree with `--copy-node-modules` and an eligible source directory
- **THEN** the CLI creates a local copy with contained links targeting copied entries
- **AND** JSON reports `copiedNodeModules: true` and `linkedNodeModules: false`

#### Scenario: Reject conflicting modes

- **WHEN** the caller combines copy mode with `--link-node-modules` or `--no-link-node-modules`
- **THEN** the CLI reports a usage error before creating a worktree

#### Scenario: Refuse a dangling or escaping source link

- **WHEN** the primary dependency tree contains a dangling link or a link that resolves outside that tree
- **THEN** the CLI rejects the copy request before creating the worktree or branch

#### Scenario: Report a staged copy failure

- **WHEN** dependency copying fails after Git creates the worktree and branch
- **THEN** the CLI removes its partial staging directory and identifies the worktree, branch, and copy failure
- **AND** the CLI reports the staging path and cleanup error if cleanup cannot safely complete

#### Scenario: Retire a worktree with local dependencies

- **WHEN** `retire --remove-copied-node-modules` targets an otherwise eligible worktree with a real, untracked `node_modules` directory
- **THEN** the CLI checks the directory and its links for containment within the worktree before removing the directory
- **AND** primary dependencies retain their contents

#### Scenario: Retire with a dependency link to another worktree path

- **WHEN** an otherwise eligible local dependency directory contains a link that resolves inside the same worktree outside `node_modules`
- **THEN** the CLI accepts the link and unlinks it before recursively removing the local dependency directory

#### Scenario: Refuse unsafe local dependency removal

- **WHEN** a real dependency directory is present without removal opt-in, is tracked, or contains dangling or escaping links
- **THEN** the CLI refuses retirement before removing dependencies

#### Scenario: Verify the primary package witness

- **WHEN** retirement proceeds with a primary dependency directory present, including in copy-removal mode
- **THEN** the CLI requires a valid primary YAML package manifest before removing anything
- **AND** it reports retirement success only after the primary manifest witness matches its initial value

#### Scenario: Refuse a regular file at the copied dependency root

- **WHEN** a caller uses `retire --remove-copied-node-modules` after replacing the copied `node_modules` directory with a regular file
- **THEN** the CLI refuses retirement and preserves the worktree and the replacement file's contents
- **AND** the primary YAML package witness remains intact

### Requirement: Opt-in worktree lifecycle hooks

The lifecycle CLI SHALL run explicitly configured argv without a shell in a verified linked checkout. It SHALL expose the worktree, branch, project, change and stage through the portable DELIVERY environment and bound each invocation.

#### Scenario: An operator selects lifecycle hooks

- **WHEN** an operator opts in with an explicit JSON config
- **THEN** the CLI can run after_create, before_run, after_run and before_remove
- **AND** create runs after_create after setup and retire runs before_remove before removal
- **AND** an unsafe config or failed hook stops the operation

### Requirement: Default Claude OAuth refresh containment

The runner SHALL verify the canonical host profile, pass only allowed environment variables to the default refresh child, and wait for bounded child settlement on cancellation. It SHALL validate the optional refresh callback before credential handling.

#### Scenario: Check the profile before spawning

- **WHEN** preparing a default refresh for an expired file credential
- **THEN** the runner resolves the profile's real path, using the nearest existing ancestor when trailing components are absent
- **AND** it refuses to spawn if the requested or canonical profile is inside the review checkout or either Git metadata directory
- **AND** it passes the canonical profile as `CLAUDE_CONFIG_DIR`

#### Scenario: Forward the host environment

- **WHEN** starting the default refresh child
- **THEN** the runner allowlists the canonical profile, `HOME`, `USERPROFILE`, `APPDATA`, `LOCALAPPDATA`, `SystemRoot`, `PATH`, `TEMP`, `TMP`, uppercase and lowercase HTTP and HTTPS proxy and bypass variables, `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`, and `SSL_CERT_DIR`
- **AND** forwarded paths are absolute and remain outside the review checkout and both Git metadata directories before and after canonical resolution
- **AND** the runner excludes unrelated variables, API keys, and OAuth token overrides

#### Scenario: Interpret quoted host search paths

- **WHEN** a Windows host PATH includes whole-entry quotes, internal quotes, or quoted semicolons
- **THEN** the runner splits at unquoted semicolons and removes matched quotes before checking lexical and canonical containment
- **AND** it keeps semicolons within accepted entries quoted when forwarding PATH
- **AND** if the PATH contains an unmatched quote, it fails closed by discarding the unfinished quoted entry through the end of the PATH input
- **AND** on POSIX the runner treats quotes as literal path characters

#### Scenario: Validate the injected refresh option

- **WHEN** the runner receives a refresh option
- **THEN** it uses the default refresh for `undefined`, disables refresh for `null` or `false`, and accepts functions as callbacks
- **AND** other values cause a type error that omits the supplied value

#### Scenario: Settle a cancelled refresh

- **WHEN** the caller aborts or the ten-second deadline expires while the refresh child is running
- **THEN** the runner sends `SIGKILL` and waits for child exit or close for at most one more second before reporting failure
- **AND** it reports fixed guidance without exposing credentials or child output

### Requirement: Review range ancestry diagnostics

The runner SHALL validate ancestry between the resolved base, candidate and optional prior review commits before preparing a review.

#### Scenario: Resolve an ancestry range in a long worktree path

- **WHEN** the runner checks ancestry between distinct resolved review commits
- **THEN** it passes a trailing `--` to `git rev-list` so Git handles the range only as revisions, even when testing it as a filename would exceed Windows path limits

#### Scenario: The base diverges from the candidate

- **WHEN** the resolved `--base` commit is not an ancestor of the candidate `--head`
- **THEN** the runner identifies the mismatch and suggests passing the worktree's base SHA or rebasing the candidate

#### Scenario: The prior review falls outside the range

- **WHEN** the resolved `--prior-head` is not an ancestor of `--head` or does not descend from `--base`
- **THEN** the runner identifies the failed ancestry relationship and explains how to select a valid range

### Requirement: Candidate report base parity

The runner SHALL require every non-empty `repository.base` string supplied in a `--check-candidate` report to be a full 40-character hexadecimal commit ID equal to the resolved `--base`, ignoring hexadecimal case.

#### Scenario: Reject a malformed or mismatched report base

- **WHEN** the report supplies an abbreviated, overlong, non-hexadecimal or otherwise mismatched repository base
- **THEN** the runner fails before launching a reviewer and reports the supplied base and the resolved `--base`

### Requirement: Bounded Git metadata for review caches

The reviewer SHALL read Git text metadata for local store and diff cache eligibility only from regular, non-symlink files with verified descriptor identity. It SHALL reject content beyond 65,536 bytes including growth during reading.

#### Scenario: Unsafe metadata

- **WHEN** a marker file, commondir, config or packed-refs is linked, non-regular, oversized or changes identity
- **THEN** the affected probe declines cache reuse without accepting partial content

#### Scenario: Optional metadata absent

- **WHEN** commondir or packed-refs is absent in an otherwise eligible repository
- **THEN** the reviewer uses the Git directory as the default common directory and permits absent packed refs

### Requirement: Check inherited AgY hooks before headless review

Host AgY preparation SHALL enforce the same bounded, shell-free whole-command and whole-script PreToolUse allowlist as delivery-wiki-readiness for .gemini/config/hooks.json under profile.canonical (HOME on POSIX, USERPROFILE on Windows) and any distinct resolved Windows home.canonical. Combine both homes before launch. Apply only hook checks to inherited state and keep session permissions in scratch.

#### Scenario: Refuse unsafe inherited hooks
- **WHEN** either home contains an enabled ask or force_ask, or a hook cannot be verified within the canonical home and 64 KiB limit
- **THEN** reject before agy --print with blocked taking precedence over indeterminate and only sanitized codes, without executing hooks or changing host files

#### Scenario: Clean native profile
- **WHEN** hooks are absent, disabled or proven harmless throughout and the other review safeguards pass
- **THEN** scratch settings retain request-review and allowNonWorkspaceAccess false with exactly `allow: ["read_file(*)"]`, `ask: []` and `deny: ["command(*)", "write_file(*)", "read_url(*)", "mcp(*)"]`
- **AND** preserve native login, --mode plan, --sandbox, --disable-slash-commands, --add-dir for scratch, JSON output and pre- and post-review checkout integrity
