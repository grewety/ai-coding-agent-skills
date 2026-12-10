---
metadata_version: 1
artifact: design
change: candidate-static-scope-lint-and-script-cap-gate-01m9gc64syeh83r3y0gy0v48kg
---

## Scope analysis

The candidate gate reads the package inventory and passes each script's text
to a dependency-free analyzer. The analyzer tokenizes the module and tracks
references in nested scopes. It resolves identifiers after collecting bindings,
which allows forward module references and hoisted `var` and function
declarations. Parameter scopes and function bodies are distinct so default
expressions resolve against the correct bindings.

Parse patterns and expressions together where JavaScript permits either.
Promote binding positions to declarations while retaining references in
computed keys and defaults. Interpret slashes in expression context and scan
template text separately from interpolation expressions. The analyzer owns
source interpretation and the gate owns package paths and file access.

Stop the candidate check on the first script with an undeclared name or an
analysis error. A clean run reports the inspected file count and elapsed time.
The lint checks lexical resolution against an explicit global allowlist.
JavaScript runtime behavior remains covered by the test suites.

## Packaged byte caps

Apply the documented wiki limits to generated package files in the existing
well-known inventory test. Verify the affected suites, both OpenSpec
validators, the build, and the candidate report before the local commit.
