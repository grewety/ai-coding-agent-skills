---
metadata_version: 1
artifact: design
change: wiki-delivery-sync-script-headroom-relief-01m9a1qs7g3myecyd6ng5gekaq
---

## Design

- Keep the existing entry points and exports. Move path validation and binding checks into `scaffold-paths.mjs`, brief reads and transitions into `wiki-briefs.mjs`, and target publication and in-flight evidence into `wiki-publication-evidence.mjs`.
- Include each new script in the starter and its runtime ownership manifest. Recognize the immediately preceding inventory alongside older supported inventories and keep existing content and conditional replacement checks.
- Use the existing package discovery and npm prepack copy paths. Update the exact package inventories and verify the installed npm shim and starter vault against canonical content.
