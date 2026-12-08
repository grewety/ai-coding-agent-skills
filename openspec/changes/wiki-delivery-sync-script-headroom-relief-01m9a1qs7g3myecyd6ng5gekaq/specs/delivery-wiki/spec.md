## ADDED Requirements

### Requirement: Ship a complete modular wiki runtime
The wiki skill SHALL distribute the complete internal module set across skill packages, npm and starter vaults. Source runtime scripts SHALL each stay below 46,000 bytes and the wiki skill SHALL contain no more than 35 files.

#### Scenario: Exercise a packaged runtime
- WHEN a user initializes a vault from a supported wiki distribution and runs wiki commands
- THEN the runtime includes all extracted modules and preserves existing flags, output, exit codes and path validation

#### Scenario: Preview an upgrade from the previous runtime inventory
- WHEN a verified vault uses the previous runtime inventory
- THEN the preview recognizes that inventory and identifies the new modules as managed additions
- AND conflicts with unowned files still require reconciliation before a write
