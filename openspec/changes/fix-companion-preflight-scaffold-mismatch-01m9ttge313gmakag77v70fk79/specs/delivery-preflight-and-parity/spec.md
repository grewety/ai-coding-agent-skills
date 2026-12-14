## MODIFIED Requirements

### Requirement: Mechanical companion preflight
Preflight SHALL admit only repository-declared companions. Before scope filtering, companion discovery SHALL reject traversal, paths under `openspec/changes/`, the declaring package's canonical `${skill}/SKILL.md` and any path under `skills/` that is not a descendant of the exact declaring package. Preflight SHALL require regular Git files for selected companions, identify exact version and inventory assertions for scoped skills and verify each mechanical edit independently.

#### Scenario: Scoped version update
- **WHEN** a scoped skill package requires a declared version or inventory companion
- **THEN** preflight reports the exact affected assertions and permits only mechanical edits within the declared companion set.

#### Scenario: Product scope expansion
- **WHEN** a product script, reference or test outside approved scope is changed without an authorized mechanical basis
- **THEN** preflight reports scope drift and stops.

#### Scenario: Integrated wiki declaration
- **WHEN** discovery reads the integrated root declaration for `skills/delivery-operations/wiki-delivery-sync`
- **THEN** its selected package includes `skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs` even if the script has no matching assertion
- **AND** discovery scoped only to OpenSpec Delivery succeeds without selecting that wiki companion.

#### Scenario: Invalid declaration
- **WHEN** `skills/<category>/<pkg>` declares a sibling file (`skills/<category>/<pkg>.md`), a file in a different package (including `skills/<category>/<pkg>-other/...`), its own canonical manifest (`skills/<category>/<pkg>/SKILL.md`), a traversal path or a path under `openspec/changes/`
- **THEN** discovery rejects the declaration before scope filtering, even when the declaring package is outside the requested scope.

#### Scenario: File proof is absent
- **WHEN** a selected companion is missing, a directory or a symbolic link at the required revision
- **THEN** preflight rejects the companion.

#### Scenario: Declaration cannot authorize its own version evidence
- **WHEN** a package declares its own `${skill}/SKILL.md` as a companion
- **THEN** discovery rejects the declaration before scope filtering.

#### Scenario: Declared script lacks edit proof
- **WHEN** a proposed edit changes a declared script's logic without an exact mechanical assertion
- **THEN** verification rejects the edit even though discovery admitted the script path.
