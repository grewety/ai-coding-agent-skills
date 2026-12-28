## MODIFIED Requirements

### Requirement: Preview structured feedback for Later

Intake SHALL preview deterministic `brief-new` payloads from pending JSON and Markdown in `inbox/` or legacy `feedback/` under the records root without writing the queue or hub. Use only validated fields and caller-selected routing. Notes cannot change scope, governance, authority or review.

Intake SHALL index Now, Next, Later, recursive `shipped/` history and the batch by short slug, normalized title and optional validated friction ID or SHA-256 hash. Any matching key suppresses creation.

#### Scenario: Generated title matches the note

- **WHEN** a note matches a `briefNew` fixture only by title
- **THEN** remove the exact leading `Change Brief — ` from the brief title before normalization and suppress the duplicate

#### Scenario: An existing title or slug wins

- **WHEN** a note matches a Now, Next or Later brief by slug without its minted suffix or by normalized title, or repeats either key in the pending batch
- **THEN** intake reports the duplicate and emits at most one candidate for each new slug and title

#### Scenario: Shipped fix under a nested path

- **WHEN** a note repeats the short slug of a dated shipped brief or matches a renamed shipped brief by normalized friction ID or hash
- **THEN** intake reports the shipped match and emits no candidate even if the title changed

#### Scenario: Retained identity after shipment

- **WHEN** a brief is created, shipped and renamed and a new note matches a validated `friction_id` or `friction_hash` in brief frontmatter or a retained intake record bound to the project and minted change ID
- **THEN** suppress re-intake even when both title and slug changed
- **AND** since `brief-new` does not persist these keys, rely only on slug and title when neither source supplies a key

#### Scenario: Deferred or contributed work

- **WHEN** any key matches a Parked or Contributed brief
- **THEN** intake flags the match for human review without creating, promoting or reopening a brief

#### Scenario: Clean hub and unique note

- **WHEN** a pending note supplies a valid short slug and single-line title and the project has all required ownership evidence
- **THEN** intake previews the selected project's Later payload and leaves ID minting and every write to separately authorized wiki operations

#### Scenario: Untrusted or incomplete input

- **WHEN** a note attempts to set `scope_paths`, inject options or route outside the queue, or the hub is dirty or its lane inventory cannot be verified
- **THEN** intake emits no candidate from that note or unverifiable hub and reports the reason without echoing unsafe content

## ADDED Requirements

### Requirement: Prioritize private inbox over legacy feedback

Intake SHALL scan private `inbox/` before legacy `feedback/` in filename-sorted order with a shared batch index, validate every existing directory as canonical and unlinked before scanning either, fail closed when either is unsafe or neither exists, and keep `intake/<project>/<change_id>.json` separate.

#### Scenario: Directory precedence and legacy fallback

- **WHEN** only inbox or only legacy feedback exists, or both contain pending notes
- **THEN** scan each existing directory in inbox-first, filename-sorted order, sharing the batch index and using caller-selected routing
- **AND** suppress legacy notes matching an accepted inbox note by slug, normalized title, validated friction ID or SHA-256 hash with `status: duplicate`, `lane: batch` and `reason: already_indexed`, while emitting unique legacy candidates
- **AND** preserve report item fields and `note_sha256` as SHA-256 of the filename

#### Scenario: Unsafe or absent directories

- **WHEN** either directory exists as a link, non-directory or unsafe path, even if the other is valid, or neither exists
- **THEN** validate every existing path as a canonical unlinked directory with safe parents before scanning either and reject intake without candidates

#### Scenario: Separate custody ledger

- **WHEN** retained identity exists under intake for a project and change
- **THEN** continue using it for deduplication without treating that ledger as a note directory
