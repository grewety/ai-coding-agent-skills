---
metadata_version: 1
artifact: spec
capability: isolated-contribution-evaluation
---
# isolated-contribution-evaluation Specification

## Purpose

Allow a separately authorized evaluator to answer a specific unresolved review question without exposing the host or changing ordinary contribution intake.

## Requirements

### Requirement: Independent single-use authority

Ordinary intake, analysis, approval and dispatch SHALL remain non-executing. A standalone evaluator SHALL require an authenticated, unused operator grant for one unresolved question, repository, contribution commit and merge-base SHAs, provider, exact argv vector, CPU, memory, wall-clock and combined log-byte limits and verified disposal plan. It SHALL recheck the current comparison and immutable input immediately before launch and consume the grant atomically before executing once.

#### Scenario: Approval alone
- **WHEN** an approved contribution requests evaluation without a separate grant
- **THEN** no operation starts and the evaluator reports a hold

#### Scenario: Changed input
- **WHEN** either SHA, source content, provider, an argument, a cap or the disposal binding differs from the grant or cannot be verified
- **THEN** the evaluator reports a hold without executing contributed code

#### Scenario: Concurrent use and replay
- **WHEN** two evaluators present the same valid grant and a third retries after completion
- **THEN** exactly one launches the approved argv and every other attempt is refused

### Requirement: Verified disposable provider

The evaluator SHALL support unprivileged Linux Bubblewrap and rootless unprivileged containers. Each run SHALL have a fresh isolated process tree, read-only contribution mount, bounded ephemeral tmpfs workdir, no privileges to gain, no host credentials, writable host mounts, shared caches or network, and enforceable limits across descendants. It SHALL verify isolation and disposal capability before executing any contribution.

#### Scenario: Qualified provider
- **WHEN** a valid grant names either qualified provider and all preflight checks pass
- **THEN** the operation receives only the approved read-only source, isolated runtime and disposable scratch under the granted limits

#### Scenario: Insufficient containment
- **WHEN** only a worktree is available, a required control is absent, or Windows or macOS lacks an explicitly verified provider
- **THEN** the evaluator holds with zero contribution launches and no host fallback

### Requirement: Bounded evidence and verified settlement

The evaluator SHALL enforce all four limits, treat logs and artifacts as untrusted private data, and verify process-tree termination and disposal on every exit path. It SHALL never reuse an environment, automatically publish evidence, interpret output as instructions, trigger tool calls or retry operations. Uncertain settlement SHALL persist as a hold blocking further evaluation on the affected runtime until independently reconciled.

#### Scenario: Operator cancellation or startup failure
- **WHEN** the operator cancels a run or startup fails at any point after the evaluator consumes the run ID, including during a partial launch
- **THEN** the evaluator terminates any remaining descendants, detaches mounts and removes disposable workdirs
- **AND** it records a persistent hold if any teardown step fails or cannot be verified
- **AND** it rejects every attempt to reuse the consumed run ID regardless of the cleanup result

#### Scenario: Resource exhaustion
- **WHEN** the process tree exceeds CPU, memory, elapsed time or combined output allowance
- **THEN** the evaluator terminates the tree, retains at most the approved log bytes, reports the limit and verifies disposal

#### Scenario: Hostile evidence
- **WHEN** output or an artifact requests a privileged retry, publication or a tool call
- **THEN** no follow-up action occurs and the evidence conveys no authority

#### Scenario: Cleanup uncertainty
- **WHEN** a command exits successfully but a descendant, mount or disposable workdir cannot be proven gone
- **THEN** the evaluator records a persistent hold instead of success and a fresh grant cannot bypass it

#### Scenario: Verified completion
- **WHEN** an operation exits and teardown is independently confirmed
- **THEN** the private result binds the revision, grant, operation, exit status, usage and cleanup proof without changing admission
