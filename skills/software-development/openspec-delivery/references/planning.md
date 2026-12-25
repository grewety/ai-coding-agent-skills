# Planning and project setup

## Router and store prerequisites

- Review CLI/native workflows separately. Installation and host execution are external.
- With the optional OpenSpec 2.4.2 router, apply the adopting
  project's naming, charter review and frozen approval requirements at each
  routed step. Stop dependent steps when a required workflow skill is missing.
  Router chaining and opt-in `auto` or `suggest` Lifecycle Actions grant no
  Git, GitHub, ticket, spend or publication authority. Preserve Driver-only Git
  and task writes. Route archive through separately authorized
  `openspec-delivery finish`. Project-scoped `openspec update` repairs project
  packages without updating global skills. Isolate credential-free HOME,
  USERPROFILE and XDG_CONFIG_HOME for compatibility probes.
- Use optional presets only with operator-reviewed pins. Older CLIs silently
  ignore preset links. Review `openspec preset add`, `openspec preset update`
  and `openspec preset extract` before use. Preset rules and Lifecycle Actions
  grant no Git, GitHub, ticket, spend or publication authority.
- Use `checkout: dedicated` only for parallel isolation. Verify `--store <id>`
  and the path before authorized `openspec store bind` or `openspec store unbind`.
  Stop on broken store configuration. The Driver alone writes Git and the
  repository's native `tasks.md`, the sole task authority.
- Respect 2.4.2 `skillsScope` and store `operations`. Inspect
  `openspec update --dry-run --json`. Stop on `asks: true`, invalid data,
  failures or edited/unknown global files. For 2.4.2 read-only readiness,
  the Supervisor readiness probe accepts a sole `legacy-artifacts` note only
  with empty changes and failures, global changes absent or empty and all
  legacy artifacts verified as tracked `.windsurf/workflows/openspec-*.md`
  pointers to local `skills/.../SKILL.md` via bounded, link-free regular files.
  Other legacy markers, possible command directories or a global Codex prompts
  directory block this exception. Keep routes intact.
  Setup stops on prompts. Preview grants no writes. Never auto-pass `--force`.
  `openspec init --force` and `openspec update --force` require explicit Operator Decision Card approval.

## Parallel specification and documentation

When project policy selects collision-resistant naming, follow
[change naming](workspace.md#change-names-and-branches) before upstream proposal scaffolding:
the operator supplies a slug; the agent runs `scripts/change-name.mjs` to generate
one `<slug>-<lowercase-ulid>` name. Use `change/<full-name>` for the authorized
branch through specification, implementation and review. Resolve existing changes
without generating another suffix; ambiguous short names require selection.
Existing names and branches stay unchanged. This is a project-instruction step,
not an upstream CLI hook, adapter modification, branch grant or second tracker.

OpenSpec owns the proposal, delta specs, design and `tasks.md`. This skill does
not author a second specification. For new or revised unfrozen plans, apply
[task authoring](delivery-policy.md#minimum-outcome-task-authoring) to generation and
planning review: the fewest complete outcomes, not procedural checklists or a
fixed task-count target. Never automatically rewrite an approved frozen plan.
For explicitly adopting downstream Intent-Driven projects, use the
[staged ADR and design guidance](delivery-policy.md#intent-driven-adrs-and-design-evidence)
for the native ADR artifact, approved numbered materialization, Mermaid C4
views, state projections and counterexample replay.
Parallel changes need separate checkouts and one Driver each. Plans may name
prerequisites. Implementation waits for their accepted integrated revisions
regardless of ticket state.

When two active changes touch the same capability spec, reconcile the overlap
before either merges. A clean Git merge is not compatibility evidence.

GitHub issues and pull requests are documentation and review records. Proposal-time
creation or reuse of one issue requires both explicit project adoption of that step and
an operator-authorized proposal that includes the bounded issue write.
Otherwise use the separately authorized `document <name>` invocation
in `references/operator-workflow.md#documentation-issue`. PR creation and later issue updates need separate
authority. Link the OpenSpec change and, for a review, the exact
candidate SHA. Do not put the task list in the issue, and do not invent a ticket so a helper command will run. Do not write that the issue is ISO/IEC
27001 compliant. Closing an issue does not archive a change. Archiving a change
does not close an issue unless that documentation write is separately authorized.
For metadata-enabled projects, bind the verified issue URL in proposal frontmatter
before approval and keep it unchanged by default. No PR metadata or second index
is needed. Follow the project's metadata validator; keep identity metadata covered
by the plan digest. An authorized correction after approval requires reapproval.
Archive moves preserve change identity; current specs must not inherit it.
When the project requires frontmatter-free deltas, keep their identity
path-derived and run its metadata checker independently of upstream validation.
Proposal/design/tasks and current specs can carry the project's identity schema. After spec sync, add the schema to newly created current specs
under the same authorized scope and revalidate; native OpenSpec does not add it.

Before a pull request is merged, and before its branch is deleted, require a
verdict from `/autonomous-implementation-review` by a reviewer that did not
implement that candidate. The verdict binds the exact SHA. Disposition every
finding. The Driver cannot review its own candidate. A qualifying schema-2 record-only
closure may use its verified archive-only tree, byte-identical relocation,
receipt lineage and exact closure gates when the integrated policy permits;
otherwise require fresh independent closure review. That verdict is not
a GitHub approving review and not risk acceptance. If the host cannot run a
different reviewer, stop.

Operator receipts require a verified issue. Only two-root
[`--integration-mode external-upstream`](integration.md#foreign-contributions)
allows null. Use `contribute` or `renew-contribution` and stop at contributed.
