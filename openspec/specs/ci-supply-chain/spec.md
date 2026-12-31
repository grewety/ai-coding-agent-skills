---
metadata_version: 1
artifact: spec
capability: ci-supply-chain
---
# ci-supply-chain Specification

## Purpose

Keep skill verification and Pages publishing reproducible and limit the credentials available to build steps. The repository's workflow checks make these controls verifiable offline.

## Requirements

### Requirement: Immutable action references

Every workflow file under `.github/workflows/` with a `.yml` or `.yaml` extension SHALL pin each third-party action or reusable workflow reference to a verified, full 40-character lowercase hexadecimal commit SHA and retain its major-version comment. Local references remain supported.

#### Scenario: All workflow files are checked

- **WHEN** the workflow checks in `npm test` inspect the workflow directory
- **THEN** every `.yml` and `.yaml` workflow is checked, including newly added files and the Pages workflow
- **AND** every external step or reusable workflow reference passes the full-SHA policy

#### Scenario: Both committed workflows use pinned actions

- **WHEN** the workflow checks in `npm test` inspect the committed workflow YAML
- **THEN** every third-party action passes the full-SHA policy

#### Scenario: A mutable or malformed reference is proposed

- **WHEN** a representative workflow fixture uses a tag, branch, abbreviated hash, or malformed full hash for an external reference
- **THEN** the same workflow check used on the committed workflows rejects that reference

#### Scenario: Local references remain usable

- **WHEN** a workflow uses a local action or reusable workflow reference
- **THEN** the external SHA requirement does not reject that local reference

### Requirement: Checkout does not persist credentials

Every `actions/checkout` step in either workflow SHALL explicitly configure `persist-credentials: false`.

#### Scenario: A checkout step opts out

- **WHEN** the workflow checks inspect a checkout step with that explicit setting
- **THEN** the credential-persistence check passes

#### Scenario: A checkout step can persist credentials

- **WHEN** a representative fixture omits the setting or sets it to true
- **THEN** the same credential-persistence check used on the committed workflows rejects the step

### Requirement: Preserve verification and least-privilege Pages publishing

Fast CI, native CI jobs, the Pages build, release verification and benchmark
runs SHALL use `npm ci --ignore-scripts`. CI and Pages SHALL use Node 22 and
default to `contents: read`. Node setup SHALL set `package-manager-cache: false`.
Each native job and Pages SHALL run `npm run build`. Each native OS and Pages
SHALL cover the full `npm test` inventory.
Within CI and Pages, only Pages deploy SHALL have `pages: write` and
`id-token: write` and SHALL require a successful Pages build.

#### Scenario: Install locked dependencies

- **WHEN** fast or native CI, Pages, release verification or either benchmark shell installs dependencies
- **THEN** each invocation uses `npm ci --ignore-scripts` and explicit test and build steps remain enabled

#### Scenario: Pull-request verification

- **WHEN** a pull request triggers the verification workflow
- **THEN** the selected path runs with read-only contents access and cannot deploy Pages

#### Scenario: Node setup disables package manager caching

- **WHEN** the offline workflow checks inspect an `actions/setup-node` step
- **THEN** the check requires an explicit `package-manager-cache: false` setting

#### Scenario: Pages deployment has scoped credentials

- **WHEN** workflow checks inspect effective permissions in CI and Pages alongside the version-tag release workflow
- **THEN** the Pages deploy job retains `pages: write` and `id-token: write`, and no CI job or other Pages job receives either grant
- **AND** the version-tag workflow applies its separate release and npm job permissions

#### Scenario: Pages archive retains the complete distribution

- **WHEN** the Pages build packages the checked `dist/` directory
- **THEN** the archive includes the `.well-known/` skill endpoint and the `downloads/` ZIPs, HTML, and checksum inventory

### Requirement: Assemble deterministic versioned release inputs

The distribution build SHALL include both wiki installers in the static site and checksum inventories, and the release renderer SHALL derive the notes from verified tag, canonical repository metadata and built asset checksums.

#### Scenario: Render a complete repeatable release
- **WHEN** the renderer receives a matching numeric version tag, changelog, canonical package inventory and verified distribution output
- **THEN** identical inputs produce byte-identical Markdown with categorized changes, full skill and Claude bundle version inventory with package counts, tag-pinned shell and PowerShell commands, version-pinned npm usage, manual ZIP download, upgrade and compatibility guidance, verification steps and the asset checksum table
- **AND** the outputs include `install.sh`, `install.ps1`, `delivery-wiki-starter.zip`, the existing skill and plugin ZIPs and `SHA256SUMS.txt`, preserving existing Pages discovery and upload artifacts

#### Scenario: Reject inconsistent release inputs
- **WHEN** the tag, npm package version, changelog or asset inventory is missing or inconsistent, or an asset digest differs
- **THEN** release preparation fails without producing publishable release notes or advancing publication

### Requirement: Gate versioned publication on passing local verification

The release workflow SHALL accept only numeric `vX.Y.Z` tags, verify release inputs and isolate publication permissions from default CI.

#### Scenario: Assemble a tagged release after gates pass
- **WHEN** an eligible tag starts the release workflow and `npm test`, `npm run build` and release assembly succeed
- **THEN** the GitHub Release writer receives `contents: write` for that job and attaches the exact verified ZIPs, installers and published checksum inventory with the rendered notes
- **AND** the release verification job runs with `contents: read`, and neither it nor the GitHub Release writer receives `id-token: write`
- **AND** ordinary CI and test fixtures use no publishing credentials or live network services, and branch or pull-request verification produces no release or npm publication

#### Scenario: Gate npm publication explicitly
- **WHEN** the tagged release includes a verified npm tarball matching the tag
- **THEN** only the `oidc` setting of `DELIVERY_WIKI_NPM_MODE` enables npm publication through Trusted Publishing
- **AND** only that release job receives `id-token: write` alongside `contents: read` and publishes the verified tarball with lifecycle scripts disabled
- **AND** no workflow references `NPM_TOKEN` or `NODE_AUTH_TOKEN`

#### Scenario: Trusted Publishing is disabled

- **WHEN** the variable is unset
- **THEN** npm publication is skipped and the GitHub Release remains independently gated by verification
- **AND** local packaging and tests record only local evidence

#### Scenario: An operator selects the retired token mode

- **WHEN** verification succeeds with `DELIVERY_WIKI_NPM_MODE` set to `token`
- **THEN** the read-only `npm-token-retired` job prints migration instructions and exits 1 without secrets or npm publication
- **AND** the GitHub Release job depends only on verification

### Requirement: Avoid duplicate and superseded verification runs

The `Verify skills` workflow SHALL verify pushes to `main` and unfiltered `pull_request` events. Workflow-level concurrency SHALL group pull-request runs by workflow and Git ref and cancel superseded pending or running verification in the same group. It SHALL group main-push runs by workflow, Git ref and head SHA and leave in-progress main-push runs active.

#### Scenario: An open pull request receives a new commit

- **WHEN** a commit is pushed to a topic branch with an open pull request
- **THEN** the push event does not launch a second verification workflow
- **AND** the pull request event launches verification and supersedes any stale run for that same pull request
- **AND** verification for other pull requests and `main` is unaffected

#### Scenario: Main receives consecutive pushes

- **WHEN** a push reaches `main` at a distinct head SHA while a prior main-push run is pending or running
- **THEN** the newer run enters its own concurrency group and the prior run keeps its slot
- **AND** verification for pull requests is unaffected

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

### Requirement: Resolve trusted Hermes scanner imports from the selected checkout

The release scan SHALL resolve the scanner and its sibling `tools.*` imports from the trusted checkout selected by `HERMES_SOURCE` or `--hermes-source`. Import resolution SHALL exclude ambient and previously cached `tools` modules from other locations. Scanner loading and scan validation SHALL remain fail-closed.

#### Scenario: The scanner imports a sibling package module

- **WHEN** a scanner in the selected checkout imports `tools.skills_guard_credentials` and `PYTHONPATH` is unset or empty
- **THEN** the local CLI resolves the sibling from that checkout and returns the ordinary successful scan report for a safe fixture

#### Scenario: Another tools package is available

- **WHEN** a caller with a conflicting ambient or cached `tools` module loads scanners from two trusted checkouts in succession
- **THEN** each scanner uses its selected checkout's helper
- **AND** the caller's prior import state is restored after the operation

#### Scenario: The scanner or inventory is invalid

- **WHEN** the selected scanner or a required selected dependency is missing or fails to load, or the endpoint fails package validation or the community scan
- **THEN** the command reports failure and exits nonzero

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

### Requirement: Bounded Pages parity checking

The Pages parity CLI SHALL compare every built file using 1–32 concurrent workers, defaulting to eight and preserving per-file retries and timeouts. It SHALL treat a literal `--` as the help scan boundary when it follows the `--concurrency` option and SHALL reject the ambiguous option argument.

#### Scenario: Configure the worker limit

- **WHEN** running the CLI with existing positional arguments
- **THEN** retain their meaning and accept either a fifth positional limit or `--concurrency`
- **AND** reject missing, invalid or conflicting limits before fetching

#### Scenario: Reject a literal double dash as the concurrency value

- **WHEN** a caller supplies `--concurrency -- --help` to `verify-pages-parity.mjs`
- **THEN** the CLI exits with a failure and reports an ambiguous `--concurrency` argument without printing help

#### Scenario: Completion order varies

- **WHEN** files fail out of order
- **THEN** report failures in path order

#### Scenario: Read built Pages files through the guarded reader

- **WHEN** parity checks a file using the default reader and default file size limit
- **THEN** resolve the distribution root to its canonical path and enforce a 100 MiB read limit per file
- **AND** accept a directory alias for the distribution root and reject oversized artifacts before fetching the corresponding URL

#### Scenario: Audit Pages parity filesystem reads

- **WHEN** the local candidate gate checks a changed Pages parity script
- **THEN** include it in the dynamic filesystem sink audit and reject a direct read from a dynamic path

#### Scenario: Configure the API file size limit

- **WHEN** a caller supplies `maxFileBytes` to `verifyPagesParity`
- **THEN** pass the limit to the reader when it is a safe integer from 1 byte through 100 MiB
- **AND** reject invalid limits before reading or fetching any file

### Requirement: Isolate manual CI runner benchmarks

The benchmark workflow SHALL run only on `workflow_dispatch` and preserve
the default verification workflow and required `verify` check. It SHALL
use only read-only contents access, the checkout and Node setup action pins
from verification, disabled checkout credential persistence and package
manager caching, Node 22, and explicit job timeouts. Workflow inputs passed
into shell steps SHALL enter through environment variables. Concurrent
benchmark runs SHALL retain independent slots.

#### Scenario: An operator selects a provider and workload

- **WHEN** an operator dispatches with a supported provider, OS filter, a macOS shard count of one or two, and a Windows shard count of one, four, or eight
- **AND** the dispatch uses the GitHub-hosted provider or targets the exact `refs/heads/main` ref in `grewety/ai-coding-agent-skills` for Avrea or Blacksmith
- **THEN** only the selected operating systems run on the chosen provider's approved labels
- **AND** each selected OS covers the full test inventory through one unsharded invocation or disjoint macOS or Windows shards

#### Scenario: A benchmark job collects timing evidence

- **WHEN** a selected job executes the verification workload
- **THEN** the job summary includes its UTC start and the duration and exit status of each attempted install, test, and build phase
- **AND** the test log includes per-file timings
- **AND** a failing phase fails the job while other matrix jobs can complete

#### Scenario: A Windows benchmark runner starts

- **WHEN** a Windows benchmark job prepares fixture tools
- **THEN** the job exposes Git for Windows fixture tools and probes x64 Python 3 in the tool cache before checking PATH and standard locations
- **AND** the job logs Python discovery and ACL setup results and probes the .NET Framework compiler used by the fixtures
- **AND** the timed workload runs in PowerShell and propagates the first failing phase's exit status

#### Scenario: Ordinary repository events occur

- **WHEN** a push or pull request occurs, including a pull request from a fork
- **THEN** the benchmark workflow does not start
- **AND** no benchmark check is required for verification

### Requirement: Restrict managed native runners to verified owner events

The workflow SHALL emit `use_blacksmith=true` only for verified comparisons
in `grewety/ai-coding-agent-skills` on a push to `refs/heads/main` or
a pull request whose head repository exactly matches the workflow repository.
Event fields used by the classifier SHALL enter through environment variables.
The classifier SHALL emit one fixed native matrix as JSON for the downstream
job and preserve the focused verification path.

#### Scenario: An owner event selects native verification

- **WHEN** a verified main push or same-repository pull request in the canonical repository takes the native route
- **THEN** the classifier outputs `use_blacksmith=true` and the fixed fifteen-job Blacksmith matrix

#### Scenario: Trust cannot be established

- **WHEN** a fork pull request, a run outside the canonical repository, missing trust metadata, or a recoverable comparison error takes the native route
- **THEN** the classifier outputs `use_blacksmith=false` and the fixed ten-job GitHub-hosted matrix
- **AND** native verification requests no Blacksmith runner

### Requirement: Admit only main branch Pages builds

Pages SHALL build and deploy only for the exact `refs/heads/main` ref. Manual dispatches SHALL verify the ref on GitHub-hosted Ubuntu before allocating a build runner. Builds SHALL use Blacksmith Ubuntu only in the canonical repository and fall back to `ubuntu-latest` elsewhere. Builds SHALL check out the event commit and reject linked or special archive entries. Deployment SHALL run on `ubuntu-latest` and use the artifact name from the successful build in the same workflow run.

#### Scenario: An operator dispatches Pages from another ref

- **WHEN** a Pages dispatch targets a topic branch, a tag or a ref whose case differs from main
- **THEN** the GitHub-hosted ref check prevents build runner allocation and the workflow cannot deploy a Pages artifact

#### Scenario: An eligible main push or dispatch selects a build runner

- **WHEN** a Pages push or manual dispatch targets the exact `refs/heads/main` ref
- **THEN** the build uses `blacksmith-4vcpu-ubuntu-2404` in `grewety/ai-coding-agent-skills` and `ubuntu-latest` in other repositories

#### Scenario: Pages rejects unsafe archive entries

- **WHEN** a main build encounters symbolic links, hard links or special files in the site archive
- **THEN** the build fails and deployment is skipped

#### Scenario: Pages deploys the successful build

- **WHEN** the build succeeds in an uncancelled Pages run triggered by a main push or eligible dispatch
- **THEN** deployment runs on `ubuntu-latest` and selects the immutable artifact by the build's attempt-specific name

### Requirement: Verify release source and artifact identity

The release verification job SHALL require protected numeric version tags and verify that the checked-out event commit is reachable from `origin/main` before running repository commands that build or install packages. Each publisher SHALL use the immutable artifact ID emitted by successful verification, fail on digest mismatches, and confirm the current remote tag resolves to the same commit before publishing. The npm publishers SHALL publish the verified tarball with lifecycle scripts disabled.

#### Scenario: A tag points to unintegrated content

- **WHEN** the version tag lacks repository protection or the event commit differs from the checkout or is unreachable from main
- **THEN** release verification fails before dependency installation and blocks publication

#### Scenario: The verified build supplies release artifacts

- **WHEN** a publication job starts from a successful verification
- **THEN** it selects the exact artifact ID from verification and fails on a transport or payload digest mismatch
- **AND** a missing or moved remote tag blocks publication

### Requirement: Restrict managed benchmark dispatches

Manual benchmark dispatches SHALL allow Avrea and Blacksmith only for `refs/heads/main` in `grewety/ai-coding-agent-skills`. The GitHub-hosted provider SHALL remain available for other dispatch refs.

#### Scenario: A managed benchmark is requested on another ref

- **WHEN** an operator requests Avrea or Blacksmith from a topic branch, tag or another repository
- **THEN** the hosted planner fails before producing a managed runner matrix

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
