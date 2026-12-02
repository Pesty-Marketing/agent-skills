# Report writing (step 7)

`report.py` builds the page from the run's JSON. The only part you write is `runs/<run>/narrative.yaml`.

## Shape

The report follows the Pyramid Principle:
- The **H1 is the answer** for the whole account.
- The **intro is SCQA**: situation, complication, question, answer.
- **Every heading states an insight**, not a topic.
  - "Ashland ranks second across its whole map. The company ahead of it is adding reviews faster." works as a heading.
  - "Ashland rankings" doesn't.

## Writing rules

- Say "we". Use plain words at about a grade 8–10 reading level.
- Name no tools (CallRail, Local Viking, DataForSEO, Whitespark).
- Get every number from the run's JSON. Use a stat token where one exists.
- Make no causal claims about suspensions or reinstatements.
- If a map isn't on the standard grid, add a `flag` that gives its size and spacing and says when it will be re-measured.
- After building, run the `ai-writing-tells` checker on `index.html`. A hit inside a competitor's name is a false positive; keep it.

## Schema

```yaml
date_label: Dec 2026
order: [Springfield, Branson]            # display order of locations
h1: "Your two profiles brought in 340 qualified leads this year. Springfield carries most of them."
scqa: >-
  We checked whether each of your Google profiles brings in the leads it should.
  <b>Springfield brought in 280 qualified leads from January to November, 12% more than last year over the months we can compare.</b>
  Branson ranks first near its office but has the fewest reviews nearby.
  Each profile has one clear next step.
summary_h2: "340 qualified leads from your profiles so far this year"   # optional
volume_h2: "Springfield brings in about 25 leads a month. Branson brings in about 5."
dates_note: "Branson's calls are tracked from June 2026, so it has no comparison with last year yet."  # optional
footer: "Prepared by Pesty Marketing for Acme Pest Control. Leads through Nov 30, 2026 · rankings Nov 30, 2026 · reviews Dec 2, 2026."
locations:
  Springfield:
    verdict: Your lead engine, with leads up from last year
    next: Speed up review requests.
    h2: "Springfield is working. Its review pace is falling behind."
    stats:                                # [label, value, sub-line]; tokens below
      - ["Qualified leads, Jan–Nov", "{leads}", "{yoy}"]
      - ["Top 3 for “pest control springfield”", "{top3:pest control springfield}", "of the map"]
      - ["Google reviews", "{reviews}", "{d30} new in the last 30 days"]
    why:                                  # 3–5 bullets, one fact each, measured
      - "It ranks 1st for “pest control” at its office and in the top 3 on most of the map."
    grid_terms: ["pest control springfield", "pest control"]   # rows in "Where it ranks"
    plan:                                 # [bold lead, sentence]; 2–3 items, the last is "Measure it."
      - ["Speed up review requests.", "Ask every customer after the job."]
      - ["Measure it.", "Compare spring leads with last spring."]
    flag: "This ranking map is a 9 × 9 grid with points 2 miles apart. It will be re-measured on the standard grid after <date>."  # optional
    show_reviews: true                    # optional; false hides the competitor table
```

**Stat tokens:**

| Token | Gives |
|---|---|
| `{leads}` | the profile's qualified-lead total |
| `{yoy}` | the like-for-like change from last year, or when tracking began |
| `{reviews}` | the profile's total Google reviews |
| `{d30}` | reviews in the last 30 days |
| `{top3:<search term>}` | top-3 share of the map for that search term |

**HTML:** `<b>` works in `scqa`. Write `&amp;` in the footer when a client name contains "&".
