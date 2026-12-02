# Counting and attribution (step 2)

`leads.py` applies these rules. Read them before you check its output by hand or explain a number to a client.

## What counts

A record counts as a lead only when all four of these hold:
- `channel == "GBP / Local Pack"`
- `is_qualified_new_lead` is true
- it has no `verification_problems`
- it is not a job applicant

## Which profile it belongs to

- **Direct:** a call to any phone number listed on the profile, primary or additional, matched against CallRail's `Tracking Number`.
  - Map by **phone number**, never by tracker name. Tracker names drift ("GBP Downtown", "Google My Business", "New- GMB … Springfield").
- **Website:** a call or form whose landing page carries the profile's `utm_campaign`.
  - The UTM is read from the profile's website link. `gbp_x` and `gbp-x` match.
  - Old tags listed under `utm_aliases` also count, as do unique prefixes of the current tag (`gbp-springfield` matches `gbp-springfield-mo`). The script prints how many prefix matches it found.
- **Unassigned:** everything else in the GBP channel, such as `utm_campaign=gmb`, a generic `website` tag, or a tracker no live profile lists.
  - Report the count. Never guess which profile these leads belong to.
- **Shared numbers:** a number listed on more than one profile is counted for neither. `leads.py` prints it.
- **Retired trackers:** some profiles once shared one GBP number, such as an "OLD GMB #" tracker used before each profile got its own.
  - List that number under `retired_trackers` in the config.
  - Its leads can't be split by profile, so the report compares last year for **all profiles together** (`account.yoy`) and says so.

## Year over year

- **Matched months only.** Compare only months where the profile was tracked in both years.
- **Tracking start.** It is the first *full* month of direct leads to the profile's numbers. A tracker added after the 3rd makes its first month partial. The report still shows the real first-call date.
- **Like for like.**
  - Website leads count only if website tracking (the UTM) already existed in the matching month a year earlier.
  - Otherwise compare direct leads only, and label the comparison "Direct leads".
  - Mixing the two inflates growth: one client read +134% mixed and +78% like for like.
- **End of the window.** The window stops at the last month with lead data. The script caps `months` and warns.
- **Too few months.** With fewer than 3 matched months, show year-to-date only and say why. Don't run a year-over-year comparison on less.

**Check by hand before you write:** the year-over-year basis, the first month and the last month.

## Lead mix

The mix is `target_service_category` on qualified leads, per profile. It shows what the profile actually wins.

Step 5 compares it against the page the profile links to.
