# Review a contribution without granting control

Use this optional Node module only from a trusted host with the complete Supervisor and Wiki Delivery Sync packages. Ordinary intake, issue approval and manual inspection require no analyst. Installation and the offline fixtures do not qualify any client. Without an independently verified host probe, inspect the original evidence manually. Never paste the report into an agent with authority.

## Operator workflow

1. Select the expected snapshot digest from verified private intake. Supply a Map of local UTF-8 Buffers keyed by `body`, plus `title` for issues and PRs and every selected `issue:<id>` or `review:<id>`. Use exact original bytes. Manual snapshots require only the body. The wiki module checks hashes, omits attachment destinations and limits the envelope to 262144 bytes. It never fetches missing data.
2. Select a fresh private home outside Git and a pinned absolute executable. Keep the profile separate from the vault, records root and Supervisor. Obtain both file digests from reviewed setup. Require fresh effective isolation as described below.
3. The following in-process call permits one isolated launch and read-only review. Import `analyzeContribution` from the Supervisor's `scripts/contribution-analyst.mjs` and supply the trusted wiki `wiki-contribution-intake.mjs` module namespace as `wiki`. Never resolve either module from a report.

```js
const result = analyzeContribution({ wiki, inspect }, {
  runtime, home, executable, executableSha256, configSha256,
}, { recordsRoot, snapshot, sources, save: false });
```

4. For `status: "manual"` stop and inspect the evidence yourself. For `review`, show only `display` as plain text. Check the cited items and assess each suggestion, especially operational advice. A matching citation proves identity only. Do not execute, route, approve or copy suggestions into briefs, instructions or memory.
5. Only an explicit operator request with `save: true` permits saving that invocation's validated result under `intake/analyses/<analysis_sha256>.json`. A second inference can differ. Use `wiki.replayAnalysis({ recordsRoot }, snapshot, result.analysis_sha256)` for read-only replay of a saved result. Missing or changed evidence blocks replay. Retain private records under operator custody.

## Host contract

Keep the analyst home and records root separate. Neither canonical directory may equal or contain the other.

Set `externalAuth` true only when a trusted host wrapper or proxy authenticates inference outside the analyst process. It must keep reusable credentials out of the analyst home, child environment, arguments and input. The helper supplies only `HOME`, `USERPROFILE`, `XDG_CONFIG_HOME` and, for Hermes, `HERMES_HOME`. If the host cannot run with this environment or cannot prove the authentication boundary, use manual inspection.

Use an independently trusted synchronous `inspect(request)` adapter. It must read effective runtime settings and sandbox policy for the supplied fresh nonce, exact executable, arguments, working directory, environment, handles and config file. Return the observed runtime, nonce and independently measured lowercase SHA-256 values as `executableSha256` and `configSha256`. Never echo expected values as proof. Reject unknown versions, unsupported flags, mutable launch inputs, ambient configuration or persistent state. The probe must not receive the report.

- For `hermes` the private HERMES_HOME contains only the approved `config.yaml`. Verify effective empty toolsets, disabled memory, no session recording and no transcripts including all inherited settings. The command uses one-shot safe mode with no tools and stdin.
- For `claude` the only file is `empty-mcp.json` containing exactly `{"mcpServers":{}}` without a newline. Require print mode, `--tools "" --disable-slash-commands --setting-sources "" --no-session-persistence --strict-mcp-config --mcp-config <path>`. Verify empty arguments survive transport.
- Prove `supported`, `freshSession`, `isolatedProfile`, `externalAuth`, `noInheritedHandles` and `immutableLaunch` true. Authentication must stay outside analyst file and tool reach. Verify only private stdin/stdout pipes and ignored stderr, no inherited dispatch or credential channels and no injected environment. Enforce immutable executable and configuration through process exit.
- Return an empty `effectiveToolsets` array and explicit false observations for tools, shell, writes, networkTools, credentials, dispatch, routing, hooks, plugins, instructions, memory, history, transcripts and subprocesses. Include project instructions, client logs and persistent history in this assessment. Require a single-process sandbox. Never substitute a static report for live readback.

No probe is bundled for a specific installation. A missing guarantee disallows launch. The helper independently hashes the pinned regular executable (up to 512 MiB) and config (up to 65536 bytes). Linked files and ambient Node coverage injection disallow launch. The helper waits for process exit, limits execution to 60 seconds and discards failed, partial or oversized responses. It accepts a single strict JSON object up to 65536 bytes. No retries or privileged fallback are available.

## Reviewed admission

Use the installed Supervisor's `scripts/contribution-admission.mjs` only with a trusted, independently installed wiki runtime. Protect CONFIG_ROOT, the installed scripts and the operator account from Driver and agent writes. Do not copy trust settings from the candidate. Verify the root binding and operator identity before provisioning. Never provision from the agent.

1. In the approved PROJECT.md set `intake_decision_auth` to a single line of JSON with method and operator_id. For ed25519 add operator_public_key_sha256 over SPKI DER. For decision-gate-bridge add bridge_binding_sha256 over sorted compact JSON containing channelBinding and responderBinding, the long-lived pairing hashes. For github-approver use the pinned lower-case login and trusted_approvers numeric ID.
2. Keep `intake-runtime.json` in the private project config directory. Pin project, repository, vault, recordsRoot, wikiScripts and supervisorScripts (absolute canonical directories), primary for a primary source checkout, project_sha256 over PROJECT.md, writer_sha256 over contribution-admission.mjs, wiki_sha256 over wiki-contribution-intake.mjs and scripts_sha256 and supervisor_sha256 over each scripts directory. Use the exported scriptsDigest on independently verified packages. It hashes compact JSON of sorted filename and lowercase SHA-256 pairs for direct .mjs children. Pin hermes_profile when selected. Reconfirm after changes. Explicit roots and corresponding project XDG paths must agree.
3. For local proofs keep `intake-operator-key.json` in CONFIG_ROOT. Bind project, operator_id and method. Supply public_key as base64 Ed25519 SPKI DER, or the two pairing hashes plus verifier (base64 Ed25519 SPKI DER) and verifier_sha256 for bridge receipts. The gateway publishes signed entries in private `gateway-ledger/<ledger_ref>.json` with signature over canonical JSON of proof and payload_sha256. The proof holds card_id, selected_option (approved or revoked), channel_binding, responder_binding and a 64-hex ledger_ref. Never put signing keys here.
4. Compose `reviewed_outcome` yourself in the brief as one JSON line with nonempty requirements, criteria, exclusions and effects strings. Supply comma-separated scope_paths and retain source pins. Verify any analysis_sha256 privately. Do not paste raw source material. For manual transfers confirm the exact source reference and hash.

Use `node "$cli" --vault "$vault" --project "$project" --change "$change" --preview` for read-only inspection. Add `--online` for live GitHub checks. The command accepts `--config-root`, `--records-root` and `--operator-key-config` with verified private paths. Review the canonical payload, sensitive paths, revision and effects. For a revocation preview add `--preview-revocation`. Only the human runs the corresponding `--approve` or `--revoke` in place of preview. These write the decision and revision ledger only. Include `--security-ack` for sensitive approval. Reuse the preview's `--decided-at` UTC timestamp and provide `--signature` with a file containing a base64 signature over the exact canonical payload without a newline, or `--bridge-proof` with the gateway proof file.

For GitHub the operator posts one unedited line on the bound issue or PR with separate posting authority. Use `/wave-admit evidence=<64-hex> brief=<64-hex> policy=<64-hex> rev=<safe-int>[ security-ack=<64-hex>]`. Use the paths digest suffix without brackets only when required. For revocation substitute `/hold`. The writer derives the actor and timestamp from the live comment.

Use an independent human terminal. Global agent settings also block writes. In that shell use `env -u CLAUDE_CONFIG_DIR -u CODEX_HOME node "$cli" --preview ...` or set `$env:CLAUDE_CONFIG_DIR = $null` and `$env:CODEX_HOME = $null` in PowerShell. Never disguise an agent session.

Before each separately authorized planning dispatch use `--preflight` with the same identity and optional `--hermes-profile`. This reads and projects only. Pass its exact prompt and the bound admission context (change, project, vault, configRoot, online, hermesProfile) through the Orca binding or Herdr request. Keep the records root identical. A hold, stale proof, conflicting root, missing evidence or changed request stops dispatch. Renew after clearing a hold. Use authenticated revocation for durable holds, especially outside Git history.
