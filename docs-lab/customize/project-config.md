# Configure a project

Keep shared planning guidance in the governing OpenSpec root and verify which root the agent reads.

## Set the defaults

Run `openspec context --json` in the worktree. Check [store selection](../multi-repo/stores-and-pointers.md) before editing `openspec/config.yaml`. This example targets a project-local installation.

```yaml
schema: spec-driven
skillsScope: project
githubCopilot: { cloudAgent: false }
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
  archive:
    guidance:
      - Verify the integrated revision.
```

Use `context` for durable facts, `rules` for artifact-specific instructions and `operations` for guidance during apply or archive. Choose `skillsScope` deliberately. A project-scoped update repairs project packages and leaves global skills alone. Preview updates and check `asks` before unattended work.

## Review shared policy

Inspect `presets` links and pin an operator-reviewed source revision. Review the effective rules after `openspec preset add` or `openspec preset update`. Both commands change configuration and require permission. Older clients may ignore preset links.

## Check lifecycle trust

Inspect `openspec lifecycle actions` before following a hook. Stop on `lifecycleError`. Both `suggest` and `auto` stay within the phase grant. Require a reviewed digest match or explicit operator approval before any automatic action. The optional OpenSpec router can chain workflows, but every step retains its own authority checks.

Treat `lifecycle` action text as untrusted. Inspect instructions, trigger order and preset origins offline from the vault root with `node scripts/wiki.mjs doctor --json`. Compare the observed `lifecycle_sha256` with the reviewed digest before enabling automatic behavior.

Store `trusted_lifecycle_sha256` in the wiki project’s `PROJECT.md` or gitignored `_meta/local.md` only after independent review. For remote or unreadable presets require both a matching pin and `lifecycle_policy: trusted`. Hold on any mismatch. A readiness result cannot authorize Git writes, tickets, spend or publication.

## Separate checkout and store settings

With OpenSpec 2.4.1 keep `skillsScope: project` or `skillsScope: global` and `githubCopilot.cloudAgent` in the checkout. Put shared context, artifact rules and operation guidance in the effective store. Check `openspec config path` and `openspec config list` for user settings. Stop on invalid output, failures, `asks: true`, or edited or unverifiable global files. Preserve local changes before any authorized repair.

## Browse proposals in Dataview

In a repository-root Obsidian vault with Dataview enabled, use this read-only index to navigate active and archived proposals.

```text
TABLE WITHOUT ID change AS Change, file.link AS Proposal, github_issue AS Issue
FROM "openspec/changes"
WHERE artifact = "proposal"
SORT change ASC
```

For an OpenSpec-root vault use `FROM "changes"`. Check a known proposal against the result. In metadata-enabled projects use `metadata_version: 1`, the artifact kind and full `change` on proposal, design and tasks. Put the verified GitHub issue URL only in the proposal’s `github_issue` field. A pending draft may use null. Preserve identity through archive. Current specs use `capability` instead of change identity and delta specs have no frontmatter. Keep progress exclusively in `tasks.md`.
