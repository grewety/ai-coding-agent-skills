# Sample Widget release train

[Project](PROJECT.md) · [Activity](../../log.md)

> [!tip] Resume Supervisor
> Act as Supervisor for projects/sample-widget under the vault's contributor instructions. Reconcile live state, resume monitoring if work is in flight, or present the next Decision Card.

Open the lane directories in a text editor or use the adopting vault's
`node scripts/wiki.mjs view --project sample-widget` for a terminal listing.

## Now

[briefs/now/](briefs/now/)

```dataview
TABLE stage AS Stage, next_action AS "Next action"
FROM "projects/sample-widget/briefs/now"
WHERE type = "brief"
SORT updated DESC, change_id ASC
```

## Next

[briefs/next/](briefs/next/)

```dataview
LIST FROM "projects/sample-widget/briefs/next"
WHERE type = "brief"
SORT updated DESC, change_id ASC
```

## Later

[briefs/later/](briefs/later/)

```dataview
LIST FROM "projects/sample-widget/briefs/later"
WHERE type = "brief"
SORT updated DESC, change_id ASC
```

## Parked

[briefs/parked/](briefs/parked/)

```dataview
LIST FROM "projects/sample-widget/briefs/parked"
WHERE type = "brief"
SORT updated DESC, change_id ASC
```

## Shipped

[briefs/shipped/](briefs/shipped/)

```dataview
TABLE shipped_date AS Shipped, shipped_commit AS Commit
FROM "projects/sample-widget/briefs/shipped"
WHERE type = "brief" AND status = "shipped"
SORT shipped_date DESC, change_id ASC
```
