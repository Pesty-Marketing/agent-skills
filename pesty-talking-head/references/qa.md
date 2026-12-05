# QA before delivery

Look at pictures, not code. Every item below is checked by eye on stills unless it says otherwise.

## Automatic (render.sh runs these)

- `check.mjs`: every beat phrase was said, every icon exists, every `media/` image exists; warns on zones under 1.5 s and on more than 40 s without plain camera.
- `trim.py`: picture and sound lengths match to 0.05 s.
- `dump.mjs`: chapters start at 0:00, at least 3, each at least 10 s (YouTube's rules; otherwise it ignores them).
- `Headline` throws over 9 words; `K.Ic` throws on an unknown icon.

## By eye: `render.sh <proj> qa` (a still 0.9 s after every layout change)

- [ ] No empty visual side: every stage zone has its visual up by 0.9 s.
- [ ] The headline never touches the speaker's head; no text under the face.
- [ ] Nothing spills outside its box or off the frame; no text wraps to an orphan word.
- [ ] One red focus object per frame (ignore the shirt).
- [ ] The cut-out has no halo or missing limbs; hands and mic edges look clean. If an edge flickers, re-run `cutout.sh` with `accurate`.
- [ ] Dark zones read as dark all the way (no light card left over from the previous zone).

## By eye: `render.sh <proj> stills every:3`

- [ ] A new element every 2–4 s during visuals; no frame looks frozen for over 5 s.
- [ ] Plain camera at least every 20–40 s.
- [ ] Each visual matches the words under it (read `plan.md` beside the sheet).
- [ ] Numbers on screen are the numbers the speaker says. If a number comes from a client report or a page, check the source; don't trust the transcript's spelling of it.

## The MP4

- [ ] Play the first 30 s, one transition and the last 30 s **with sound**: lips in sync (if the voice leads or lags, the `AV_OFFSET` in `trim.py` is wrong for this camera; try ±0.033 and re-trim), no clipped words at jump cuts, sound effects under the voice, not over it.
- [ ] `ffprobe` shows 1920×1080, 30 fps, audio and video the same length.
- [ ] The `.srt` opens and its first lines match the opening words.
- [ ] `out/chapters.txt` titles are short and say what the section gives the viewer.
- [ ] Make the delivery contact sheet: one frame every 10 s of the MP4 (`ffmpeg -i out/<name>.mp4 -vf "fps=1/10,scale=384:-1,tile=5x6" out/qa-sheet-%02d.jpg`).

Report what you checked and what you could not (for example: "sync checked on 3 stretches, not the whole video").
