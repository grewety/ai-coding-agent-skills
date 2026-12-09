---
metadata_version: 1
artifact: design
change: ci-w41-shard-recalibration-and-lineage-fixture-sharding-01m9cwd0qkcawew81qbacvdqxt
---

## Context

Wave 41 PR #428 run `48253465215` reported Windows jobs at 4m17s and 4m01s
alongside jobs at 2m26s and 2m41s. macOS ranged from 3m45s to 1m42s.
Those are hosted job times. The recorded file spans are scheduling inputs.

## Goals / Non-Goals

- Spread the observed long-running suites and preserve deterministic inventory
  coverage and isolated fixture execution.
- Target hosted jobs of approximately 210 seconds on Windows and 195 seconds on
  macOS, subject to comparable candidate measurements.
- Keep fixture assertions and the native job matrix intact.

## Decisions

- Measure both affected suites serially with the Node test reporter. Record
  positive integer milliseconds per fixture and sum them using the runner's
  longest-first assignment to obtain four-worker estimates.
- Use the existing weighted fixture registration for Goal-First lineage and
  cap it at two workers on Linux hosts with up to four available CPUs.
  Supply a private Windows scratch parent for standalone lineage fixtures
  that verify record or review-export custody.
- Recalibrate the job weights from Wave 41 file spans to the nearest 100 ms
  with a 100 ms minimum. Goal-First lineage already used multiple workers on
  the hosted baseline. The longest local Windows worker took 157.220 seconds
  versus the 156.009-second Windows hosted file span. Apply that proportional
  increase to each platform's hosted Goal-First span and round up to 100 ms.
  This uses macOS's observed span as its baseline and avoids transferring
  raw Windows milliseconds across platforms.
- Exercise the modeled load, observed hotspot separations, and fixture
  inventory locally. The two-lane whole-file model excludes runner setup,
  builds, and contention. Hosted acceptance uses the slowest required job per
  platform and the five slowest suites from comparable runs.

## Modeled comparison

Evaluating both layouts with the Wave 41 file spans gives these peak estimates.

| Platform | Wave 41 layout | Candidate layout |
| --- | ---: | ---: |
| Windows | 169.5 s | 157.3 s |
| macOS | 158.3 s | 131.9 s |

## Risks / Trade-offs

- File spans can include gaps between fixture workers and reflect contention
  from the original shard. Candidate measurements are still needed to credit
  the hosted targets.
- Worker calibration uses a single local host. The fixture data guide ordering
  and assignment across platforms.
