# Gotchas

These traps turned up during the test runs. Each one quietly breaks a number.

## Grids

- **The config is not the scan.** A config changed to 13×13 / 1 mi keeps producing the old size and spacing until its next scheduled run. Read the size and spacing from the scan (`grids.py` does). Labelling a 9×9 scan with the config's 13 once got the center rank wrong.
- **Compare like with like.** Before you call a drop, check the spacing on both scans. One apparent "crash" turned out to be a switch from 100 m to 1 mi spacing.
- **Check the grid center.** Confirm each grid is centered on the profile's own address (compare with `profiles.json`). One grid sat on the neighboring big city instead. `grids.py` prints `!!` when the scans sit away from the current config center.
- **Duplicate configs.** One profile can have paused or one-off copies of its grid. Point the client config at the weekly one; `grids.py` warns about any other.
- **`/geogrids` can't filter by config.** That is why `grids.py` pages newest-first. Expect about 25 pages per client.
- **Retries.** A Local Viking read can time out after 60 seconds. `lv_get` retries timeouts, 429s and 5xx errors.

## Reviews

- **Center-only competitor sets are misleading.** Around a dominant profile, the top 3 at the grid center can be tiny shops with 8–16 reviews. The set also takes the leaders across the whole map, so it reflects real competition.
- **Same-name competitors.** Two branches of one chain get the street added to their names. Tags carry a place_id suffix so neither one is dropped.
- **Capped counts.** DataForSEO returns at most 150 reviews, newest first. When all 150 fall inside a window, the count shows as "150+".

## Landing pages

- **Scraper robots tags.** A `noindex` the scraper reported came from a Google Tag Manager iframe, not the page. Confirm findings with `curl --compressed`; plain curl returns gzip.
- **Check the number visitors actually see.** Website leads can arrive through a number pool from another city. Check the `Tracking Number` on each profile's UTM leads.

## Scripts

- `report.py <slug> <run>` takes the run's folder name, not a `runs/...` path.
- `profiles.py` needs `runs/<slug>-YYYY-MM/` to exist before it runs.
