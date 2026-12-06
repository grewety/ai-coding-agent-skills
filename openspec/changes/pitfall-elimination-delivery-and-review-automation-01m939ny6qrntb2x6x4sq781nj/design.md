---
metadata_version: 1
artifact: design
change: pitfall-elimination-delivery-and-review-automation-01m939ny6qrntb2x6x4sq781nj
---

# Design

## Context

The integrated parent already has offline admission, detached workspace and promoted-spec stamping primitives. Wire those primitives into normal entry points and preserve explicit caller inputs and historical evidence. Use the issue's existing acceptance boundary and the Phase 1 instructions' identity-only metadata contract.

## Goals / Non-Goals

Produce deterministic preflight on Windows, macOS and Linux, fail before paid launch on invalid input, and keep each operation within its existing authority. Preserve receipt replay, exact-head verification, reviewer isolation and external CLI contracts. Exclude Supervisor scope and live qualification changes.

## Decisions

1. In `review-candidate.mjs --prepare`, derive matching admission and cost-control artifacts from the exact host configuration and verified integrated AGENTS policy. Reuse schema checks, private exclusive writes and offline replay. Preserve explicit approved inputs. Use detached verification by default with exact revisions and existing ownership checks, and use `git --no-optional-locks status` for internal read-only status probes. Preparation grants no launch authority.
2. Derive the sandbox boundary while building a new charter. Use the actual offline packet planner, candidate diff and retained round allowance to quantify the minimum cumulative packet demand, including prior reservations and planned re-review headroom. Compare with remaining signed and integrated ceilings before ledger creation or reservation. Report the shortfall without bumping a ceiling or touching prior ledger history. Use structured path classification for tracked synthetic test data with validated Git provenance, and retain host-path rejection for other sources, including operator paths inside test diffs.
3. Use the existing promoted-spec stamping guard in the authorized archive or closeout path, before metadata validation. Identify new current specs from trusted Git lineage, inject only `metadata_version: 1`, `artifact: spec` and the path-derived `capability`, preserve valid existing metadata and fail on conflicting or unsafe inputs. Keep the existing integration spec at or below 45,000 bytes by promoting the focused delta.
4. Validate gate-capture repository inputs before command execution and evidence writes. Preserve explicitly private custody locations and executable arguments under their existing schemas. Reject rooted, drive-relative, UNC and escaping path selectors and provide the repository-relative format. Resolve the explicit Hermes checkout path using native path handling, preserve trust checks, and run baseline and candidate scans under equivalent configuration so `addedFindings: 0` is comparable on all three platforms. Exercise the scanner through the existing `tests/security_scan_test.py` environment and argument paths under `npm run test:security`. On Windows, use a qualified runner whose test account can create a file symlink in the isolated fixture directory, as required by the existing negative control. Treat a runner without that capability as unable to pass the gate. Cover the delivery evidence and baseline result in the scoped gate-capture tests.
5. In setup and the Direct-CLI adapter, make Windows host OAuth work with the Claude `hostAuthClients` entry omitting `authentication`. Preserve the existing private-path checks for explicit native-home configuration. Limit AgY static cross-family invocation to a separately qualified read-only adapter using `--model <m> --mode plan --disable-slash-commands --settings <readonly> "--print=<prompt>"` with literal argv transport, isolated state and no lifecycle or tool capability inferred from static support. Check the fully escaped invocation against the qualified platform command-line bound during offline packet preparation. Restrict command-line prompts to content approved for this transport and omit prompt values from diagnostics. Exercise argv and config behavior offline.
6. Document targeted `node --test tests/<affected>.test.mjs` iterations, bounded output and `apply_patch` micro-diffs in both skills. Run full `npm test` once before candidate freeze after targeted iteration and re-run affected verification following any correction. Synchronize reviewed companion versions, package docs and executable inventories.

## Risks / Trade-offs

- Require `privatePath()`, symlink and junction refusal, and descriptor-based dynamic reads and writes with `O_NOFOLLOW` wherever supported, retaining native Windows custody checks. Never fall back to unverified input or bypass `review-candidate.mjs --check`.
- Confirm shared script parity byte for byte and cap both distributions at 50 files. Add no file to the reviewer package. Check the integration spec byte count before editing and after candidate preparation.
- Run Hermes baseline parity and require zero new scan findings, including Opengrep SAST. Keep dynamic environment lookup and machine-local paths out of shipped code and tracked evidence.
- The Driver owns Git and tasks. Phase 2 execution, candidate review and protected finish follow separately granted limits and stop on changed scope, exhausted budget or unavailable custody evidence.
