---
metadata_version: 1
artifact: spec
capability: external-contribution-intake
---
# external-contribution-intake Specification

## Purpose

Let maintainers inspect and replay bounded evidence from public contributions without executing contributed content or granting delivery authority.

## Requirements

### Requirement: Private reproducible evidence

Both `issue-intake` and `brief-new` SHALL accept `--records-root <dir>` (default `RECORDS_ROOT`), store canonical UTF-8 JSON outside Git at `$RECORDS_ROOT/intake/snapshots/<sha256>.json` and bind `evidence_sha256` independently of time, change ID and lane. Explicit private pruning under ADR 005 SHALL retain a snapshot if any reference is active, uncertain or shipped less than seven days ago and remove a snapshot only after verifying every referencing change shipped at least seven days ago.

#### Scenario: Preview and replay

- **WHEN** a maintainer previews a source, writes it and replays unchanged input with reordered keys at a later time under a different pre-minted ID
- **THEN** preview writes nothing and both writes use the same verified object by direct digest lookup with separate observation records
- **AND** moving a brief leaves the object in place

#### Scenario: Unsafe or mismatched storage

- **WHEN** a write encounters a linked or tracked root, unverifiable custody or different bytes at the digest path
- **THEN** intake holds without overwriting evidence or creating a brief

#### Scenario: Shared retention

- **WHEN** authorized pruning evaluates a snapshot referenced by multiple changes
- **THEN** it retains the object while any reference is active, uncertain or shipped less than seven days ago
- **AND** it removes the verified object only after every reference has verified shipment at least seven days earlier

### Requirement: Declared manual origin

For external transfers, `brief-new` and `issue-intake --manual` SHALL require `--source-origin external-manual --source-ref <ref>` and exactly one of `--evidence-file <path>` or `--evidence-sha256 <hex>`. Both SHALL verify the reference and separate inbound evidence from outbound submissions. Manual intake SHALL reject `--online` and `--input`, validate and preview without writes by default and require `--write` to create or link a brief.

#### Scenario: Manual preview and write

- **WHEN** a maintainer supplies valid manual evidence without `--write`
- **THEN** intake reports the validated digest without persisting evidence or changing a brief
- **AND** repeating the request with `--write` creates or links the brief to the verified evidence

#### Scenario: Conflicting manual modes

- **WHEN** a maintainer combines `--manual` with either `--online` or `--input`
- **THEN** intake rejects the invocation before fetching data or writing records

#### Scenario: Equivalent manual inputs

- **WHEN** a maintainer imports a valid local snapshot and later supplies its verified digest for the same source
- **THEN** both routes bind `intake_origin: external-manual` and the same `evidence_sha256` without populating `upstream_pr` or `contributed_commit` or entering `briefs/contributed/`

#### Scenario: Invalid external evidence

- **WHEN** an external-manual brief omits its digest or supplies anything other than 64 lowercase hexadecimal characters
- **THEN** wiki-check fails the brief and admission holds

#### Scenario: Uncertain provenance

- **WHEN** origin signals conflict, evidence is missing or changed, a reference mismatches or both evidence options are supplied
- **THEN** intake holds without falling back to maintainer authorship or granting admission

#### Scenario: Existing maintainer brief

- **WHEN** a maintainer authors an ordinary brief without external signals or `intake_origin`
- **THEN** creation and validation require no evidence store or digest and existing outbound PR rules remain unchanged

### Requirement: Opt-in inbound capture

Online intake SHALL default to issues only, support `--pr <number>` for one inbound PR and `--include-prs` for combined discovery, and capture only public metadata. It SHALL preserve ADR 006 identity pins, holds, approval freshness and issue hash checks.

#### Scenario: Issue approval remains independent

- **WHEN** default online discovery returns issues and PRs and a trusted hold is outside the selected evidence comments
- **THEN** intake skips PR detail and compare requests, honors the hold and preserves `source_issue_sha256` alongside `evidence_sha256` on new issue briefs
- **AND** stale issue bodies, unpinned actors and offline replay cannot confer approval

#### Scenario: Pinned comparison

- **WHEN** an explicitly selected PR or one discovered with combined intake has complete verified GitHub compare data
- **THEN** the snapshot binds repository, number, base, head, merge_base and a deterministic effective diff digest
- **AND** capture neither promotes the PR nor checks out a fork, installs or runs contributed code, or publishes anything

#### Scenario: Selected discussion and attachments

- **WHEN** the maintainer selects issue or PR review comments containing Markdown links and images
- **THEN** only explicitly selected comment kinds, IDs and content digests enter the discussion evidence along with inert attachment metadata
- **AND** no link or attachment is fetched and missing or foreign IDs hold capture

### Requirement: Complete bounded observations

Intake SHALL hold incomplete pagination, uncertain origin, changed content, comparisons exceeding 300 files and canonical snapshot payloads exceeding 256 KiB before writing affected evidence or briefs.

#### Scenario: Inclusive boundaries

- **WHEN** complete evidence contains exactly 300 independently verified files and 262144 canonical UTF-8 bytes
- **THEN** neither limit alone prevents capture

#### Scenario: Excess or truncation

- **WHEN** a comparison has 301 files, 300 files without proof of completeness, a missing page or a payload of 262145 bytes
- **THEN** the affected capture is held without truncation or partial publication

#### Scenario: Source drift

- **WHEN** the issue body, selected comment digest, PR pins or effective comparison changes between inspection and write or differs from a retained binding
- **THEN** intake preserves prior evidence and holds the changed source for fresh inspection
