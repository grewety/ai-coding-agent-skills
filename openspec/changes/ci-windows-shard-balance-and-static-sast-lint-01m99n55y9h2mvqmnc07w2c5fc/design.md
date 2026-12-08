---
metadata_version: 1
artifact: design
change: ci-windows-shard-balance-and-static-sast-lint-01m99n55y9h2mvqmnc07w2c5fc
---

## Decisions

Use Windows job timings from Wave 16 to correct the Windows-only file weights. In particular, account for the fast low-touch review job and the heavy incremental review suite. Keep whole-file assignment deterministic and leave the fixture scheduler's estimates and concurrency in place. The six-minute target is an estimate until comparable hosted runs confirm it.

The previous Windows assignment estimated about 407 seconds per shard. Its first shard assigned nearly all of that weight to low-touch review, while its fourth shard assigned only 103 seconds to incremental review. Native Windows runs of those two individual suites took about 17 and 173 seconds, respectively, in the local fixture runner. The new weights use the hosted job ranges to adjust each old group's file costs and use the local measurements to apportion the two outliers. The resulting estimated loads are about 348 seconds with 16–19 files per shard.

The candidate gate checks only top-level scripts changed in the committed candidate, index or working tree, including untracked scripts. Inspect source without importing it. Use filesystem bindings to identify direct calls and provide file and line diagnostics. Build and preflight entry points have an explicit exemption list.

The Claude runner uses the existing OAuth substitution hook after resolving the token from the environment or the selected host configuration. The credential read is bounded and rejects linked paths. Use a generic resolution error to keep credential data out of diagnostics.

Resolve the integration target and check that it contains the topic branch before unlinking the dependency junction or removing the checkout. Preserve the explicit force option and all dependency link and package integrity checks.

## Verification

Run the affected Node suites, strict OpenSpec validation, issue metadata validation, the candidate gate and the distribution build. Record the clean local commit in the Driver handover.
