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

Set `externalAuth` true only when a trusted host wrapper or proxy authenticates inference outside the analyst process. It must keep reusable credentials out of the analyst home, child environment, arguments and input. The helper supplies only `HOME`, `USERPROFILE`, `XDG_CONFIG_HOME` and, for Hermes, `HERMES_HOME`. A host may preserve a minimal OS-required system root only when `inspect` independently verifies its necessity and exact value. If that boundary cannot be proved, use manual inspection.

Use an independently trusted synchronous `inspect(request)` adapter. It must read effective runtime settings and sandbox policy for the supplied fresh nonce, exact executable, arguments, working directory, environment, handles and config file. Return the observed runtime, nonce and independently measured lowercase SHA-256 values as `executableSha256` and `configSha256`. Never echo expected values as proof. Reject unknown versions, unsupported flags, mutable launch inputs, ambient configuration or persistent state. The probe must not receive the report.

- For `hermes` the private HERMES_HOME contains only the approved `config.yaml`. Verify effective empty toolsets, disabled memory, no session recording and no transcripts including all inherited settings. The command uses one-shot safe mode with no tools and stdin.
- For `claude` the only file is `empty-mcp.json` containing exactly `{"mcpServers":{}}` without a newline. Require print mode, `--tools "" --disable-slash-commands --setting-sources "" --no-session-persistence --strict-mcp-config --mcp-config <path>`. Verify empty arguments survive transport.
- Prove `supported`, `freshSession`, `isolatedProfile`, `externalAuth`, `noInheritedHandles` and `immutableLaunch` true. Authentication must stay outside analyst file and tool reach. Verify only private stdin/stdout pipes and ignored stderr, no inherited dispatch or credential channels and no injected environment. Enforce immutable executable and configuration through process exit.
- Return an empty `effectiveToolsets` array and explicit false observations for tools, shell, writes, networkTools, credentials, dispatch, routing, hooks, plugins, instructions, memory, history, transcripts and subprocesses. Include project instructions, client logs and persistent history in this assessment. Require a single-process sandbox. Never substitute a static report for live readback.

No probe is bundled for a specific installation. A missing guarantee disallows launch. The helper independently hashes the pinned regular executable (up to 512 MiB) and config (up to 65536 bytes). Linked files and ambient Node coverage injection disallow launch. The helper waits for process exit, limits execution to 60 seconds and discards failed, partial or oversized responses. It accepts a single strict JSON object up to 65536 bytes. No retries or privileged fallback are available.
