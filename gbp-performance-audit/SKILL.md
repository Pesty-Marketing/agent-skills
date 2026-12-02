---
name: gbp-performance-audit
description: "Diagnose whether each of a pest-control client's Google Business Profiles brings in the qualified leads it should, and name the one thing limiting it, as a noindex client web page. Use when a client questions GBP results, a competitor pitches them GBP work, for a yearly GBP review before renewal, or on 'GBP audit for <client>' / 'is <client>'s Google profile underperforming?'. Not for the GBP Optimization deliverable (fixing profile fields) or the monthly GBP check."
---

# GBP Performance Audit

The audit answers one question for each Google Business Profile:

> **Is this profile producing qualified leads in line with what it's built to rank for, and what is the one thing limiting it?**

It is a diagnostic. It explains performance and picks the next lever. It does not fix profile fields (that's the GBP Optimization deliverable), and it isn't a monthly report.

## Before you start

**Workspace.** Client configs and run data stay private, outside this skill:
- `$GBP_AUDIT_HOME`, default `~/Projects/Pesty/gbp-performance-audit`, which is in the private `pesty-workspace` repo.
  - `clients/<slug>.yaml`
  - `runs/<slug>-YYYY-MM/`
  - `FRICTION-LOG.md`
- The scripts live in this skill's `scripts/` folder. Run each one as `python3 <skill>/scripts/<name>.py`.

**Keys and tools:**
- `~/.google_token_pesty_gbp.json` (GBP API)
- `~/.localviking_api_key`
- `~/.dataforseo_api_key` (`login:password`)
- Python with `requests`, `pyyaml` and `google-auth`
- For deploys only: `~/.pesty-deploy.env` and `~/.ssh/cloudways_rsa`

**Required data.** If either of these is missing, stop and report what's missing:
1. **Qualified leads.** The client is in the CallRail qualified-leads pipeline, and its `callrail-leads/` folder holds `filtered.json` and `qualified.json`.
2. **Geogrids.** Every in-scope profile has a Local Viking grid on the Pesty standard: 13×13, 1 mi, weekly, centered on the profile's own address. Check the **scans** you'll use, not just the config (see [gotchas](references/gotchas.md)). If the scans are off-standard, wait for the next standard scan, or label the maps with a `flag` that names the date `grids.py` prints for the next scan.

**Out of scope:** a profile with no tracking number. List it under `out_of_scope` in the config with a reason; the report names it.

## Steps

Run the steps in this order. Each one narrows the next, so don't start from rankings.

Pass the run name (`<run>`, e.g. `acme-2026-12`) as the last argument to every script. Without it, a script picks the newest run folder for the client, which is wrong once a client has two runs.

### 0. Config
Write `$GBP_AUDIT_HOME/clients/<slug>.yaml` and create `runs/<slug>-YYYY-MM/`.

```yaml
client: Acme Pest Control          # full name, used in the footer
short: Acme                        # used in headings
slug: acme
leads_dir: ~/Projects/Pesty/clients/Acme Pest Control/callrail-leads
months: ["2026-01", "2026-11"]     # window; capped at the last month with lead data
locations:
  - name: Springfield
    gbp_id: "1234567890123456789"   # Supabase gbp_locations.gbp_location_id
    lv_config: abcd1234             # the weekly standard grid
    review_location: "Springfield,Missouri,United States"   # DataForSEO location name
    utm_aliases: [gbp-springfield]  # optional: old utm_campaign values on this profile
out_of_scope: [{name: ..., reason: ...}]          # optional
retired_trackers: [{number: "555-555-5555", note: ...}]  # optional, see counting rules
```

- **`gbp_id`:** get it from Supabase `gbp_locations.gbp_location_id`, joined to `clients`, in the Pesty Supabase project. Local Viking configs usually don't carry it.
- **`lv_config`:** use the weekly config. Some profiles have paused or one-off duplicates.
- **Leave these out:** phones, UTM, name, category and the linked page come from the GBP API in step 1.

**Done when:** every in-scope profile has a block and every out-of-scope one has a reason.

### 1. Profile identity
Run `profiles.py <slug> <run>`. It runs first because `leads.py` needs its phones and UTMs. For each profile it reads the name, the primary and additional categories, the linked page, the phones and the UTM.

The **built-for service** is what those three signals (name, categories, linked page) say together. Judge every later step against the built-for service, not against "pest control" by default.

If the three disagree (a wildlife name with a pest-control link), stop and ask the AM. The mismatch is itself a finding.

### 2. Qualified leads by profile, and lead mix
Run `leads.py <slug> <run>`. It counts the qualified GBP leads for each profile, split into **direct** (calls to a phone listed on the profile) and **website** (visits that arrived through the profile's `utm_campaign`). Leads it can't place go to **unassigned**. It also builds the year-over-year comparison and the service mix.

The rules for direct, website and unassigned, like-for-like year over year, shared numbers and retired trackers are in [counting-and-attribution.md](references/counting-and-attribution.md). Read it before you trust any year-over-year number.

**Done when** you have checked these by hand against the printout:
- the year-over-year basis,
- the first tracked month,
- the last month,
- any prior-year month far below its neighbors (a tracking gap makes growth look bigger; name it in the report).

Every past script fix came from that hand check.

If the lead data stops more than a month before today, refresh the qualified-leads pipeline first, or report through the last month with data and say so.

### 3. Geogrids
Run `grids.py <slug> <run>`. It reports the latest scan of every keyword on the profile's grid, including paused ones. Use these in the report (`grid_terms`):
- the built-for keyword, and
- "pest control" plus its city version.

It reports, per scan:
- **top-3 share:** the share of grid points where the profile ranks 1–3
- **average rank**
- **center rank**
- the public map link

Act on every `!!` line before going on:
- an off-standard scan
- an off-center scan
- a non-weekly config
- a missing keyword

Before you call anything a drop, confirm the spacing matches between the scans you're comparing.

### 4. Reviews against nearby competitors
Run `reviews.py <slug> post <run>`, then `reviews.py <slug> get <run>` about a minute later. DataForSEO costs about $0.01 per business.

The script builds an **objective competitor set**, up to about 6 businesses plus the profile itself:
- the top 3 at the grid center, and
- the top 3 grid leaders by share of the whole map,

taken from the scans of keywords that are still active.

Don't hand-pick. Name every competitor as measured, even another Pesty client.

Read **volume** (total reviews) and **recency** (last 30, 90 and 365 days) separately. A profile can be gaining fast and still be far behind on total.

### 5. Landing page
Open each linked page on a phone and check four things:
- **Contact:** the phone and a booking or quote button are above the fold, and the number matches the profile.
- **Content match:** the page fits the built-for service and the city.
- **Proof:** reviews or trust signals.
- **Speed:** it loads in a reasonable time.

Compare the page against the **lead mix**. A big share of leads for a service the page doesn't cover is a gap. So is a page that only lists that service far down instead of leading with it.

Also check which numbers the profile's website leads actually dialed: the `Tracking Number` on leads that carry the profile's UTM. A visitor from one city's profile can land on another city's number pool. If the website leads are all forms, skip this check and say so.

Note the 2–3 biggest gaps only. Confirm any scraper finding in the raw HTML (`curl --compressed`) before you report it. If the page shows a bot check in a browser, work from the raw HTML and say the above-the-fold check is from page order, not a phone screen.

### 6. Verdict per profile
Find the cause among the local ranking factors **you measured**:
- business name
- primary category
- landing-page relevance
- review count
- review recency
- proximity

Write **one verdict and one next step per profile**. The patterns that have come up so far are in [verdicts.md](references/verdicts.md).

When no pattern fits, say what you measured and don't claim a cause.

### 7. Report
1. Write `runs/<run>/narrative.yaml`: the verdicts and the copy. The schema, a sample and the writing rules are in [report-writing.md](references/report-writing.md).
2. Run `report.py <slug> <run>`. `<run>` is the run's folder name, like `acme-2026-12`, not a path. The script builds `index.html` from the run's JSON and the narrative.
3. Run the `ai-writing-tells` skill's `scripts/check.sh` on the built `index.html`.

### 8. Review gate, publish, team note
- Reports stay internal until Andrew has reviewed the verdicts.
- Deploy only after his OK, client by client: `bash <skill>/scripts/deploy.sh <run> <site-slug>`. This publishes to `pestymarketing.com/clients/<site-slug>/gbp-analysis/`.
  - The script refuses a page without `noindex`.
  - It purges the cache and checks that the live page carries this build's fingerprint.
- Send the client nothing yourself; the AM sends it.
- Then post a short Slack note in the client's thread with:
  - the conclusion
  - the link
  - the question the report answers
  - anything the team should copy

Log any hand work, workaround or question in `$GBP_AUDIT_HOME/FRICTION-LOG.md`. A recurring item belongs in this skill or its scripts.
