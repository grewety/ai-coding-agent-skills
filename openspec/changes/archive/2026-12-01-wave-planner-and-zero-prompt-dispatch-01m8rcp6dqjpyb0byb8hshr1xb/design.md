---
metadata_version: 1
artifact: design
change: wave-planner-and-zero-prompt-dispatch-01m8rcp6dqjpyb0byb8hshr1xb
---

# Design

## Goal Contract

Deliver deterministic, read-only wave planning and a Supervisor decision flow for the approved scope. The native outcome covers implementation, tests, current specs and all affected documentation and packaging companions.

### Scope and invariants

The wiki command accepts `wave-plan [--project <name>] [--max-drivers <n>] [--json] [--emit-prompt]` and help. Inspect open next briefs, dependencies, pairwise existing overlap checks, project parallel companions and promotable wiki later observations. Recommend maximal disjoint eligible waves, deterministically ordered, within the driver limit; explain excluded candidates. A dependency must be satisfied before concurrent selection. Missing or invalid scope or dependency metadata, unresolved identity, or a failed overlap check cannot establish safe parallelism. When no pair is safely disjoint or metadata is incomplete, recommend the highest-priority eligible single brief and identify the exact blocker, provided an eligible brief exists. If none exists, return an empty recommendation and the reason. Define priority and stable tie breaks explicitly from available brief data, with a deterministic fallback; do not infer safety from absent fields. Later wiki observations are an observation track, not a Driver launch.

The command never writes briefs, Git state or issues. The Supervisor invokes JSON planning for a request to plan the next wave or a resume with empty now, and offers option 1 recommended wave, option 2 top single, option 3 inspect/adjust when a target exists. Use the sequential fallback only when the planner recommends it; an excluded overlap alone does not displace a safe recommended wave. If no brief is eligible, offer inspection without a selectable dispatch target. Selection does not grant dispatch authority: revalidate current state, confirmation and each existing phase grant before launch. No automatic Driver launch is authorized by planning.

### Exclusions and adaptable assumptions

Do not replace static getting-started prompts, add a second task authority, or change existing overlap safety semantics. Existing brief formats may need backward-compatible optional fields; absent metadata must be reported, not guessed. Resolve the exact representation and ordering against existing parser and fixtures without weakening the invariants. Preserve private pointer and path safeguards. Limit each affected skill to 50 files and each script to 65,536 bytes.

### Gates and authority

Exercise deterministic ordering, dependencies, pairwise overlap, incomplete metadata, single fallback, limits, observation separation, help and output modes, read-only snapshots, and Supervisor decision/authority behavior in isolated fixtures. Run affected packaging and documentation checks, strict OpenSpec validation, metadata validation and `npm test`; run build as appropriate to packaging changes. Existing phase, review, publication and installation boundaries apply. This draft grants no implementation or publication.

## Risks and decisions

Maximal does not mean maximum cardinality: use a specified deterministic algorithm and explain its ordering. Stale metadata may invalidate a recommendation; dispatch requires fresh readback. Invalid paths, cycles, unknown dependencies and ambiguous project bindings must fail closed with actionable diagnostics. Retain the existing overlap implementation as the safety authority rather than duplicating weaker path comparisons.
