---
metadata_version: 1
artifact: proposal
change: wiki-bootstrap-cli-and-releases-01m8xb9zt2xdxnrrf76amyk78e
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/189
---

## Why

People starting a delivery wiki need a short, previewable setup path on Linux, macOS and Windows. Versioned downloads should let them reproduce a known starter, verify its bytes and see what changed before upgrading.

## What Changes

- Add POSIX shell and PowerShell installers to the GitHub Pages distribution and versioned GitHub Releases. Verify the selected starter ZIP before extraction, preview vault and optional project setup, then require confirmation or an explicit affirmative option.
- Package `@grewety/delivery-wiki` for `npx` from the exact canonical skill runtime and scaffold. Keep it independently usable from its npm tarball.
- Generate release notes and asset checksums from repository and build metadata. Add a version-tag release workflow and a separately gated npm publishing job.
- Give the README a short quick start and assign each onboarding, operations and bootstrap topic one documentation owner. Preserve the portable skill, version pins, and checked launch examples.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` gains verified hosted bootstrap, an npm entry point and synchronized onboarding guidance.
- `ci-supply-chain` gains deterministic release notes and tag-gated release publication.

## Impact

The build extends existing Pages and ZIP output with two installer scripts. The CLI targets Node 22+ and Git on Linux, macOS and Windows. Existing skill ZIPs, discovery packages, Claude installation, vault formats, and native `wiki.mjs` entry points retain compatibility. The local outcome prepares and verifies release inputs and configuration. Publishing a tag, GitHub Release or npm package requires separate authority. Post-ship edits to the separate delivery wiki repository require separate authority as well.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver verified shell, PowerShell and npm bootstrap paths for the canonical delivery wiki, deterministic versioned release inputs, and synchronized quick-start documentation.",
  "scope": ["scripts/build-distribution.mjs", "scripts/build-release-notes.mjs", "scripts/installers", "scripts/AGENTS.md", "packages/delivery-wiki-cli", ".github/workflows", ".github/AGENTS.md", "skills/delivery-operations/wiki-delivery-sync", "docs/getting-started.md", "docs/delivery-operations.md", "docs/claude-installation.md", "docs/openspec-installation.md", "docs/openspec-workflow.md", "README.md", "AGENTS.md", "CHANGELOG.md", ".claude-plugin/marketplace.json", "openspec/specs/delivery-wiki/spec.md", "openspec/specs/ci-supply-chain/spec.md", "tests/wiki-bootstrap-installers.test.mjs", "tests/release-notes.test.mjs", "tests/claude-packaging.test.mjs", "tests/well-known-skills.test.mjs", "tests/documentation.test.mjs", "tests/publishing.test.mjs"],
  "invariants": ["Both hosted installers verify SHA-256 before extraction or execution. A missing checksum entry or mismatch leaves the target untouched.", "Both installers and the npm CLI preserve exclusive creation, symlink and collision refusal, and gitignored private _meta/local.md separation.", "The wiki-delivery-sync skill remains the sole canonical scaffold. The npm tarball and starter ZIP derive their scaffold from it without logic forks.", "Ordinary CI and npm test stay offline and credential-free. Version-tag release jobs have minimal permissions. Contents write is isolated to GitHub Release publication and ID-token write to the configured npm publish job, which skips unconfigured forks.", "Documentation deduplication preserves standalone portability, companion version pins and canonical launch examples.", "Document local evidence separately from verified live release or npm publication.", "Bump both the wiki skill and delivery-operations bundle from 1.6.0 when the canonical package changes. Keep the skill within 50 files and each promoted current spec within 45000 bytes."],
  "nonGoals": ["Homebrew, Scoop or Winget packaging.", "Existing user vault modifications outside separately confirmed canonical upgrade or baseline establishment.", "Automatic issue creation, remote repository edits or Git pushes during bootstrap.", "Creating a tag, publishing a GitHub Release or npm package, or editing the separate wiki repository during local delivery."],
  "adaptableAssumptions": ["Equivalent platform-native download, hashing and ZIP extraction utilities may be used if the scripts enforce the same verification order and target safety.", "The deterministic packaging and release rendering mechanism may change within the approved path scope and preserve the specified outputs."],
  "acceptance": ["Static build emits install.sh, install.ps1, delivery-wiki-starter.zip and both checksum inventories while retaining existing discovery and Claude artifacts.", "Offline fixture runs prove checksum refusal, mutation-free dry runs, canonical path safety and byte-for-byte scaffold and baseline parity with equivalent inputs and a controlled clock. Validate PowerShell syntax and fixtures where available and record platform coverage.", "The offline npm pack dry run lists a self-contained executable package with the supported lifecycle commands and version/help.", "Tests verify complete deterministic release notes, aligned tag/npm versions, tag-only publication and least-privilege workflow configuration.", "README documents all three bootstrap routes, download-and-inspect and follow-up commands. Canonical runbooks and synchronized documentation retain navigation and authority boundaries.", "All declared gates pass, current specs reflect the deltas, and the exact local candidate receives independent review before finish readiness."],
  "gates": [["npm", "test"], ["npm", "run", "build"], ["npm", "pack", "./packages/delivery-wiki-cli", "--dry-run", "--offline"], ["openspec", "validate", "--all", "--strict"], ["npm", "run", "validate:openspec", "--", "--require-issue"], ["git", "diff", "--check"]],
  "localAuthority": {"commits": true, "stop": "After separate exact approval and local grant, stop at verified local finish readiness or on scope, evidence, authority or budget drift. Publication and cross-repository closeout require separate authority."},
  "budgets": {"minutes": 30, "corrections": 3}
}
```
