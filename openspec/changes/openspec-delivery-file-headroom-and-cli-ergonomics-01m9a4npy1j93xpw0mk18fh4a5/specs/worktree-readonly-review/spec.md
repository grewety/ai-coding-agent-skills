## ADDED Requirements

### Requirement: Direct Windows Claude launch validation
The repository runner SHALL verify permission and tool flags before rewriting the direct Windows Claude arguments and reject dirty checkouts on that route.
#### Scenario: No-Bash transport receives a dirty checkout
- WHEN direct Windows Claude OAuth is selected and the checkout is dirty
- THEN refuse before launch even with `--allow-dirty`
#### Scenario: Claude adapter metadata is incomplete
- WHEN the generated argument vector lacks a permission-mode or tools flag
- THEN refuse before launching the client

### Requirement: Windows native Python supervisor path
The repository runner SHALL use the native extended-length namespace for Windows Python supervisor script paths of 240 characters or longer.
#### Scenario: Long script path
- WHEN the repository runner invokes its Windows Python supervisor with a long script path
- THEN use the namespaced path, preserving an existing namespace and valid UNC form
