---
metadata_version: 1
artifact: design
change: rename-feedback-dir-to-inbox-01maxv4nq4rpztw81w7db0k4r7
---

# Design

## Context

`intake` validates the private root and legacy queue outside its inventory error handler. It indexes all brief lanes and retained identities, then sorts and scans notes with a shared identity map; accepted notes enter the batch index. Its reports hash the filename, not its contents. The CLI and custody ledger are separate interfaces.

## Decisions

Resolve `root = privateRecordsRoot(directory(recordsRoot))`. Probe `inbox` and `feedback` with `lstatSync(candidate, { throwIfNoEntry: false })`. Before scanning either, pass every existing path through `directory(candidate)`, including dangling links, files and junctions; require at least one path. Keep these checks outside the inventory catch so unsafe or absent queue paths throw as today. Preserve the canonical root and parent checks. Scan validated directories in fixed inbox then feedback order, sorting names within each and accumulating candidates and reports with one index. Keep lane priority for existing briefs; newly accepted inbox identities use batch and suppress matching legacy notes. Preserve report shape and `sha256(filename)`, including when names coincide across directories.

Retain current per-note parsing, size and path checks, accepted fields, resolved-note behavior, lane selection, clean-hub revision recheck, and `readOwner` verification. Continue reading `intake/<project>/<change_id>.json` only for retained identity; neither scan nor rename that ledger. Neither directory nor its notes authorize writes or routing.

## Verification and rollout

New `tests/feedback-loop.mjs` cases for inbox-only, legacy-only, both-directory precedence and deduplication, fail-closed missing/file/symlink directories, and custody non-collision MUST extend existing top-level `fixtureTest` cases or nest within them using `await t.test(...)`. Preserve existing top-level fixture titles verbatim and leave `tests/fixture-durations.json` and `tests/fixture-shards.json` unchanged; `scripts/fixture-duration-parity.mjs` must pass.

Use isolated fixtures for primary-only, legacy-only, both and neither, four independent duplicate keys, unique legacy merge, same filename hashing, and each directory as file or symlink while the other is valid. Assert sorted ordering, exact batch duplicate reports and retained custody behavior. Preserve existing hostile note, owner and dirty-hub tests. Exercise the importing preclaim suite and briefs, documentation, packaging and release assertions. Symlink cases use platform-appropriate support without modifying a real installation. Synchronize canonical guidance and version pins; inspect all listed companions for applicability. Preserve README headroom and candidate alerts. Existing legacy notes require no migration. A rollback to old code reads legacy notes only, so operators must retain inbox notes until a compatible reader is restored.
