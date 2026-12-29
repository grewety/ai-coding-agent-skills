# Supervise a release train

Coordinate independent changes without losing track of who may write each checkout.

Before admitting public requests, [screen incoming issues](#screen-public-issues). For periodic checks, [schedule a read-only heartbeat](../multi-repo/delivery-wiki-and-skills.md#schedule-a-read-only-check).

For scheduled patrol, [set up the Wave-Train runner](wave-train-runner-setup.md) before enrollment.

## Admit a wave

Run wiki `doctor` and `wave-plan --readiness-lint` on the Supervisor host before claiming work. Resolve [OpenSpec installation](../start/environment-preparation.md#check-openspec), skill drift and personal workset conflicts before dispatch.

Start **release-train-supervisor** in a [registered wiki](../multi-repo/delivery-wiki-and-skills.md). Ask **wiki-delivery-sync** for `wave-plan --project PROJECT --json`. Review dependencies, overlap, claim custody and capacity against live evidence. Confirm the selected briefs and individual phase grants. A plan is advisory.

Assign one Driver per isolated linked worktree. Bind the full change ID, branch, expected HEAD, permitted paths, budget, verification and stop conditions. Qualify terminal transport and monitoring separately. A verified Supervisor terminal gives no exclusive implementer authority.

## Monitor and decide

Use reactive Orca or Herdr signals where qualified. Keep a bounded one-shot fallback. On wake read the private `driver-handover.json` first, then reconcile the claimed state with Git, wiki and authorized provider evidence. Check liveness before redispatching an uncertain launch.

Use a Decision Card for a changed goal, authority, risk or spending limit. Show the observed evidence, available choices, recommended action and consequence of waiting. For safe reversible decisions inside an existing grant, record the action, authority and reason. Serialize protected integration per origin when a Refinery is adopted.

## Close and rotate

Run `wave-recap` with retained evidence and ask seven questions even after a manual wave.

1. Which dependency determined the finish time?
2. Which repeated fix or review could an earlier check prevent?
3. Where did context or session rotation waste tokens?
4. Which surprise deserves a regression test?
5. How close did time, spend or package size come to its limit?
6. Which interruptions were avoidable under the held grant?
7. What should move up, combine or drop from the next plan?

A **Wave-Train** requires separate revocable approval with maximum waves, wall hours, expiry and a pause file. Before a successor, run the wiki Friction Miner, retain its recap, recheck grants and dependencies, claim the next briefs and reconcile any uncertain starts. Rotate into a qualified fresh Supervisor session with a verified handover. Stop at expiry, pause or unresolved governance decisions.

## Screen public issues

For a public project, set `repo: owner/repository` in its `PROJECT.md` and pin each maintainer by GitHub login and numeric ID. Use real verified IDs in place of this example.

```yaml
trusted_approvers:
  - example-maintainer:123456
```

1. Preview [issue-intake](../reference/cli.md#intake-and-reports). It excludes pull requests. Check the actual title, body and proposed scope before trusting a request. Incomplete pages or inconsistent snapshots stop intake.
2. After the latest edit, a pinned maintainer applies `wave:approved` or posts a fresh single-line comment such as `/wave-approve track=maintenance priority=7 scope=src/widget.js`. All fields are optional. To bind a revision, add `sha256=` followed by a matching lowercase hash prefix. Edited approvals do not count. Comments require OWNER, MEMBER or COLLABORATOR association. A label event must match the pinned identity and any supplied association. Use `wave:hold` or `/hold reason` to pause. Remove the hold before reconsidering.
3. With vault write authority, stage new briefs. Only live, actionable approvals qualify for Next. Replay and unapproved proposals stay in Later. Require a concrete finding or reviewed scope for scanner reports. Intake grants no dispatch rights.
4. With authorized GitHub reads, recheck before wave selection from the vault using `node scripts/wiki.mjs wave-plan --project sample-widget --online --json`. The check compares `source_issue_sha256` with the live title and body. Stop on a missing or changed pin, request fresh approval for edits and have the authorized writer reconcile the binding. Review closure separately.

## Resolve a pending decision

The asynchronous Decision Gate keeps one pending card per project in private records. Pause Wave-Train claims until an authenticated reply matches the exact card and bindings. A halt keeps the pause in place. Only the operator can cancel with matching bindings. Use the terminal by default. Configure Orca, webhooks or Hermes privately before relying on remote replies.

For [foreign submissions](../multi-repo/zero-footprint-fork-contributions.md) with `merge_authority: external`, start from upstream, publish to origin and watch the upstream PR. Skip Refinery. Verify the exact reviewed head and hand off Now → `briefs/contributed/` before retiring Driver timers. Resume after feedback or failed checks, park unmerged closures and ship after verified integration, receipt and archive.

For an operator-controlled protected merge, the Refinery holds one integration claim per Git origin. Recheck scope overlap, custody, grants, the exact reviewed head and required checks before publication. Keep the claim through verification of CI on the integrated main revision. A stale verdict or failed check stops the queue.
