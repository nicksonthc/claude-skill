# Reversible Build Reveal · `reversible-build-reveal`

![reversible-build-reveal demo](assets/reversible-build-reveal.gif)

*Pasar malam demo: a red-and-white canopy stall builds itself on an empty lot between finished stalls. The slab and tables settle, the posts stand, the beams seat, the striped canopy rises through a cyan clip plane, and the string bulbs light one by one, each marked by a pulse. Then the same clock rewinds it back to the bare asphalt.*

Build animation for three.js / React Three Fiber, driven by one normalized 0…1 build clock. A structure, a building or a whole site assembles in dependency order. Seeking to any point gives the same picture as playing to it, it runs backwards for a scroll or a cancel, and the last frame lands exactly on the finished, normally loaded model, including its shadows, picking and walkable entrance. The reveal method depends on the asset: a clip-plane rise with a glowing front line, a per-instance shader wave, a drawRange reveal over merged geometry, instanced pieces in laying order, or named parts seated in their local frame. It also covers temporary scaffolding, upgrades that keep the old structure until the new pieces seat, and sounds that fire only when the clock crosses a marker going forward.

## Use it when
- a building, stall or hall should assemble, or un-build, on screen
- a construction sequence or time-lapse has to end on the real playable model
- a scroll-driven scene builds as the page scrolls, and must run backwards when the reader scrolls back up
- sounds or pulses should land on each piece as it seats, once per crossing, never on a seek

## What's inside
| File | What |
|---|---|
| `SKILL.md` | moving parts, picking a reveal method for each asset, workflow, pitfalls, Prove-it checklist |
| `REFERENCE.md` | copy-paste blocks: build clock + stage table, clip-plane patch, per-instance wave, drawRange reveal, laying order, scaffolding and upgrades, cue scheduler, Playwright checks |

## Works with
`guided-placement` (the placement pop that comes just before the build), `interactive-3d-object` (picking the finished model), `scene-self-test` (the ¼ / ½ / end checks as pass/fail steps), `village-builder-game` (the game this build sits in).

## Install
```bash
npx skills add nicksonthc/skills --skill reversible-build-reveal        # or ./link.sh reversible-build-reveal from a clone
```
Claude Code picks it up from the trigger phrases above, or run it directly with `/reversible-build-reveal`.
