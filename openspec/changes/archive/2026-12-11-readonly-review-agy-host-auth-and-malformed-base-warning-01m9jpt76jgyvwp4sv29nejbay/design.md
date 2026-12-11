---
metadata_version: 1
artifact: design
change: readonly-review-agy-host-auth-and-malformed-base-warning-01m9jpt76jgyvwp4sv29nejbay
---

## Host-authenticated AgY

Use the native host profile with a restricted environment and run a fresh AgY
print session under the existing process supervisor. Reject a dirty checkout
even with `--allow-dirty`. Run with `--mode plan --sandbox
--disable-slash-commands --output-format json` and an ephemeral `--settings`
file. The settings disable non-workspace access, allow read-only inspection,
and deny `command(*)`, `write_file(*)`, and `edit_file(*)`.
Select `USERPROFILE` on Windows and `HOME` on POSIX.
Default this route to `gemini-4-carbon-medium` and honor an explicit model.
Supply the prompt in a scratch file so the print argument stays short. Remove
scratch on setup failure or after the process tree settles, including after a
settled launch that fails. Retain scratch while settlement is unverified.

Require a successful JSON result envelope before applying the existing strict
verdict parser and exact-HEAD validation. Retain the pre- and post-review
workspace checks. The isolated AgY route still uses its existing API-key
authentication and streaming transport.

## Candidate base parity

Compare every non-empty repository base string with the resolved full commit
ID, allowing hexadecimal case differences. Report the supplied value and the
expected commit when parity fails. Reports that omit a base retain their
existing handling.
