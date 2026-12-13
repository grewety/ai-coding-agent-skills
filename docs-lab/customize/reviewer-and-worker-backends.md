# Configure reviewers and workers

Separate the model that coordinates work from the client that implements it and the reviewer that judges it.

## Choose roles

| Role | Responsibility |
| --- | --- |
| orchestrator | Own the plan, decisions and task and Git writes |
| implementer | Make delegated source edits within the approved workspace |
| helper | Supply narrowly scoped support when explicitly selected |
| reviewer | Independently assess sealed material in a fresh read-only session |

Replace `PACKAGE` with the absolute path to a complete openspec-delivery or autonomous-implementation-review package. Run `node PACKAGE/scripts/detect-agents.mjs` for read-only discovery. Check client paths and versions. Unknown capabilities require qualification.

## Preview a host binding

Prepare a private request outside the repository. Replace the directory and model with approved values. The reviewer is a top-level field. Optional `roles` entries for orchestrator, implementer and helper use explicit client, provider, model, effort and version pins with approved `worksetRoots`.

```json
{
  "schemaVersion": 2,
  "directory": "/absolute/private/review",
  "versionedReviewBudget": true,
  "reviewer": {
    "client": "claude",
    "model": "claude-sonnet-4-6",
    "reasoningEffort": "medium",
    "timeoutMs": 300000,
    "packetConcurrency": 1
  }
}
```

Preview the exact files and hashes with the first command. Only run the second with the reviewed digest and explicit external write permission.

```sh
node PACKAGE/scripts/setup.mjs REQUEST.json
node PACKAGE/scripts/setup.mjs REQUEST.json --confirm PREVIEW_SHA256
```

Read back the generated `host.json` and any separate `roles.json`. Keep the pins read-only for execution. Check model family, executable, authentication route, proof level and spending authority before [review](../guides/independent-review.md).

## Orca setup prompt

Use the [Orca site](https://orca.dev/) and the installed CLI guides for the selected host.

```text
1. Inspect my host read-only. Check https://orca.dev/ for the intended distribution and preview installation or configuration before asking for separate approval. Do not start a GUI for discovery.
2. From the release-train-supervisor package run node scripts/orca-driver-adapter.mjs resolve. Verify the resolved executable and version. With that executable read skills get orca-cli and skills get orchestration. Stop on ambiguity.
3. Request permission for a disposable live test. Match the workspace, terminal and pane IDs, linked worktree path, branch and HEAD against Git. Verify native input and read back a harmless unique response in the same session.
4. Prove a bounded wake-up reaches the same Supervisor and can be retired. Record versions and missing evidence privately. Stay read-only on any gap. Never dispatch work under this prompt.
```

Check off executable identity, live pane readback, native interaction and monitoring independently. On Windows verify terminal transport and wait support for the exact Orca and client versions. A hook alone proves none of these.

## Herdr setup prompt

Use the [Herdr site](https://herdr.dev/) and choose the intended runtime explicitly.

```text
1. Inspect https://herdr.dev/ and local executable paths and versions. Preview any install or profile edits for approval. Select standalone or Core explicitly.
2. For the standalone CLI inspect herdr tab --help, herdr pane list and herdr agent list. Verify attachment and match the tab, pane, agent and working directory to the intended checkout.
3. For Windows Core verify native pwsh, hc.exe, Core ID and exact client profile. Request separate permission for a live test with an isolated Core session, client home, checkout, records and cache. Keep personal profiles untouched.
4. Only in an approved test verify original terminal readback, native interaction, process settlement and bounded monitoring. Report gaps privately and remain read-only if unqualified. Do not dispatch.
```

Before a regular run verify the approved linked worktree and HEAD, session identity, client lifecycle and a separate phase grant. Keep Windows standalone interaction disabled without pinned evidence. Core transport alone cannot qualify an implementer.

## Isolate a worker

Use a dedicated client home, clean linked worktree and fresh conversation. Keep authentication separate from packet files. Codex is the default exclusive worker. Antigravity requires an explicit `agy` assignment, exact version, one worker and independent offline and live qualification. On Windows qualify Core and the native client separately, including terminal readback and Job settlement. Stop if ownership or process settlement is uncertain.

## Isolate optional Hindsight memory

Start with external memory disabled. If an operator authorizes episodic memory for a Supervisor, configure Hindsight as an external MCP service on that host. The skills do not provision a server, create banks or install credentials.

| Host policy | Scope |
| --- | --- |
| Single-Bank URL Lock | Bind the client to `/mcp/<repo-slug>/` for exactly one repository. Verify the endpoint and deny access to sibling banks. |
| Multi-Bank | Use `wiki-shared` only for approved cross-project observations. Keep repository details in the corresponding restricted bank. |

Use `tools`-only mode. Disable `auto_recall` and `auto_retain` so no context enters a session automatically. Give Drivers and Reviewers no memory mounts, inherited connections or injected recollections. Keep credentials such as `HINDSIGHT_API_KEY` in the host secret store. Exclude credentials, host-local `_meta/local.md`, private records and raw handovers from memory access and ingestion.

Inspect each role’s actual tool inventory in a fresh session. Stop if a restricted role sees memory tools or a Supervisor can reach an unintended bank. Treat recalled observations as hints and recheck Git, the vault and current grants before acting.
