# Gherkin authoring

Describe observable behavior in domain language. Prefer declarative steps to clicks, selectors or internal method calls. Give each scenario its own setup and outcome; avoid shared mutable state or ordering dependencies. Put structure in Markdown headings and steps inside column-zero `gherkin` fences. Keep step phrases unambiguous and examples small enough to diagnose a failure. The optional [lint configuration](../assets/.gherkin-lintrc) is a starting point for the adopting project, not an installed dependency.

Adapted from `intent-driven-dev/intent-driven-template` at revision `1d57f2c292459767df95516733700b0c29f94c2b`; see [MIT notice](LICENSE.md).
