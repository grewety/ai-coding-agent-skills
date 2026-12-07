---
metadata_version: 1
artifact: design
change: upgrade-github-actions-node24-pins-01m97ge7vtyn83pak0phzd16pe
---
# Design

## Context

Read-only GitHub API queries resolved configure-pages v6.0.0, deploy-pages v5.0.1, upload-artifact v7.0.2 and download-artifact v8.0.2 to the proposed SHA and returned an action manifest declaring Node.js 24. Workflow comments use the major versions required by the CI supply-chain check. The checkout v6 and setup-node v5 commits already declare Node.js 24.

## Goals

Preserve immutable action references, existing credential boundaries and both artifact handoffs.

## Decisions

- Configure Pages v6 retains the v5 input and output definitions. Deploy Pages v5 retains the default artifact name `github-pages` and the `page_url` output. Its polling interval now starts a backoff schedule.
- Upload Artifact v7 adds `archive` with a default of true. Keep that default so the Pages artifact remains a ZIP containing the root-level `artifact.tar`, and the release upload can still include each complete asset directory. GitHub's upload-pages-artifact wrapper also uses v7 with ZIP archiving for its single TAR.
- Download Artifact v8 retains download by name into the workspace and adds `skip-decompress` with a default of false. The release consumers continue to receive extracted files at workspace root. Digest mismatches fail by default in v8, before the workflows' existing checksum checks.
- Verify pin format and reject the four retired SHAs offline. Existing tests continue checking artifact contents, permissions and tag guards.

## Verification

Run strict OpenSpec and repository metadata validation, plus the focused publishing and release-notes tests. Hosted CI and observation of the next Pages deployment require separate authorization.
