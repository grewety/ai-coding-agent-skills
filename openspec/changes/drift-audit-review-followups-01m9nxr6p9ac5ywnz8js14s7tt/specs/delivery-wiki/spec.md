## MODIFIED Requirements

### Requirement: Offline wave drift audit

The wiki SHALL prepare deterministic requests for canonical capabilities in the wave's shipped brief scope, accept cited results without editing product files, and stage only confirmed divergences with explicit brief authority.

#### Scenario: Select a wave
- WHEN a wave record includes `shipped_change_ids` without an audit flag
- THEN request each distinct shipped capability once, ignore `none` and include untouched specs only with explicit `--all-specs`

#### Scenario: Cite missing behavior
- WHEN a requirement lacks an implementation
- THEN accept a citation to the requirement and a real line in the tracked module where the behavior belongs

#### Scenario: Reject unsafe evidence
- WHEN any summary contains a private path, account identifier or vault hygiene violation
- THEN reject the response before writing a recap or brief and omit the offending text from the error

#### Scenario: Reconcile results
- WHEN the writer receives confirmed cited findings
- THEN retain findings in the recap, include the checked summary in each new Later brief and skip duplicates in Now, Next and Later under the writer lock

#### Scenario: Fail closed
- WHEN scope or product binding is uncertain, responses are incomplete, findings or citations are invalid, or the brief writer cannot read an active lane entry
- THEN stop before staging any drift brief

#### Scenario: Clean audit
- WHEN every request returns zero findings
- THEN produce no drift briefs
