---
metadata_version: 1
artifact: design
change: check-candidate-skill-contract-phrases-and-script-caps-01m9k87tdg7a2mmqy01n9bevjm
---

## Static contracts

Add the three existing test patterns to the reviewer `SKILL.md` requirements.
Remove each phrase independently in a fixture and check the reported violation.

## Script byte ceilings

Use the existing byte-cap reporting for direct `.mjs` files in the three
canonical scripts directories. Delivery scripts may use up to 42,000 bytes
and reviewer scripts up to 41,500 bytes. Wiki sync allows 37,500 bytes for
`wiki.mjs` and 38,500 bytes for each other script. A file at its ceiling passes
without a warning. A file one byte over fails with its path and byte counts.
