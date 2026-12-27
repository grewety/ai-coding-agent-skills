## MODIFIED Requirements

### Requirement: Keep release lanes and stable brief identity
One-page briefs SHALL keep lowercase ULIDs on move/propose/issue/ship
#### Scenario: Create and move a brief
- WHEN brief-new gets a slug
- THEN reject now and next
- AND if valid run trusted OpenSpec namer once, exclusively create briefs/{later,parked,contributed}/<change_id>.md with status/stage/null github_issue/prs/next_action/worktree_head/updated
- AND brief-move targets now, next, later, parked or contributed as permitted, keeping ID/lane aligned across moves/retries
#### Scenario: Propose from a brief
- WHEN pre-minted ID approved
- THEN verify filename/header/ULID, reject active/archive/issue clashes, reuse ID with verified issue or pending null
#### Scenario: Parked history
- WHEN lane/status parked
- THEN accept PR/date/commit history without external authority/tracking
- AND active submissions require contributed lane/status, external authority, matching PR, valid date/full SHA
