# Showcase studio

A 32-second introduction to the library, built from the repository's existing
demo renders. Warm ivory, charcoal, orange, Space Grotesk, and IBM Plex Mono.
No watermark. No remote media or font requests at playback time.

## Outputs

- [MP4](../assets/showcase.mp4) — 1920×1080, 30 fps, H.264 + AAC, original instrumental bed and transition cues.
- [README loop](../assets/showcase.gif) — 800×450, 10 fps, silent.
- [Poster](../assets/showcase-poster.png) — full-resolution opening composition.
- [Full original demo gallery](../gallery.md).

The titles and transitions render at 30 fps. The source GIF footage retains
its original resolution and cadence; exporting it in a 1080p frame doesn't add
detail or new motion to those demos. Examples use fictional data and are not
production measurements.

## Rebuild

Requires Node.js, Python 3, FFmpeg (including `libx264`), and a Playwright browser.
From this directory:

```bash
npm ci
npx playwright install chromium
npm run render
```

To use an installed Chrome instead of downloading a browser:

```bash
SHOWCASE_CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm run render
```

`npm run stills` prepares the source media, poster, and sixteen review frames
without encoding the full film. Both commands serve only on localhost, then
close the server and browser. Decoded footage, the intermediate picture track,
and the generated soundtrack stay in ignored `.cache/`; review stills stay in
ignored `review/`. Final media is written to `docs/assets/`.

To preview the editable timeline after preparing media, serve the repository
root and open the studio:

```bash
# From the repository root:
python3 -m http.server 8080 --bind 127.0.0.1
# http://127.0.0.1:8080/docs/showcase/index.html
```

Use Play/Pause, the scrubber, Space, or the arrow keys. Preview position survives
a refresh. The browser preview is silent; play the MP4 to hear the soundtrack.

## Edit

`index.html` contains the canvas design and deterministic `renderFrame(seconds)`
timeline. No wall-clock animation or live GIF playback is used during export.
`render.mjs` seeks the prepared video clips, captures each canvas frame, and
pipes it into FFmpeg. `soundtrack.py` synthesizes the music and transition sounds
without third-party samples or dependencies.

| Time | Chapter | Source demo |
| --- | --- | --- |
| 0–4 s | Good work. Made repeatable. | `r3f-scene-world` |
| 4–10 s | Make scenes feel alive. | `r3f-scene-world`, `guided-placement` |
| 10–16 s | Build it. Rewind it. | `reversible-build-reveal` |
| 16–23 s | Less friction. More focus. | `calm-focused-ui`, `glass-over-webgl` |
| 23–28 s | Routines run. Humans decide. | `agent-pipeline` |
| 28–32 s | Keep the method. Make it yours. | Install command |

Keep skill counts, commands, and source paths in sync with the root README when
editing the film. Review frames are captured around the chapter transitions as
well as at steady states.

## Fonts

Bundled [Space Grotesk](https://github.com/google/fonts/tree/main/ofl/spacegrotesk)
and [IBM Plex Mono](https://github.com/google/fonts/tree/main/ofl/ibmplexmono)
are distributed under the SIL Open Font License. Their license files are in
[`fonts/`](fonts/). The soundtrack is generated entirely by this project's
`soundtrack.py`.
