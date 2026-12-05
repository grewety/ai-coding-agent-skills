## MODIFIED Requirements

### Requirement: Explicit workflow authority
The package SHALL act only for adopted OpenSpec scope, never infer authority from installation or create another CAP/CHG tracker.

#### Scenario: Planning and delivery boundaries
- WHEN legacy skills or records exist
- THEN preserve them in place
- WHEN only planning is authorized
- THEN withhold the executor, task execution, Git publication and integration
- AND isolate authorized scaffolding, follow plan-commit policy and verify separate execution and publication authority

#### Scenario: Router chaining
- WHEN the router chains workflows or opt-in Lifecycle Actions offer auto or suggest guidance
- THEN grant zero Git, GitHub, ticket, spend or publication authority
- AND require ULID naming, charter-v1 review, frozen approval, Driver-only task/Git writes and separate finish
- AND stop dependent steps and identify missing skills
- AND route archive to `/openspec-delivery finish` and leave the change active until authorized

### Requirement: Bounded breaking-upgrade discovery
Planning SHALL allow bounded probes of breaking dependency, runtime and CLI assumptions before contract lock, within local planning authority.

#### Scenario: Observe real behavior
- WHEN sources conflict or lack evidence
- THEN probe in disposable scratch with credential-free HOME, USERPROFILE, XDG_CONFIG_HOME and caches, with no writes to the source repository or installed profiles
- AND use results for planning only, without execution acceptance or external authority
