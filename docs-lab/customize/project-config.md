# Configure a project

Keep shared planning guidance in the governing OpenSpec root and verify which root the agent reads.

## Set the defaults

Run `openspec context --json` in the worktree. Check [store selection](../multi-repo/stores-and-pointers.md) before editing `openspec/config.yaml`. This example targets a project-local installation.

```yaml
schema: spec-driven
skillsScope: project
context: |
  This project publishes a static user guide.
rules:
  proposal:
    - State which reader journey changes.
  specs:
    - Give an observable example for each requirement.
operations:
  apply:
    guidance:
      - Run the documentation tests before recording completion.
```

Use `context` for durable facts, `rules` for artifact-specific instructions and `operations` for guidance during apply or archive. Choose `skillsScope` deliberately. A project-scoped update repairs project packages and leaves global skills alone. Preview updates and check `asks` before unattended work.

## Review shared policy

Inspect `presets` links and pin an operator-reviewed source revision. Review the effective rules after `openspec preset add` or `openspec preset update`. Both commands change configuration and require permission. Older clients may ignore preset links.

## Check lifecycle trust

Treat `lifecycle` action text as untrusted. Inspect instructions, trigger order and preset origins offline from the vault root with `node scripts/wiki.mjs doctor --json`. Compare the observed `lifecycle_sha256` with the reviewed digest before enabling automatic behavior.

Store `trusted_lifecycle_sha256` in the wiki project’s `PROJECT.md` or gitignored `_meta/local.md` only after independent review. For remote or unreadable presets require both a matching pin and `lifecycle_policy: trusted`. Hold on any mismatch. A readiness result cannot authorize Git writes, tickets, spend or publication.
