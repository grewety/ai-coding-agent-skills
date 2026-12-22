## MODIFIED Requirements

### Requirement: Keep release lanes and stable brief identity
1-page briefs SHALL keep lowercase ULID names on move/propose/issue/ship
#### Scenario: Create and move a brief
- WHEN readable slug
- THEN trusted OpenSpec namer once, exclusive `briefs/{now,next,later,parked}/<change_id>.md`, align ID/lane on moves/retries, status/stage/null github_issue/prs/next_action/worktree_head/updated
#### Scenario: Propose from a brief
- WHEN pre-minted ID approved
- THEN check filename/header/ULID, bar active/archive/issue clashes, reuse exact ID, bind verified issue or pending null

### Requirement: Distil verified closeout
Wiki SHALL keep IDs, verify integration/receipt/archive, promote only lasting decisions to decisions/. OpenSpec owns tasks/specs/proof
#### Scenario: Verified release
- WHEN immutable ID/commit/receipt
- THEN stamp shipped/date/commit/receipt SHA-256, move to `briefs/shipped/YYYY-MM/<change_id>.md`, refresh dashboards
#### Scenario: Repeated or interrupted closeout
- WHEN resumed
- THEN verify placement/header, dedupe briefs/ships/logs
#### Scenario: Stale or conflicting closeout evidence
- WHEN missing/changed receipt or integration, or archive clash
- THEN flag before claiming success, keep active brief/history

### Requirement: Document vault tooling and hygiene
Guide SHALL cover CLI/read-only checks/ID-safe writes/static dashboards/hygiene, progress only in OpenSpec tasks
#### Scenario: Operate the vault from a terminal
- WHEN brief-new/move/ship or log-new
- THEN list grants/ID/proof, read-only view/recap/reconcile/doctor, reconcile pre-governance
#### Scenario: Verify tracked hygiene
- WHEN template/pre-ship
- THEN check filename/header/uniqueness/placement/ship proof/links/Dataview shape/tracked hygiene

### Requirement: Report unsafe vault entries without losing findings
Wiki SHALL check project keys and round-trip scalars
#### Scenario: Invalid project directory name
- WHEN bad key incl. POSIX backslash
- THEN reject, no nesting
#### Scenario: Tracked symlink
- WHEN indexed link
- THEN flag unsafe path, continue
#### Scenario: Markdown frontmatter
- WHEN log/claim/brief/Later text has YAML indicators, `: `, ` #`, quotes or backslashes
- THEN quote losslessly. wiki-check rejects malformed/duplicate/unclosed/comment-truncated headers in all vault Markdown
