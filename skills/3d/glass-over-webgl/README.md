# Glass over WebGL · `glass-over-webgl`

![glass-over-webgl demo](assets/glass-over-webgl.gif)

*Pasar malam demo: the camera swings along a row of striped stalls at night while a frosted toolbar holds the selected tool and an inspector stays pinned to the satay stall — flipping below it when the stall rides to the top, clamping at the right edge with its pointer still on the stall — then the glass drops its blur for thick glass and every label still reads over the lamps and the dark sky.*

HTML glass over a live 3D canvas: toolbars, captions, bottom sheets and an inspector anchored to a scene object, all legible while the camera, sky and time of day move. The ink colours are chosen first, and the backing alone makes them read (checked with blur off over flat black and white); the blur goes on last. The anchored bubble is projected, measured, clamped and flipped below when there's no room, and re-measured when its content changes. Empty overlay space passes the pointer to the scene, real controls get hit targets and a visible focus, and one Escape stack closes popups in order.

## Use it when
- a frosted / translucent HUD over a three.js or R3F scene
- an inspector, bubble or tooltip pinned to a 3D object
- text over moving scenery that must stay readable at noon and at night
- a glass panel on a weak GPU or with reduced transparency (blur off)
- overlay panels that shouldn't swallow drags, wheels or clicks meant for the scene

## What's inside
| File | What |
|---|---|
| `SKILL.md` | layers, workflow, rules, pitfalls, Prove-it checklist |
| `REFERENCE.md` | glass tokens + fallbacks, a blur-off contrast check, the anchored-bubble hook, pointer pass-through, Escape stack, close-on-outside, Playwright shots |

## Works with
`interactive-3d-object` (hover/select in the canvas; this skill is the HTML panel above it), `mobile-ux-redesign` (the phone sheet the camera frames above), `calm-focused-ui` (focus and control floors), `ui-motion-system` (panel enter/exit), `scene-self-test` (the HUD step).

## Install
```bash
npx skills add nicksonthc/skills --skill glass-over-webgl        # or ./link.sh glass-over-webgl
```
Claude Code picks it up from the trigger phrases above, or run it directly with `/glass-over-webgl`.
