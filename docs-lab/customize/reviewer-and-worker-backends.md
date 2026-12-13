# Configure reviewers and workers

Separate the model that coordinates work from the client that implements it and the reviewer that judges it.

## Choose roles

| Role | Responsibility |
| --- | --- |
| orchestrator | Own the plan, decisions and task and Git writes |
| implementer | Make delegated source edits within the approved workspace |
| helper | Supply narrowly scoped support when explicitly selected |
| reviewer | Independently assess sealed material in a fresh read-only session |

Run `node PACKAGE/scripts/detect-agents.mjs` from a complete delivery or reviewer package. Check client paths and versions. Unknown capabilities require qualification.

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

## Isolate a worker

Use a dedicated client home, clean linked worktree and fresh conversation. Keep authentication separate from packet files. Codex is the default exclusive worker. Antigravity requires an explicit `agy` assignment, exact version, one worker and independent offline and live qualification. On Windows qualify Core and the native client separately, including terminal readback and Job settlement. Stop if ownership or process settlement is uncertain.
