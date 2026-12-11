---
name: pesty-talking-head
description: Edits a raw talking-head recording into a long-form 16:9 YouTube video in the Pesty style. It jump-cuts the pauses, cuts the speaker out of their background and stands them on a textured stage beside motion graphics timed to their words (headlines, lists, numbers, profile cards, pipelines, roadmaps, screenshots), cuts back to plain camera on transitions, adds chapter cards, sound effects, an .srt and YouTube chapter timestamps. Use it for "edit this YouTube video", "edit my talking-head recording", "make this raw video look like Kallaway / a modern YouTube edit", "add b-roll and graphics to this recording", "cut the pauses out of this video", even if the word "skill" never comes up. Needs a Mac (Apple Vision does the cut-out) and the pesty-video skill installed. Not for vertical 9:16 clips, narrated explainers with no on-camera speaker (use pesty-video), or the cookie-mailer sales videos.
---

# Pesty talking head

Turns a raw recording of someone talking to camera into an edited 16:9 YouTube video. The look: a headline across the top, the speaker cut out and standing on one side of a textured background, one visual on the other side that changes every few seconds with what they are saying, and a cut back to plain camera on every transition line.

**What you deliver** (in `<proj>/out/`): `<name>.mp4`, `<name>.srt` (upload it to YouTube as captions), `chapters.txt` (paste into the YouTube description), `cues.csv` (the sound-effect cue sheet) and a QA contact sheet.

**The human is in the loop twice:** they approve the plan (step 4) before anything is built, and they approve the visuals (step 6) before sound goes on. Do not skip either.

## Files

| Path | What it is |
|---|---|
| `assets/core.jsx` | Layouts (zones), the speaker layers, backgrounds, `Headline`, captions, `ChapterCard`, primitives (`Pill`, `IconTile`, `Avatar`, `Sticker`, `surface`), `setSfx`, `chapters`. API below |
| `assets/scenes.jsx` | The 12 scene types. **Read `references/scenes.md` before planning** |
| `scripts/prep.sh` | Normalises the raw file (1920×1080, 30 fps) and transcribes it with Whisper word timings |
| `scripts/trim.py` | Jump-cuts the pauses using the word timings; `--drop` removes a flubbed stretch, `--keep` holds a pause |
| `scripts/cutout.sh` | Cuts the speaker out (Apple Vision person segmentation) into a transparent WebM; finds the face position |
| `scripts/plan.py` | Writes `plan.md`, the per-line planning table |
| `scripts/check.mjs` | Fails on a beat phrase that was never said, an unknown icon, a missing image; warns on pacing |
| `scripts/render.sh` | `stills`, `qa`, `sfx` or `mp4` |
| `scripts/dump.mjs`, `scripts/sfx_mix.py` | Cue sheet, chapters, sound-effect mix (called by `render.sh`) |
| `references/style.md` | The visual rules. **Read before planning** |
| `references/scenes.md` | Each scene: use when, props, example |
| `references/sound.md` | The sound-effect pass |
| `references/qa.md` | What to check before delivery |

## Setup (once per machine)

- macOS with Xcode command-line tools (`swiftc`), `ffmpeg` (with libvpx), `uvx` (for mlx-whisper on Apple silicon), Node 20+, Google Chrome.
- The **pesty-video** skill installed at `~/.agents/skills/pesty-video` with `npm install` run once in its `scripts/` (this skill borrows its engine, kit, page head and exporter).
- Python 3 with `numpy` and `Pillow` (set `PY=/path/to/python3` if your default `python3` lacks them).

## Workflow

A project is a folder. Put the recording in it as `raw.mp4` (or `raw.mov`) and any images you will show in `<proj>/media/`. `S=~/.agents/skills/pesty-talking-head/scripts`.

1. **Prep + transcribe:** `bash $S/prep.sh <proj>` → `transcript.txt`. Read it end to end before anything else.
2. **Trim:** `python3 $S/trim.py <proj>`. Listen for flubs: if the speaker restarts a sentence, `--drop <from>-<to>` the bad take (source seconds, from `transcript.txt`) and re-run.
3. **Cut-out:** `bash $S/cutout.sh <proj>` (about 1 min per minute of video). Skip it only if the whole video stays on plain camera.
4. **Plan, then stop for approval:** `python3 $S/plan.py <proj>`, then fill `plan.md`: for each line a layout, a scene, what to show, a headline, an image. Follow `references/style.md` (pace, one red focus, plain camera on transitions). Fill the chapters table. List every image you need that is not in `media/` yet, and what it should show. **Send the plan to the human and wait.** Changes to the plan are cheap; changes after the build are not.
5. **Build:** write `<proj>/composition.jsx` from the approved plan (pattern below). `bash $S/render.sh <proj> qa` and `bash $S/render.sh <proj> stills every:3`, look at every still, fix what is wrong (`references/qa.md`), repeat.
6. **Visual review, then stop for approval:** send the human the contact sheets section by section (one sheet per chapter is a good unit). Wait.
7. **Sound:** add the hits to `setSfx` (see `references/sound.md`), `bash $S/render.sh <proj> sfx`, review `out/cues.csv` with the human.
8. **Export:** `bash $S/render.sh <proj> mp4`. Run the QA pass in `references/qa.md`, make the QA contact sheet, deliver.

## Composition pattern

```jsx
// <proj>/composition.jsx. w(/phrase/) = when the first word of the phrase is said; e(/phrase/) = when its last word ends.
const ZS = checkZones([
  [0, 'full'],                                         // hook on plain camera
  [w(/most pest companies/), 'stage-right'],           // speaker right, visual left, light background
  [w(/here's the thing/), 'full'],                     // transition line: back to plain camera
  [w(/your Google profile/), 'stage-left', 'dark'],    // speaker left, dark background
  [w(/part two/), 'off', 'dark'],                      // chapter card, speaker hidden
  [w(/so the first/), 'stage-right'],
  [e(/see you next week/) + 0.3, 'off', 'dark'],       // end card
]);
chapters([[0, 'Why leads die on hold'], [w(/part two/), 'Fix the profile first']]);
setSfx(ZS, [['pop', w(/4\.8 stars/), 'rating card'], ['ticks', w(/312 reviews/), 'count-up']]);

function Piece() {
  const { T } = useVideo();
  return (
    <Stage zs={ZS} keys={['Google', 'reviews']}>
      <Headline T={T} zs={ZS} at={w(/most pest companies/)} until={w(/here's the thing/)} text="Most leads die on hold" mark="die on hold" />
      <ProfileCard T={T} zs={ZS} at={w(/your Google profile/)} until={w(/part two/)} ... />
      <ChapterCard T={T} at={w(/part two/)} until={w(/so the first/)} n={2} title="Fix the profile first" />
      <EndCard T={T} zs={ZS} at={e(/see you next week/) + 0.3} until={1e9} ... />
    </Stage>
  );
}
```

## Core API (assets/core.jsx)

| Name | What it does |
|---|---|
| `w(re, n=0)`, `e(re, n=0)` | Time the n-th match of `re` in the spoken words starts / ends. Throws if never said. Whisper splits some tokens oddly (`15 -minute`): check `build/trim.json` when a beat fails |
| `checkZones([[t, layout, theme?], ...])` | Layouts: `full` (plain camera), `stage-right`, `stage-left` (cut-out speaker + visual on the other side), `pip` (camera in a corner circle), `off` (speaker hidden). Theme `light` (default) or `dark`. Changes crossfade in 0.45 s; jump cuts inside a `full` zone alternate zoom so they read as deliberate |
| `<Stage zs keys>` | Background + speaker + your children + captions (captions only on `full`; `keys` = words that turn red) |
| `<Headline T zs at until text mark />` | 6–7 words at the top of the visual side; `mark` = the phrase underlined in red. Throws over 9 words |
| `<ChapterCard T at until n title />` | Full-screen chapter card; use on an `off` zone |
| `chapters([[t, title], ...])` | YouTube chapters → `out/chapters.txt`. First must be 0, at least 3, each ≥ 10 s |
| `setSfx(zs, [[kind, t, why], ...])` | Sound hits. Every layout change gets a whoosh automatically. Kinds: `whoosh pop stamp ticks ding click` |
| `frameOf(zs, at)` | `{box, dark, layout}`: where a visual starting at `at` should draw |
| `AREA[layout]` | The visual box per layout (stage: 950×700, kept clear of the speaker's shoulders; off/full: 1640×700; top 290) |
| `surface(dark)`, `focusRing`, `R` | Card style, the red focus ring, the 20 px radius |
| `Pill`, `IconTile`, `Avatar`, `Sticker` | Primitives. `Avatar` = circles for people. `Sticker` = a tilted pop-on label |
| `K.Ic n=…` | Icons; only the 74 names in `KNOWN_ICONS` |
| `M.enter / pop / fade / draw / glide`, `count`, `typed`, `stagger` | Motion, from the pesty-video engine |
