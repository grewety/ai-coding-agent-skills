---
metadata_version: 1
artifact: design
change: local-structured-role-config-and-rotation-01mb33xhr64wmfesc5w6fbrwr1
---
# Private role configuration and successor launch

## Context

The standalone runtime has no YAML dependency. bindingDeclarations currently accepts one projects section. Project registration replaces the full header, while rotation defaults the agent and zero-touch mode before building arguments. Adding a reader alone would lose preferences on registration and mask configured false values.

## Goals / Non-Goals

Provide one private document contract across bootstrap, project updates, diagnostics, operator edits and rotation. Keep Driver, presets, second opinion and wiki discovery descriptive. Leave Supervisor package code, grants, repository policy and release propagation unchanged.

## Decisions

### Read a bounded YAML subset

Extract a focused local-config module. Split top-level sections with source spans, retaining the existing canonical inline JSON array and block sequence parsers for required projects. Keep bindingDeclarations returning project entries and extend readBindingDocument with validated optional sections. Preserve platform-specific declarations separately from resolved paths and retain per-project diagnostics and records-root handling.

Proposed synthetic example using registered wiki identifiers for discovery:

```yaml
---
projects: []
roles:
  supervisor:
    agent: codex
    model: example-2
    effort: high
    zero_touch: false
  driver:
    agent: claude
    model: example-1
    effort: medium
  planning:
    agent: codex
    effort: high
  mechanical:
    agent: agy
    effort: low
  reviewer:
    second_opinion:
      client: claude
      model: example-1
      effort: high
downstream_wikis:
  - sample-docs
hub_wiki: sample-hub
---
```

Use optional leaves in nonempty mappings. Supervisor also accepts profile. Planning and mechanical use Driver fields. Require a real boolean for zero_touch. Accept a unique list of downstream identifiers and a single hub identifier using project-key syntax. Never resolve them as paths or contact them. Reject unknown or duplicate keys, aliases, tags, merges, unsupported nesting, null leaves and ambiguous scalars. Keep prose opaque.

Validate decoded tokens and direct API and CLI inputs identically. Require bounded ASCII identifiers starting with an alphanumeric and continuing with alphanumerics, dots, underscores or hyphens. Reject double dots, separators, controls, whitespace, quoting tricks, option prefixes and shell syntax. Restrict agents to supported identities and aliases and effort to documented client values. Preserve existing profile and forbidden-flag checks. Fail with field names only.

For Hermes dispatch, readBindings() continues to return only products. A rotation profile cannot replace a product hermes_profile or the designated Markdown wiki override. Both current capability specs remain reserved for separately authorized archive promotion.

### Preserve unrelated bytes

Route local-config through wiki.mjs. Show only validated roles and discovery identifiers. Set one allowlisted dotted role leaf, for example `wiki.mjs local-config set roles.supervisor.effort high`. Parse boolean input strictly. Refuse missing documents on set and direct operators to bootstrap. Never include project paths, the body or raw rejected input in output.

Check canonical vault identity, ignore and index state, safe parents, regular unlinked file and owner privacy before access. Use bounded reads and existing private I/O primitives without changing record-io. Serialize writers, edit only the targeted span, reparse, and recheck identity, source bytes and privacy before atomic sibling replacement with private permissions or Windows ACLs. Refuse races and clean up failed staging. Preserve line endings and body. Conversely, scaffold project updates replace only the projects span. Keep initial projects-only scaffolds valid. Avoid whole-document serialization because it discards operator content.

Doctor and env-probe use the same validator even with zero projects. Preserve optional absence and existing binding diagnostics, distinguish malformed settings from absence and classify project encoding independently of section order.

### Resolve once before rotation side effects

Use a shared resolver for direct builder calls and executeRotation. Read a verified local snapshot once per operation. Preserve omitted CLI fields until resolution. Validate the full document, including fields that will be discarded, and all overrides before selection. Resolve the agent from explicit --agent, then roles.supervisor.agent, then legacy agy. Never infer settings from prose or ambient model variables.

Treat an absent `roles.supervisor.agent` as legacy `agy` when computing the effective stored agent. Normalize aliases before comparing `--agent` with that effective stored agent. For the same client, CLI flags override individual stored fields. When the explicit agent differs from the effective stored agent, discard stored model, effort and profile together. Use only explicit --model, --effort and --profile values for those fields and otherwise leave the target client defaults intact. Switching to Hermes requires an explicit valid --profile.

Resolve zero_touch independently across agent changes. Explicit --zero-touch wins over the stored boolean, which wins over the legacy default true. Stored true matches that default and adds no authority. Stored false narrows the launch unless explicitly overridden. Running rotate still requires a separate Supervisor grant.

| Agent | Arguments |
| --- | --- |
| agy, claude including claude-code | Emit supplied --model and --effort pairs before the prompt. |
| codex | Insert -m MODEL and -c model_reasoning_effort="EFFORT" as separate option/value pairs before --. Preserve Core flags and working directory. |
| hermes | Require a validated profile for -p before chat. Preserve pane delivery and independent profile verification. |
| grok and grok-build | Preserve legacy launches. |

Reject unsupported model or effort combinations for Hermes and Grok. Keep adapter argv and quoted command forms equivalent. Preserve dry runs, pause and deadline checks, verified successor startup, pointer delivery and caller retention on failure.

## Risks and verification

Use isolated vaults and injected runners. Compare exact argv and command rendering, including partial overrides and Core mode. Run each case through the builder and CLI.

| Stored → explicit | Expected selection |
| --- | --- |
| absent → claude | Drop stored model, effort and profile because Claude differs from the effective agy default. |
| absent → agy | Retain stored client fields unless explicitly overridden. Verify model and effort in the launch arguments. |
| agy → claude | Omit stored model, effort and profile. With only --model supplied, leave effort at the Claude default. |
| agy → grok | Drop stored client fields and use Grok defaults. Reject unsupported explicit flags. |
| claude → claude-code | Retain stored model and effort except for individually overridden fields. |

Repeat with stored false, an explicit true override, and absent settings. Check that malformed discarded fields still fail and switching to Hermes without an explicit valid profile fails. Exercise CRLF, repeated edits, stale sources, links, tracked or exposed files, malformed sections, traversal and shell payloads. Assert unchanged bytes and zero launch or cleanup on refusal. Verify diagnostics with synthetic secret and path sentinels.

Before freeze and after implementation, remeasure 55/60 package files, wiki.mjs at 45,964 bytes, scaffold.mjs at 45,833 bytes and scaffold-paths.mjs at 898 lines. Extract cohesive routing and parsing helpers to keep scripts below 46,000 bytes and 900 lines. Keep SKILL.md (18,433 bytes) below 20,400 bytes and within 500 lines. The AGENTS chain uses 24,574/24,576 bytes. Add no prose there. Register helpers in wiki-runtime.mjs with historical ownership support and test isolated installation, upgrade and refusal of unmanaged collisions across shipped formats.

## Migration and rollback

Projects-only vaults need no migration. Upgrade all readers before adding optional sections because older readers reject additional top-level keys. Replace the sole-key guidance in onboarding and align the vault template with section-preserving project updates. Record the helper in 1.43.0 runtime provenance. Operators can add settings incrementally. Before reverting to a projects-only reader, privately back up the note and remove optional sections while preserving projects and prose. Never commit the backup.
