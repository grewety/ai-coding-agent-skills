---
projects:
  - repository: example-org/sample-widget
    project_key: sample-widget
    project_path: projects/sample-widget
    repository_root: "<canonical-checkout>"
---

# Private delivery environment

## Hindsight (off by default)

Only a wiki Supervisor may opt into `<hindsight-origin>/mcp/` with `X-Bank-Id: wiki-shared`. Use `memory_mode: "tools"`, `auto_recall: false`, `auto_retain: false`. Keep the origin in the ignored local copy and resolve `<local-secret>` privately through the host secret store.

## Project Checkouts

- Sample Widget uses the canonical checkout in the binding above. Reciprocal repository pointer verification is pending.

## Runtime State, Config & Worktrees

- After upgrading all readers, optionally set `records_root` or its `_linux`, `_win32` and `_darwin` variants in the private project entry.

- For wiki, inspect the vault-scoped default in private env-probe JSON. Keep any stable vault ID or explicit wiki records path only in the ignored local copy.
- Record verified standalone config, records and worktree roots from the host report.

## Local Host CLIs & Multiplexers

- List observed CLI names and versions. Mark missing tools and unknown versions explicitly.

## Role-Based Agent & Model Routing

- Implementation, review and supervision routes are pending operator selection.
- Upgrade all readers before adding optional `roles:`, `downstream_wikis:` or `hub_wiki:` alongside `projects:`. Keep existing bindings intact. Use `node scripts/wiki.mjs local-config set roles.supervisor.model example-model` with an approved identifier after checking availability. Markdown prose does not select a model.

## Workspace & Worktree Policy

- Wiki workspace: primary checkout. Record the approved runtime and workspace label if configured.
- For each approved product policy, record one entry using the registered project key, such as `- sample-widget: external-adr005`. The other supported mode is `orca-managed`.
- Record the active standalone or Core binding, approved hook source and pending UI steps in this private note.

## Provisioned & Pending on This Host

- Check off verified setup and retain concrete next steps for incomplete checks.
- Keep credentials in the host's designated store.

## Async Decision Gate & Orchestrator

- Notification transport: terminal by default; optional qualified transport.
- Gateway binding: provision privately on the host if enabled.
- Supervisor profile: optional dedicated host-local profile after live qualification.
- For a product, optionally add `hermes_profile` to its private projects entry. For the vault, optionally add a standalone line `- wiki: <profile>` here. With explicit selection the conventions are `<repo-slug>-supervisor` and `wiki-supervisor`.
- Check the single-line description with `hermes profile describe <profile>`. Use `vault=<canonical-root> project=<key> repo=<owner/repository>` for products and `vault=<canonical-root> project=wiki` for the vault.
