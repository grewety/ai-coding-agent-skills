---
repository: example-org/sample-widget
project_key: sample-widget
project_path: projects/sample-widget
vault_root: "<canonical-vault>"
---

# Private repository pointer example

## Hindsight (off by default)

Only interactive pairing may opt into the single bank `<hindsight-origin>/mcp/<repo-slug>/` without a bank override header. Use `memory_mode: "tools"`, `auto_recall: false`, `auto_retain: false`. Keep the origin in the ignored local copy and resolve `<local-secret>` privately through the host secret store.

Use only as a format example. Set the actual canonical vault root in this repository's ignored, untracked `_meta/local.md`. Verify the reciprocal vault entry before using the route.
