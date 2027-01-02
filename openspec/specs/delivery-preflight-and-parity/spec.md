---
metadata_version: 1
artifact: spec
capability: delivery-preflight-and-parity
---
# delivery-preflight-and-parity Specification

## Purpose

Detect local delivery feasibility problems early and verify deployed distribution bytes against the built artifact inventory.

## Requirements

### Requirement: Fast local delivery preflight
The delivery CLI SHALL provide a local preflight reporting script byte limits, packaged skill counts, review packet and cost estimates, and Hermes environment readiness without launching paid review.

#### Scenario: Feasible inputs
- **WHEN** valid inputs are checked on the documented comparable local runner
- **THEN** the command completes in under two seconds, reports each measurement and configured cap, resolves the Hermes source and Python path, and reports the baseline diff invocation.

#### Scenario: Limits or inputs fail
- **WHEN** a changed or packaged script exceeds 120,000 bytes, either affected skill exceeds 150 packaged files, estimated packets or maximum cost exceed the configured cap, or Hermes readiness cannot be established
- **THEN** the command returns a non-success structured result naming the failed or unknown predicate without granting execution or spending authority.

#### Scenario: Apply shared feasibility thresholds
- **WHEN** a local check measures 46 through 150 files per affected skill or a changed or packaged script of 50,000 through 120,000 bytes
- **THEN** the CLI SHALL report advisory pressure and accept those sizes under the policy in `scripts/limits.json` if all other checks pass
- **AND** a 901-line script within the byte ceiling SHALL trigger advice to split by domain without a line-count failure

### Requirement: Live distribution parity
The project SHALL provide a deterministic Node CLI comparing every built distribution file with the corresponding live Pages bytes and returning structured counts and failures.

#### Scenario: All files match
- **WHEN** every built file is available at its corresponding Pages URL and has identical bytes
- **THEN** the result reports files, matched and an empty failures array.

#### Scenario: Deployment is incomplete or differs
- **WHEN** a file is missing, a response is non-200, bytes differ, or bounded propagation retries expire
- **THEN** the result identifies each failure and exits unsuccessfully; a network failure cannot be treated as parity.

### Requirement: Preflight exposes reviewer settlement and optional local checks
Preflight SHALL report the pinned reviewer cost settlement as `reported` or `retained-upper-bound` and support optional explicitly authorized local SAST or review before PR creation.

#### Scenario: Reviewer cost telemetry
- **WHEN** the pinned reviewer configuration is assessed
- **THEN** preflight reports whether verified native cost can settle the hold or the upper bound must be retained

#### Scenario: Optional local check
- **WHEN** an authorized operator configures a local pre-PR check
- **THEN** the workflow runs it before PR creation, retains its result and does not silently waive a failure

### Requirement: PR watch settles checks and reports review threads read-only
PR watch SHALL read complete check-run pages on gh 2.45 or later and report unresolved review threads without mutating the PR.

#### Scenario: Paginated check runs
- **WHEN** check runs span pages
- **THEN** the readback uses gh-compatible paginated NDJSON and verifies completeness and total count without `--slurp`

#### Scenario: Optional skipped check
- **WHEN** an optional check completes with SKIPPED or NEUTRAL
- **THEN** it settles deterministically while required-check enforcement remains fail-closed

#### Scenario: Unresolved review thread
- **WHEN** GraphQL reports unresolved threads
- **THEN** JSON includes the unresolved count, thread IDs, comment URLs, outdated status and commit OIDs, and settle-all or thread gating pauses

#### Scenario: Incomplete readback
- **WHEN** pagination, required-check status or thread readback cannot be verified
- **THEN** the watch reports unverified and does not declare readiness

### Requirement: Mechanical companion preflight
Preflight SHALL admit only repository-declared companions. Before scope filtering, companion discovery SHALL reject traversal, paths under `openspec/changes/`, the declaring package's canonical `${skill}/SKILL.md` and any path under `skills/` that is not a descendant of the exact declaring package. Preflight SHALL require regular Git files for selected companions, identify exact version and inventory assertions for scoped skills and verify each mechanical edit independently.

#### Scenario: Scoped version update
- **WHEN** a scoped skill package requires a declared version or inventory companion
- **THEN** preflight reports the exact affected assertions and permits only mechanical edits within the declared companion set.

#### Scenario: Product scope expansion
- **WHEN** a product script, reference or test outside approved scope is changed without an authorized mechanical basis
- **THEN** preflight reports scope drift and stops.

#### Scenario: Integrated wiki declaration
- **WHEN** discovery reads the integrated root declaration for `skills/delivery-operations/wiki-delivery-sync`
- **THEN** its selected package includes `skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs` even if the script has no matching assertion
- **AND** discovery scoped only to OpenSpec Delivery succeeds without selecting that wiki companion.

#### Scenario: Invalid declaration
- **WHEN** `skills/<category>/<pkg>` declares a sibling file (`skills/<category>/<pkg>.md`), a file in a different package (including `skills/<category>/<pkg>-other/...`), its own canonical manifest (`skills/<category>/<pkg>/SKILL.md`), a traversal path or a path under `openspec/changes/`
- **THEN** discovery rejects the declaration before scope filtering, even when the declaring package is outside the requested scope.

#### Scenario: File proof is absent
- **WHEN** a selected companion is missing, a directory or a symbolic link at the required revision
- **THEN** preflight rejects the companion.

#### Scenario: Declaration cannot authorize its own version evidence
- **WHEN** a package declares its own `${skill}/SKILL.md` as a companion
- **THEN** discovery rejects the declaration before scope filtering.

#### Scenario: Declared script lacks edit proof
- **WHEN** a proposed edit changes a declared script's logic without an exact mechanical assertion
- **THEN** verification rejects the edit even though discovery admitted the script path.

### Requirement: Reviewed candidate rebase proof
Finish readiness SHALL preserve exact original review provenance and require exact successor gates and verified patch comparison before accepting a reviewed candidate rebased onto the target.

#### Scenario: Patch-identical clean rebase
- **WHEN** verified ancestry and range comparison prove no changed code hunks and exact successor gates pass
- **THEN** readiness may carry the accepted review without a new paid packet.

#### Scenario: Mechanical union merge
- **WHEN** the only changed hunks are authorized mechanical companion union merges
- **THEN** readiness requires one independently accepted targeted delta review covering every changed companion hunk at the exact successor SHA and exact successor gates.

#### Scenario: Unproven rebase
- **WHEN** ancestry, scope, comparison or successor gate evidence is missing or other changes occur
- **THEN** review inheritance is refused.

### Requirement: Validated Windows CLI shim discovery

Native Windows agent discovery SHALL recognize validated .ps1, .cmd and .bat CLI shims alongside supported executables without weakening executable trust checks.

#### Scenario: Native package manager shim is installed

- **WHEN** a Windows PATH directory contains a trusted supported shim whose version can be observed
- **THEN** discovery reports the tool as available and identifies the observed entry point

#### Scenario: Shim fails validation

- **WHEN** a matching filename points to an unsafe or unvalidated entry point
- **THEN** discovery does not qualify that entry point

### Requirement: Explicit repository for PR watch

Delivery PR watch SHALL accept an explicit repository using the documented `--repo` syntax and describe that option in subcommand help. It SHALL preserve the read-only, exact-head polling contract.

#### Scenario: Repository selection outside the source checkout

- **WHEN** the operator supplies a supported repository and exact PR watch arguments
- **THEN** polling uses the requested repository and the existing exact-head checks without a GitHub mutation

### Requirement: Active change metadata and readable deltas

The repository SHALL validate OpenSpec 2.4 change mappings, reject unknown fields outside lowercase x- extensions without whitespace, and enforce single-level change identities and valid capability segments at every depth.

#### Scenario: Metadata and layout checks
- **WHEN** an active mapping lacks both schema and preset, contains invalid field values, hides a nested change, or skips populated specs
- **THEN** validation fails with the offending path

#### Scenario: Nested capabilities
- **WHEN** an active change supplies nested capability deltas
- **THEN** validation checks every spec.md and its current counterpart for identity and scenario formatting and refuses unread files

#### Scenario: Archive sizing after full removal
- **WHEN** a delta removes all requirements from an existing capability and a caller such as `checkArchiveProjection` invokes `projectSpec(current, delta, change, capability)`
- **THEN** `options?.retireCapabilities === undefined` and the projector returns `""` (0 projected bytes)

#### Scenario: Full removal without explicit retirement approval
- **WHEN** a delta removes all requirements from an existing capability and `.openspec.yaml` does not declare `retire_capabilities: true`
- **THEN** `validateMetadata` reads the mapping and passes `{ retireCapabilities: Boolean(retire_capabilities) }` to `projectSpec`
- **AND** `projectSpec` rejects full removal with `{ retireCapabilities: false }`, causing validation to fail

### Requirement: Publish human and machine documentation alongside packages

The distribution SHALL build a linked 21-page documentation collection covering environment setup, installation, all nine skills across four bundles, independent review, wiki supervision and repository storage choices. It SHALL preserve package and installer bytes and support minimal fixtures without documentation.

#### Scenario: Reader follows a nested guide

- **WHEN** a reader opens the documentation from the project landing page
- **THEN** collapsible navigation identifies the current page and links resolve below the project prefix to valid pages and heading IDs
- **AND** the guide offers a table of contents, a raw Markdown copy, theme controls and code copying with readable content without JavaScript

#### Scenario: Contributor selects a foreign fork

- **WHEN** a reader follows the zero-footprint guide
- **THEN** the instructions keep planning and wiki metadata outside the fork, select the external store explicitly and verify both repository revisions during recap

#### Scenario: Repeatable safe output

- **WHEN** the same source is built twice with markup and fenced code in Markdown
- **THEN** output bytes match, raw HTML and unsafe destinations cannot execute and scripts and styles are local
- **AND** llms.txt lists each title, summary and project-prefixed HTML and Markdown URL

#### Scenario: Invalid documentation source

- **WHEN** a documentation source contains a symlink, an unsafe path or an unresolved internal page or fragment
- **THEN** the build rejects it before replacing the previous distribution

#### Scenario: Distribution compatibility and parity

- **WHEN** equivalent package inputs are built with and without documentation
- **THEN** endpoint files, download archives, installers and checksum inventories match byte for byte
- **AND** parity verification detects missing or changed documentation files and an incomplete documentation entry point and index pair

### Requirement: Static Mermaid diagrams in documentation
The documentation builder SHALL convert supported Mermaid fences into deterministic, accessible inline SVG at build time using only Node and local stylesheet classes. It SHALL add no npm dependencies and keep `docs.js` free of `innerHTML` and `eval`.

#### Scenario: Render workflow diagrams
- **WHEN** a flowchart uses TD, TB, LR or RL direction, subgraphs, quoted or multiline labels with `<br/>`, rectangles, rounded nodes, diamonds, stadiums, chained links, cycles or annotated solid, dotted and thick arrows
- **THEN** the figure shows the directed connections, groups, shapes and readable labels without overlapping nodes or obscured annotations.

#### Scenario: Render sequence exchanges
- **WHEN** a sequenceDiagram contains actors, participants, aliases, notes and messages using `->>`, `-->>`, `->` or `-->`
- **THEN** the diagram shows the named lifelines, notes and directed messages in order with the indicated line and arrow styles.

#### Scenario: Publish safe and reproducible HTML
- **WHEN** the builder processes the same documentation twice
- **THEN** each Mermaid figure has a responsive SVG with a viewBox, image role, accessible label, title and local arrow markers, and the output hashes agree
- **AND** labels remain inert text, light and dark styling uses the existing local stylesheet, and the strict CSP remains unchanged without inline styles or external resources
- **AND** ordinary code blocks and raw Markdown retain their existing content.

#### Scenario: Reject invalid input
- **WHEN** a Mermaid fence contains malformed or unsupported syntax
- **THEN** the build fails with a diagnostic identifying the source and offending diagram input.
