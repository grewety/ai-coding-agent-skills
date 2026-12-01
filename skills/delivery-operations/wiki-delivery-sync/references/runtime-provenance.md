# Runtime provenance

The initial `scripts/lib.mjs`, `scripts/wiki.mjs`, `scripts/wiki-check.mjs`, and
`assets/pre-commit` were adapted from the delivery wiki at commit
`aba94e008199ab0171499e43327088a865b9d7da`. They are maintained in this
package; they do not depend on that checkout or its local configuration. The
overlap-check helpers from `wiki.mjs` now reside in `scripts/wiki-overlap.mjs`.
The managed runtime also includes `scripts/wiki-wave.mjs`, which uses those
same comparisons to recommend a wave from the next lane.
For a prior managed inventory, `upgrade --dry-run` previews that script as an
addition. Reconcile any existing unowned file at that path before upgrading.
