---
metadata_version: 1
artifact: design
change: publish-skills-action-pinning-audit-01m8sr03pg7y6wdpamxgtwndbh
---
# Design

## Context

Both existing workflows use full SHA action references and checkout opts out of credential persistence. Publishing is triggered by main pushes and manual dispatch, builds before deployment, and grants Pages and OIDC write permissions only to deploy. The test currently checks a hard-coded pair of workflow names.

## Goals / Non-Goals

Discover all `.yml` and `.yaml` workflow files and apply the existing external action and checkout checks, with fixtures proving discovery and failures. Audit the publishing workflow against the stated controls and verify any replacement SHA against its upstream action. Preserve Pages functionality. No skill, script, or unrelated documentation changes are in scope.

## Decisions

Use deterministic local workflow-directory enumeration rather than a fixed list; preserve local-action handling and version-comment and checkout checks. Exercise added workflow files and mutable or malformed references through isolated fixtures, including both supported extensions. Account for job-level reusable workflow references as well as action steps so mutable external `uses` references cannot evade coverage. Audit triggers and permission inheritance with tests where needed, ensuring untrusted pull request inputs cannot reach deploy. No pin change is necessary if the audit establishes the existing references satisfy the contract.

## Risks / Trade-offs

YAML parsing and discovery must fail closed on malformed workflows and must not silently skip files. Local actions and reusable workflows require correct distinction from external references. Upstream pin verification is evidence separate from offline syntax checks. No change should weaken current assertions to accommodate new cases.

## Verification

Run focused supply-chain tests, `npm test`, `npm run build`, strict OpenSpec validation and `npm run validate:openspec -- --require-issue` on the implementation candidate. Review the exact candidate independently before any authorized integration. Publication remains separately authorized.
