## MODIFIED Requirements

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
