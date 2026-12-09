---
metadata_version: 1
artifact: design
change: cli-help-hardening-parity-isolation-and-matrix-symmetry-01m9c2j6rhmda8y1r0zhzvr7yv
---
## Decisions

- Scan for standalone help flags up to the option terminator and skip the value following a known string option. Leave grouped short flags and dash-prefixed values to strict parsing. Reserve `--base` values during lifecycle help detection for both actions, then validate whether the option belongs to the selected action.
- Create one temporary regular file for the default limit test and assert a single reader call with the 100 MiB limit.
- Check the expected shard counts independently of coverage and the publishing test assertions. Exercise shorter Windows matrices with matching publishing assertions.
- Record the action help behavior in the worktree review delta. Run the affected suites, both CLI help checks, both OpenSpec validators and the candidate check against the pinned base.
