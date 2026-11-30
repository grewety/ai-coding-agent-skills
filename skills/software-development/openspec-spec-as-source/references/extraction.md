# Extraction contract

Extract each `openspec/specs/**/spec.md` and each active `openspec/changes/<change>/specs/**/spec.md` into the mirrored `spec.feature`. Discovery excludes `changes/archive/`. Output must be a fresh empty directory outside the input tree; a stale prior extraction is an error, not a source of executable tests.

Every input line produces exactly one feature line. The one-based feature line number equals the source Markdown line number. An H1 becomes `Feature:`, requirement headings become `Rule:`, scenario headings become `Scenario:` or `Scenario Outline:`, and delta operation headings become `# @openspec:` markers. Lines inside a column-zero fenced `gherkin` block are copied; other lines become `#` comments. Other fenced blocks remain inert. The bindings reject missing or duplicate titles, unclosed fences, indented Gherkin fences, structure keywords inside Gherkin, and scenarios without a Gherkin fence. Consult composition before running generated output.

This contract adapts the MIT-licensed `EXTRACTION.md` in `intent-driven-dev/intent-driven-template` revision `1d57f2c292459767df95516733700b0c29f94c2b`; see [license](LICENSE.md).
