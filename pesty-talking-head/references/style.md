# Style rules

The look is adapted from modern YouTube talking-head edits (the Kallaway style), in Pesty's brand. Andrew approved these rules on 2026-12-04. Follow them unless the human says otherwise for a specific video.

## The frame

- **Headline band at the top.** 6–7 words that say the point of this stretch, not a transcript of it. The key phrase is underlined in Pesty red (`mark`). One headline per idea; it stays up while the idea lasts, usually 5–20 s.
- **The visual on one side, the speaker on the other.** On `stage-right` the speaker stands right and the visual fills the left box; `stage-left` mirrors it. Alternate sides between ideas so the frame doesn't feel stuck, but don't flip mid-idea.
- **Plain camera on transitions.** Cut back to `full` for the hook, for every transition line ("here's the thing", "so what do you do about it", "part two"), for asides and jokes, and for the sign-off. It resets the viewer's eye and makes the graphics feel earned.
- **Red on one focus object per scene.** The number that matters, the step you're on, the field you're pointing at. Everything else is ink, grey or teal. (The speaker's red shirt doesn't count and can't be helped; it's why nothing checks this automatically. Check it by eye in the stills.)

## Backgrounds

| Theme | Look | Use for |
|---|---|---|
| `light` (default) | Off-white `#F4F3EF`, a faint grid that fades toward the middle, halftone dots in two corners | Most stretches |
| `dark` | Deep slate `#0B1A20`, dot texture, darkened edges | Chapter cards, the end card, a section that needs weight (a warning, a big number), or to break up a long light run |

Switch theme only at a zone change.

## Shapes

- Circles for people (`Avatar`), never squares.
- 20 px corner radius on cards, frames and tiles (`R`).
- Thin outlines, 1.5–2 px. No heavy borders, no gradients on cards.
- Pills for emphasis (`Pill`, `Sticker`), not boxes or bold colour blocks.
- Type: Epilogue 700/800 for headlines, numbers and labels; Montserrat for body. Nothing under 28 px on screen.

## Pace

| Thing | Target |
|---|---|
| A new element (card, item, number, highlight) | every 2–4 s while a visual is up |
| Plain camera | at least every 20–40 s |
| Chapter card | at each section change; 2–3 s; then straight to the section's first line |
| Shortest zone | 1.5 s (`check.mjs` warns below this) |

Reveal a visual in parts on the words that name each part (`items: [{text, at: w(/.../)}]`), not all at once.

## Not in this style

Claude/ChatGPT prompt boxes, brain illustrations, orbiting or rotating icons and avatars, "option A / option B" selectors, stock footage, emoji. They were in the reference videos and were dropped on purpose.

## Burned-in captions

Optional. They only show on `full` zones (stage zones already carry a headline), 1–3 words, keyword in red. YouTube gets the `.srt` as closed captions either way. Turn them off for a whole video with `<Stage zs={ZS} captions={false}>`. Ask the human which they want on the first video of a series.
