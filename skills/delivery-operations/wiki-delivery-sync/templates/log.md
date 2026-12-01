# Delivery activity

[Vault home](index.md)

## Shipped changes

Browse [shipped briefs by month](projects/sample-widget/briefs/shipped/) in a text editor.

```dataview
TABLE shipped_date AS Shipped, shipped_commit AS Commit
FROM "projects"
WHERE type = "brief" AND contains(file.folder, "/briefs/shipped/") AND status = "shipped"
SORT shipped_date DESC, change_id ASC
```

## Other activity

Browse [activity logs by month](logs/) in a text editor.

```dataview
LIST FROM "logs"
SORT file.name DESC
```
