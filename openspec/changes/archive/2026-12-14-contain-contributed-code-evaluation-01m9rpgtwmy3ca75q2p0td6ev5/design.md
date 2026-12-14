---
metadata_version: 1
artifact: design
change: contain-contributed-code-evaluation-01m9rpgtwmy3ca75q2p0td6ev5
---

## Context

`enforce-reviewed-contribution-admission-01m9rpgtj11p8g6abbawhewzct` limits dispatch to reviewed planning inputs. Its decision never authorizes execution. The snapshot pins a comparison and optional analysis offers suggestions. Neither can prove how a test behaves.

## Goals / Non-Goals

Allow an independent operator-designated evaluator to answer one recorded question after static review falls short. Keep the Supervisor, analyst, wiki and Driver out of the execution path. Preserve the existing admission and exclusive worker contracts. Exclude general hosting, automatic wiki adoption, package installation and publication.

## Decisions

### Separate the evaluator from dispatch

Package `scripts/evaluate-contribution.mjs` with Release Train Supervisor. Invoke it directly from a verified trusted installation outside the contribution, never through admission, prompt transport or `run-implementer.mjs`. Reusing an implementer would couple two bundles and expose workspace permissions. Offer read-only preflight and explicit run modes. Preflight uses trusted probes only and grants nothing. Report bounded reason codes without private paths or source text.

### Verify one operation

Use an operator-signed versioned grant with a unique run ID, expiry, unresolved question, project and repository identity, snapshot digest, full head and merge-base object IDs, exact nonempty argv array, provider and runtime digest, CPU milliseconds, memory bytes, elapsed milliseconds, combined output bytes and cleanup policy digest. Require positive safe integers within trusted host maxima. Verify canonical bytes with an independently pinned operator public key under private host configuration. Reject duplicate or unknown fields, ambiguous paths, links, writable trust anchors, missing proof and substitutions. Never accept candidate configuration, a caller pass flag or an intake decision as authority.

Resolve fresh comparison pins from trusted source evidence. Require already available verified objects and a current trusted comparison observation. Hold on incomplete or stale evidence without fetching. Materialize a sealed read-only source tree from verified blobs in private disposable storage without Git metadata, hooks, filters, submodules or symlinks. Reject unsupported entries and path collisions. Verify tree identity against the granted commit. Never mount a mutable working checkout.

Under an exclusive provider lock, check protected run history and outstanding holds. Verify teardown capability with a clean disposable probe and bind its result to the exact host, provider, policy and planned resources. Recheck proof, expiry, source, argv and controls immediately before launch. Durably reserve the run ID once across providers by exclusive creation in the trusted private ledger. Record pending settlement before starting. Keep consumed IDs even on startup failure. Missing or inconsistent established history blocks execution. Pass argv literally without shell interpolation or appended commands.

### Qualify and constrain both providers

Pin trusted binaries and a minimal offline runtime. Start with empty environment and closed inherited descriptors except controlled I/O. Exclude home directories, credential agents, host sockets, caches and host devices. Give the operation a read-only runtime and source, private minimal devices and process view, and size-limited tmpfs for all writes. Verify effective mounts, identity, network isolation and limits before releasing the operation.

- Linux Bubblewrap requires unprivileged user, mount, PID, IPC, UTS and network namespaces, dropped capabilities, no new privileges and an independent supervisor outside the sandbox.
- A rootless container requires a verified unprivileged engine, pinned local image without pulls, read-only root, no implicit volumes or image entrypoint, and `--cap-drop=ALL --security-opt=no-new-privileges:true --network=none`. Reject privileged engines and remote endpoints.

Require a delegated per-run resource group or verified equivalent covering all descendants before launch. Enforce memory including scratch, disable swap escape, bound process count and CPU rate, monitor cumulative CPU usage and enforce the elapsed deadline from outside. Count stdout and stderr together as raw bytes while streaming. Stop the whole group on exhaustion. A per-process limit or container flag alone cannot establish enforcement. Default to hold on Windows and macOS unless an explicitly qualified provider proves every control. Never fall back to a bare worktree.

### Settle independently of output

On normal exit, failure, timeout, cancellation or partial launch, terminate remaining descendants and verify the group empty, container or namespace gone, mounts detached and scratch and staging removed. Use trusted host observations tied to the run ID. Persist the result atomically with grant and source pins, provider identity, operation digest, usage, exit reason and disposal proof. A crash leaves a pending record. Treat pending, failed or unverifiable cleanup as a durable hold across restarts until independent operator reconciliation. Never recycle the environment or retry automatically.

Keep capped raw logs private and render only escaped inert excerpts on explicit inspection. Discard generated files with scratch by default. Never execute, follow links from, publish or feed evidence into prompts, approval state or tools.

## Verification and distribution

Use deterministic recording adapters in `tests/delivery-operations-supervisor.test.mjs` on all three platforms. Assert exact provider arguments, one launch, concurrent replay refusal, invalid signatures, changed pins and caps, missing controls, Windows and macOS denial, individual limit trips, hostile output, startup failure, crash recovery and failed teardown. Assert zero downstream calls and unchanged intake in `tests/wiki-issue-intake.mjs` via the briefs suite. Keep mocks out of production selection. Gate live kernel fixtures with `{ skip: process.platform !== "linux" ? "Linux kernel-namespace fixture requires Linux" : false }`. Keep portable runs offline and shard inventory unchanged.

Require separate host qualification for each provider using benign fixtures to verify effective controls, resource enforcement and cleanup under interruption. Bind retained proof to host, kernel, runtime and configuration. Drift invalidates qualification. Mock passes never qualify a host.

Synchronize Supervisor 1.23.0 to 1.24.0 and delivery-operations 1.39.0 to 1.40.0 across the proposal scope. Document grant issuance, preflight, explicit run effects, hold recovery and qualification in Supervisor references and operator guides. Check complete package bytes, versions, release notes and documentation. Keep root AGENTS.md below 30720 bytes from 30115, Supervisor SKILL.md below 20400 from 9494 and each affected script below 46000 UTF-8 bytes. Leave OpenSpec Delivery SKILL.md at 30008 and release-train-supervision at 33979 bytes. Leave exclusive-worker-runtime unchanged.

## Risks / Trade-offs

Strict preflight may exclude hosts with restricted namespaces or resource delegation. Report the missing guarantee and continue static review. On regression disable the evaluator, retain private records and reconcile outstanding resources before requalification.
