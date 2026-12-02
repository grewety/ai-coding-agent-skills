## MODIFIED Requirements

### Requirement: Explicit workflow authority
The package SHALL act only for adopted OpenSpec scope, never infer authority from installation or create another CAP/CHG tracker.
#### Scenario: Planning and delivery boundaries
- WHEN a project retains old skills or records
- THEN do not transfer or rewrite them
- WHEN planning only is approved
- THEN do not authorize executor, Git publication, integration or task execution
- AND authorized proposal scaffolding first prepares an isolated workspace; plan-only commits follow selected policy
- AND check separate authority for implementation and publication
#### Scenario: Router chaining
- WHEN the upstream router chains OpenSpec workflows
- THEN naming, planning review, approval and separate finish authority remain mandatory
