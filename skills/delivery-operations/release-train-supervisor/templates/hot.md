# Active delivery

[Vault home](index.md) · [Sample Widget](projects/sample-widget/PROJECT.md)

```dataview
TABLE stage AS Stage, status AS Status, next_action AS "Next action"
FROM "projects"
WHERE type = "brief" AND endswith(file.folder, "/briefs/now")
SORT updated DESC, change_id ASC
```

In a text editor, open the [active Sample Widget briefs](projects/sample-widget/briefs/now/)
or use the adopting vault's `node scripts/wiki.mjs view` for a terminal listing.
