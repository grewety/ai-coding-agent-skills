# Private Driver handover

The Driver owns `driver-handover.json`. The Supervisor owns
`supervisor-decision.json` after operator readback. Keep both in the
pre-existing private `$RECORDS_ROOT/<change_id>/` directory outside Git.
Publish via a sibling temporary file and atomic rename. The records describe
observations and claimed decisions. The adopting workflow verifies authority
and reconciles live Git and GitHub before governance actions.

## Driver checkpoint

Call the packaged `scripts/handover-write.mjs` with Node 22 or newer and
an absolute records root. The following command writes only the exact
change's handover from a locally prepared, bounded JSON record.

```sh
node "$handover_cli" --records-dir "$records_root" --change-id "$change_id" --json "$checkpoint_json"
```

| Field | Schema version 1 |
| --- | --- |
| `schema_version`, `change_id` | `1` and the exact pre-minted change identity. |
| `state` | `working`, `blocked`, `ready` or `completed`. A Supervisor may recognize legacy `done` as a terminal observation. |
| `stage`, `head` | Phase identifier and observed 40-character Git SHA or null. |
| `packets` | Nonnegative integer `completed` and `total`, with completed at most total. |
| `gates` | Named states `pass`, `fail`, `pending`, `blocked` or `skipped`. |
| `pr` | Null or an observed PR object with `number`, HTTPS PR `url`, optional `head` and optional `state`. |
| `blocker`, `next_action`, `updated_at` | Nullable blocker, next safe action and UTC timestamp. Completion clears the blocker. |
| `planCommit`, `planDigest` | Exact pair for frozen-plan readback. Required at `freeze-ready`, where the commit equals `head`. |

`shipped` requires a completed checkpoint with verified head and passing
`pages_parity` and `local_sync` gates. A failed validation preserves the
published file. At a local `finish-ready` stop, report the exact reviewed
candidate and keep the separate finish grant pending.

Under an explicitly selected Herdr route, optional `--report-herdr` checks
`HERDR_ENV=1` and the expected pane ID format before inspecting
`herdr agent get`. A confirmed plain-terminal pane may report agent state
with source `openspec-delivery`. With a native host integration, only
display metadata is reported. Uncertain ownership leaves Herdr untouched.
Reporting occurs after publication and an unavailable report leaves the
file available for fallback monitoring.

On native Windows, pass `--report-herdr --herdr-adapter core` with the
qualified `--herdr-core-version` and the `--herdr-core-id`,
`--herdr-terminal`, `--herdr-cwd`, `--herdr-created-ms` and
`--herdr-pid` and `--herdr-directory-id` retained at verified launch or
attachment. Supply the directory's device and file ID as `dev:ino`.
A matching Core readback on the qualified client and server release,
0.1.23, returns
`herdr: "observed"`; it leaves terminal state untouched. Explicit
`--herdr-adapter standalone` uses the independently verified standalone
environment and returns unavailable for Driver corroboration on Windows
while the standalone API cannot prove the retained worktree and terminal
binding. The checkpoint remains available after an unavailable report.

## Supervisor decision

After confirming operator authority, the Supervisor publishes version `1`,
the exact `change_id`, a unique `decision_id`, an allowed `action` and UTC
`issued_at`. Allow `approve`, `approve-and-run`, `finish`, `retry`,
`disposition` and `stop`. Include `planCommit` and `planDigest` for plan
approval or the exact `candidate` for finish. Optional `stage`,
`summary` and typed `grants` provide observed context. The grant fields
are `max_packets`, `budget_usd`, `change_cap_usd` and the paired
`reviewer_host_config` and `reviewer_configuration_sha256`.

The Driver selects the expected identity from its current records. This
example performs a read for an already identified freeze-ready plan.

```sh
node "$handover_cli" --records-dir "$records_root" --change-id "$change_id" --read-decision --stage freeze-ready --plan-commit "$plan_commit" --plan-digest "$plan_digest"
```

Supply `--candidate` for candidate-bound decisions and set
`--max-age-seconds` to the current check window (default 360 seconds). A
missing, invalid, stale or mismatched decision returns a status and advice
to hold the checkpoint. A current decision returns validated JSON data.
Keep text literal and verify the exact approval and separate local or finish
grant through the adopting workflow before acting.

Send a one-line relay via the qualified adapter, under 900 characters, or
at most 650 characters when it includes Codex Auto-review grants. For
example, ask the bound Driver to read the recorded Supervisor decision and
reconcile the current checkpoint. Verify delivery through the native
session. Reconcile uncertain submissions before attempting another send.
