---
name: suj-reel
description: How the Stirring Up Joy Instagram reel (reel.js) is made and rendered. Use when changing the reel's scenes, look, timing, words or music, the kitchen's reel maker, or when rendering a reel offline.
---

# Stirring Up Joy: the Instagram reel

`reel.js` turns the published batch into a 36-second, 9:16 video with music. The kitchen's **Make an Instagram reel** button records it live in the browser; `scripts/render-reel.mjs` renders the same frames offline. Both call the same functions, so the reel looks identical either way.

## The rules that make it smooth

1. **Every frame is a pure function of time**: `SUJReel.draw(ctx, t, assets, scale)`. No state carried between frames, no `Math.random()` (use `hash(n)`), no `Date.now()`. That is what lets it render frame by frame without stutter.
2. **A 120 BPM grid**: one beat is 0.5 s (`BEAT`). Cuts, word entrances and accents land on beats. Chapters: intro 0–4 s, Menu 4–16, Pre-order 16–22, Pick-up 22–28, Joy Card 28–33, end card 33–36. Menu shots are 6, 4 or 3 so each is a whole number of beats.
3. **One camera language**: scenes change through a round iris (`iris()`), echoing the round stamps and plates. Easing is ease-out with no overshoot; the only bounce is the last FREE stamp.
4. **It loops**: the last frame matches the first (logo alone on the dawn sky). Anything that moves across the whole reel (clouds, skyline, terraces) must complete whole cycles in `DURATION`. Check with PSNR between frame 0 and frame 1079 (about 50 dB means identical to the eye).
5. **Words stay where Instagram doesn't cover them.** Instagram paints its own top bar, the caption and buttons at the bottom, and a like/comment column on the right. `SUJReel.SAFE` holds that area (words between y 250 and 1600, 48 px from the edges, and left of x 950 below y 1000). Every `text()` and `chip()` records its on-screen box while `SUJReel.review()` runs; the review draws the middle of every beat and lists any word outside the safe area. It must return nothing: `tests/e2e/reel-safe-area.test.js` checks the test batch and a batch with very long names. Decoration (skyline, bus, clouds) may go anywhere.
6. **Big words first, calm words after**: one or two huge Lilita One words per scene, then a smaller dry line on a light pill (`chip()` with a white background) so it reads over the skyline.

## Look and voice

- London backdrop on every scene (`backdrop()`): sky gradient, drifting clouds, a slowly swaying skyline of generic landmark silhouettes (clock tower, wheel, shard, dome, bullet tower, bridge) and a terraced row in front, plus paper grain. Pick-up adds drizzle and a red double-decker; the pick-up points look like street-name plates. Chapters read "Stop 1 · Menu" on a route line.
- Draw landmarks as simple shapes. **No logos, no official symbols** (no TfL roundel, no "Underground" wordmark), no traced photos.
- Copy follows `suj-copy`: "Rasa rumah, di London.", "Pre-order. No queueing.", "Mind the pick-up.", "Rain or shine. Mostly rain.", "Loyalty, rewarded in sambal."

## Photos

- `prepare()` loads every dish photo once and scores sharpness (99th percentile of a Laplacian on a 256 px copy). Photos below 35 % of the sharpest are left out when at least 3 sharp ones remain; the kitchen dialog says how many were left out. Phone photos under 1000 px sit on a round plate instead of filling the frame, so they stay sharp.
- Photos from Supabase Storage load with `crossOrigin = 'anonymous'`; a tainted canvas can't be recorded.

## Music

- Written in code with an `OfflineAudioContext` (`music()`), so there is nothing to license: pentatonic bells, soft kick, shaker, bass, pad. The Westminster quarter chimes (1793, public domain) open and close it. Drums run from the first cut to the end card, and the tail decays to silence for a clean loop.
- Sound effects are written in code too: a whoosh as every iris opens, drizzle under the pick-up chapter, the bus engine swelling as it passes and a double toot. Effects follow what's on screen; anything that moves gets a sound, quietly.
- **Loudness for Instagram**: `music()` levels the finished mix to about −15 LUFS with true peaks at −1 dBTP (Instagram plays at about −14). Check a render with `ffmpeg -i reel.mp4 -af loudnorm=I=-14:TP=-1:print_format=summary -f null -`.

## Recording in the kitchen

- `reelRecord()` captures the canvas at 720×1280 with `captureStream(30)` plus the music through a `MediaStreamDestination`, in real time (36 s; the screen must stay on).
- MIME order asks for **H.264 + AAC in MP4** by name first (Instagram needs it), then WebM. A bare `video/mp4` can come back as VP9 or Opus, so the dialog warns when the audio isn't AAC or the file is WebM. iPhone Safari and Chrome on a phone give H.264 + AAC; headless Chromium doesn't.

## Delivery

The reel maker also gives the kitchen what goes **around** the video: **Save cover** (a 1080×1920 PNG of the intro frame, to pick as the reel's cover) and **Copy caption** (batch name, close date, pick-up points, the deal, one dry line, "Link in bio" and hashtags, in the `suj-copy` voice). Sharing the video passes the caption too.

## Render and check offline

```bash
node scripts/render-reel.mjs --sheet                  # 72 frames (one per beat) + sheet.jpg to review
node scripts/render-reel.mjs --config batch.json      # full 1080 frames + music.wav + reel.mp4
node scripts/render-reel.mjs --review                 # only the safe-area review (exit 1 if a word is covered)
node scripts/render-reel.mjs --sheet --guides         # contact sheet with Instagram's covered areas shaded
```

Every render prints the safe-area review first. Read it.

Export `batch.json` from Supabase with `select data from menu_config where id = 1`. Look at the contact sheet before rendering the full reel, and send the person the sheet or the MP4. `npm test` includes `reel-maker.test.js` (open, play, record, save).
