---
metadata_version: 1
artifact: design
change: check-candidate-skill-sinks-precision-and-hints-01m9kneqsstnhrjye1vc1p66et
---

## Detection

Extend the shared token-based function range scan when declaration detection
is enabled for packaged scripts. Treat a named method with a parameter list
and a block body as a function range, including method modifiers. Exclude
control-flow heads so a condition or catch binding cannot be mistaken for a
function parameter. Preserve the existing added-line and directly forwarded
parameter requirements.

## Diagnostics

Select the reporting function by script location before inspecting the file.
Report packaged-script inspection and wrapper findings as warnings. The
wrapper message advises avoiding a new dynamic-path wrapper or using a
validated path or file helper from the package. Root-script diagnostics keep
their failure severity and existing guidance. The candidate gate retains its
check names, JSON structure, and exit rules.

## Verification

Extend the candidate fixtures to cover new methods, control flow, diagnostic
wording, and oversized and non-regular file postimages. Run the three scoped
suites, strict OpenSpec validation, issue-ready metadata validation, the
distribution build, and the candidate gate against `origin/main`.
