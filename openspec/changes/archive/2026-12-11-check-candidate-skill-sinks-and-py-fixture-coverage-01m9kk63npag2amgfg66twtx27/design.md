---
metadata_version: 1
artifact: design
change: check-candidate-skill-sinks-and-py-fixture-coverage-01m9kk63npag2amgfg66twtx27
---

## Detection

Reuse the candidate gate's JavaScript tokenizer and filesystem import
resolution. Recognize function declarations and arrow functions in packaged
scripts, then look for a parameter used directly as the first argument of
`readFileSync`, `readFile`, `writeFileSync`, `writeFile`, `open`, `openSync`,
or `createReadStream`. The check resolves direct ESM imports lexically.

Inspect changed script postimages and limit warnings to calls whose binding,
method, or first argument intersects a zero-context Git addition against the
selected base. Untracked files consist entirely of added lines. Keep the
existing root script failure rules and emit packaged script findings through
the existing JSON warnings array. The sink check runs without invoking a
third-party scanner.

## Verification

Use synthetic Git fixtures to verify that line shifts and safe additions leave
legacy calls quiet and that committed and untracked path wrappers produce
warnings. Check that the added reviewer Python fixture passes at the exact
byte cap and fails one byte above it. Run the three scoped test files, strict
OpenSpec validation, issue-ready metadata validation, the distribution build,
and the candidate check against `origin/main`.
