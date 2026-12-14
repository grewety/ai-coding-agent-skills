---
metadata_version: 1
artifact: design
change: isolate-contribution-requirements-analysis-01m9rpgt7hapg8b5j0fp2hzbhm
---

## Context

B2.1 stores digests of issue and PR titles, bodies and selected comments. Manual evidence pins a body. A digest alone cannot tell an analyst what a contributor reported. Existing issue approval and snapshot retention must remain independent of analysis.

## Goals / Non-Goals

Offer optional, attributable requirements suggestions without changing admission. Keep manual inspection available without an analyst. Exclude automatic brief generation, live qualification, changes to installed profiles and outbound contribution handling.

## Decisions

### Bind the input before launch

Use an explicit Supervisor script with a trusted wiki module interface. Keep the existing wiki router and help surface unchanged. Resolve the private records root using existing guards and reread the expected canonical snapshot by digest. Accept only bounded, operator-supplied local text matching its title, body or selected comment bytes. Hash before sanitizing. Use literal IDs `title` and `body` or `issue:<id>` and `review:<id>` with the selected comment’s positive decimal number without leading zeros. Match the title digest for `title` and the corresponding body digest otherwise. Pass only matched items, their pins and the snapshot digest in a data envelope of at most 262144 UTF-8 bytes. Exclude attachment targets, fork content and unselected discussion. Missing text or drift holds automated analysis without fetching replacements.

### Prove effective isolation

The Supervisor checks explicit runtime selection, executable identity, supported options and effective configuration immediately before use. Bind proof to the exact fresh invocation. For Hermes verify an isolated profile with empty effective toolsets and memory disabled, including inherited defaults. Verify the effective Hermes profile and launch enforce an ephemeral session with history and transcript recording disabled.

For Claude preserve both empty arguments in `--tools "" --disable-slash-commands --setting-sources "" --no-session-persistence --strict-mcp-config --mcp-config <path>`. Verify the private configuration file contains only `{"mcpServers":{}}`. Independently verify that neither runtime loads hooks, plugins, repository or project instructions or persistent memory. Before launch require proof that neither Claude nor Hermes writes persistent session history or transcripts containing the contribution envelope or analyst output. Missing proof requires manual review even when memory is disabled.

Use a clean disposable context without prior sessions or persistent history. Build the child environment from an allowlist and inspect the final environment and inherited handles before launch. Exclude ambient API, GitHub and host tokens, other credentials and repository dispatch handles. Verify no routing or dispatch controls are reachable and keep inference authentication outside analyst tool and file access. Pass data privately without shell interpolation. Bound runtime and output, settle the child and discard partial output on failure. Unknown settings, lost proof, timeout or failure return manual inspection only. Never retry in the controlling session.

### Validate before persistence and again on read

Extend wiki-contribution-intake.mjs with a strict decoder and canonical serializer. Limit raw output to 65536 UTF-8 bytes before parsing. Reject duplicate keys, invalid encoding, wrong types and unexpected fields at every depth. Match the independently supplied snapshot pin. Validate exact citation pairs against the bound evidence. Strip valid HTML comments and the following bidi and invisible characters from decoded prose (U+061C, U+200B–U+200D, U+200E, U+200F, U+202A–U+202E, U+2060–U+206F (including U+2066–U+2069) and U+FEFF). Reject malformed or unclosed comments, blank results and residual C0 controls (0x00–0x1F except tab and LF), DEL (0x7F) and C1 controls (0x80–0x9F). Allow ordinary spaces. Check field bounds before and after cleaning. Never repair identifiers or silently discard unknown keys.

Compute `analysis_sha256` as lowercase SHA-256 hex over the cleaned record using the snapshot serializer’s compact UTF-8 JSON with recursively sorted object keys, preserved array order, no trailing newline and no self-digest. Use the existing private root protections and exclusive publication discipline for explicit saves. Verify identical bytes on reuse. Refuse linked paths and collisions. Preview and display never write. On replay verify both digests, schema and citations afresh. If the snapshot has expired, withhold analysis. Keep B2.1 pruning rules unchanged.

Reject terminal controls in decoded prose before display, including ANSI CSI and OSC sequences such as OSC 8 hyperlinks and OSC 52 clipboard writes. Escape Markdown and HTML markup and links in labeled plain text. A suggestion to bypass a hold can be valid prose. The operator compares it to cited evidence and can discard it. No result flows into routing, privileged context, approval or a brief writer.

### Distribution and verification

Keep the wiki inventory at 40 files. Use the existing intake and check modules for integration as needed. Keep wiki SKILL.md within 20400 bytes from a 20173-byte baseline and put detailed usage in Supervisor references. Measure all affected scripts below 46000 bytes. Leave delivery-wiki and release-train-supervision at 35995 and 33979 bytes respectively. Synchronize both skills, delivery-operations plugin, CLI, scaffold, ownership guidance, installation and release expectations.

Use synthetic snapshots and fake launchers in tests/wiki-issue-intake.mjs, tests/delivery-operations-briefs.test.mjs and tests/delivery-operations-supervisor.test.mjs. Seed synthetic parent credentials and dispatch handles. Inspect the fake child environment, inherited handles and effective capabilities for leaks. Test missing history denial with memory disabled, malformed comments, lone ESC, CR and BS, DEL, C1, allowed whitespace, escaped control sequences, inert markup, comment kind mismatches and replay with reordered nested keys. Assert exact argv, zero launches on uncertainty, unchanged brief bytes, safe replay, limit edges and absence of privileged side effects. Run existing package and documentation suites. Fixtures establish behavior under simulated capabilities only.

## Risks / Rollback

A valid citation proves a source exists. Humans must judge whether the interpretation follows. Disable the optional entrypoint on regression, retain private records and continue existing manual review without relaxing holds.
