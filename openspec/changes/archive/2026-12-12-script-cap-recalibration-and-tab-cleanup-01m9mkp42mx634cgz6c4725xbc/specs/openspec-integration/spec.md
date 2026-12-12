## MODIFIED Requirements

### Requirement: OpenSpec delivery package headroom
Delivery MUST ship ≤46 files, scripts ≤50,000 B (warn at 46,000 B). Wiki delivery/integration specs MUST stay ≤36,000 B/≤34,500 B respectively.
#### Scenario: Verify the refactored distribution
- WHEN candidate/affected gates
- THEN zero inventory/byte alerts. Keep entrypoints/exports/exit codes/fields/fail-closed checks. No CLI on import. Direct guards resolve linked paths
