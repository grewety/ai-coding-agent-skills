---
name: openspec-spec-as-source
description: Opt in to line-preserving executable OpenSpec scenarios and delta-aware effective specifications.
version: 1.0.0
license: MIT
---

# OpenSpec as source

Use only when the target project explicitly adopts executable fenced Gherkin. Installing this skill does not change a project or select its delivery workflow. Treat OpenSpec Markdown as the source, not generated feature files.

Read [extraction](references/extraction.md), [composition](references/composition.md), and [Gherkin authoring](references/gherkin-authoring.md). Use one binding consistently in a target project; both require only their standard runtime. `cucumber-js` and `behave` are separately installed project dependencies, not bundled by this skill.

```text
node scripts/spec-as-source.mjs compose openspec acceptance-tests/.extracted
python3 scripts/spec_as_source.py compose openspec acceptance-tests/.extracted
```

Resolve the script path from this installed skill. Give each run a fresh empty output directory outside the input tree. Pass the resulting `.feature` files to the target project's runner; cucumber-js and behave can consume the pruned feature files directly. The commands report exclusion locations and never modify source specs. Establish generated-output cleanup under the target project's own policy.

Follow the target's existing freeze, ownership, approval and Git rules. This skill grants no task updates or Git writes. Adapted from [intent-driven-template](https://github.com/intent-driven-dev/intent-driven-template) at `1d57f2c292459767df95516733700b0c29f94c2b`; the complete [MIT notice](references/LICENSE.md) accompanies this package.
