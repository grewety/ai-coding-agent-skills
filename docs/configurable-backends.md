# External AI roles and backend setup

Use either complete companion package's `scripts/detect-agents.mjs` to inspect installed clients and OpenSpec. Detection is read-only and reports absent clients and unknown capabilities. The operator chooses effective role settings and owns all grants and credentials.

The current prerequisite is OpenSpec 2.4.0 on Node 22.20.0+. The compatibility
probe uses credential-free `HOME`, `USERPROFILE` and `XDG_CONFIG_HOME` to
isolate both project and global fixtures. A project-scoped `openspec update`
repairs project packages while preserving the global skill tree. A separate
global-scoped context exercises global repair. Automation can inspect `asks`
in `openspec update --dry-run --json` to detect an interactive prompt. Neither
a preview nor a preset grants backend execution authority.
[OpenSpec prerequisites](openspec-installation.md).

## Native Apple Silicon observation

Qualification of release `4214628870d08fcb91f390d82e6ec9dd3a1a6a8a` on one arm64 macOS 26.7.3 runner used an isolated Node 22.22.1 and OpenSpec 2.1.1 toolchain. Local installation into disposable Claude Code and Codex directories copied all seven complete packages with matching bytes; this establishes filesystem discovery, not client runtime loading. Native OpenSpec and metadata validation, the distribution build, Git environment and workspace fixtures, and a disposable worktree setup and status probe passed.

The full native test suite failed: the canonical-path rerun reported 588 passed, 102 failed and 13 skipped. Some failures exercise the bounded worker supervisor, which explicitly requires Linux; the complete failure log must be consulted before attributing other failures. The focused Direct-CLI fixture reported 21 passed and 38 failed. The macOS process-creation denial probe passed, but that does not establish a working reviewer session. A live smoke remained blocked: the operator reported Claude Code 2.1.332 unauthenticated, and no credentials were copied or live inference run. These observations apply to the named release and runner, not to all macOS installations.

Portability witness `d6a980f1b08f2cae656cf4d378ef4294161fe962` passed both full test runs on macOS 26.7.3 on `arm64` with Node 22.22.1, OpenSpec 2.1.1 and the installed Apple Command Line Tools Python. The aliased `TMPDIR` run recorded 667 passed, 0 failed and 38 skipped. The canonical run recorded 667 passed, 0 failed and 38 skipped. The build and local installation into disposable Claude Code and Codex homes passed. The run retained checksummed logs and matching top-level host-home metadata. The bounded worker and foreground implementer still require Linux, with deterministic refusal tests for `darwin` and `win32`.

## Preview and confirm Direct-CLI setup

Create a private canonical directory outside the repository, live client profiles and authority or evidence destinations. Provide a schema 2 setup request. It takes only the reviewer selection and a directory when no other roles or harness are required.

```json
{
  "schemaVersion": 2,
  "directory": "/absolute/private/host-directory",
  "reviewer": {
    "client": "claude",
    "model": "claude-sonnet-4-6",
    "reasoningEffort": "medium",
    "timeoutMs": 300000,
    "packetConcurrency": 1
  }
}
```

Run the packaged setup script by its absolute path. The first command previews exact files, bytes, hashes, destination state and confirmation digest. The second writes only the confirmed files and reads them back. Setup uses normal client authentication. A review run requires its own applicable authority.

```text
node PACKAGE/scripts/setup.mjs REQUEST.json
node PACKAGE/scripts/setup.mjs REQUEST.json --confirm PREVIEW_SHA256
```

Timeout defaults to 300000 ms and has a 600000 ms ceiling. Packet concurrency is 1–3 and defaults to 1. Add optional trusted accounting fields `maxBudgetUsd`, `interPacketDelayMs`, and a tighter `runTimeoutMs` beside `reviewer`. The cost value must be an independently supportable upper bound for one selected session. An optional `localHarness` stays pinned to the same host configuration. The review preflight binds the available native client controls and exact supervisor. Environment credentials for approved disposable-profile routes stay outside the configuration. [Reviewer client and host requirements](claude-reviewer.md), [accounting and harness configuration](openspec-review-configuration.md).

## Other role bindings and OpenSpec openers

Optionally include `roles` with `orchestrator`, `implementer` and `helper` (null when unused) and the approved `worksetRoots`. Their tuples retain explicit client, provider, model, reasoning effort, file pin, and version policy. Normal version comparison uses the audited floor and any supplied maximum or exact pin. An explicit comparison opt-out still requires the observed version, containment and effective settings. Setup emits pinned `roles.json` and an OpenSpec opener snippet with the approved root identities. Import the snippet only under the operator's OpenSpec configuration authority.

The separately qualified [exclusive worker runtime](worker-runtime.md) defaults to native Codex workspace-write. To select Antigravity, use `client: "agy"`, `provider: "google"`, an explicit model and effort, and a checked exact version pin in `roles.implementer`. Use the separate paired host and set `implementer: "agy"` in the assignment. Detection and setup only establish the configured identity. The runtime requires independent offline and separately granted live controls for the host, executable, private profile, containment and native conversation. [Antigravity headless reference](https://antigravity.google/docs/cli/headless/).

The paired reviewer uses an independently pinned Direct-CLI configuration. Frozen assignments keep their original pinned package and evidence. The verified integrated parent selects the review proof. If the external host pin carries `proofLevel`, match that selection and retain the exact host SHA-256. Choose the external authentication binding for Claude OAuth or Grok native login. Grok can also use an explicit key with its disposable profile. Qualify the selected runtime, auth route and Grok concurrency independently. Use the one-file probe only under its own finite grant. [Direct-CLI independent review](claude-reviewer.md).
