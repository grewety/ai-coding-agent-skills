## ADDED Requirements

### Requirement: Static Mermaid diagrams in documentation
The documentation builder SHALL convert supported Mermaid fences into deterministic, accessible inline SVG at build time using only Node and local stylesheet classes. It SHALL add no npm dependencies and keep `docs.js` free of `innerHTML` and `eval`.

#### Scenario: Render workflow diagrams
- **WHEN** a flowchart uses TD, TB, LR or RL direction, subgraphs, quoted or multiline labels with `<br/>`, rectangles, rounded nodes, diamonds, stadiums, chained links, cycles or annotated solid, dotted and thick arrows
- **THEN** the figure shows the directed connections, groups, shapes and readable labels without overlapping nodes or obscured annotations.

#### Scenario: Render sequence exchanges
- **WHEN** a sequenceDiagram contains actors, participants, aliases, notes and messages using `->>`, `-->>`, `->` or `-->`
- **THEN** the diagram shows the named lifelines, notes and directed messages in order with the indicated line and arrow styles.

#### Scenario: Publish safe and reproducible HTML
- **WHEN** the builder processes the same documentation twice
- **THEN** each Mermaid figure has a responsive SVG with a viewBox, image role, accessible label, title and local arrow markers, and the output hashes agree
- **AND** labels remain inert text, light and dark styling uses the existing local stylesheet, and the strict CSP remains unchanged without inline styles or external resources
- **AND** ordinary code blocks and raw Markdown retain their existing content.

#### Scenario: Reject invalid input
- **WHEN** a Mermaid fence contains malformed or unsupported syntax
- **THEN** the build fails with a diagnostic identifying the source and offending diagram input.
