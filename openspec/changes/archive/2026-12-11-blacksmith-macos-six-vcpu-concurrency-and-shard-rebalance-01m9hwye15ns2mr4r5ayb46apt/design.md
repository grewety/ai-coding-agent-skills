---
metadata_version: 1
artifact: design
change: blacksmith-macos-six-vcpu-concurrency-and-shard-rebalance-01m9hwye15ns2mr4r5ayb46apt
---

## Native fixture scheduling

Apply the six-process default cap only for sharded macOS fixtures and bound it
by available parallelism. Keep fixture isolation and retry native scratch
cleanup up to six times with a 50 ms retry delay.

## Blacksmith macOS placement

Separate the two PR-fix lineage suites, the two Direct-CLI review suites,
Protected Finish from Low-Touch Delivery, and Delivery Operations from its
Supervisor suite. Place these pairs first in weight order, then assign the
remaining files to the lightest eligible shard. This distributes the previous
six-suite cluster without requiring replay calculations during placement.

Use the existing two-lane whole-file model for historical comparisons. The
first four recorded replays stay under 270 seconds of summed spans per shard.
Run `48723594760` spans total 554.475 seconds, which requires at least 277.238
seconds on one shard. The resulting maximum of 277.254 seconds is 16 ms above
that minimum, so the test ceiling is 277.3 seconds for that run.

The model excludes setup, build, and contention. Credit the approximate
130-second job target only with comparable live Blacksmith measurements.
