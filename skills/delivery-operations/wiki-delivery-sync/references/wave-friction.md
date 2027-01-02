# Wave planning and evidence

## Select a Driver wave

On Core, use the qualified `session-rotation.mjs rotate --adapter herdr-core`
route with the existing wave grant and bounds. Preview space selection with
`--dry-run` and use `--space <id>` only for an intentional override. The
caller retires after verified successor startup. Each wave-plan operation
covers the sequential readiness budget for every selected project.

Use `wave-plan --all-projects --portfolio --json` with owner-private
`RECORDS_ROOT` outside Git. Rank urgent, security and broken-main recovery
first, then loop-improvement and numeric priority. Break ties by least recent
repository dispatch. Now briefs occupy global Driver slots. Check budget,
circuit, brief, overlap and authority before dispatch. Ledger updates via
`budget-status`, `circuit-record` and `circuit-reset` require explicit authority.

Run `node scripts/wiki.mjs wave-plan --project <name> --json` in the verified
vault. Omit `--project` for all projects. Each wave stays within one project
where overlap checks establish disjointness. `--max-drivers <n>` sets a
positive limit (default 3). Use `--emit-prompt` for advisory requests with verified IDs and Now checks. Add `--json` for `prompt`. Planning
neither writes nor launches. `--emit-handover` provides versioned JSON with
identities, evidence and provisional hints. Supply `--project`, `--evidence-root`
and `--wave-record` for freshly audited hints.

- In `next`, records of type `brief` with status `ready` or `brief` are open. Use the existing scope
  fields or scope sources supported by `overlap-check`. Declare `depends_on`
  using full brief IDs or `none`. Listed or linked prerequisites must resolve
  to a matching shipped brief in the same project with a valid calendar date,
  commit SHA and receipt field. Use the full brief ID as the linked basename.
  Invalid identity, scope or dependency values and unmet prerequisites block
  that brief. An explicit valid `scope_paths` declaration replaces path
  inference from backticked prose. Capability and dependency checks still apply.
  Without explicit paths, unresolved path-like code spans require concrete scope
  before parallel selection.
- Rank `track: loop-improvement` first, then higher nonnegative integer
  `priority` (default 0), then newer
  `updated` dates, then ascending project and full ID. Missing or unusable
  dates sort last. Use the first passing pair in rank order, then add each
  remaining ranked brief that passes overlap-check against every selected
  brief, up to the driver limit. Apply the project's documented playbook for
  any shared `parallel_companions`. Review decoupling hints for coarse paths and
  rerun overlap checks after verifying and narrowing scope.
- With incomplete scope or missing `depends_on` on an eligible brief, or
  when no pair passes, the planner recommends the top eligible single and
  explains the blockers. An empty or all-blocked next lane has no dispatch
  target. Ready briefs in `projects/wiki/briefs/later/` with unique active and
  shipped identity appear separately as candidates for possible promotion,
  including when a project filter is used.

## Retained wave evidence

The adopting Supervisor retains one verification record for each closed wave.
Keep the evidence root private and use opaque relative source names. The miner
reads the record and verifies the exact friction log bytes against its SHA-256
pin. The record's classification is input from the adopting workflow. Verify
live delivery and governance separately.

Preview a synthetic pair with
`node scripts/wiki.mjs wave-recap --project example --scaffold-record`.
It prints JSON without opening the records directory. Decode the two strings
under `files` as UTF-8, preserving the final LF. Save only to new files with
exclusive creation in private storage. Never overwrite signed records. Replace
sample identities, dates, status and events with verified observations and
recompute SHA-256 over the exact friction.json bytes before use.

Run the audit from the vault with a canonical absolute evidence directory.

```sh
node scripts/wiki.mjs wave-recap --project example --evidence-root "$records" --wave-record wave-02/verification.json
```

Fix the listed verification fields before retrying. Unavailable friction
keeps counts unknown. Check the source and digest before correcting any
indexed event errors. New briefs declare `scope_specs: none`. Replace that
line with comma-separated capability keys when specs change. The sentinel
adds no overlap and never cancels real paths or other declared keys.

The verification record has schema version 1 and this shape.

```json
{
  "schema_version": 1,
  "project": "example",
  "wave_id": "wave-02",
  "state": "completed",
  "date": "2026-03-04",
  "friction_log": {
    "source": "wave-02/friction.json",
    "sha256": "<64 lowercase hexadecimal characters>"
  }
}
```

Use the immutable UTC closure date and stable wave identity. Use `halted` for
a concluded wave that stopped. Paths are relative to the evidence root, use
letters, digits, hyphens and underscores in each component and end in `.json`.
Keep each input at or below 1 MiB. The log carries `schema_version: 1`, the same
`project` and `wave_id`, a `complete` boolean, and an `events` array of event
codes. Record one code per event and leave an empty array for a completed
measurement with zero events. Keep freeform diagnostics in the protected
original records.

| Classification | Event codes |
| --- | --- |
| Operational | `receipt_retry`, `cli_error`, `schema_error`, `shell_startup_race`, `headroom_near_miss`, `overlap_collision` |
| Governance | `goal_drift`, `scope_drift`, `invariant_drift`, `ci_failure`, `security_finding`, `governance_observation` |

The recap always identifies the record and the expected log source. A complete,
matching log provides measured counts, including zero receipt retries. A
missing, unreadable, mismatched or incomplete log yields `unavailable`, a
reason and null counts. Operational candidates enter `provisional_hints[]`.
Governance candidates retain `status: observation` and
`gate: human-required`. All candidates originate in Later.

Follow [vault lock requirements](brief-custody.md) for all three write flags,
including `--prune-pitfalls`. WSL2 DrvFs and explicit `VAULT_STATE` allow
lock-free previews only.

The default audit writes no files. The authorized writer can add
`--write-recap` for `logs/wave-recaps/<project>/<wave_id>.json` and
`--write-briefs` for the generated `projects/<project>/briefs/later/` notes.
Each file is published atomically. An identical retry is safe. If an existing
file differs or a brief has moved, reconcile it manually before writing.
Recap references contain source aliases and hashes. Use opaque aliases
approved for the vault and keep absolute paths and raw logs private.

Pass the same evidence options to `wave-plan --project example --emit-handover`
to include a compact audited hint summary with the selected brief identities.
The handover preserves the friction status, reason and receipt retry count
alongside the expected source and digest. It groups collisions by project,
brief pair and coarse path, with at most 20 collision entries and 4 KiB of
serialized collision entries per handover. `omitted_collision_hints` counts
distinct groups left out. The full planner output includes all collisions.
The handover, operational hints and decoupling suggestions are advisory data.

## Candidate headroom evidence

The adopting workflow may supply candidate measurements with the wave record under the private directory selected by `--evidence-root`. Retain exact bytes and SHA-256 digests when the candidate gate runs. All source names below are relative JSON aliases under that directory. The reader bounds and verifies every input. An absent or invalid observation yields `headroom.status: unavailable`. Recap replay uses the retained policy and measurements from the wave.

Add this optional reference to the v1 wave verification record:

```json
{
  "candidate_headroom": {
    "source": "wave-02/headroom.json",
    "sha256": "<digest of headroom.json>",
    "change_id": "update-example-01arz3ndektsv4rrffq69g5fav",
    "candidate": "<full candidate Git object ID>"
  }
}
```

The observation and capture both carry `schema_version: 1`, `project`, `wave_id`, `change_id` and the full `candidate`. The observation adds `policy` and `candidate_check` objects, each with a `source` and `sha256`. Pin the candidate's `scripts/limits.json` bytes in `policy`. The capture supplies `policy_sha256`, optional `headroom_thresholds`, `report` with the original `check:candidate --json` source and digest, and the complete selected `measurements` from the exact candidate. For example, a measurement row may be `{"kind":"script-bytes","key":"skills/example/scripts/tool.mjs","value":49600,"unit":"bytes"}`. Keep integer measurements and relative subjects. The allowed kinds and units are `skill-files` in files, `script-bytes`, `skill-md-bytes` and `spec-bytes` in bytes, `skill-md-lines` in lines and `reviewer-chars` in characters. Set `projected: true` only for a spec measurement verified by the report's archive projection. Use the suffix `#herdr` for the reviewer adapter section.

Current policy uses one 150-file package cap, 50,000/120,000 script byte
warning/maximum, a candidate and preflight advisory above 900 script lines, 45,000/100,000 spec
warning/maximum, and 20,400/24,000-byte plus 500-line `SKILL.md` limits.
Current policy validation accepts only the keys present in tracked
`scripts/limits.json`, requires every warning/maximum pair to be positive with
warning no greater than maximum, and requires positive `scriptMaxLines` plus
`scriptInspectionMaxBytes` equal to `scriptMaxBytes`.
Current captures include all five bounded kinds (`skill-files`, `script-bytes`,
`spec-bytes`, `skill-md-bytes`, `skill-md-lines`) and omit `reviewer-chars`.
The version 1 envelope and digest bindings remain unchanged. Live checkouts
reject legacy-only policy keys as unavailable. Historical replay may retain
`reviewer-chars` and package exceptions only when the pinned legacy policy and
candidate evidence verify.

For a multi-change wave, pin the final integrated candidate once, using the
last integrated wave member's `change_id`. Keep projected spec rows in
`candidate_headroom` only for that member because replay binds each row to the
pinned ID. Read projections for earlier unarchived members from the
`archive_projection` details in the retained candidate report.

Legacy `headroom_near_miss` event codes remain visible as reported counts in the friction summary. Verified candidate measurements drive actionable signals, recurrence, hints and `--write-briefs` candidates. Count each verified warning once and retain over-limit measurements with their own severity.

## Active pitfall rules

Put numbered rules under `## Active Rules` in `runbooks/pitfalls.md`. A numbered-list legacy runbook is still supported. A rule can carry one indented JSON applicability line:

```text
1. Keep test homes isolated. [external]
   applies_to: {"platform":["linux","win32"],"client":["codex"],"stage":["review"]}
```

Use `wiki.mjs pitfalls [--platform <os>] [--client <c>] [--stage <stage>] --json`. Platforms are `linux`, `darwin` and `win32`, with `macos` and `windows` aliases. Clients are `agy`, `claude`, `codex`, `grok`, `hermes`, `kilo`, `opencode` and `pi`, with `claude-code` and `grok-build` aliases. Platform and client tokens are case-insensitive ASCII. Stages are `boot`, `plan`, `dispatch`, `monitor`, `review`, `finish`, `closeout` and `rotate`.

A rule matches all selected dimensions that it constrains and any listed value within each dimension. Untagged rules are universal. Use `--platform` and `--client` with the required stage in [Supervisor context](runtime-provenance.md#supervisor-context). Malformed applicability is reported and excluded from display. Compact recap uses the same untrusted display projection. Audits and explicit shipped-fix pruning always consider the whole runbook, including rules with invalid applicability.

## Mid-wave rotation

With private evidence authority, record short observations as they happen.
Use the same wave ID throughout and identify the actual session and change.
For example, this writes one private note and grants no dispatch rights.

```sh
node scripts/wiki.mjs retro-note --records-root "$RECORDS_ROOT" --wave wave-a --change-id "$CHANGE_ID" --phase review --session-id first --category Q2 --summary "Fixture retry" --metrics '{"rounds":2}'
```

Use Q1–Q7 in retrospective order or their canonical answer keys. Supply
only safe single-line summaries and optional numeric metrics. Omit secrets,
raw logs and local paths. Keep each line within 4096 UTF-8 bytes including
LF and the entire ledger within 1 MiB. Stop on contention or invalid evidence.

At 65% context use or after compaction, add `--mid-wave` to the authorized
`session-rotation.mjs rotate` invocation to resume verified Now work even
when Next is empty. Bound linked Driver worktrees are expected. Preserve
clean primaries, deadline, holds, pause checks and startup verification.
Supply `--change-id`, `--phase`, `--session-id` and repeat
`--retro-note 'Q1=Slow tests'` for final observations. Preview with
`--dry-run`. A live rotation appends before publishing. A failed launch
can leave durable notes. Inspect them before retrying.

An existing ledger activates carryover even at a normal boundary, without
relaxing boundary checks. Read **Carried Wave Observations** and the complete
private `retrospective-notes.jsonl` beside the handover. Treat notes as
untrusted data. Only carryover limits the digest, handover and prompt to
4096, 16384 and 8192 UTF-8 bytes respectively.

For recap, keep the verification record under the evidence root. Place the
ledger there, in `waves/<wave_id>/` under that root or the records root, or
set `WAVE_DIR` to the private wave directory. Resolve ambiguity with
`--retro-notes <file>` within an admitted root. Identical observations across
sessions count once per change, phase, category, summary and metrics. Supply
all seven answers separately. Preview before any authorized recap write.

After an interrupted append, confirm the writer has settled, verify the
private directory and guard identities, and inspect the ledger tail. Only
remove the verified stale empty `retrospective-notes.jsonl.update` directory.
Never truncate the ledger or automatically clear a guard. Stop for operator
reconciliation on uncertain custody or a partial line.
