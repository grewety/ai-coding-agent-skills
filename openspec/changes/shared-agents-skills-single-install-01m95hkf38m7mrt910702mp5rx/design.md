---
metadata_version: 1
artifact: design
change: shared-agents-skills-single-install-01m95hkf38m7mrt910702mp5rx
---
# Design

## Context

The installer already validates complete packages, discovers selected native configurations, and preflights every package before staging. Its native targets are keyed by client name. Sharing the same directory requires a destination identity independent of client selection. Hermes has categorized paths and per-profile registrations, which remain separate from native routing.

## Goals / Non-Goals

**Goals.** Plan one physical operation per package and canonical destination, retain client attribution, and surface conflicts using the same preflight for previews and live runs.

**Non-goals.** Runtime client configuration or precedence changes, arbitrary filesystem discovery, installed-profile cleanup, extra client selectors, and public package or lock schema changes are outside the design.

## Decisions

### Record delivery and discovery separately in the client table

Each row records `supportsSharedAgentsSkills`, the shared and dedicated routes as applicable, and other user-level discovery paths. Preserve existing configuration detection, selector defaults, and home-root isolation. OpenCode and Pi have observation-only rows. Kilo uses the fail-safe dedicated guidance with no implicit installer selection.

| Client | Evidence for shared discovery | Portable route | Dedicated or secondary discovery |
| --- | --- | --- | --- |
| Codex | Yes, Codex 0.172.0 | `~/.agents/skills` | `~/.codex/skills` |
| Antigravity (`agy`) | Yes, Windows 1.5.25. Its installed changelog records support from 1.5.20 | `~/.agents/skills` | `~/.gemini/config/skills`, with documented preference over the shared copy |
| Claude Code | No, 2.1.337 | `~/.claude/skills` | Dedicated path only for this baseline |
| Grok | No, 1.0.100 | `~/.grok/skills` | Also reads `~/.claude/skills` |
| OpenCode | Shared support confirmed in the brief and upstream discovery docs | Shared, guidance and warnings only | `~/.config/opencode/skills` and `~/.claude/skills` |
| Pi | Shared support confirmed in the brief and upstream discovery docs | Shared, guidance and warnings only | Default `~/.pi/agent/skills` |
| Kilo | Unverified on the qualification host | Dedicated guidance only | `~/.kilo/skills` or legacy `~/.kilocode/skills`, according to the native client |

The table records the supported discovery baseline as of 2026-12-06. The OpenCode and Pi observations carry no pinned machine-local runtime version and grant no write target. The installer remains a filesystem copy command. Documentation describes the Antigravity version baseline and asks operators to verify discovery for their installed build before relying on sharing. The table does not launch clients or infer support from the presence of a configuration directory. [OpenCode skill discovery](https://opencode.ai/docs/skills/) and [Pi skill discovery](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/skills.md).

### Keep the package exception local to the installer

Use the optional string `metadata.local-install-client` in a validated `SKILL.md` to name one existing native install selector. The absence of that key makes the package portable. An invalid value fails before staging. A named client receives the package in its dedicated directory if selected, and other native clients receive no planned copy. Hermes continues to install every validated package with its existing path and provenance rules. Use synthetic packages for exception tests.

The installer can read the validated source file with the existing YAML dependency after canonical discovery. `discoverSkillPackages` currently returns a fixed projection and the well-known builder serializes that projection into the public index. Keep routing metadata local to avoid exposing a new index field. The package source remains a normal complete package. Verify package and script scanning compatibility through the existing packaging and security paths without edits to distribution code or the nine current package sources.

### Group physical writes after safety checks

Resolve each eligible native route under the selected user home. Validate its directory chain and source and checkout boundaries before deriving a canonical identity, including paths whose final components are absent. Use filesystem-aware path equivalence for existing ancestors and native case handling where relevant. Merge equal native package destinations, recording all client names on one entry and keeping a single staging location and backup operation. Native equivalence cannot collapse separate Hermes profile registration duties. Treat incompatible destination or backup ownership as a preflight conflict.

Build the plan, diagnostics, and write totals from the grouped entries. Preserve full package staging before first activation, recheck paths and expected destination state at activation, and retain per-entry rollback and partial-failure reporting. Explicit historical purge keeps its existing allowlist and registration behavior. Preserve access to historically managed retirement targets, including Antigravity's old dedicated route, deduplicate equivalent retirement operations, and leave discovery-only directories outside purge authority.

### Report two kinds of cross-path conflicts

Evaluate the current and projected package paths in known user-global discovery directories. Diagnostics name the affected client, package, and competing paths. A stale off-route copy for a selected shared client is an update-gated conflict. It includes a former dedicated copy of a portable package or an existing shared copy of a package moving to an explicitly declared dedicated route. A path required by another selected client is treated as a discovery warning where both copies are required to serve those selections. Grok and observed OpenCode can also have advisory conflicts with a pre-existing secondary copy on a different client's route.

Dry-run shows the grouped destinations, physical counts, advisory warnings and blockers without writes. A non-dry run without `--update` stops before writes on blocking collisions. With `--update`, replace and back up only planned destinations and report any stale off-route copies that remain. Do not follow symlinks in observation paths. If an unsafe or unreadable path prevents deciding a selected client's update-gated conflict, fail preflight and identify the unresolved path. Scope advisory observation to known paths in the selected native home, with no traversal of project directories or arbitrary client configuration.

## Risks / Trade-offs

- Multiple documented discovery roots can expose more than one candidate even when each client has just one planned route. Grok needs its dedicated route, Claude Code needs its own, and OpenCode can discover both the Claude and shared directories. Describe these as discovery or precedence conflicts and retain the copies required by clients. Upstream OpenCode documents resolution by skill ID, so a warning does not imply two executions. [OpenCode precedence](https://opencode.ai/docs/skills/).
- Existing packages can include local edits. Changing route does not establish ownership of an off-route package. Preserve the existing package and surface the exact path for review. Replacement at an active destination keeps the full prior package in its destination backup batch.
- The same-name check is rooted in the known local installation layouts. Document that custom paths, project discovery and runtime options can affect which package a client loads.

## Migration Plan

Preview the chosen clients and check which destinations and conflicts are reported. Stop affected agents before an authorized update. The update refreshes or installs the selected copies and prints backup locations for replacements. Off-route copies remain visible in conflict diagnostics until an operator separately reviews and resolves them. A manual rollback uses the recorded destination backup and a separately authorized restore. Previewing and testing use scratch homes.
