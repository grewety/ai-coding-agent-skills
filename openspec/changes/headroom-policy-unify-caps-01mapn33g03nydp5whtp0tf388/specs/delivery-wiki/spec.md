## MODIFIED Requirements

### Requirement: Ship a complete modular wiki runtime
Include all internal modules in skill/npm/starter vault. Scripts SHALL be ≤50,000 B (warn at 46,000 B). Wiki skill ≤60 files
#### Scenario: Exercise a packaged runtime
- WHEN packaged init then wiki command
- THEN all modules present; keep flags/output/exit codes/path checks
#### Scenario: Preview an upgrade from the previous runtime inventory
- WHEN prior inventory proved
- THEN accept, preview new managed modules, resolve unowned clashes pre-write
