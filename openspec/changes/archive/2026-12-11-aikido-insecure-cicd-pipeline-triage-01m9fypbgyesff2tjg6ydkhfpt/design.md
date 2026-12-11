---
metadata_version: 1
artifact: design
change: aikido-insecure-cicd-pipeline-triage-01m9fypbgyesff2tjg6ydkhfpt
---
## Context

The public repository uses separate workflows for pull-request checks, manually scheduled benchmarks, Pages deployment and version-tag releases. The publishing workflows already separate read-only builds from jobs with write or ID-token permissions.

## Goals / Non-Goals

Bind publishing to eligible source commits and to outputs from the successful build. Keep managed benchmark execution on upstream main. Preserve verification routing, action pins, and the optional npm authentication modes. Live repository settings and publication are outside the local phase.

## Decisions

- Pages gates the build before checkout and deploys only after the build succeeds. The exact branch check rejects case variants. Compiling the site from the event SHA makes reruns reproducible with respect to the source commit. An attempt-specific artifact name ties deployment to the build output within the same workflow run. The tar creation step rejects links and special files while preserving the hidden discovery endpoint.
- Release verification checks protection, event commit identity and ancestry on `origin/main` before installing dependencies. Publishers recheck the remote tag, including the peeled target of an annotated tag. Releases consume immutable artifact IDs with strict transport and payload digest checks. The npm jobs publish the checked tarball directly with lifecycle scripts disabled and keep extracted files in a dedicated directory.
- Managed benchmark requests must pass an upstream main check before the matrix is generated. GitHub-hosted requests retain support for other refs. CI's shard expressions reference only numeric values emitted from fixed workflow tables. Existing read-only PR permissions, checkout settings, runner selection and path classification remain sufficient.

## Risks / Trade-offs

- The GitHub protection signal reports that a protection or ruleset exists. The repository must restrict creation of version tags to trusted release owners and forbid tag updates and deletions. A workflow embedded in an untrusted ref cannot enforce policy against modifications to itself. Pages environment and managed-runner access controls are also repository settings.
- A release tag outside main fails before install. Operators must integrate the release commit before tagging it.
- A new build attempt uses a new Pages artifact name so it cannot collide with an earlier attempt's immutable upload.
