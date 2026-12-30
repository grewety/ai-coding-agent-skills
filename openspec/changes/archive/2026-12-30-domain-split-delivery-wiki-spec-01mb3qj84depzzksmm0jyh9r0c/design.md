---
metadata_version: 1
artifact: design
change: domain-split-delivery-wiki-spec-01mb3qj84depzzksmm0jyh9r0c
---
# Design

## Context

The 40,505-byte source at `26febba17c580f5c3b309e77b2ed295ed42651ff` combines the vault lifecycle with three independently evolving workflows. Each whole requirement is the unit of migration. Splitting scenarios would separate constraints from the assertions they govern.

## Goals / Non-Goals

Give each requirement one owner and preserve all text through archive. Leave CLI behavior, packaging, security rules, limits and independent capabilities unchanged. Raising the cap would leave unrelated waves editing the same file.

## Decisions

- Context takes the complete Supervisor query, including read-only boot, exclusions and missing evidence.
- Planning takes wave ranking, overlap and parallel companion checks, structured planner output and both backlog operations. Shared JSON hints and claim observations still cover multiple commands and stay in core.
- Recap takes friction analysis, input validation, offline audit and pinned shadow snapshots. Core keeps the general runtime adoption contract including its seven-answer check, and the orphan exemption for wiki hygiene.
- There are no separate pitfalls budget or readiness-lint requirements in the source. Keep external obligations in their existing capabilities, including `release-train-supervision` and `delivery-wiki-readiness`. Leave `project-brief-review-gate` independent.

## Projection

Use `projectSpec` from `scripts/project-openspec-spec.mjs` as the candidate gate does. Supply the original core or undefined for new specs, the corresponding delta, full change ID and target capability. The archive projection omits new identity frontmatter. Check actual bytes again after adding canonical metadata at authorized archive.

| Capability | Requirements | Scenarios | Projected bytes |
| --- | ---: | ---: | ---: |
| delivery-wiki | 28 | 86 | 31,044 |
| delivery-wiki-context | 1 | 9 | 2,897 |
| delivery-wiki-recap | 4 | 14 | 3,262 |
| delivery-wiki-planning | 5 | 12 | 3,804 |

## Traceability

Every row starts in `delivery-wiki`. The name applies before and after. Normalize CRLF and CR to LF, split at each line starting with `### Requirement: `, include that heading through the next boundary or EOF, and apply JavaScript `trimEnd()` to each block. Preserve internal whitespace. Count lines starting with `#### Scenario: ` and hash each complete block as UTF-8. Reject duplicate names before indexing, compare both name sets and require exact block equality in addition to digest equality.

The four projections reproduce 38 distinct requirements and 121 scenarios, with ten moves, zero omissions, zero duplicate owners and zero changed assertions.

| Requirement before and after | Owner after | Scenarios before → after | SHA-256 before | SHA-256 after |
| --- | --- | ---: | --- | --- |
| Keep release lanes and stable brief identity | delivery-wiki | 3 → 3 | ecbd60d61a7da920a5774f76d149789d204e6b6b40785a91a17736c7832f99f7 | ecbd60d61a7da920a5774f76d149789d204e6b6b40785a91a17736c7832f99f7 |
| Distil verified closeout | delivery-wiki | 6 → 6 | 1fef5b6bee624069b436d066ca07532a8ec90260f729e46071aa5e12e3c609fa | 1fef5b6bee624069b436d066ca07532a8ec90260f729e46071aa5e12e3c609fa |
| Reviewable Change Brief template | delivery-wiki | 1 → 1 | 25430cdef4c9dcc02ca211c6805dbcbeedd4757392efa30693aa1da4baf098db | 25430cdef4c9dcc02ca211c6805dbcbeedd4757392efa30693aa1da4baf098db |
| Route documentation by intent | delivery-wiki | 1 → 1 | ef8812e248f57e0103bea8b6a46dcc59c75d3be3eb74079df861d46fbcffedfe | ef8812e248f57e0103bea8b6a46dcc59c75d3be3eb74079df861d46fbcffedfe |
| Read-only wave recommendations | delivery-wiki-planning | 6 → 6 | cecb710488d95ad71b51c5e5f40dde44eacad3ab5e2faf7ead9b058d7640adaf | cecb710488d95ad71b51c5e5f40dde44eacad3ab5e2faf7ead9b058d7640adaf |
| Priority-aware safe wave planning | delivery-wiki-planning | 1 → 1 | 1eef4147511385d5f60a999fd398139c428267cbaa16334d1664e8c6e0dc896c | 1eef4147511385d5f60a999fd398139c428267cbaa16334d1664e8c6e0dc896c |
| Structured wave handover | delivery-wiki-planning | 1 → 1 | 0f79ae4ed84e9293e2dc64804554cdb55456a4d6d50814dbd669ba4c951a4b86 | 0f79ae4ed84e9293e2dc64804554cdb55456a4d6d50814dbd669ba4c951a4b86 |
| Evidence-based wave recap | delivery-wiki-recap | 4 → 4 | 1f5c8d8924bc898aa6ff3237bcadc63c52bf4311d4fb3f945d0d8b212efa4430 | 1f5c8d8924bc898aa6ff3237bcadc63c52bf4311d4fb3f945d0d8b212efa4430 |
| Minimal train invocation guidance | delivery-wiki | 2 → 2 | f4174f6ef9da53ec259790234b3be2c35fa7e7ad626ef496ab900fb93cb12bee | f4174f6ef9da53ec259790234b3be2c35fa7e7ad626ef496ab900fb93cb12bee |
| Coordinate parallel changes through Git | delivery-wiki | 1 → 1 | 440d8f92bb30020a33b42ac6b38f18aa2e644472676820c413211cc31de66e76 | 440d8f92bb30020a33b42ac6b38f18aa2e644472676820c413211cc31de66e76 |
| Protected brief claim leases | delivery-wiki | 5 → 5 | 50a433e360f07da71c8cace28240a7714a1a0392ff0f386a975d7ae3768b8090 | 50a433e360f07da71c8cace28240a7714a1a0392ff0f386a975d7ae3768b8090 |
| Roster-backed custody and publication | delivery-wiki | 3 → 3 | b62f918350fd594bcc57a23442aedec845e98857e168cdbe80e46dbeac8704cb | b62f918350fd594bcc57a23442aedec845e98857e168cdbe80e46dbeac8704cb |
| Claim observations and refusals | delivery-wiki | 2 → 2 | 980e44a5c61532b696c6e302f152ea19f47ab34c793c0d8bc4050fb630da5a6a | 980e44a5c61532b696c6e302f152ea19f47ab34c793c0d8bc4050fb630da5a6a |
| Ship a complete modular wiki runtime | delivery-wiki | 2 → 2 | 860b9d0aa6086641ceef02d56bdc7c71b348cb194211c97ab1548e098e7f15ac | 860b9d0aa6086641ceef02d56bdc7c71b348cb194211c97ab1548e098e7f15ac |
| Private portfolio scheduling | delivery-wiki | 1 → 1 | 17a17e78c2821909fe3a12e20612809e52c1c40397907ed48a59ba8553f4c589 | 17a17e78c2821909fe3a12e20612809e52c1c40397907ed48a59ba8553f4c589 |
| Offline portfolio observations | delivery-wiki | 2 → 2 | 7474ce1b95caf8f76f2a779587e8c741491f1a1e5cb128ff79f8d5659fbb5559 | 7474ce1b95caf8f76f2a779587e8c741491f1a1e5cb128ff79f8d5659fbb5559 |
| Trusted public GitHub issue intake | delivery-wiki | 4 → 4 | 290d85af006d1c4b538d2cee0a4c249efd474b5a794f8750e8267a26d198d12e | 290d85af006d1c4b538d2cee0a4c249efd474b5a794f8750e8267a26d198d12e |
| Offline wave drift audit | delivery-wiki-recap | 7 → 7 | 72e0097f5d6e955d49776cf4b5c6fe7cf31c8c8a9373e529eeb0e32729c88a3d | 72e0097f5d6e955d49776cf4b5c6fe7cf31c8c8a9373e529eeb0e32729c88a3d |
| Operational vault runtime | delivery-wiki | 3 → 3 | c149b91e0769573f7eb7d0cef83c45d78523c80441b6261aab716d247b436de9 | c149b91e0769573f7eb7d0cef83c45d78523c80441b6261aab716d247b436de9 |
| Complete wiki runtime across domain splits | delivery-wiki | 5 → 5 | 980c905f6d8d86b7fd79d9f94f66a26b533e9382f968e4f27340038a9c15ca6b | 980c905f6d8d86b7fd79d9f94f66a26b533e9382f968e4f27340038a9c15ca6b |
| Advisory wiki JSON handoffs | delivery-wiki | 2 → 2 | 7f02547c108c530ae5dcf0670d6b65a9851f5e6ec408a02f5e759ed83ef847ef | 7f02547c108c530ae5dcf0670d6b65a9851f5e6ec408a02f5e759ed83ef847ef |
| Offline backlog audit | delivery-wiki-planning | 2 → 2 | dc9ab8cd462f7a3ec3351e1a6debe0556a62439f4a3113819bf0ee259265ad7c | dc9ab8cd462f7a3ec3351e1a6debe0556a62439f4a3113819bf0ee259265ad7c |
| Guarded backlog changes | delivery-wiki-planning | 2 → 2 | de15c3611bf4e9caca8c2150d6fd12aa5b180f11dffefd1ebcef7da0f71ff55d | de15c3611bf4e9caca8c2150d6fd12aa5b180f11dffefd1ebcef7da0f71ff55d |
| Preserve verified destinations on shipment | delivery-wiki | 8 → 8 | 7922238efd70791647bd717a5c999328414a9ad55c3671874d986581618f9df0 | 7922238efd70791647bd717a5c999328414a9ad55c3671874d986581618f9df0 |
| Serialize shipment fields safely | delivery-wiki | 1 → 1 | c86e0f220a390a6d7b44de70841a9709a9b2752eaf45dc53a3b556981b6b3831 | c86e0f220a390a6d7b44de70841a9709a9b2752eaf45dc53a3b556981b6b3831 |
| Portable session rotation with verified terminal custody | delivery-wiki | 5 → 5 | eb40e1e4941a2b6bdf93225924693aebc16b4354daa9746ac07a22f97ef254e2 | eb40e1e4941a2b6bdf93225924693aebc16b4354daa9746ac07a22f97ef254e2 |
| Recap inputs | delivery-wiki-recap | 2 → 2 | 2f522a780d7f99459dbd56e343af90cb9f4d3196a63b2d27415549c76f1114fb | 2f522a780d7f99459dbd56e343af90cb9f4d3196a63b2d27415549c76f1114fb |
| Explain archive dependencies at closeout | delivery-wiki | 1 → 1 | 153614eea3642f1a5c77a4795ace78d1f9bc03a2644158a71db83d726ab37bfe | 153614eea3642f1a5c77a4795ace78d1f9bc03a2644158a71db83d726ab37bfe |
| Preview structured feedback for Later | delivery-wiki | 7 → 7 | 70e32e1996cf0466cba38579b5985751b67e7d2f45135fa001cc78f35058baae | 70e32e1996cf0466cba38579b5985751b67e7d2f45135fa001cc78f35058baae |
| Discover managed runtime upgrade targets safely | delivery-wiki | 1 → 1 | fcea8ddf99d6b24e4031f6af2ca48d4e87ff19d040389e8143de6f0d903f35f2 | fcea8ddf99d6b24e4031f6af2ca48d4e87ff19d040389e8143de6f0d903f35f2 |
| Prioritize private inbox over legacy feedback | delivery-wiki | 3 → 3 | 4362679fac6ba0d2c41c6d1efe8fcd645fe0f502de719d50727e46df327ddcdd | 4362679fac6ba0d2c41c6d1efe8fcd645fe0f502de719d50727e46df327ddcdd |
| Shadow-store drift snapshots | delivery-wiki-recap | 1 → 1 | b436eb95437f28042f6346ac46a2873fac1c2b44221f670871b2f62b6c8dd0fb | b436eb95437f28042f6346ac46a2873fac1c2b44221f670871b2f62b6c8dd0fb |
| Shadow-store orphan exemption | delivery-wiki | 1 → 1 | c334324e81412f8f287a6bde1231c8121f704f6c79b9f4eb2b71dfca89ab2e90 | c334324e81412f8f287a6bde1231c8121f704f6c79b9f4eb2b71dfca89ab2e90 |
| Structured private wiki settings | delivery-wiki | 3 → 3 | 80f409081fc957ae4c8a2a3b1b904f30133fff64717b916ca573b2fc30ca30c0 | 80f409081fc957ae4c8a2a3b1b904f30133fff64717b916ca573b2fc30ca30c0 |
| Validated private configuration commands | delivery-wiki | 2 → 2 | f6d9113cfe6f38769a397f3309532570ab436795decd9e70cc602ce5bc6b3011 | f6d9113cfe6f38769a397f3309532570ab436795decd9e70cc602ce5bc6b3011 |
| Supervisor preferences for session rotation | delivery-wiki | 9 → 9 | ed01e8bc3ffe534cea4169512109ac80a94a920dec8153abf305021aa709833b | ed01e8bc3ffe534cea4169512109ac80a94a920dec8153abf305021aa709833b |
| Independent zero-touch selection | delivery-wiki | 2 → 2 | e0317aa54de88cc7da28ab809b47a9c34823aa268f9a7baaedcc34537f2296c1 | e0317aa54de88cc7da28ab809b47a9c34823aa268f9a7baaedcc34537f2296c1 |
| Supervisor context | delivery-wiki-context | 9 → 9 | b52d96ade3978fa794dfd60e83027dad130daaa2d6736c9b01e87ee7040d83cd | b52d96ade3978fa794dfd60e83027dad130daaa2d6736c9b01e87ee7040d83cd |

## Risks / Trade-offs

The current core still triggers a byte warning until archive. Distinguish that warning from the four archive projections, each of which must stay below 38,250 bytes. Reject source drift and recompute the full comparison before proceeding.

A path scan found a Supervisor recovery fixture pointing to the core Purpose, which remains in place. The matching Supervisor context guide and behavioral test describe the command without depending on the moved requirement path. The metadata tests use synthetic identities. Recheck documentation, metadata and drift fixtures against the final layout. Stop for a scope decision if a reference outside the allowed paths needs editing.

## Migration plan

Apply all ten removals and matching additions together only through authorized OpenSpec archive. Preserve core identity and give each new canonical file its own spec identity. Repeat strict validation, issue metadata checks, the table comparison and candidate measurements against the archived files. Withhold integration on any mismatch and restore the whole prior layout in the isolated candidate before retrying. Rebind downstream wiki scopes separately after archive.
