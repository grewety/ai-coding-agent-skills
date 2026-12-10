---
metadata_version: 1
artifact: design
change: terminal-adapter-descendant-quiescence-audit-and-win-portability-01m9fypbcr6chghfb5aperesm4
---

## Audit baseline

The issue #355 audit started at `7c8270b12574d72a186b1dcb48cfaa61eed1dfdb`.
The audited modules are in the Autonomous Implementation Review package's
`scripts/` directory. Line references below refer to that revision unless
identified as candidate lines.

### Terminal adapter

| Lines in `terminal-adapters.mjs` | Control flow and result |
| --- | --- |
| 562–584 | Fixes stream caps, checks Hermes in-tree executable and transport pins, and verifies optional role qualification before entering the private capture boundary. A failed prerequisite rejects before dispatch. |
| 586–618 | Prepares qualified non-argv transport, checks prompt and argv constraints, and creates the sealed attempt request. It stages the prompt separately and checks the capture binding before launch. The Codex argument adjustment keeps capture in the supervisor's bounded stdout. |
| 619–627 | Awaits the supervisor. Rejection propagates. A returned result must contain Boolean `true` for `quiescent`, a recognized outcome, and an exit code or signal. Group emptiness alone has no authority. |
| 628–635 | Validates byte buffers and bounded lengths before writing stream and exit captures. A successful native exit requires outcome `exit`, code zero, and no signal. |
| 637–677 | Parses implementation output or an explicit reviewer verdict. Settled timeouts, quota breaches, surviving descendants, nonzero exits, invalid output, and unresolved interaction yield failed or blocked diagnostics. Only valid output from a successful native exit can complete. |
| 678–731 | Builds completion evidence, verifies any human interaction, and records the supervisor outcome and quiescence in the terminal lifecycle event. Diagnostic evidence carries an unavailable review verdict. |
| 732–735 | Rechecks capture binding, awaits publisher success, and then reads the sealed handoff. Failure anywhere before publication delays or prevents the result. A failed readback prevents admission even if the sealed result was published. |

### Node supervision, capture, and handoff

| Lines in `worker-handoff.mjs` | Control flow and result |
| --- | --- |
| 389–398 | Rejects every non-Linux platform and invalid timing, quota, or input bounds before starting the Python supervisor. The terminal entrypoint rejects unsupported platforms even earlier at its capture boundary. |
| 399–415 | Starts the pinned Python interpreter with a minimal environment, sends the bounded request over stdin, and caps the supervisor output. Process errors, rejected or malformed JSON, and a helper error record cannot produce a usable settlement. The adapter checks positive quiescence after the wrapper resolves. |
| 418–469 | Uses no-follow directory opens and verifies original descriptor identity before writing transport captures. |
| 471–518 | Requires Linux directory flags and procfs, refuses overlap with protected roots, and binds capture reads and writes to the original opened directory. Capture files are exclusive, synced, and closed. Both directory handles close when dispatch, capture, publication, or readback fails. |
| 329–372 | Validates the request and all artifact descriptors, rejects collisions, and seals and verifies captures before atomically linking the closed result. A partial write cannot become an admitted handoff. |
| 374–383 | Revalidates the protected request, canonical result, lifecycle, evidence, and hashes. Execution completion derives from result status. Delivery acceptance remains false. |

### Linux process settlement

| Lines in `bounded-worker.py` | Control flow and result |
| --- | --- |
| 13–25 | Reaps waitable children and tracks the original leader's exit independently. Only `waitpid` reporting no children establishes quiescence. |
| 28–45 | Discovers the supervisor's own children through procfs, verifies ownership with `waitid` on a pinned pidfd, and signals through the pidfd. The subreaper adopts children across process groups, so settlement also covers detached descendants. |
| 48–70 | Sets Linux subreaper status, probes pidfd and procfs support, checks the deadline, then launches the worker with supervised pipes. Preflight failure prevents launch. |
| 71–118 | Sets up stream capture and control delivery. Polling prioritizes observed control failures and timeout, then classifies leader exit with live descendants. The terminal adapter uses zero post-leader grace. A settled leader may still have pending pipe data. |
| 119–145 | Repeatedly kills and reaps owned children within the cleanup window and bounds stdin writes. An expired cleanup window with remaining children returns unverified quiescence. |
| 146–175 | Bounds stream reads, sets quota outcomes when a cap is exceeded, and drains ready data following verified quiescence. The response carries outcome, quiescence, leader status, and bounded streams independently. |
| 178–182 | Converts recognized helper exceptions to an error response. Other uncaught exceptions cause supervisor failure at the Node boundary. |

## Finding and repair

The baseline normal timeout, surviving-descendant, and quota branches already
had bounded cleanup. An unexpected exception after `Popen`, for example
during pipe registration or selection, could unwind past that loop with a
live worker. Node rejected the attempt, but rejection alone did not attempt
to stop the original tree.

Candidate `bounded-worker.py` lines 49–60 add an exceptional-exit guard,
installed around the worker pipes at line 86. It reuses the same child reaping
and ownership-bound signaling under a two-second cleanup deadline, then
re-raises the exception. Consequently, even successful cleanup after an
exception produces no publishable result. Cleanup failure, an expired
cleanup window, and externally lost supervision can leave settlement
unverified. Those outcomes still block handoff. The normal settlement
path and both non-Linux refusals keep their existing behavior.

## Regression evidence

- `tests/terminal-adapters.test.mjs` exercises Darwin and Windows refusal
  through the production entrypoint and checks for zero launches, capture
  opens, or publication links. The bounded-worker suite separately checks the
  earlier refusal at the supervisor wrapper's own entrypoint.
- The portable adapter test checks publication and admission ordering with
  a stubbed supervisor. Missing, false, and non-Boolean quiescence block both
  operations for exit, timeout, descendant, and quota reports. A supervisor
  rejection also blocks both. Verified abnormal outcomes publish and admit
  only failed diagnostics, after the settlement response.
- A Linux test injects a capture exception after a synthetic launch and
  checks the reaping sequence, cleanup signal call, and propagated error.
  A separate Linux test uses a detached, time-limited child and checks the
  real subreaper produces a settled failed handoff. The bounded-worker suite
  also exercises native timeout and both stream quota paths.
- The focused run passed on native Windows with 29 passed and six explicit
  Linux-only skips. The same three suites under WSL Ubuntu passed all 51
  tests, with zero skips.
