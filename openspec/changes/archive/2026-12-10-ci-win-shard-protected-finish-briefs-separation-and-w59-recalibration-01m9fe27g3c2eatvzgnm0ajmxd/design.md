---
metadata_version: 1
artifact: design
change: ci-win-shard-protected-finish-briefs-separation-and-w59-recalibration-01m9fe27g3c2eatvzgnm0ajmxd
---

## Hosted baseline

The Supervisor's offline timing capture contains positive integer file spans for all 75 suites on each platform in each run. These job wall-clock ranges include setup, build, and contention.

| Wave and pull request | Hosted run | Windows job range | macOS job range |
| --- | --- | ---: | ---: |
| 57, #492 | `48479797995` | 166–272 s | 86–240 s |
| 58, #497 | `48490642657` | 158–326 s | 180–282 s |
| 59, #502 | `48494840076` | 139–316 s | 127–261 s |

Between Wave 58 and Wave 59, Windows shard 5/8 fell from 326 to 172 seconds. Wave 59 shard 7/8 took 316 seconds, with file spans of 158.948 seconds for Protected Finish and 116.573 seconds for Delivery Operations Briefs. The Windows hotspot group explicitly separates the two suites.

## Calibration and modeled loads

Apply the existing linear recency rule to the latest three runs on both platforms. Assign relative weights 1, 2, and 3 in chronological order so the latest run contributes half the estimate and earlier runs still contribute to smoothing. Round up to the next 100 milliseconds with `Math.ceil((w57 + 2 * w58 + 3 * w59) / 600) * 100`. The same rule covers every file.

| Layout | Summed work per shard | Highest/lowest total | Slowest modeled lane | Headroom |
| --- | ---: | ---: | ---: | ---: |
| Windows 8 | 274.3–274.5 s | 1.00073 | 166.5 s | 26.0% under 225 s |
| macOS 4 | 266.5 s | 1.00000 | 133.9 s | 16.3% under 160 s |
| Historical macOS 2 | 533.0 s | 1.00000 | 266.5 s | 15.4% under 315 s |

The Windows partition places Protected Finish on shard 4/8 and Delivery Operations Briefs on shard 7/8. All three layouts include each suite exactly once.

## Replay of hosted file spans

On each fixed candidate layout, assign the recorded file spans for a run to two modeled lanes, longest file first. The table shows the highest lane load and highest sum of per-file spans on any shard, in seconds.

| Hosted run | Windows 8 lane / sum | macOS 4 lane / sum | Historical macOS 2 lane / sum |
| --- | ---: | ---: | ---: |
| `48479797995` | 184.466 / 334.824 | 133.219 / 266.394 | 249.192 / 498.317 |
| `48490642657` | 190.908 / 317.599 | 150.887 / 301.771 | 297.046 / 594.026 |
| `48494840076` | 167.580 / 316.325 | 141.080 / 273.648 | 275.595 / 551.172 |

The current-layout replay assertions use rounded ceilings with about 9–16 seconds of margin. Crediting a hosted performance target requires comparable hosted job measurements for the candidate.
