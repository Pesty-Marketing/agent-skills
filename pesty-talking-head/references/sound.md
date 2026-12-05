# Sound effects

Sound comes **after** the visuals are approved. A hit placed on a visual that later moves is wasted work.

## How it works

- `setSfx(ZS, hits)` in the composition. Every layout change already gets a `whoosh` 0.12 s before it; you add the rest as `[kind, time, why]`.
- `bash render.sh <proj> sfx` writes `out/cues.csv` (time, sound, why) and mixes `build/voiceover.wav`. Send the cue sheet to the human with the stills; they approve or strike lines.
- `bash render.sh <proj> mp4` mixes again and exports.

All sounds are synthesised in `scripts/sfx_mix.py` and kept above or below the 300–3000 Hz voice band, so they never read as a second voice. No library files, no licences.

| Kind | Sounds like | Use on |
|---|---|---|
| `whoosh` | soft air | layout changes (automatic); a card sliding in |
| `pop` | short bright blip | a sticker, a pill, a list item, a milestone dot appearing |
| `stamp` | low thump + click | a verdict: a red X, a check, "approved", a big number landing |
| `ticks` | fast clicks, 1.1 s | a count-up number, a field of icons filling |
| `ding` | small bell | the payoff: the goal reached, the CTA button |
| `click` | double click | a cursor click on a screen, a button press |

## Rules

- **Spot the meaning, not every element.** One hit per idea beat. A list of five items gets pops on the items, not on the card, the headline and the items.
- **Gap of at least 0.25 s between hits** unless they are one gesture (a count-up's ticks and its stamp).
- **Nothing under the first 2 s of the hook** except the speaker. Let them land the first line.
- **`ding` at most twice a video.** It loses meaning fast.
- No music bed by default. If the human wants one, it is a separate decision (licence, ducking) — ask.
- Time hits to the visual, not the word: use the same `w(/.../)` the element uses, so they can't drift apart.
