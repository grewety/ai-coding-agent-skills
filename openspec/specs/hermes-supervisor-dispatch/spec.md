---
metadata_version: 1
artifact: spec
capability: hermes-supervisor-dispatch
---
# hermes-supervisor-dispatch Specification

## Purpose

Ensure a Hermes director checks the identity of the Supervisor receiving a private project query, even when several projects share one vault.

## Requirements

### Requirement: Resolve the selected private binding

Trusted code SHALL pair the verified canonical vault root with the explicit project key. `readBindings()` SHALL validate repositories, return only the product array and accept a safe optional `hermes_profile` per product in both formats. `_meta/local.md` SHALL require `projects:` and permit only validated `roles:`, `downstream_wikis:` and `hub_wiki:` as extra keys. Only the body section `## Async Decision Gate & Orchestrator` SHALL supply the optional `- wiki: <profile>` override.

#### Scenario: Private wiki override coexists with product bindings

- **WHEN** a vault includes `- wiki: vault-lead` in the designated body section and has two registered products
- **THEN** the wiki candidate is `vault-lead` and `readBindings()` still returns only the two products with their own settings

#### Scenario: Ambiguous wiki override

- **WHEN** the designated section contains duplicate or malformed wiki declarations
- **THEN** wiki dispatch fails closed without using the default convention

#### Scenario: Unrelated body text

- **WHEN** a wiki line appears only in another section
- **THEN** it neither enables Hermes supervision nor changes the `wiki-supervisor` convention

#### Scenario: Two projects share a working directory

- **WHEN** Hermes supervision is selected for key `web` bound to `example/storefront` and key `ops` bound to `example/platform` with override `ops-lead` in the same vault
- **THEN** the candidates are `storefront-supervisor` and `ops-lead` respectively, regardless of model suggestions or entry order

#### Scenario: The wiki has no product repository

- **WHEN** the director explicitly selects the vault's own `wiki` project without a repository or override
- **THEN** the candidate is `wiki-supervisor` and no product checkout is required

#### Scenario: Identity cannot be resolved

- **WHEN** the root is unverified, the key is missing, unknown or ambiguous, a product lacks its repository, or an override is unsafe, empty or names `default`
- **THEN** the check refuses dispatch without falling back to another profile

### Requirement: Verify configured Hermes supervision before use

The preflight SHALL run `hermes profile describe <profile>` only for a selected product with `hermes_profile`, a wiki with the designated body override or an explicit Hermes Supervisor selection. It SHALL require a successful, unambiguous plain-text description with exact vault and project tokens and the full owner/repository token for a repository-backed project.

#### Scenario: Environment probe verifies configured routes

- **WHEN** `node scripts/wiki.mjs env-probe --json` reads configured rows or `envProbe` receives an explicit Hermes Supervisor option for a project
- **THEN** `envProbe` SHALL use `scaffold-paths.mjs` to resolve the verified vault root from the supplied root or cwd together with each applicable project key and report readiness separately for each pair
- **AND** a missing profile, `default` or missing vault, project or applicable repository token SHALL fail readiness and block dispatch without fallback

#### Scenario: No Hermes configuration

- **WHEN** an agy or Codex route has no selected Hermes configuration, even if another project has an override
- **THEN** the JSON result for that route is `skip` and absence of Hermes does not fail the route
- **AND** that route makes zero Supervisor profile or dispatch calls (`hermes profile describe` or `hermes chat`)
- **AND** the existing `tools.hermes` inventory still probes `hermes --version` when available without enabling supervision

#### Scenario: A different vault uses the same key

- **WHEN** the description identifies the correct project and repository in a different vault
- **THEN** verification fails and the query stays private

#### Scenario: Missing or misleading evidence

- **WHEN** the executable or profile is absent, the command fails or times out, or a required token is missing, conflicting, a substring match or present only outside the description
- **THEN** no profile is approved and no chat starts

#### Scenario: Matching evidence

- **WHEN** a single description matches every applicable identity token
- **THEN** the check returns the selected profile for this vault and project only, requiring no repository token for the repository-free wiki

### Requirement: Preserve dispatch and role boundaries

The director SHALL use only the verified result in `hermes -p <profile> chat --in <vault> --query-file <path> --oneshot` with separate arguments and an owner-private query file. Verification SHALL confer no launch authority.

#### Scenario: Heartbeat and authority are independent prerequisites

- **WHEN** a profile verifies but the heartbeat does not request dispatch or the adoption, grant or exclusive claim is missing
- **THEN** the director starts no Supervisor

#### Scenario: Analyst work is requested

- **WHEN** a B2.2 analyst is needed
- **THEN** neither the default director nor any Supervisor profile may host that analyst
