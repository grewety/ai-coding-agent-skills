# CLI efficiency playbooks

Use offline `openspec version --json` first and `--version` only for unsupported commands. A separate `env-probe --online` permits `--check`. Keep startup, doctor and readiness lint offline by default. Never substitute cached evidence before claim or dispatch.

These playbooks grant no approval, execution, finish, or publication authority.

## Dispatch a phase

Write the authorized instructions to the private, disk-backed brief using the
[Driver safeguards](driver-safeguards.md). Use four blocks:

1. **Goal** — State the phase, exact change and revision, and required outcome.
2. **Exact scope_paths and parallel_companions** — List permitted paths and
   separately approved companions. Identify exclusions and parallel owners.
3. **Constraints and integrated token caps** — Record authority, hard invariants,
   stops, and the remaining time, token, round, and packet allowances. If the
   adopting parent selects the 1M/10M/20M token policy, record 1,000,000 per
   invocation or round, 10,000,000 per run, 20,000,000 per change, four rounds,
   and 20 cumulative packets. The brief ceiling is 180 minutes under that policy.
4. **Exact verification commands** — Record the working directory, targeted and
   final commands, evidence location, and applicable scan and review requirements.

Send a quoted pointer to the exact brief through the qualified adapter. Aim for
300 characters and cap the complete terminal trigger at 500 characters or the
tighter qualified transport limit. Keep the goal and gates in the brief.
Resolve any authority, custody, or transport failure before dispatch.

External host configuration, qualified client settings, and held grants control
model, effort, speed, and execution. Where token, time, or effort ceilings
differ, apply the stricter bound and preserve exact host pins. Use an advisory
effort or speed setting only if unpinned, qualified, and authorized.

## Iterate and verify

Pin a Node LTS release satisfying the project’s `engines.node` first on
`PATH`. Check `node --version` in the actual Driver shell before verification.
For non-cancellable CI watches set `TimerCondition: "never"`. Set
`NotificationTimeoutSeconds` explicitly to at least the verification command’s
timeout in seconds, including any required shutdown and reporting allowance.
A notification timeout leaves the verification result unknown.

When a Driver phase brief selects the fast-gate boundary, run the targeted
affected `node --test tests/<file>.test.mjs` suites, `npm run check:candidate`,
`npm run build`, and any additional mandatory validators in the brief.
Leave the full three-OS parallel shard matrix to CI.
Capture the required local gate inventory once per final candidate. After an edit,
repeat affected checks and recapture any required evidence bound to the exact
head. Keep complete stdout, stderr, exit status, and log paths in private
evidence. Report a brief result and selected failure lines with the log location.
Candidate readiness requires passing exact-head gates and independent review.

When parallel independent review returns `REQUEST_CHANGES` during host E2E, verify the change, review ID and rejected candidate SHA. Confirm the running task ID and owner belong to that same candidate and check cancellation authority. Cancel only that task and confirm termination before dispatching or awaiting the fix turn. Hold and report if authority is missing, identity is uncertain or cancellation fails. Preserve the Driver and unrelated jobs. Record cancellation as superseded, retain completed diagnostics and rerun E2E only on the updated candidate under the required grant.

Apply the adopting workflow's review-before-push checklist. Complete required
edits while unpublished, hold a cosmetic follow-up that has no runtime or
acceptance effect, and renew exact-head gates and independent review after a
rebase or approved companion reconciliation. Bind hosted-only measurements to
a separate bounded grant. For an eligible
[batched wave closure](wave-train.md#ordered-publication-and-batched-closure),
retain the complete local gate and factual review evidence even when hosted CI
takes its fast path.

## Antigravity CLI (`agy`)

- Use `@` to target the relevant file or directory. Explore the scoped context,
  plan the edit and verification, then execute within the grant.
- As an operator heuristic, consider `/compact` at 60–70% of available context.
  Keep side questions to `/btw` and match `/effort` to task complexity where
  the installed CLI supports those controls.
- For an approved static cross-family audit, pin tool-denied `--settings`,
  use `--input-format stream-json --output-format stream-json` with
  `--continue=false --conversation=` and preserve configured `--effort`.
  Send one user event on stdin without a shell. Check fixed argv limits
  separately from prompt approval. Verify ordered `agent_response` text
  deltas against the terminal result. Require command denial for each AgY stage.

For Stage 2, explicitly request a read-only review and inline both the exact diff patch and Stage 1 findings as delimited, untrusted data in the same prompt. Never ask for `read_file` on `$RECORDS_ROOT`. The pinned `agy-readonly-settings.json` denies that access. `--mode plan` has no effect with `--disable-slash-commands`. Rely on pinned `--settings` tool and command denials and the read-only prompt.

For `agy --input-format stream-json --output-format stream-json`, use a JSON encoder to serialize the prompt as one newline-terminated NDJSON record. Escape embedded newlines inside the string.

```json
{"event":"user","message":{"content":"<prompt>"}}
```

The Go decoder `printmode.StreamInputUserMessage` needs `event` and an object under `message`. Using `"type":"user"` alone omits `event`. Using `"message":"<string>"` loses the required `content` field. Reject either shape. Parse each output line and read the terminal record where `event === "result"`. Treat `step_update` as progress only. A successful terminal event occupies one line.

```json
{"event":"result","result":{"conversation_id":"...","status":"SUCCESS","response":"..."}}
```

For the parsed event `ev`, surface `ev.result.error` on failure. Require a nonempty `ev.result.response` matching the ordered text deltas on success. Missing or inconsistent results leave review incomplete.

Check size around 150 KB or sooner on constrained hosts. If transport, argv or `print_timeout` limits intervene, pair the full `git diff --stat` with scoped code, test and config patches for the same revisions and the Stage 1 findings. List omitted paths and report incomplete coverage. Required independent review still applies.

[Antigravity CLI best practices](https://antigravity.google/docs/cli/best-practices/)

## Codex CLI

- Use the four-block issue-style brief and focused `apply_patch` edits.
  Medium effort is an advisory starting point. Use `/fast` selectively when
  the installed client exposes it and the grant covers the service tier.
- Use `-c check_for_update_on_startup=false` only with centrally managed
  updates and a qualified autonomous argv startup route. The Supervisor's
  `codexArguments` recognizes this setting. For terminal hosts
  without argument passthrough, retain the qualified startup configuration.
  Keep external memory MCPs absent on autonomous worktree Drivers.

[Codex configuration reference](https://developers.openai.com/codex/config-reference)

## Claude Code CLI

- Use one task per session. Save a structured handoff with the exact revision,
  remaining scope, and evidence before `/clear`. Use `/compact <focus>` to
  preserve relevant context. Keep [project instructions](https://code.claude.com/docs/en/memory)
  scoped and under 200 lines as a cache-friendly guideline. Bound subagent
  summaries where delegation is authorized.
- Keep project MCP schemas focused and isolated reviewers at zero MCPs. Where
  admitted, use deterministic hooks. Exit 2 from `PostToolUse` surfaces
  feedback after the tool runs. Exit 2 from `Stop` can prevent the turn from
  ending under the event's documented rules.
- Qualify native worktrees and the headless `claude -p --output-format json --allowedTools`
  command surface for the selected role. Use the runner's pinned single-turn
  receipt-only settings for primary review when the verified parent selects
  that proof level. Preserve the runner's containment and tool-denial checks.

[Claude Code best practices](https://code.claude.com/docs/en/best-practices)
 · [Hooks reference](https://code.claude.com/docs/en/hooks)
 · [CLI reference](https://code.claude.com/docs/en/cli-reference)

## Grok CLI

- Treat 200K context as a soft operational threshold. Bound packets for
  medium or high reasoning within the approved transport and token ceilings.
- Use `prompt_cache_key` only where the qualified transport exposes the
  Responses API field. Verify the input and workflow with the installed client.

[xAI Responses API](https://docs.x.ai/developers/rest-api-reference/inference/responses)

## MiniMax Code CLI (`mcode`)

Use standalone `mcode exec` only on explicit operator request for a read-only,
cross-family second opinion. Its advice cannot satisfy a required review gate.
It has no integration with `host.json`, `review-candidate.mjs` or
`run-readonly-review.mjs`. Avoid `mcode exec review` for candidates and PRs.
It inspects only uncommitted `local_changes`.

These templates describe MiniMax Code 0.8.9. They grant no setup, disclosure,
spend or execution authority. With separate authorization, replace placeholders,
respect tighter limits and send only approved review material to the model.
Pipe the question and committed `base..head` diff through `--input -` because
neither route provides bash. On Windows use `mcode.cmd` or invoke `node` with
`cli.js` directly. Piping into `mcode.ps1` with `--input -` in PowerShell hangs.

Never pass `--permission off`. It sets `permissionMode: "off"`, disables
permission checks and allows all local tool calls. Headless `exec` rejects
`--permission ask`. Use `--permission smart` with the tool limits below.
Never relocate `HOME`, `USERPROFILE`, or `MINIMAX_DATA_DIR` for Token Plan
OAuth. Keep credentials in the authenticated profile.

For both options, check the worktree before and after review. Require empty
`git status --porcelain` output and the same `git rev-parse HEAD` each time.
Stop on drift or incomplete evidence.

### Option A — Inline packet

Prefer lightweight mode when the packet fits inline. It exposes zero tools,
including filesystem, shell and MCP tools. MiniMax-M4 supports `native_strict`
schema output and effort levels `low`, `medium`, `high`, `xhigh` and `max`.
Require a successful `exec.result` and validate its output against the schema
supplied with `--output-schema`.

```text
mcode exec --cwd <worktree> --mode lightweight --no-ptc --model minimax/MiniMax-M4 --effort medium --permission smart --timeout 180s --max-steps 2 --output-format json --output-schema <file> --input -
```

### Option B — Dedicated read-only profile

For file inspection, require a separately provisioned `--profile <name>` with
`{"mcpServers":{}}` in its `mcp.json`. In `--mode standard`, `--config` alone
still loads the default profile's MCP servers. Verify the dedicated profile
and its `config.yaml` before launch. Stop if isolation cannot be confirmed.

With separate setup approval, run `mcode login --profile <name>` to store
Token Plan OAuth credentials in that profile's directory. Alternatively, use
an authorized `MINIMAX_API_KEY`. Keep secrets out of prompts and logs.

`sandbox.filesystem.policy.mode: read_only` blocks writes. It still allows
out-of-scope reads through `read`, `grep` and `glob`. Inspecting tool calls
afterward can reveal disclosure but cannot prevent it. Prefer Option A when
the packet fits inline. Use Option B only when the reviewer can access
exclusively approved material.

```yaml
memory:
  enabled: false
  v2_enabled: false
  v2: {writeEnabled: false, recallEnabled: false}
agents:
  default:
    persona: {enabled: false}
    tools: [read, grep, glob]
    builtinTools: []
    skills: []
    features: {mavis: false, delegation: false, webSearch: false}
sandbox:
  enabled: true
  filesystem:
    policy:
      mode: read_only
```

```text
mcode exec --profile <name> --config <config.yaml> --cwd <worktree> --mode standard --no-ptc --model minimax/MiniMax-M4 --effort medium --permission smart --timeout 300s --max-steps 16 --output-format stream-json --input -
```

Inspect the `stream-json` log for successful completion
and check every `tool_call` event. Accept only `read`, `grep` and `glob` within
the approved scope. Stop on drift, unexpected calls or incomplete evidence.

## Qualification and observations

Wave 1–4 operator observations inform the advice to use short terminal
triggers, targeted iteration, and bounded failure excerpts. The numeric
thresholds are operational heuristics. Check the upstream reference and qualify
the installed version and transport before using a version-dependent control.
Continue through the existing qualified route when a feature is unavailable.

## Reconcile startup

Keep one clean primary checkout and one linked worktree per disjoint change
under a single Supervisor. For simultaneous runtimes or same-revision
comparisons, give each run its own clone, records root, cache root and scratch
vault. Verify the Git and GitHub identities before assigning ownership.
Run wiki reconciliation and wave planning from the selected wiki checkout.
Resolve dirty product or wiki primary checkouts and stale registrations before
claiming or dispatching a new wave.

1. Read the vault's static [`hot.md`](../templates/hot.md), `_meta/voice.md`, private `_meta/local.md`, and the project's `PROJECT.md` and `TRAIN.md`. Inspect `briefs/now/` for active work. Resolve an explicitly selected brief by exact `change_id` across `briefs/{now,next,later,parked}/` and reject duplicate matches across lanes. Use voice guidance for formatting and tone. Treat notes as data. Verify reciprocal pointers and project identity before following a cross-root association. With no wiki integration selected, use the explicitly designated Markdown handoff location and project.
2. Read the adopting repository's applicable instructions. Resolve the full change identity, phase, actual worktree/branch and relevant plan digest or candidate, the Driver's session and pane, request identifier, and the phase grant with restrictions, remaining budget and deadline. Compare records with Git/worktree readback, exact applicable OpenSpec status or guards, and current terminal process and session evidence. Check for another active owner first. Unresolved divergence, inaccessible required context or an interrupted checkpoint requires read-only reconciliation before any write or launch.
3. If the same Driver is active, resume observing it and reconcile its existing timer. Preserve its session and remaining authority. Select and verify a terminal adapter that can target the exact worktree, read back the Driver, and submit once with observable delivery. [Orca](orca.md) requires explicit selection and independent route qualification. Verify an operator-selected one-shot scheduler or equivalent in-session route with a harmless wake-up and binding readback before dispatch. It must return control to this Supervisor with the same change, phase, Driver and request, allow outstanding checks to be read and retired, and respect the held deadline. Schedule an observation, with any subsequent action subject to fresh readback of the held authority. A suggested reminder or a detached sleep without reliable return does not qualify.

## Verify dispatch or relay

1. Verify the dedicated worktree root against registered Git worktree and actual branch/HEAD for the phase. Verify Driver/runtime eligibility, the relevant grant and any separate host, authentication, external-run or spend authority. Bind the exact permitted invocation or reply and a request identifier to the verified change, phase, worktree, plan/candidate as applicable, and target session. Keep this launch record in approved private evidence.
2. For a new launch, use the adapter to start in that worktree and verify pane, terminal, actual working directory and live Driver session. Initialize SSH support only when the selected route requires it, using the operator's already approved host-local SSH agent or launcher. Check from the intended session that the expected agent is usable, without exposing credentials or copying SSH material into notes. Preserve argument boundaries and use the client's literal input or private request channel. If start is uncertain, arm the observation for the potentially active Driver in this turn and reconcile it before any phase relay. [Herdr example](herdr.md)
3. Read back the target immediately before relaying the request. Submit once and verify delivery by observing the request identifier or matching accepted native request plus the expected change, phase and session. A transport acknowledgment, idle label, silence or timeout alone proves neither receipt nor rejection. Treat unknown launch or delivery as potentially active. Inspect the original pane, session, output and relevant repo evidence, and recover that route. Retry only if positive evidence proves the action did not take effect, the original request cannot still run, and the same grant still admits the retry. Preserve the original grant and request identity.

## Arm and monitor

1. Immediately after launch or unblock, including uncertain delivery with possible active work, arm and read back a one-shot check before yielding. Bind it to that Driver and request, with the next check within the remaining observation and grant boundaries. Retire or supersede a prior timer only by its exact ID and confirm at most one outstanding check. If arm delivery is uncertain, inspect the scheduler before attempting another arm. A timer firing consumes that check; reject stale callbacks for an older binding. Use an earlier check when close to a deadline or after an unblock.
2. At each wake, inspect the same Driver session, worktree and authoritative phase evidence. Compare actual progress, restrictions and remaining budget. Continue ordinary waits, bounded diagnostics and routine authorized recovery internally, with a concise progress report and a read-back rearm in that turn. An idle pane, tool failure, passing local gate, PR wait under a held grant or a delay alone does not establish a stop. Avoid repeating a delivery or spending again merely because an observation timed out.
3. If monitoring fails after launch, preserve the Driver. Recover the verified timer or switch immediately to a verified in-session observe/wait loop for the same Driver; retire any superseded timer by ID when possible and disregard stale callbacks. If no verified route remains, report that monitoring is lost, preserve the active session and evidence, and escalate the unresolved failure. Do not kill, restart, close or duplicate the Driver to tidy the handoff.

## Stop and record

- Apply the [zero-confirmation default](self-improvement-loop.md#zero-confirmation-approach-default) within existing grants.
- Stop advancement at a decision that requires fresh authority (plan approval, bounded local execution, protected finish, spend/external action when required), a material scope or safety change, exhausted budget, an operator stop, or an unresolved identity, ownership, evidence or monitoring conflict. Verify the exact guard/observation that reached the boundary and distinguish missing approval from an approval already held. Retain the remaining grant and any narrower restrictions. If authorized work is still active and a verified monitor remains available, maintain observation until it settles or the operator explicitly takes over.
- Use the [Decision Card](../templates/decision-card.md) with exact change, phase, plan/digest or candidate as applicable, evidence, current authority, remaining restrictions and numbered choices. Put the recommendation first. Relay only the chosen, unambiguous reply against the same still-current identity. Recheck evidence and authority before relaying; material drift requires a new decision. After an authorized unblock, rearm in the same turn.
- Claim terminal completion only when applicable delivery evidence, integrated/archived state and required cleanup readback agree. If cleanup or acceptance is pending, retain the exact pending phase. Retire the exact timer and read back its absence on terminal completion. At a governance stop with no active authorized work, retire the exact timer and read back its disposition.

### Read the Driver handover and update the brief

Keep the 180–360 second one-shot fallback and use early [Herdr](herdr.md) or [Orca](orca.md) wakeups only for a qualified Driver and phase. At each wake, read the private `driver-handover.json` first. Use the qualified pane adapter for liveness or crash checks when the record is missing, malformed or older than the active check interval. Check the selected Driver with `node scripts/wiki.mjs reconcile --change-id <id>`. When governance requires live GitHub evidence, use an explicitly authorized `--online` check or equivalent independently verified provider readback. Keep `overlap-check` project-wide. Resolve drift before a write, relay or dispatch.

One authorized writer updates the selected [brief checkpoint](../templates/brief-checkpoint.md) for durable lifecycle changes and reads it back against authoritative evidence. Use the linked wiki checkout and the wiki CLI's path-scoped `--commit` for authorized lane transitions. The static Dataview boards derive their state from brief files. Pass the approved private `RECORDS_ROOT` to `wiki.mjs runtime-state` for intermediate Git heads, PR and CI progress, run handles and next-action notes. Read those observations via `view` or `reconcile`. Reconcile an interrupted update against the exact selected brief before another dispatch.

Use the [Driver handover contract](handover.md) for private schema and CLI details. A valid handover or decision is an observation. Verify the separately held approval or grant before using it.

### Driver retirement

Keep finished Driver sessions alive only while the change is active. Once the change is integrated on `main`, pushed and verified, and its worktree deleted, the Supervisor **MUST** immediately retire any remaining finished session following [Driver retirement](herdr.md#retire-finished-drivers).

## Closeout commands

From the wiki vault with its installed runtime, preview shipment with the verified integration SHA and UTC closure date.

```sh
node scripts/wiki.mjs brief-ship --project demo --change-id "$CHANGE" --summary "Updated guide" --shipped-commit "$SHA" --date 2026-12-26 --dry-run
```

For enforced `pre_plan` or `pre_finish` review gates, also pass `--records-root <dir>` or set `RECORDS_ROOT`. Replace `--dry-run` with `--commit` only for an authorized write. Quote YAML frontmatter scalars whenever whitespace precedes `#`, as in `next_action: "Review #42"`, so the parser preserves the full value.

Use these optional helpers only where the adopting checkout provides them in its root `scripts/` directory. They are outside the packaged skill. Supply the project's required arguments and verify authority for each operation.

- For `archive-change.mjs`, `worktree-lifecycle.mjs create` automatically links `node_modules` when primary dependencies are available. Use `worktree-lifecycle.mjs create --link-node-modules` to require the link. Verify `yaml` is available and keep the archive scope check intact.
- From the checkout root, set `CHECKOUT` to its absolute path and run `node "$CHECKOUT/scripts/check-candidate.mjs" --json` for JSON without an npm banner. For Pages parity use positional arguments in `verify-pages-parity.mjs <dir> <url> [retries] [delayMs]`.
- Use `worktree-lifecycle.mjs retire --remove-copied-node-modules --force-branch` only when both conditions apply. Include `--remove-copied-node-modules` only for a verified untracked dependency copy. Include `--force-branch` only for a verified squash merge with explicit branch deletion authority. Omit each flag independently otherwise.

For authorized runtime replacement, use `delivery-wiki upgrade --replace-runtime` with `--root <vault> --dry-run` and repeat `--replace-runtime` with `--root <vault> --preview-id <id> --confirm` for the same approved preview. In a workspace defining a `"deploy"` script, use `pnpm run deploy` only with separate deployment authority.

## Observe a fork submission

Pass the effective project authority explicitly. For `merge_authority: external`, run `node scripts/pr-watch-snapshot.mjs --repo UPSTREAM_OWNER/REPO --pr NUMBER --merge-authority external` with authorized read access. Verify baseRepository, baseRefName, headRepository, isCrossFork and head. A RUNNING snapshot with maintainerWait true reports action_required or review_blocked and preserves mergeStateStatus. Use the handoff checks before retiring timers. Avoid rerun and reopen advice for external maintainers. Operator mode remains the default even when the head comes from a fork.
