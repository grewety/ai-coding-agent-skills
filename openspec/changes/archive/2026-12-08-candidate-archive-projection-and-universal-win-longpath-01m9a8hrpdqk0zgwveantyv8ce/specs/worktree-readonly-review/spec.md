## MODIFIED Requirements

### Requirement: Windows native Python supervisor path
The repository runner SHALL use the native extended-length namespace for Windows Python supervisor script paths of 240 characters or longer.
The shared supervisor SHALL apply the same handling to working directories and
reviewer executable paths for all transports and deadlines. It SHALL forward
cancellation and require native settlement before reporting quiescence.
#### Scenario: Long script path
- WHEN the repository runner invokes its Windows Python supervisor with a long script path
- THEN use the namespaced path, preserving an existing namespace and valid UNC form
#### Scenario: Cancel a live Windows review
- WHEN a live Claude, Codex or AgY review uses a long path and receives cancellation
- THEN the native supervisor cancels and settles the process tree at standard or extended deadlines
