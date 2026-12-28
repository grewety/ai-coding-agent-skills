## MODIFIED Requirements

### Requirement: Restrict managed native runners to verified owner events

The workflow SHALL emit `use_blacksmith=true` only for verified comparisons
in `grewety/ai-coding-agent-skills` on a push to `refs/heads/main` or
a pull request whose head repository exactly matches the workflow repository.
Event fields used by the classifier SHALL enter through environment variables.
The classifier SHALL emit one fixed native matrix as JSON for the downstream
job and preserve the focused verification path.

#### Scenario: An owner event selects native verification

- **WHEN** a verified main push or same-repository pull request in the canonical repository takes the native route
- **THEN** the classifier outputs `use_blacksmith=true` and the fixed fifteen-job Blacksmith matrix

#### Scenario: Trust cannot be established

- **WHEN** a fork pull request, a run outside the canonical repository, missing trust metadata, or a recoverable comparison error takes the native route
- **THEN** the classifier outputs `use_blacksmith=false` and the fixed ten-job GitHub-hosted matrix
- **AND** native verification requests no Blacksmith runner
