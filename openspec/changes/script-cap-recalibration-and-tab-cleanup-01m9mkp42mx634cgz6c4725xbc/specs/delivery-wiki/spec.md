## MODIFIED Requirements

### Requirement: Ship a complete modular wiki runtime
Include all internal modules in skill/npm/starter vault. Scripts SHALL be ≤50,000 B (warn at 46,000 B). Wiki skill ≤38 files
#### Scenario: Exercise a packaged runtime
- WHEN supported distribution init then wiki command
- THEN all extracted modules; keep flags/output/exit codes/path validation
#### Scenario: Preview an upgrade from the previous runtime inventory
- WHEN proved vault has prior inventory
- THEN recognize it, preview added managed modules, reconcile unowned conflicts pre-write
