# Scene library (`assets/scenes.jsx`)

Thirteen components (12 scenes; `Stat` and `Bars` share scene 5, `Device` covers phone and browser). All follow one contract:

```jsx
<Scene T={T} zs={ZS} at={w(/phrase/)} until={w(/next phrase/)} ...props />
```

- `at` / `until` = when the scene appears and leaves. Both fade for 0.3 s. Set `until` to the `at` of whatever replaces it.
- Beat props (`items[].at`, `beats`, `marks[].at`, `hotAt`, ...) are times. Use `w(/words/)` so each part appears when its words are spoken. A missing beat falls back to a fixed spacing from `at`; don't rely on that.
- The scene reads the zone active at `at`: box size and light/dark theme come from there. A scene must start and end inside one zone.
- In `stage-left` / `stage-right` zones the scenes shrink their box by 190 px on the speaker's side (shoulders and hands reach into the box). Usable width: about 940 px on a stage zone, 1640 px on `off` / `full`.
- One red object per scene. `focus` props choose it.
- Icon names must be in `KNOWN_ICONS` (core.jsx). Images are `src="media/<file>"`.

| Scene | Use when the speaker is... |
|---|---|
| `Photo` | showing a real object or document ("here's the report", "the box we sent") |
| `Device` | pointing at a screenshot: a phone view or a web page, optionally scrolling |
| `List` | walking through numbered steps, agenda items or chapters, one at a time |
| `ScriptBox` | giving exact words to say (email subject, opener, voicemail line) |
| `Stat` | landing one number ("63", "40%", "3x") |
| `Bars` | comparing 2 to 6 values that rise or fall |
| `ProfileCard` | talking about a Google Business Profile and its fields |
| `Pipeline` | describing a process or funnel with 3 to 6 steps in order |
| `People` | giving a share of a crowd ("3 in 10 people call first") |
| `Roadmap` | giving a timeline with dated milestones |
| `Calendar` | talking about days in a month: booking a day, missed days, a deadline |
| `Metaphor` | saying "X is your Y" or "X vs Y" |
| `EndCard` | closing in the final `off` zone with the call to action |

Pick one scene per idea and change scenes about every 4 to 7 seconds. A scene for each beat of the script beats one scene held for a minute.

---

## Photo
**Use when** the line names a physical thing or a document and the viewer should see it. The optional mark draws a red outline on the part being discussed.

**Props**
- `src` string. `ratio` number, image width / height (default 1.4).
- `mark` `{x, y, w, h, at}`, fractions of the image (0 to 1).
- `caption` string, `captionAt` time (default `at + 0.6`).

**Example**
```jsx
<Photo T={T} zs={ZS} at={w(/AI search report/)} until={t} src="media/report.png" ratio={1.4}
  mark={{ x: 0.04, y: 0.17, w: 0.9, h: 0.22, at: w(/Google search report/) }} caption="Your Google search report" />
```

**Don'ts**
- Don't use a low-resolution image: the frame is up to about 800 px wide.
- Don't put text in the image smaller than a person can read at that size; crop to the part that matters.
- Don't skip `ratio`; a wrong ratio crops the image (it uses cover-fit).

## Device
**Use when** the line is about what someone sees on a phone or on a web page. Scrolling a tall image shows "the whole page" without cutting.

**Props**
- `kind` `'phone' | 'browser'` (default browser). `src`. `ratio` image width / height (a tall screenshot is under 1).
- `url` string (browser address bar). `caption` string.
- `mark` `{x, y, w, h, at}`, fractions of the whole image. It scrolls with the image.
- `scroll` `{at, until, to}`; `to` is how far down, 0 to 1 (default 1).

**Example**
```jsx
<Device T={T} zs={ZS} at={t0} until={t9} kind="browser" url="orlandopestpros.com" src="media/site.png" ratio={0.5714}
  scroll={{ at: t1, until: t2, to: 0.55 }} mark={{ x: 0.06, y: 0.18, w: 0.3, h: 0.045, at: t3 }} />
```

**Don'ts**
- A phone is only about 340 px wide on screen. Use it for one idea and keep the on-phone text large; prefer `browser` for detail.
- Don't scroll and mark the same region at the same time; mark after the scroll settles.
- Don't name the component `Screen`: it clashes with the browser global.

## List
**Use when** the speaker counts through items ("first... second... third"). The current item is a red pill; earlier ones go muted with a check.

**Props**
- `items` `[{text, at}]`, 2 to 6 items, text under about 28 characters.
- `title` string, small label above the list.

**Example**
```jsx
<List T={T} zs={ZS} at={t0} until={t9} title="The 15-minute call"
  items={[{ text: 'Meet your team', at: w(/get to know/) }, { text: 'Review the AI report', at: w(/AI search report/) }]} />
```

**Don'ts**
- Don't use long sentences; the text truncates with an ellipsis.
- Don't use it for a list that is spoken all at once; use a `Pipeline` or a single `Stat`.

## ScriptBox
**Use when** the speaker gives words to use. The quote types out at about 22 characters a second; the key phrase gets a red underline once typing finishes.

**Props**
- `label` string ("What to say", "Email subject"). `text` string. `keyPhrase` substring of `text`.
- `typeAt` time typing starts (default `at + 0.5`). `cps` characters per second (default 22). `icon` (default `message-square`).

**Example**
```jsx
<ScriptBox T={T} zs={ZS} at={t0} until={t9} label="What to say" text="Hi Maria, I noticed your Maps listing is missing hours."
  keyPhrase="missing hours" typeAt={w(/noticed/)} />
```

**Don'ts**
- Keep the text under about 140 characters; the size shrinks as it grows.
- `keyPhrase` must appear in `text` exactly, or no underline draws.
- Time `typeAt` so typing ends as the phrase is spoken; with `cps` 22, 60 characters takes 2.7 s.

## Stat
**Use when** one number is the point. The number counts up (or down) in red, then the label appears, then an optional comparison pill.

**Props**
- `to` number, `from` (default 0), `prefix`, `suffix` strings, `decimals` (default 0), `countFor` seconds (default 1.4).
- `label` string. `was` string ("was #97"), `wasAt` time. `hot` bool, red number (default true).

**Example**
```jsx
<Stat T={T} zs={ZS} at={w(/97 on the list/)} until={t9} from={97} to={63} prefix="#" label="Gulf Shore Pest on the local list" was="was #97" wasAt={w(/to 63/)} />
```

**Don'ts**
- One number per scene. Two numbers: two scenes, or `Bars`.
- Don't put the unit in the label and in the suffix both.
- Keep the label under about 40 characters.

## Bars
**Use when** several values are compared and the speaker names them in turn. Bars grow on their beats; one is red (default: the last).

**Props**
- `bars` `[{label, value, at}]`, 2 to 6. `focus` index (default last). `prefix`, `suffix` strings. `title` string.

**Example**
```jsx
<Bars T={T} zs={ZS} at={t0} until={t9} title="Calls per month" bars={[{ label: 'Jan', value: 12, at: t1 }, { label: 'Apr', value: 41, at: t2 }]} focus={1} />
```

**Don'ts**
- Bar labels must be short (about 10 characters); long ones collide.
- Values count up from 0 with the bar, so use whole numbers.
- Don't use it for a single value (use `Stat`) or a trend over many points.

## ProfileCard
**Use when** the talk is about a Google Business Profile: name, stars, reviews, category, address, hours. The `focus` field turns red and gets a ring.

**Props**
- `name`, `rating` number (0 to 5, partial stars drawn), `reviews` number, `category`, `address`, `hours` strings.
- `focus` `'name' | 'rating' | 'reviews' | 'category' | 'address' | 'hours'`.
- `beats` `{name, rating, reviews, category, address, hours}` times; each field appears on its time.

**Example**
```jsx
<ProfileCard T={T} zs={ZS} at={t0} until={t9} name="Orlando Pest Pros" rating={4.6} reviews={214} category="Pest control service"
  address="123 Main St, Orlando, FL" hours="Open · Closes 6 PM" focus="reviews" beats={{ rating: w(/stars/), reviews: w(/reviews/) }} />
```

**Don'ts**
- Use fake or generic business details unless the client approved showing theirs.
- Don't pass every field if the talk only covers two; the rest are blank until revealed, so unrevealed rows leave empty space. Pass the fields in order you speak them.
- Stars are ink-coloured on purpose (red is reserved for `focus`).

## Pipeline
**Use when** the speaker describes a sequence: search, click, call, booking. Ghost tiles show the whole path from `at`; each lights up on its beat and the arrow draws in. 5 or 6 steps wrap to two rows.

**Props**
- `steps` `[{icon, label, at}]`, 3 to 6; `icon` from `KNOWN_ICONS`; labels under about 20 characters.
- `focus` index of the red node (default last).

**Example**
```jsx
<Pipeline T={T} zs={ZS} at={t0} until={t9} focus={3}
  steps={[{ icon: 'search', label: 'Google search', at: t1 }, { icon: 'map-pin', label: 'Maps listing', at: t2 }, { icon: 'phone', label: 'Phone call', at: t3 }]} />
```

**Don'ts**
- Don't use more than 6 steps. Don't use for non-sequential items (use `List`).
- On a stage zone (940 px wide) keep it to 3 or 4 steps; use an `off` zone for 5 or 6.
- Two-row layouts left-align the second row.

## People
**Use when** the line is a share of a crowd: "3 in 10", "most people". A grid of person circles pops in; on `hotAt` a set number turn red one by one while a counter runs.

**Props**
- `cols` (10), `rows` (4), `hot` number of red circles, `hotAt` time, `label` string, `counter` bool (default true, shows the running count before the label).
- Red circles are spread evenly through the grid.

**Example**
```jsx
<People T={T} zs={ZS} at={t0} until={t9} cols={10} rows={4} hot={12} hotAt={w(/three in ten/)} label="of 40 callers ask for a text back" />
```

**Don'ts**
- `hot` should match the claim: 40 circles with 12 red is "3 in 10". Say it in the label.
- Don't use a very large `hot` count; the count-up is capped at about 2.4 s.
- The counter shows a count, not a percentage; write the label so the sentence reads right ("12 of 40 ...").

## Roadmap
**Use when** there are dated milestones left to right: audit in month one, results by month six. The line draws to each milestone as it pops; the focus milestone is red.

**Props**
- `milestones` `[{date, text, at}]`, 3 to 5; `date` is short ("Jan", "Q2"); `text` under about 20 characters.
- `focus` index (default last).

**Example**
```jsx
<Roadmap T={T} zs={ZS} at={t0} until={t9} milestones={[{ date: 'Dec', text: 'Audit', at: t1 }, { date: 'Mar', text: 'Top 3 in Maps', at: t2 }]} focus={1} />
```

**Don'ts**
- No more than 5 milestones; labels share the width equally.
- Don't use it for steps with no dates (use `Pipeline`).
- Milestones are evenly spaced, not to scale.

## Calendar
**Use when** the line is about days in one month: booked slots, missed days, a launch date. Marks arrive on their beats; the focus day is red.

**Props**
- `title` string ("December"), `startDay` weekday of the 1st (0 = Sunday), `days` (default 31).
- `marks` `[{day, kind, at}]`, `kind` `'dot' | 'cross' | 'fill'`.
- `focus` the day number whose mark is red (it needs a mark entry to show).

**Example**
```jsx
<Calendar T={T} zs={ZS} at={t0} until={t9} title="December" startDay={2}
  marks={[{ day: 8, kind: 'cross', at: t1 }, { day: 17, kind: 'fill', at: t2 }]} focus={17} />
```

**Don'ts**
- Get `startDay` right for the real month; viewers notice a wrong weekday.
- Use `cross` for missed or lost days, `dot` for events, `fill` for the day that matters.
- Don't mark more than about 6 days; use a `Roadmap` instead.

## Metaphor
**Use when** the speaker says "X is like Y" or "X versus Y". Left tile is the subject (ink); the right tile is the metaphor (red); the glyph sits between.

**Props**
- `left`, `right` `{icon, label}`; labels under about 24 characters.
- `glyph` `'='`, `'→'`, `'vs'` (default `=`). `beats` `[left, glyph, right, caption]` times. `caption` string.

**Example**
```jsx
<Metaphor T={T} zs={ZS} at={t0} until={t9} left={{ icon: 'map-pin', label: 'Google Business Profile' }} right={{ icon: 'home', label: 'Your storefront' }}
  glyph="=" beats={[t1, t2, t3, t4]} caption="Customers judge it before they call" />
```

**Don'ts**
- Don't use it for two unrelated things; the red side must be the thing the viewer already understands.
- Don't write long labels; they wrap to 3 lines.
- Pick icons that mean something; `KNOWN_ICONS` is a small set.

## EndCard
**Use when** the video ends: the last `off` zone. Logo, big line, red button, URL, subscribe line; each stagger in.

**Props**
- `title` string (about 25 characters), `button` string, `url` string, `subline` string.

**Example**
```jsx
<EndCard T={T} zs={ZS} at={t0} until={t9} title="Book a 15-minute call" button="Book a time" url="pestymarketing.com/call" subline="Subscribe for weekly pest marketing breakdowns" />
```

**Don'ts**
- Use it only in an `off` zone. Use the dark theme if you want the white logo (the light theme draws the standard logo).
- One call to action. Don't add a second button.
- The title is single-line (118 px); keep it short.
