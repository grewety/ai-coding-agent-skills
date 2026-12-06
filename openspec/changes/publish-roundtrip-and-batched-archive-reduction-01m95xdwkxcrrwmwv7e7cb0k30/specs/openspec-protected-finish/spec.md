## ADDED Requirements

### Requirement: Review an implementation candidate before publication

Protected integration SHALL require passing local gates and independent read-only review of the exact implementation SHA before the first push or PR. The Driver SHALL settle locally fixable findings and renew exact-head gates and independent review for a changed head before publishing it.

#### Scenario: An unpublished candidate changes

- **WHEN** a finding, target rebase or companion reconciliation changes the candidate SHA before publication
- **THEN** the Driver renews exact-candidate gates, independent review and the applicable readiness evidence before publication.

#### Scenario: Cosmetic follow-up after publication

- **WHEN** an edit only changes wording or formatting and contributes no runtime signal or acceptance correction
- **THEN** the Driver holds the edit without another push, preserving the existing candidate and required checks.

#### Scenario: Hosted-only measurement

- **WHEN** local execution cannot provide a required hosted measurement
- **THEN** a separate bounded grant identifies the reason, exact experiment head, permitted triggers, spend and deadline before activation
- **AND** the final implementation head still requires passing gates, independent review and protected checks.

### Requirement: Verify one protected closure for an authorized wave

An adopting project SHALL require separate batch authority after at least two Supervisor-coordinated implementation PRs have merged to `main`. The batch SHALL preserve each member's exact implementation and integrated gate evidence, receipt, spec promotion, archive and issue acceptance. The closure SHALL contain only verified OpenSpec records and committed delta promotions.

#### Scenario: Wave members qualify for one closure

- **WHEN** every wave member has verified protected integration and passing gates at the named shared base
- **THEN** the Driver runs `openspec archive <id> --yes` for every member, verifies the authorized committed delta promotions, stamps identity on newly created specs, verifies the canonical byte-preserving archive moves and includes each member's independently pinned factual receipt.
- **AND** the Driver verifies the exact `openspec/**`-only closure history and diff, runs `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue`, `npm test` and `npm run build` on the exact closure SHA, then obtains fresh independent read-only Direct-CLI worktree review of that SHA covering every member's archive, receipt and promotion before publication.
- **AND** the protected closure PR uses factual `Refs #<issue>` for each verified issue, with no closing keywords in its body or commits, and requires exact-head `verify`, applicable Aikido and review checks, and default-branch merge readback.
- **AND** after protected merge and verified readback of matching specs, archive and receipt for every member, the Driver explicitly closes each verified issue with `gh issue close` under the closure grant and reads back its closed disposition.

#### Scenario: Batch proof or protection is incomplete

- **WHEN** authority, member identity, merge and integrated-gate evidence, a receipt, archive move, expected promotion, exact closure evidence or protection is missing, mismatched or uncertain
- **THEN** finish stops at the affected boundary, retains the known evidence and reconciles the existing batch before retrying.
- **AND** the two-PR single-change route and historical replay retain their existing `finish-readiness.mjs`, `change-guard.mjs`, `protected-finish.mjs` and `review-candidate.mjs` `relocatedPlan` behavior.

## MODIFIED Requirements

### Requirement: Bounded protected closeout resume

Under `finish`, delivery SHALL bound waits for exact reviewed PR head checks, reuse PRs and advance eligible chapters once. `continue` reuses the grant and verified remote state.

#### Scenario: Same-head checks complete

- **WHEN** authorized checks and reviews pass on the reviewed SHA
- **THEN** perform protected merge, integrated gates, scope-bound spec promotion, record-only archive, acceptance-bound issue closure and cleanup, skipping completed merges.
- **AND** run full tests and exact closure gates before archive publication and require fresh exact-closure review unless the integrated policy admits the verified schema-2 deterministic record-only proof.

#### Scenario: Wait stops

- **WHEN** required checks or deploy gates fail, human action is needed, the head changes or time expires
- **THEN** pause with exact head, evidence, reason and protection or ruleset checks, and seek bounded disposition for optional queues without requiring or rerunning them.

#### Scenario: External verification and preview

- **WHEN** a push could trigger external automation, external or paid tests are requested, or a preview needs review
- **THEN** require a per-run grant before activation with target, cases, built-artifact-only exposure and cost or credits, show the preview URL and honor human pauses.
- **AND** use loopback, tear down tunnels immediately and separately authorize retries.

#### Scenario: Supervisor-coordinated wave closeout

- **WHEN** verified integrated policy explicitly adopts the Supervisor route and separate authority covers a wave of at least two implementations
- **THEN** the exact-head reviewed and gated implementation PRs may merge through protection with `Refs #<issue>`, deferring archive, spec promotion and issue closure to the separately authorized batch after all members merge.
- **AND** require full local gates and fresh independent read-only factual Direct-CLI worktree review of the exact closure SHA and publish the protected closure PR with factual `Refs #<issue>` and no closing keywords in its body or commits.
- **AND** require protected `verify` and Aikido checks as applicable, default-branch merge readback and verified per-member spec, archive and receipt readback before explicitly closing each verified issue with `gh issue close` under the closure grant and reading back its closed disposition.
