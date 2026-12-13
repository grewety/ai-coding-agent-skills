---
metadata_version: 1
artifact: design
change: hermes-supervisor-profile-binding-01m9rs7mhm3630wn6djqgwn4hn
---

## Context

`readBindings` accepts canonical JSON and restricted YAML in private `_meta/local.md`. Every product row currently requires a repository, checkout root and project path. Consumers depend on that shape. The Supervisor reference uses one fixed profile for all heartbeat results.

The base contains 39 wiki package files out of 42. `wiki-env-probe.mjs` measures 45,991 bytes and `scaffold-paths.mjs` measures 32,201. The delivery-wiki and release-train-supervision specs measure 35,995/36,000 and 33,979/34,000 bytes respectively. A dedicated capability isolates the new dispatch contract.

## Goals / Non-Goals

Give a local scheduler one deterministic check it can call before passing a private query to Hermes. Keep existing product readers, non-Hermes routes and offline setup usable. Leave profile creation, live qualification, analyst scheduling and dispatch execution outside this change.

## Decisions

### Resolve at the director boundary

Keep `projects:` as the only frontmatter key in `_meta/local.md`. Extend the optional product fields in `readBindings()` with `hermes_profile` for both canonical JSON and restricted YAML. Keep the product array return shape. Preserve duplicate, unknown-key, path and store checks. Reject empty, non-string, option-like or path-like names, whitespace, controls and case variants of `default`. Invalid overrides block dispatch even if a convention would work.

Parse the verified Markdown body separately, following the section-based approach of `noteOwnership()`. Recognize a single `- wiki: <profile>` line under `## Async Decision Gate & Orchestrator` up to the next heading. Ignore lines in other sections. Reject duplicate or malformed declarations and apply the same safe-name checks. This lets older readers consume a wiki override without any frontmatter change. Upgrade readers before adding the optional product field because older runtimes reject unknown product keys.

Use the verified vault root (cwd only as a root input) to read that vault's private bindings. Require the exact selected project key. Treat the vault's own `wiki` as a separate repository-free target without inserting a partial product into the returned product list. Refuse ambiguous collisions with a product called `wiki`. For a product, verify the bound repository and take the final component of its owner/repository identity. A valid selected override precedes the derived name. Neither directory names nor query text select the profile.

### Report readiness in the environment probe

`node scripts/wiki.mjs env-probe --json` calls `envProbe` in `wiki-env-probe.mjs`. Use the shared resolver in `scaffold-paths.mjs` for each requested (verified vault root, project key) pair. In a full inventory use each row's own key, including the synthetic wiki row. Only that row uses the Markdown override. With explicit Hermes selection and no override, use `wiki-supervisor`. Keep product store previews separate. Support an explicit Hermes Supervisor option in the programmatic probe input bound to one key. No new CLI flag is needed.

Report `pass`, `fail` or `skip` per project for Hermes supervision. A declared override or explicit Hermes selection requires verification. A missing profile, `default` or missing vault, project or applicable repository evidence blocks readiness. Surface failures in JSON and pending actions. Preserve invalid private configuration as a blocker even if parsing yields no products. Only a pass for the requested pair can supply a dispatch profile. On unconfigured agy or codex hosts report `skip` and make no Supervisor profile or dispatch calls. Keep the existing `tools.hermes` inventory and `hermes --version` probe unchanged. A detected executable never opts a project into supervision.

### Check the description immediately before handoff

The director calls the check for the selected project with an explicit Hermes option or its configured profile. Otherwise skip `hermes profile describe` and chat for that project. Use bounded, shell-free argv with a timeout and output limit. Hermes 1.0.3 supplies plain text for `profile describe`. Parse only the description field, rejecting missing, repeated or malformed fields and conflicting profile identity. Document a single token convention in onboarding and the playbook, with exact labeled values for canonical vault root, project key and applicable full repository. Preserve paths containing spaces. Ignore unrelated display fields as evidence. Fail closed on unknown output and report the failed field without echoing private output.

Feed the verified name and same vault directly into the documented chat argv. Recheck on retries or binding changes. Preserve the SOUL.md governance override, authenticated decisions, heartbeat, reconciliation, adoption, claim and spend checks. Keep the B2.2 analyst in a distinct role. A profile description records configuration intent and cannot prove host isolation or authority.

### Ship the check with the existing runtime

Keep resolver and verifier in `scaffold-paths.mjs`. Move small pure helpers there if needed to fit the probe wiring below 46,000 UTF-8 bytes with 39 of 42 wiki files. Document optional syntax with portable examples that leave Hermes disabled by default. Update both skill versions, bundle and wiki CLI pins, scaffold ownership, release notes and affected companion tests together. Preserve historical inventories and installed user files.

## Risks / Trade-offs

A renamed repository or changed CLI display can block a legitimate dispatch. Require fresh matching evidence after private correction. A shared slug across owners can produce the same candidate, so test full repository mismatches and explicit overrides. Exercise both binding formats, independent vaults, wiki, invalid names, command failures, misleading descriptions and skipped routes with synthetic bindings and a recording fake runner. Assert exact argv and absence of chat on failure. Check generated package bytes, counts and pins through the affected suites and build.
