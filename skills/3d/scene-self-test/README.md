# Scene Self-Test · `scene-self-test`

![scene-self-test demo](assets/scene-self-test.gif)

*Pasar malam demo: the runner cuts through the stall row, the satay grill, a lit canopy and the overview. Each step ticks as its view is measured. The still first comes back blank and goes red, then passes once fixed, ending on `self-test.json · 6/6 pass`.*

A browser 3D scene isn't done until its self-test passes. The scene exposes a small dev-only `window.__selftest` hook contract, and a headless Playwright runner visits every view. It measures each step from the scene's own state:
- **ready**
- **camera:** a real pinch dollies, and the lens stays at zoom 1
- **act:** pick, place or build, done with a real click
- **hud:** shown and not covered
- **perf:** draw calls, and shader programs that don't grow on a second pass
- **still:** not blank, and like its reference

Results go to `self-test.json`, alongside a values sheet where every number has a source and a list of open questions. A red step blocks "done" and is reported with its detail.

## Use it when
- you're about to say a three.js or R3F scene works and want proof
- you want headless screenshots for every view, with pass/fail rather than eyeballing
- you need a regression check after moving a camera, adding a layer or changing a shader
- you're verifying pinch and zoom, or that the shader program count stays stable while you move through the scene

## What's inside
| File | What |
|---|---|
| `SKILL.md` | the hook contract, step catalogue, workflow, pitfalls |
| `REFERENCE.md` | copy-paste hook code (R3F 8), `views.json` / `self-test.json` / `values.json` / `questions.json` schemas, blank and likeness maths |
| `scripts/self-test.mjs` | the runner: `node self-test.mjs <url> <views.json> [--out dir]`, exits 0 only when every step passes |

## Works with
`threejs-realism` (the look critique this skill hands off to), `r3f-scene-world` (stills and seek handles), `reversible-build-reveal` and `village-builder-game` (their Prove-it gates run through it), `mobile-ux-redesign` (phone-size audits).

## Install
```bash
npx skills add nicksonthc/skills --skill scene-self-test        # or ./link.sh scene-self-test from the repo
```
