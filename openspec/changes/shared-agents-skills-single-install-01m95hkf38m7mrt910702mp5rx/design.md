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

**Documentation scope.** In `README.md`, update `### Copy every local package to global agent profiles` and the `### Codex`, `### Kilo`, and `### Pi` subsections of `## Advanced: native directory installation` as applicable. Keep `tests/native-installation.test.mjs` aligned with those recipes. The parallel #260 sections, delivery-operations guidance, and version pins are outside this scope.

## Decisions

### Record delivery and discovery separately in the client table

Each row records `supportsSharedAgentsSkills`, the shared and dedicated routes as applicable, and other user-level discovery paths. Preserve selector defaults and home-root isolation. Detect Codex only from `~/.codex`. In an Antigravity-only home with `~/.gemini` and no `~/.codex`, an explicit qualified Antigravity install may create `~/.agents`. A later default run still omits Codex, and explicit Codex selection still fails detection. OpenCode and Pi have observation-only rows. Kilo uses the fail-safe dedicated guidance with no implicit installer selection.

| Client | Evidence for shared discovery | Portable route | Dedicated or secondary discovery |
| --- | --- | --- | --- |
| Codex | Yes, Codex 0.172.0 | `~/.agents/skills` | `~/.codex/skills` |
| Antigravity (`agy`) | Conditional on a verified installed version of at least 1.5.20. The Windows 1.5.25 changelog records that threshold | `~/.agents/skills` when verified, otherwise `~/.gemini/config/skills` | `~/.gemini/config/skills`, with documented preference over the shared copy on the verified baseline |
| Claude Code | No, 2.1.337 | `~/.claude/skills` | Dedicated path only for this baseline |
| Grok | No, 1.0.100 | Reuse the planned `~/.claude/skills` copy of the same portable package when Claude Code is selected, otherwise `~/.grok/skills` | Reads both `~/.grok/skills` and `~/.claude/skills` |
| OpenCode | Shared support confirmed in the brief and upstream discovery docs | Shared, guidance and warnings only | `~/.config/opencode/skills` and `~/.claude/skills` |
| Pi | Shared support confirmed in the brief and upstream discovery docs | Shared, guidance and warnings only | Default `~/.pi/agent/skills` |
| Kilo | Unverified on the qualification host | Dedicated guidance only | `~/.kilo/skills` or legacy `~/.kilocode/skills`, according to the native client |

The table records the supported discovery baseline as of 2026-12-06. The OpenCode and Pi observations carry no pinned machine-local runtime version and grant no write target. [OpenCode skill discovery](https://opencode.ai/docs/skills/) and [Pi skill discovery](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/skills.md).

For selected and detected Antigravity, resolve the installed executable once and run a bounded, noninteractive version query with no shell or session launch. Use `agy --version` if it returns the installed binary's version reliably. Compare parsed release components to 1.5.20. Missing executable, timeout, unreadable or ambiguous output, an unverified prerelease, and a release below 1.5.20 all use the dedicated route. Report the observed version or reason, the threshold, and the chosen route in both preview and live plan output. Inject the version resolver in scratch tests so qualification and fallback coverage is independent of the host's installed binaries.

### Keep the package exception local to the installer

Use the optional string `metadata.local-install-client` in a validated `SKILL.md` to name one existing native install selector. The absence of that key makes the package portable. An invalid value fails before staging. A named client receives the package in its dedicated directory if selected, and other native clients receive no planned copy or attribution. With both clients selected, `local-install-client: claude-code` credits Claude Code alone at `~/.claude/skills`, even though Grok can discover that path at runtime. `local-install-client: grok` credits Grok alone at `~/.grok/skills`. Hermes continues to install every validated package with its existing path and provenance rules. Use synthetic packages for exception tests.

The installer can read the validated source file with the existing YAML dependency after canonical discovery. `discoverSkillPackages` currently returns a fixed projection and the well-known builder serializes that projection into the public index. Keep routing metadata local to avoid exposing a new index field. The package source remains a normal complete package. Verify package and script scanning compatibility through the existing packaging and security paths without edits to distribution code or the nine current package sources.

### Group physical writes after safety checks

Resolve package eligibility before assigning routes. For each portable package with a planned Claude Code copy, assign Grok to that same copy if Grok is selected. Derive this from the whole plan so selector order does not affect the result. A Grok-only selection keeps the dedicated route. Explicit package exceptions are resolved before this reuse rule and cannot inherit an additional client.

Resolve each eligible native route under the selected user home. Validate its directory chain and source and checkout boundaries before deriving a canonical identity, including paths whose final components are absent. Use filesystem-aware path equivalence for existing ancestors and native case handling where relevant. Merge equal native package destinations, recording all client names on one entry and keeping a single staging location and backup operation. Native equivalence cannot collapse separate Hermes profile registration duties. Treat incompatible destination or backup ownership as a preflight conflict.

Build the plan, diagnostics, and write totals from the grouped entries. Preserve full package staging before first activation, recheck paths and expected destination state at activation, and retain per-entry rollback and partial-failure reporting. Explicit historical purge keeps its existing allowlist and registration behavior. Preserve access to historically managed retirement targets, including Antigravity's old dedicated route, deduplicate equivalent retirement operations, and leave discovery-only directories outside purge authority.

### Report two kinds of cross-path conflicts

Evaluate the current and projected package paths in known user-global discovery directories. Diagnostics name the affected client, package, and competing paths. A stale off-route copy for an eligible package is update-gated when a selected client moves to a reused route or between shared and dedicated routes. This includes a pre-existing Grok copy when the combined plan credits Grok to Claude Code, as well as a shared copy that still conflicts with a selected client's dedicated route. An existing Claude copy in a Grok-only run is a secondary discovery warning. Observed OpenCode can warn about its overlapping discovery roots without acquiring a write target.

Dry-run shows the grouped destinations, physical counts, advisory warnings and blockers without writes. A non-dry run without `--update` stops before writes on blocking collisions. With `--update`, replace and back up only planned destinations and report any stale off-route copies that remain. Do not follow symlinks in observation paths. If an unsafe or unreadable path prevents deciding a selected client's update-gated conflict, fail preflight and identify the unresolved path. Scope advisory observation to known paths in the selected native home, with no traversal of project directories or arbitrary client configuration.

## Risks / Trade-offs

- OpenCode can discover both the Claude and shared directories even when the installer creates one discoverable copy for each selected agent in a clean plan. Report this overlap for the observed OpenCode configuration. OpenCode documents resolution by skill ID. [OpenCode precedence](https://opencode.ai/docs/skills/).
- Existing packages can include local edits. Changing route does not establish ownership of an off-route package. Preserve the existing package and surface the exact path for review. Replacement at an active destination keeps the full prior package in its destination backup batch.
- The same-name check is rooted in the known local installation layouts. Document that custom paths, project discovery and runtime options can affect which package a client loads.

## Migration Plan

Preview the chosen clients and check which destinations and conflicts are reported. Stop affected agents before an authorized update. The update refreshes or installs the selected copies and prints backup locations for replacements. Off-route copies remain visible in conflict diagnostics until an operator separately reviews and resolves them. A manual rollback uses the recorded destination backup and a separately authorized restore. Previewing and testing use scratch homes.
