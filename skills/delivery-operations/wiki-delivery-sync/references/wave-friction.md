# Retained wave evidence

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
