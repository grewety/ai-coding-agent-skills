## ADDED Requirements

### Requirement: First project onboarding and private workspace setup

The distribution SHALL provide a chronological sample project across the site and repository guides and distinguish package execution, vault-local execution and separately installed global commands. Setup prompts SHALL preserve explicit write and dispatch authority.

#### Scenario: New user follows the sample

- **WHEN** a reader follows the acme-notes quickstart
- **THEN** a flowchart and steps show host checks, core and optional skill installation before project initialization, the change worktree and optional sibling vault
- **AND** each command identifies its working directory and file effects or read-only behavior

#### Scenario: No global wiki installation

- **WHEN** documentation tests scan fenced command blocks in both guide trees
- **THEN** wiki command examples use npx @grewety/delivery-wiki or the initialized vault's node scripts/wiki.mjs unless explicitly qualified for global installation

#### Scenario: Agent prepares a supervised workspace

- **WHEN** a reader uses the setup prompts and synthetic vault frontmatter
- **THEN** host, OpenSpec, skills and vault setup start with inspection and require previews, ignore and index checks and explicit approval before private writes
- **AND** `_meta/local.md` stays gitignored and examples contain no secrets or real user home paths
- **AND** Orca (https://orca.dev/) and Herdr (https://herdr.dev/) prompts distinguish discovery from live qualification and separate dispatch authority including Windows Core where applicable
