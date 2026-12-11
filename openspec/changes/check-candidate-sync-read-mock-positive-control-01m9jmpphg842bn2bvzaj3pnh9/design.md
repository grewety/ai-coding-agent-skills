---
metadata_version: 1
artifact: design
change: check-candidate-sync-read-mock-positive-control-01m9jmpphg842bn2bvzaj3pnh9
---

## Decisions

- Use the fixture marketplace manifest read during candidate version checking
  as the positive control for the checker's named `readFileSync` import.
- Track the fixture path associated with each synchronous descriptor until it
  closes. Attribute `readSync` calls to that path while preserving the original
  filesystem behavior.
- Keep the one-read assertion for each cached script and require zero
  `readFileSync`, `openSync`, and `readSync` calls for those scripts.
- Restore the mocks and resynchronize the named filesystem exports in
  `finally`.
