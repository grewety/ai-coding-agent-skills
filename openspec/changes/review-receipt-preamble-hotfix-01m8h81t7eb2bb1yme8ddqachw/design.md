---
metadata_version: 1
artifact: design
change: review-receipt-preamble-hotfix-01m8h81t7eb2bb1yme8ddqachw
---
# Design

## Receipt admission

In the bound Direct-CLI path, retain the trimmed marker inventory check and let the existing shared framing guard locate the begin marker. The marker order and count remain exact. The existing guard also requires the end on the final logical line, four lines after the begin marker, and rejects lines that start with `Verdict:` after leading whitespace is removed. Keep JSON parsing, the binding comparison and all downstream proof checks as-is. A single transport newline remains supported by the existing strict-frame normalization. Use matching terminal-frame instructions in `reviewPrompt` and the reviewer guides.

Exercise the bound path with short prose and a valid receipt in parser tests and in Direct-CLI fixtures that replay captured messages and Read evidence. Preserve coverage of duplicate marker lines, text after the end marker, and verdict lines before the receipt, including indentation. Keep rejection coverage for malformed JSON, duplicate keys, wrong binding and incomplete reads.

## Packaging and spec

The frozen scope is the exact file allowlist. Update the `0.27.0` and `1.17.0` pins in the marketplace, skill metadata, tests, README and five documentation files. The routing test uses an escaped regular expression for the core skill version. Limit that file's change to the version assertion. Supersede the strict offline receipt replay requirement and the private native-output diagnostics requirement from the previous proof-policy delta. The historical promotion test checks the four other requirements exactly and checks both new requirement blocks against this delta. Keep archived deltas byte-exact and the integration current spec outside the allowlist.

## Evidence and packet boundary

Use the same scanner source digest, negative controls and full package builds for the pinned main and candidate checks. Compare finding multiplicity by package, source file, rule and severity, retaining the finding evidence and ignoring only location shifts caused by edits. Existing unchanged `caution` results are dispositioned for local delivery. The community scanner and publication gates retain their existing behavior.

The pinned exporter assigns complete base and target files to review packets. The 16 allowed files have 351,367 baseline bytes. Compact edits therefore produce about 702,734 bytes of preimages and postimages before the patch and planning context. The 512 KiB whole-file limit requires the minimum feasible candidate packet count, expected to be two at this scope. Verify exact packetization offline before any candidate review and retain pinned concurrency 2. Bind every packet to the same candidate SHA and require whole-file proof and zero waivers across the complete set. The approach review uses one packet for the complete native planning inventory and selected public context.
