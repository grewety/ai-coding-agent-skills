# Test one behavior at a time

Connect a requirement to a failing example and keep failure locations traceable to the original Markdown.

## Red, green, refactor

Use **test-driven-development** with the project’s existing runner. For a link checker, first assert that a missing heading produces a diagnostic naming the referring page. Run that one test and confirm it fails for the missing behavior. Implement the smallest check that passes. Run the suite, simplify the code while green, then add a second example for a valid fragment.

## Write an executable example

Use **openspec-spec-as-source** only in a project that has adopted this format. Give each spec a single H1. Use Markdown headings for structure and unindented Gherkin fences for the steps. A scenario under a requirement might read as follows.

```gherkin
Given a guide links to a missing heading
When I check the guide
Then the report names the referring guide and the missing heading
```

In the source, place that fence directly below `#### Scenario: Missing heading` under `### Requirement: Check links`. Keep setup local to each scenario. Supply matching step definitions in the project.

## Compose and run

Choose one binding. Run the corresponding command from the project root using the installed skill’s absolute script path. Each writes a fresh empty output tree outside `openspec`. Use a new directory for each run.

```sh
node PACKAGE/scripts/spec-as-source.mjs compose openspec acceptance-tests/.extracted
```

```sh
python3 PACKAGE/scripts/spec_as_source.py compose openspec acceptance-tests/.extracted
```

Point the project’s separately installed `cucumber-js` or `behave` runner at the generated features. Composition combines current rules with active deltas and excludes archives. Superseded lines become comments. A failure at feature line 42 maps to Markdown line 42. Edit the source example or implementation and regenerate. Keep generated output disposable.
