---
metadata_version: 1
artifact: design
change: openspec-delivery-script-headroom-relief-01m99z1p8r49xkgg4ccpnsxryn
---

## Decisions

- Keep delivery routing in the CLI and move predecessor checks beside delegated worker verification. Pass the evaluator explicitly for replay of the retained request.
- Place protected check and publication decisions beside external trigger and UI evidence decisions. Keep the existing protected-finish export and preserve the decision fields and timing checks.
- Place spec promotion, including guarded identity stamping, beside archive maintenance. Preserve the existing finish-readiness exports.

## Verification

Read back script byte sizes and the package file count. Run the affected delivery and package suites, both OpenSpec validators, the candidate check, and the distribution build. Preserve path, link, ownership, custody, and receipt checks, including the original errors and public result shapes.
