## ADDED Requirements

### Requirement: Offline wave drift audit

The wiki SHALL prepare deterministic requests for canonical capabilities in the wave's shipped brief scope, accept cited results without editing product files, and stage only confirmed divergences with explicit brief authority.

#### Scenario: Select a wave
- WHEN shipped briefs share scope keys or contain none
- THEN request each distinct capability once, ignore none and include untouched specs only with explicit --all-specs

#### Scenario: Reconcile results
- WHEN the writer receives confirmed cited findings
- THEN retain findings in the recap and skip duplicates in Now, Next and Later under the writer lock

#### Scenario: Clean audit
- WHEN every request returns zero findings
- THEN produce no drift briefs
