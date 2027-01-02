# Direct-CLI independent review

The optional [read-only worktree runner](../skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md#read-only-worktree-review)
uses a native Codex sandbox on Linux or the previously provisioned elevated
Windows backend, an isolated reviewer profile,
and stdin or a private prompt file. It can select Claude Code, Codex, Grok,
AgY, OpenCode or Kilo for a separately authorized cross-family review of a
clean exact candidate.

For `scripts/run-readonly-review.mjs --client agy --host-auth`, native login inherits global PreToolUse hooks. Preparation checks HOME and the Windows profile without running hooks. A prompt or unverifiable hook stops the review before launch. Inspect the reported codes privately using [AgY readiness](../skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md#agy-readiness). Sandboxed plan mode uses scratch settings that allow only `read_file(*)`, ask for nothing and deny `command(*)`, `write_file(*)`, `read_url(*)` and `mcp(*)`.

For a sandbox or reviewer installed under `~/.codex/packages/`, the runner grants
read access only to each resolved executable, including through a PATH symlink.
The sandbox may list only `packages` in the resulting `.codex` directory.
The probe checks that credentials, configuration, sessions and unmounted package
siblings stay inaccessible even when listing the directory fails.

The packaged [CLI efficiency playbooks](../skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md) cover bound phase briefs, targeted verification, and qualified client controls.

## Repository worktree review

The Supervisor owns `scripts/run-readonly-review.mjs --host-auth` for separately authorized read-only Claude host OAuth review. `review-candidate.mjs` with `budget.mode: "tokens"` still requires exact `tokenQualification` runtime digest checks.

A newer `claude` binary such as 2.1.346 may lack a matching token pin. The Supervisor can use the repository runner for an independently authorized worktree review of the clean exact HEAD with a qualified host client. OAuth authenticates that session only. Block token-mode launch on missing or mismatched pins. Never substitute the worktree verdict for required contained review evidence.

Run the [repository runner](../scripts/run-readonly-review.mjs) from this repository to preview a review of a clean worktree.

```text
node scripts/run-readonly-review.mjs --repo . --base main --dry-run
```

The first-round pre-digest uses committed files for the exact base and HEAD. It includes the changed paths and diff statistics, skill file, character and physical line counts, script and spec sizes, and version pins. Compare each `skillMdLines` with `skillMdMaxLines`. In `agentsChains`, `chainBytes` includes the file and every ancestor AGENTS.md. Check it against `agentsChainWarnBytes` and `agentsChainMaxBytes`. Check `instructionSymlinks` for tracked mode `120000` instruction symlinks (which are excluded from `agentsChains` byte totals). Inspect sibling entries for oversized files or duplicate instructions. The thresholds come from [repository limits](../scripts/limits.json). Supply `--brief` for context, `--check-candidate` for existing gate JSON, and `--prompt-out` to save the generated prompt.

On a follow-up, pass `--prior-review` with the earlier verdict JSON and `--prior-head` with its full SHA. The runner checks that SHA against the earlier verdict and current review range, then asks the reviewer to check the prior findings and the incremental diff for regressions.

An authorized live run uses the packaged filesystem sandbox and process supervision on Windows (`win32`) and Linux (`linux`). Dry runs use local Git and work across platforms, including macOS. Claude Code and `claude-opus-5-5` are the defaults. Supply `--client` and `--model` to select an independently qualified Claude Code, Codex or AgY reviewer. The packaged Claude Bash allowlist covers Git, Node and the repository metadata validator.

Use `--timeout-ms` to set the live reviewer timeout in milliseconds. It defaults to 600000 and accepts positive integers up to 1800000. Supply `--executable` to select a trusted native reviewer executable by path. On Windows, supply a native `.exe`.

The shared native supervisor applies Windows extended-length paths at 240
characters for both standard and extended deadlines. Programmatic cancellation
uses the native control pipe so the helper can settle the review process tree.

The runner checks the worktree before and after launch and accepts only a strict JSON verdict whose `target` equals HEAD. Use `--head` to require a specific full SHA. `--out` saves the JSON result to a new file outside source worktrees and shared Git metadata. The same location rule applies to `--prompt-out`. With `--allow-dirty`, compatible transports inspect the pinned Git objects. Direct Windows Claude OAuth requires a clean checkout because its read-only tools inspect worktree files.

## Advisory dispatch

Use the reviewer package's `scripts/review-dispatch.mjs` for standalone advice. Each invocation sends the supplied content to the selected providers and writes one external JSON file. Obtain inference and data-sharing authority for all attempts first. Examples use synthetic paths and grant no authority.

```sh
node scripts/review-dispatch.mjs --mode brief-dual --brief brief.md --reviewer claude:claude-opus-5-5:high --reviewer agy:gemini-4-neon:high --out "$PRIVATE/brief.json"
node scripts/review-dispatch.mjs --mode delta --repo "$REPO" --base "$BASE_SHA" --head "$HEAD_SHA" --prior-findings "$PRIOR" --reviewer codex:gpt-5.4:high --out "$PRIVATE/delta.json"
```

Select `brief-dual`, `stage1`, `stage2`, `delta` or `second-opinion`. Supply a brief or two full commit IDs in a checkout. Optional prior findings travel as untrusted text. The 4 MiB prompt includes framing. Results bind the exact range and diff hash or both raw and wiki review hashes, plus the prior findings hash when present.

Use a trusted environment with Python 3 and separately qualified native executables. Set `REVIEW_DISPATCH_QUALIFICATIONS` to a JSON object keyed by each exact `client:model:effort`, including fallback. Each value contains an `executable` object with canonical absolute `path` and lowercase `sha256`. For AgY supply the observed `commandDenial` with `reference`, `settingsSha256`, `outcome` of `denied` and `commandStarted` false from the matching static settings probe. Retain the trusted record outside reviewed inputs. The CLI checks pins and observations. It cannot authenticate who provided them. Supply the corresponding environment credentials separately (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`). No ambient home profiles are mounted.

Repeat `--reviewer` for sequential reviews or add `--parallel`. Brief dual and second opinion require two distinct model families even after substitution. One explicit `--fallback client:model:effort` can replace a settled rate limit, overload or unavailable model with unambiguous provider evidence. Denials, forbidden tools, inconsistent streams, authentication failures and source mutations abort publication. Use a new filename in a trusted directory outside checkouts and Git metadata with hard-link support.

Inspect `verdict` and ordered `reviews` even on exit zero. A veto or critical, high, medium or blocking finding yields `REQUEST_CHANGES`. Low and info findings remain visible. Exit failure means the review is unusable. Every mode returns `advisory: true` and `sealed_candidate_eligible: false`. Stage 2 advice cannot replace sealed candidate review.

## Packaged Direct-CLI review

Install core skill 0.44.4 from the optional `autonomous-orchestration` 1.34.4 bundle. The [exclusive worker runtime](worker-runtime.md) keeps its own native qualification.

A [fourth charter correction](../skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md#one-authorized-successor)
uses the same qualified reviewer in a fresh session. Retain the private
expectation separately. Schema 2 exports the correction and binds its digest in
the receipt. Historical verification cannot approve the changed plan.

Windows native help probes recheck incomplete Job membership snapshots within
the existing deadline. Help requires a zero exit and confirmed settlement.
For `supervisor-failed`, inspect the cause, helper status, signal, stderr byte
count and any native error number. Raw helper output stays private.

If a native version, help or parser probe fails its settlement check, the error
reports the supervisor outcome, quiescence, exit code and any signal. Captured
stdout and stderr stay out of the error.

Versioned admission binds the trusted tools and fixed launch roots. Shell PATH reordering preserves admission when it resolves the same tools and roots. Changing the resolved reviewer, supervisor or authentication root still invalidates admission. The repository's integrated token policy allows 20 cumulative packets across planning and candidate reviews. A signed extension can raise a lower held packet allowance within the verified integrated ceiling on the same ledger.

For [two-stage candidate review](openspec-review-configuration.md#optional-second-opinion), qualify Claude and the second reviewer independently. A passing second opinion cannot clear a primary finding.

For static AgY delta review, use the qualified Direct-CLI route. It supplies inline packet data through the native JSONL interface and passes an explicit `--settings` file that denies `command(*)` in strict mode with empty allow and ask lists. This keeps gate execution with the Driver.

Static AgY approach qualifications bind a separate `promptSha256` for each packet, including its inline files. Regenerate the qualification before the next approach review whenever the planning prompt changes, including when adding Zoom-Out and Comprehension. Keep the original pins for replay.

On a versioned host, retain a separately observed harmless command request that the exact AgY runtime denied before any process started. Bind its reference, settings digest, `outcome: "denied"`, and `commandStarted: false` in `nativeQualification.commandDenial`. Static review admission fails if that qualification is missing or does not match the sealed settings.

Direct-CLI summaries flag mixed-model runs and identify the model used for each
packet. Claude whole-file coverage includes assigned zero-byte files when the
native Read matches the sealed bytes. Antigravity native-home review requires a
new conversation and binds its native identifier to the one-turn receipt.

Under an adopting integrated parent, the independent reviewer runs the selected installed CLI in a fresh session for each assigned packet. Prepare, capability checks and replay remain offline. Linux supervises a kernel subreaper. On macOS the launcher starts an unprivileged session with a hard process creation limit of zero before executing the client. The host probe must observe both `fork` and `posix_spawn` refused. The supervisor reaps the original child and verifies both capture pipes reach EOF before reporting settlement. Clients that require child processes to start or complete a turn fail on this route. [Darwin kernel process creation](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/kern/kern_fork.c).

The Windows launcher assigns the suspended client to a no-breakaway Job Object before resuming it. After leader exit, the supervisor checks a complete bounded Job PID list, revalidates process membership and exit by handle, and checks pipe EOF separately. Descendants get up to 250 ms to exit within the original run deadline. A surviving tree is terminated and the review refused. Incomplete observations cannot establish settlement. [Windows Job process ID list](https://learn.microsoft.com/windows/win32/api/winnt/ns-winnt-jobobject_basic_process_id_list).

The selected installed build must expose the required native CLI controls. The offline probe reads version and help in an isolated home without credentials. The worker retains the executable, capability and supervisor pins, then binds the exact argument form, stdin or attachment, and any per-packet settings into each launch. Synthetic fixtures exercise the transport and evidence contract on the native operating systems. Live qualification requires separate evidence for the installed build and platform.

For release `4214628870d08fcb91f390d82e6ec9dd3a1a6a8a`, one arm64 macOS 26.7.3 runner passed the unprivileged process-creation denial probe, but the focused Direct-CLI synthetic fixture failed 38 of 59 tests. The full native suite also failed. Claude Code 2.1.332 was reported unauthenticated by the operator; no live smoke was run and no credentials were copied. The denial probe alone does not qualify a live reviewer. See the [native qualification observation](configurable-backends.md#native-apple-silicon-observation).

The synthetic Direct-CLI fixtures were exercised in both full native test runs at witness `d6a980f1b08f2cae656cf4d378ef4294161fe962`. The aliased `TMPDIR` run recorded 667 passed, 0 failed and 38 skipped. The canonical run recorded 667 passed, 0 failed and 38 skipped. The full suite used default test scheduling and exercised packet concurrency within the fixtures. The run used Apple Command Line Tools Python directly and retained the native process-creation denial check. Live macOS reviewer authentication and execution require separate evidence. See the [native Apple Silicon observation](configurable-backends.md#native-apple-silicon-observation).

| Client | Native input and configured effort | Admission and evidence |
| --- | --- | --- |
| `claude` | Print-mode stdin with `--effort` when selected | Fresh UUID, safe and restricted mode, structured whole-file Read or receipt-only proof |
| `codex` | `exec` stdin with `model_reasoning_effort` when selected | Ephemeral read-only exec, isolated configuration controls, receipt-only |
| `grok` | Bounded `--prompt-file` with `--effort` when selected | Level 1, approved native login or `XAI_API_KEY` in a disposable profile, Read-only tool selection |
| `pi` | Print-mode stdin with `--thinking` when selected | In-memory UUID, JSON model and terminal evidence, extensions and MCP disabled, receipt-only |
| `hermes` | One-shot `--query-file -` stdin | Current `chat` delegates to a gateway outside the supervised tree. Dispatch is blocked and no one-shot reasoning pin is exposed. |
| `opencode` | V2 standalone run with a text attachment and `model#variant` when selected | Supported provider environment key, private server and tool-deny policy, receipt-only |
| `kilo` | Headless run with a text attachment and `--variant` when selected | Supported provider environment key, embedded runtime with daemon discovery disabled, receipt-only |
| `agy` | A single JSONL user message with `--effort` when selected | Approved native home or `GEMINI_API_KEY`, native `--settings` support with strict permissions and no interactive approvals, strict-mode and model readback, receipt-only |

Claude, Codex and Pi can use their qualified host authentication. On Windows, omit `authentication` for standard Claude host OAuth. An explicitly approved private Claude home can use `"authentication":{"mode":"native-home","home":"/absolute/approved/home"}` in the external host configuration. Generate schema 4 for token and unlimited candidate reviews using `versionedReviewBudget: true` in setup. Schema 3 serves frozen USD plans. For schema 4 OAuth or an approved private Claude home, both Anthropic credential variables are omitted from the client environment, and Level 2 still requires structured whole-file Read. Grok Level 1 accepts the same setting with the approved native Grok directory as its `GROK_HOME`. Select `"authentication":{"mode":"xai-api-key"}` for an explicit disposable Grok profile and supply `XAI_API_KEY` in the authorized launch environment. Antigravity receipt-only also accepts an approved private `native-home`; that route omits `GEMINI_API_KEY` and the Gemini provider override. Its disposable API-key route retains both requirements. Native-home execution and its live probe still require exact independent qualification and a separate grant. OpenCode and Kilo use disposable profiles with supported environment credentials. Keep the configuration and auth locations private. The runner does not copy login state. The provider-qualified OpenCode and Kilo routes accept `anthropic`, `openai`, `openrouter`, `xai`, `google`, `opencode` and `opencode-go` where the selected CLI supports that provider. A configured variant must exist for the selected model. [Grok headless](https://docs.x.ai/build/cli/headless-scripting), [Hermes classic CLI gateway](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/developer-guide/gateway-classic-cli.md), [OpenCode models and variants](https://opencode.ai/docs/models/), [Kilo CLI reference](https://kilo.ai/docs/code-with-ai/platforms/cli-reference), [Antigravity headless](https://antigravity.google/docs/cli/headless/), [Antigravity authentication](https://antigravity.google/docs/cli/install/).

Under a `propose-to-finish-ready` integrated parent, an Antigravity receipt-only
native-home host may pin `fallbackReviewer` to `agy` / `gemini-4-carbon-medium`
when its primary is `claude-opus-5-5-medium`. Reserve both possible invocations
per packet before launch. Only a settled rate-limit, overload or model-unavailable
failure admits the fallback, with a fresh session; authentication and other
failures stop. Offline replay verifies the primary failure, fallback runtime,
actual model and packet evidence against the independently retained pins.

Use Node 22+, native Git and Python 3 on the review host. Linux requires procfs and Python with pidfd support. Windows requires native `.exe` launchers, an NTFS evidence location, Windows PowerShell for read-only access checks and a process that can enter a nested Job Object. macOS requires unprivileged execution and `/usr/bin/git` with the Command Line Tools available. Keep the Git checkout, host configuration, evidence, and disposable packet directories at distinct canonical locations. The reviewer has ordinary host permissions. The packet boundary, capability restrictions and before/after comparisons detect specific integrity failures under those permissions.

## Bounded Claude failover

With integrated reviewer fallback enabled, schema 4 Claude host OAuth can use a separate receipt-only AgY `fallbackReviewer`, a terminal `apiKeyFailover`, or both. Add only the desired entries to the private host. For example, the following fragment allows one dollar per packet, two per run and five across the change. Replace both synthetic locations with private absolute paths.

```json
{
  "fallbackReviewer": {
    "client": "agy", "model": "gemini-4-carbon-medium",
    "authentication": { "mode": "native-home", "home": "/absolute/approved/agy" }
  },
  "apiKeyFailover": {
    "client": "claude", "model": "claude-opus-5-5",
    "authentication": { "mode": "api-key", "envFile": "/absolute/approved/review.env" },
    "maxBudgetUsd": 1, "maxRunUsd": 2, "maxChangeUsd": 5
  }
}
```

Keep the file outside checkout, exports and evidence. Use one literal `ANTHROPIC_API_KEY` assignment without quotes, shell syntax or additional variables. Require a regular file of at most 16 KiB, one link, no symlink ancestors, POSIX 0600 or owner-private NTFS ACL. Only the disposable paid child receives the key. Schema 4 OAuth ignores ambient `ANTHROPIC_API_KEY` and `ANTHROPIC_AUTH_TOKEN`.

Free AgY may follow a settled Claude 429, 529 or verified quota exhaustion. Only authenticated quota failures at **all** preceding stages allow billing. A 529 then 429, unavailable model, overage continuation, auth failure, text alone, cancellation or conflicting success stops payment. Omit second opinions and cross-critique. Standalone probes reject paid hosts. See [qualification and balances](openspec-review-configuration.md#claude-failover-accounting).

## Select review proof

Whole-file read is the Direct-CLI default. For future plans, an integrated root
contributor contract can select exactly one of these standalone markers.

```markdown
<!-- openspec-review-proof: whole-file-read -->
<!-- openspec-review-proof: receipt-only -->
```

Level 2 (`whole-file-read`) requires paired structured Read calls and responses
whose file bodies match the assigned export. Level 1 (`receipt-only`) requires
each assigned packet receipt and verifies the same exact identity, file
digests, read-only invocation, workspace and export integrity, fresh sessions,
process settlement and findings. Level 1 reports receipt-only coverage.
Zero-waiver acceptance at either level also requires a complete review and no
unresolved findings or waivers.

For OpenSpec reviews, Level 1 requires selection by the verified integrated
plan parent. A standalone versioned candidate uses Level 2 under a distinct
single-run grant that binds the exact request, export, host, runtime, budget
and ledger. An optional host `proofLevel` must agree with
the selected route. Unknown, repeated or conflicting selections stop
admission. This repository's receipt-only marker applies to future plans
once they name the adopting integrated parent. Earlier plans keep their
original reviewer and verifier. A Grok configuration with packet concurrency 2 or 3 requires its own exact host and runtime qualification and uses the same per-change spend ledger and process-settlement controls.

## Prepare and launch

Use [external AI roles and backend setup](configurable-backends.md) to preview the client, model, optional effort, timeout and concurrency. The host pin binds the resulting bytes. Start with an independent schema 2 expectation holding `requestSha256`, `exportSha256` (initially null), `configurationSha256` and `model`. Retain the returned `exportSha256`, `runtime`, and any returned `proofLevel`
or `fallbackRuntime` and `apiKeyFailover` in the independent expectation. For frozen USD
authority, also retain the returned `maxBudgetUsd`. For token or unlimited
mode, retain the exact budget in the separate schema-2 admission. Token mode
carries the three token caps, and unlimited mode carries its finite
convergence limits. Keep the expectation separate from the attempt.

Direct-CLI preparation and offline readback support whole files up to
128 KiB (131,072 bytes) each. They verify the complete file bytes and hashes.
Only text edits to existing regular top-level `tests/*.mjs` files with unchanged
path and mode qualify for bounded context. Direct-CLI scans both full sources
for unsafe content and unclassified host paths before exporting either version.
For each version (before and after), it seals the complete file through 128 KiB
or a notice with its path, byte length and digest above that limit. Read every
assigned patch because hunks for one file can span multiple packets.
Unchanged content outside those hunks is omitted. Citation follow-ups, targeted
fixes, impacted files, attachments and plans retain the 128 KiB whole-file limit.
The aggregate export limit is 8 MiB. Diff packets, packet feasibility and
native replies have separate bounds.

For Codex Auto-review, use absolute paths and the standalone packaged script.
Preparation creates a missing exact detached workspace from the current
repository. Use `--auto-detached-workspace` to select an explicit source.
With `--prepare --template TEMPLATE`, proceed to `--check` using the derived
admission. To prepare an export and author admission in separate steps, use
`--prepare` followed by `--admit`. The applicable `--mode`
command is the paid launch. It verifies the exact phase grant, claims the
complete reservation and sends only the assigned packet inputs for inference.
Retain the returned `statusSha256` in the independent expectation, then finish
with `--verify` to replay the sealed result offline.

```text
node "$review_cli" --prepare --request REQUEST --expect EXPECT --export EXPORT --host-config HOST
node "$review_cli" --prepare --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --auto-detached-workspace SOURCE
node "$review_cli" --prepare --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --template TEMPLATE
node "$review_cli" --check --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --admission ADMISSION
node "$review_cli" --admit --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --template TEMPLATE --admission ADMISSION
node "$review_cli" --mode candidate --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --admission ADMISSION --output OUTPUT
node "$review_cli" --mode approach --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --admission ADMISSION --output OUTPUT
node "$review_cli" --verify --request REQUEST --expect EXPECT --export EXPORT --output OUTPUT
```

Preparation creates the request's pinned reviewer workspace at the exact
candidate SHA, verifies the detached clone,
and copies hash-matched attachments. Every workspace must have an owner-private
parent and be outside all source worktrees and shared Git metadata. This applies
to both explicitly pinned cache roots and legacy workspace paths. For new
requests, pin `<cache>/worktrees/<change>-candidate` and use the same project and root
selectors for preparation and finish. The helper moves a verified superseded
clone to the same-filesystem `<cache>/trash` quarantine. It preserves the
guarded `openspec-trash` location for explicitly pinned older checkout paths.
Unknown or modified workspaces stop preparation. Preparation is local and
provides no paid review or remote authority.

With the expected host SHA-256 already pinned, pass `--project PROJECT` to
resolve the default standalone `host.json`. An explicit `--host-config`
continues to select the original pinned file, including legacy files under
`host-configs`. See [records and scratch retention](openspec-operator-runbook.md#records-and-scratch-retention).

For a token-budget review, `--admit` can replace the standalone `--check`
step. It consumes a private schema-2 template with the retained grants,
budget and runtime qualifications. It derives runtime pins and checks the ledger
against the identity retained at authorization,
creates `ADMISSION` as a new mode-0600 `admission.json`, and runs the same
offline check. Supply independently verified token limits with positive
`overheadTokens`. [Admission template fields](../skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md#offline-token-admission).

Use `--mode approach` for an authorized charter-bound review. Use the [operator runbook](openspec-operator-runbook.md#launch-independent-review) and the [review configuration](openspec-review-configuration.md) for exact phase authority, pacing, retries and signed caps. Scope checks and worktree snapshots run on failed launches and timeouts. Preserve any changed checkout for the operator.

For an explicit authentication binding or Grok Level 1 with concurrency 2
or 3, live admission also requires a private `nativeQualification` in the
admission record. Use schema version 1, kind `native-reviewer-qualification`,
a distinct `reference`, an opaque `accountReference`, `verified: true`,
`runtimeSha256` from the canonical offline runtime, the exact
`configurationSha256`, and the effective `proofLevel`. Retain it from a
separate exact-runtime qualification. A probe result supplies compatibility
evidence only.

## Read back evidence

Replay validates the independently pinned status, candidate or planning identity, packet files and digests, fresh sessions, supervisor observations, verdict and finding paths. Each final assistant message ends with one exact five-line receipt framed by `BEGIN_REVIEW_RECEIPT` and `END_REVIEW_RECEIPT`. Ordinary prose may precede the frame. Under the prospective `incremental-v1` protocol, that prose may include a `Verdict:` line; older pinned protocols reject it. All protocols reject duplicate markers and text after the end marker. Readbacks retain the selected proof, coverage and zero-waiver decision with the actual reviewed SHA or raw plan identity.

Candidate requests can select `diffProtocol: "annotated-diff-v1"` with or without incremental review. Follow the [citation rules, V0 rubric and review-local format](../skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md#annotated-candidate-review). Replay checks the sealed patch and exact anchor index. An ungrounded finding leaves a coverage gap.

## Incremental review and concurrency

For future plans, the verified integrated root contract may opt in with
`<!-- openspec-review-protocol: incremental-v1 -->`. A candidate request then
selects `reviewProtocol: "incremental-v1"`. Exact framing retries and local
fix reviews require independently retained original evidence and a separately
admitted run. The [candidate reference](../skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md#incremental-v1) describes their request and declaration fields. Replay verifies the parent or original attempt as well as the fresh packet; incomplete proof, findings, waivers, drift or non-framing failures require full review. The local fix does not replace exact-child gates.

Concurrency defaults to one; the current runner accepts at most three. For
`incremental-v1`, selecting three requires a separate exact host and runtime
`concurrencyQualification`, including distinct containment and rate-limit
evidence, before the ledger reserves the run. Four and five are not currently
supported and are refused; a higher setting must never be inferred to be
qualified. Earlier pinned review settings retain their original interpretation.

Earlier frozen parents retain their original pinned package and sealed captures, including the original transport and receipt schemas. Use the originating verifier for those records. An adopting parent requires Direct-CLI evidence. No profile changes follow from installing or using the reviewer.

## Probe an installed reviewer

`--probe-check --host-config HOST` performs credential-free version and help
checks and emits the proposed runtime pin. For one separately authorized paid
probe use `--probe --host-config HOST --expect EXPECT --admission GRANT --output OUTPUT`.
Keep all paths absolute and external. Retain the offline pin as the private
expectation without its derived `explicitRuntimeSha256` field. Bind that digest
and the host SHA-256 in a single-run `standalone-review-probe` grant with
`verified: true`, `runs: 1`, a distinct `reference`, a private `ledger`, and
`upperUsdMicros` equal to the configured cost bound in millionths of a dollar.
Claude supports either explicit proof level and retains its native dollar and turn
caps. Grok, Codex and Pi require Level 1. Their grant also carries a separately
verified `costControl` with `class` of `bounded-entitlement` or
`provider-side-limit`, a distinct `reference`, `verified: true`, the same
`explicitRuntimeSha256`, `upperUsdMicros` at or below the grant cap, and an
`expiresAt` that covers the deadline. The launch reserves at most $0.01 and uses
one fresh supervised invocation over one synthetic file. The outer deadline
covers startup and settlement within 30 seconds. The result reports the cost
control actually used and provides compatibility evidence only. Qualification
and delivery acceptance require their own evidence and authority.

Run `node --test tests/review-direct-receipts.test.mjs tests/review-direct-runtime.test.mjs` on each native platform. The Windows fixture compiles a synthetic native launcher with the .NET Framework v4.0.30319 `csc.exe` and uses native `python.exe`, Node and Git from trusted PATH locations. It checks rapid Python exits and refusal of a sleeping Python child that signals readiness before its leader exits. The macOS fixture exercises native original-child settlement and proves the dispatch guard denies descendants. These runs exercise synthetic clients in disposable profiles. [Claude Code CLI](https://code.claude.com/docs/en/cli-reference), [Codex CLI](https://developers.openai.com/codex/cli/reference), [Pi JSON mode](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/json.md).

## Reviewer implementation safeguards

On Linux and WSL2, native `--help` and `--version` probes allow transient helpers up to 250 ms after exit zero (including `SIGPIPE` from closed leader pipes), within the original timeout. A `surviving-descendants` result still blocks preparation. Check for persistent helpers or a non-`SIGPIPE` signaled descendant. The Claude parser check and full reviews receive no Linux grace. There is no host setting to extend it.

An integrated parent bearing the reviewer marker selects Direct-CLI independent review. Keep fresh sessions, disposable packet inputs, workspace integrity and offline evidence exact. Receipt-only applies to future plans whose verified integrated parent contains the marker. Whole-file reads are the default without a proof marker. Earlier plans keep their original pinned reviewer, verifier and authority.

- The optional worktree review runner owns cross-family client selection, native
  write-denial probes, workspace integrity readback and its single-run receipt.
  Protected review admission and replay continue to use their pinned packet route.
- The packaged native review supervisor owns bounded helper failure diagnostics,
  Windows Job membership checks and extended-length paths. It
  forwards cancellation through the native settlement protocol for every supported
  review transport and deadline. It also owns archive relocation and citation checks, native worktree launch input and
  the attribute-sensitive Git diff cache used by review input preparation.

- Preserve the fixed search order derived from trusted native reviewer, Node and supervisor paths. Windows CLI inventory observes validated shims through the shared native Job Object supervisor. Direct reviewer and worker execution requires native executable qualification. Static AgY review uses a sealed strict settings file denying commands.
- Bind Direct-CLI review to the verified integrated parent, exact client, packet and phase. Keep the native implementer qualification and settlement independent.
- The Direct-CLI reviewer owns offline packet feasibility, one-packet admission for a targeted checkbox-child fix, packet-scoped acceptance, host pin and atomic per-change review admission, and private upstream status evidence. The reviewer uses the verified integrated planning policy and retains the old interpretation for sealed attempts. Keep shared planning, policy and harness interfaces byte-identical with delivery. No host configuration, ledger or credentials belong in reviewer exports.
- The macOS Direct-CLI supervisor verifies hard process-creation denial and tracks the original child through exit, reaping and capture settlement. Preserve fail-closed behavior when the limit or settlement cannot be verified.
- Candidate packet preparation reports byte-matched attachment deduplication without dropping separately required gate or targeted-fix evidence. Preserve the exact manifest and replayed file inventory.
- `review-candidate.mjs --admit` authors a private schema-2 token admission from retained authority and qualifications, then replays the ordinary offline check. The spend checker validates derived runtime and ledger pins before exclusive publication. Admission authoring never claims a ledger reservation.
- `review-candidate.mjs --prepare` can derive an admission and cost-control record from a retained authority template. It measures the exact packet inventory against prior reservations and the retained round allowance. Static AgY argv preparation requires an exact read-only settings and prompt qualification.
- `scripts/review-preflight.mjs` owns pinned concurrency, launch pacing, sibling settlement, review-request validation through review schemas, runtime binding through `scripts/review-direct-adapters.mjs`, host and token qualification, and packet-bound replay. Review inputs own plan export, deduplication and packet construction. Review receipts own packet input bounds and legacy artifact reconstruction. `scripts/review-spend.mjs` owns atomic reservations, per-change ledger directory custody, invocation-bound token settlement and exact signed extensions within integrated ceilings. Supervisor recovery owns identity-bound timeout settlement and progress evidence. Delivery applies the remaining grant, scope and continuation bounds before a successor can launch.
- The review spend ledger retains immutable worst-case holds and append-only reported-cost settlements. Verified eligible automatic recoveries use their own finite count while retaining the shared spend cap and process-settlement boundary.
- Assigned generated export attachments may be cited as findings against the current review. Git-backed carryover requires repository postimages and excludes those attachments. Windows review probes and packet copies use disposable owner-private directories and enforce ACL custody on long paths.
- Use the same Windows launch path rules for the native supervisor and worktree launcher. Keep working directories plain through 258 characters, convert longer drive and UNC paths, and preserve plain batch names with mixed case or trailing dots or whitespace.

For [operator recovery](openspec-operator-runbook.md#operator-recovery), require a
fresh qualified read-only session from a different model family, explicit
disclosure of the exact snapshot and a separate assessment slot. Preserve
ordinary counts even when both shared and phase limits are exhausted. Record
independent conclusions on soundness, feasibility and each proposed delay.
