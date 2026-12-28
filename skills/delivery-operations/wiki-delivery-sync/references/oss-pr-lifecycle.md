# OSS readiness and stale pull requests

These optional checks are read-only. Import the evaluators from
`scripts/wiki-contribution-intake.mjs`. Build snapshots in trusted code from
authenticated provider responses for one issue or PR. Verify repository,
identity, pagination, immutable event IDs and server order before setting
`complete: true`. Keep policy, clock, review state and external classification
under maintainer control. Never accept these from PR text, fork files or
contributor artifacts. Treat all bodies as inert data.

## Readiness and re-review

Pass a trusted second argument such as this to the two evaluators.

```json
{
  "trustedApprovers": ["maintainer:17"],
  "trustedTriggerActors": ["maintainer:17", "github-actions[bot]:41898282"],
  "trustedLifecycleActors": ["github-actions[bot]:41898282"],
  "reReviewCap": 3,
  "readinessLabels": {
    "specOnly": "ready-to-spec",
    "implement": "ready-to-implement",
    "needsMocks": "needs-mocks",
    "reservedInternal": "reserved-internal"
  }
}
```

Human label pins use the existing `trusted_approvers` parser. Trigger pins
default to `trustedApprovers`. Trigger and lifecycle maps accept a nonempty
array or comma-separated string of unquoted `login:ID` entries without spaces.
Use 1–39 ASCII letters or digits with optional single internal hyphens and
an optional exact `[bot]` suffix. Each positive safe decimal ID and
case-insensitive login must be unique. Both must match the event actor.

- `evaluateReadiness({ complete, labels, events }, config)` consumes current
  label names and ordered `{ id, type, label, actor }` events. Use `labeled`
  and `unlabeled`. Overrides replace individual defaults above. Names must be
  distinct and nonempty after trimming and lowercasing. Verify the last active
  application for each policy label. Missing or inconsistent evidence holds.
  Reserved internal takes precedence over needs mocks, then untrusted labels
  hold, then conflicts hold.
  Spec readiness permits shaping only. Implementation readiness returns
  `check_admission`. For implementation call
  `checkReadinessAdmission(root, project, brief, options, { issue, config, complete, labels, events })`
  with the exact `github_issue` and the project's trusted pins. Require a null
  result. The existing live source, `source_issue_sha256`, approver and retained
  evidence checks still apply. Omitting the fifth argument preserves original admission.
- `evaluateReReview({ pr, external, complete, events }, config)` takes the
  verified automated trigger stream with `{ id, pr, command, actor }` for
  `/agent-review`. Count distinct IDs once. Inspect `ignoredUntrustedCount`
  and `ignored` for untrusted actors. Escalate malformed or incomplete histories,
  conflicting duplicates and counts at or above the positive integer cap
  (default three). Below the cap check separate review authority.

## Stateless lifecycle

Run `node scripts/wiki-oss-pr-lifecycle.mjs --input snapshot.json --mode dry-run --json`
from the package or omit `--input` for stdin. This synthetic snapshot plans a reminder.

```json
{
  "pr": "example/demo#4", "external": true, "complete": true,
  "author": {"login": "writer", "id": 12},
  "reviewState": "CHANGES_REQUESTED", "now": "2026-01-08T00:00:00Z",
  "config": {"trustedLifecycleActors": ["github-actions[bot]:41898282"]},
  "events": [
    {"id": 1, "pr": "example/demo#4", "type": "push", "actor": {"login": "writer", "id": 12}, "pushedAt": "2026-01-01T00:00:00Z"},
    {"id": 2, "pr": "example/demo#4", "type": "review", "actor": {"login": "maintainer", "id": 17}, "state": "CHANGES_REQUESTED", "createdAt": "2026-01-01T00:00:00Z"}
  ]
}
```

Use UTC server times with seconds or milliseconds. Include author activity
and the entire active episode. Normalize effective aggregate review transitions
to `CHANGES_REQUESTED`, `COMMENTED` or `CLEARED` (all requests resolved).
Repeat requests preserve the episode start. Only external PRs with active
requests qualify. Count from the later of episode start and the last author push, comment, or
`COMMENTED` review (at server `createdAt`); author `CHANGES_REQUESTED` or
`CLEARED` reviews fail closed as `invalid_history`. Git dates never count.
Comments use `type: "comment"`, `body` and `createdAt`. Other actors cannot
reset activity.

Use exact comment markers from pinned non-author accounts strictly after the
anchor. After seven days plan `<!-- delivery-wiki:stale-pr:day-7 -->` once.
After ten days prioritize `<!-- delivery-wiki:stale-pr:day-10 -->` if missing.
Only explicit `full` can plan `day-14-close`, after both 14 days of inactivity
and four days since the latest authenticated final warning. Each day is 24 hours.
Default `dry-run` and `reminder-only` never plan closure. No mode writes.

## Synthetic GitHub Actions template

For a trusted default-branch checkout containing the package, save the second
JSON example as `fixtures/stale.json`. Run only on a trusted ref. This template
uses no PR checkout, secrets or write permissions. A live adapter needs separate
authorization and must recheck the full current state immediately before any mutation.

```yaml
name: Preview stale PR policy
on: workflow_dispatch
permissions:
  contents: read
jobs:
  preview:
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@d23441a48e516b6c34aea4fa41551a30e30af803
        with:
          persist-credentials: false
      - uses: actions/setup-node@a0853c24544627f65ddf259abe73b1d18a591444
        with:
          node-version: '22.20.0'
          package-manager-cache: false
      - run: node skills/delivery-operations/wiki-delivery-sync/scripts/wiki-oss-pr-lifecycle.mjs --input fixtures/stale.json --mode dry-run --json
```
