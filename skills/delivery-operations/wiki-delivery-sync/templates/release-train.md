# Sample Widget release train

[Project](PROJECT.md) · [Activity](../../log.md)

## Train policy

> [!tip] Resume Supervisor
> Act as Supervisor for projects/sample-widget per AGENTS.md. Reconcile live state, resume monitoring if work is in flight, or present the next Decision Card.

For a bounded train, explicitly request `/release-train-supervisor wave-train sample-widget` or `$release-train-supervisor wave-train sample-widget`. Plain Supervisor resume stays manual. This guidance grants no authority.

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

## Contributed

[briefs/contributed/](briefs/contributed/)

```dataview
TABLE upstream_pr, contributed_date FROM "projects/sample-widget/briefs/contributed"
WHERE type = "brief"
SORT contributed_date DESC, change_id ASC
```

## Shipped

[briefs/shipped/](briefs/shipped/)

```dataview
TABLE shipped_date AS Shipped, shipped_commit AS Commit
FROM "projects/sample-widget/briefs/shipped"
WHERE type = "brief" AND status = "shipped"
SORT shipped_date DESC, change_id ASC
```
