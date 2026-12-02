---
name: village-builder-game
description: Village, town, settlement, colony or castle builder in three.js / R3F / the browser — a cozy builder or farming sim where the player gathers, places and upgrades buildings on terrain and runs a small resource economy. Use to plan or slice one from nothing, to fit placeable structures to slopes, bridges and walls, to ground terrain surfaces, to give actions sound, or to make the economy tunable and self-tested. Original designs only.
---

# Village Builder Game

The umbrella for a builder game: the order to build it in, the parts no sibling owns, and a
**gate** at the end of every slice. A slice is done when its gate passes in the running game,
not when it compiles. Copy-paste blocks: [REFERENCE.md](REFERENCE.md).

Design your own village: genre, verbs and systems are free to borrow; a particular game's
name, characters, art, map or music are not.

## Route out first

| Need | Skill |
| --- | --- |
| Camera, framing, idle orbit | `r3f-hero-camera` — plus the global rig rules: pinch → dolly, lens pinned at zoom 1, tilt clamped above the ground, Cmd/Ctrl-drag pans |
| World frame, bulk geometry, scatter, weather | `r3f-scene-world` |
| Drag a building onto the map | `guided-placement` (its `freePlacement(resolve)` is where §2's fit runs) |
| Hover / select a building | `interactive-3d-object` |
| A building assembling, upgrades seating | `reversible-build-reveal` |
| Toolbar, inspector, upgrade panel over the world | `glass-over-webgl` |
| The game proving itself after each change | `scene-self-test` |
| Props and buildings from a picture; showing a GLB | `image-to-3d-blender`, `threejs-glb-viewer` |
| Photographic look | `threejs-realism` |

What follows is only what those don't cover.

## 1. Frame first

Before one texture: metres as units, the gameplay camera's height, pitch and zoom range, a
resident's height (~1.7 m), door and gate clearance (≥ 2.2 m tall, ≥ 1.2 m wide), road width.
Write them as constants in one module; everything after is measured against them.
Then make **one house and one walk**: a resident leaves the road and goes through the door.
Gate: the walk succeeds, filmed from the gameplay camera, at every zoom the camera allows.

## 2. Placeable structures

- **One local frame per building.** Footprint polygon, entrance point and facing, steps, sockets
  (where walls, fences or a bridge attach), the nav obstacle and its door gap: all authored in
  the building's frame and moved together by one transform (position, yaw, floor height). A
  piece placed in world space directly is the one that drifts on rotate.
- **Fit to the slope, don't tilt to it.** Sample the ground at the footprint's corners, edges and
  centre; set the floor at the highest sample (or a chosen percentile) and grow a plinth down to
  the lowest. Then check the threshold and **both ends of every step run** against the ground:
  a level floor can still leave the bottom step in mid-air or buried. Reject or warn past a set
  plinth depth.
- **Bridges** are built from two surveyed endpoints (each on solid ground, each with an approach
  height), with a walk surface that is continuous end to end — the nav path and the deck are the
  same curve.
- **Walls meet gates at the jambs.** Snap the wall's end to the gate's socket, and cut the nav
  obstacle from the same opening the mesh shows, so what looks open is walkable.
- **Upgrades** read at gameplay zoom: one change per tier a player can name from the camera (a
  second storey, a tower, a stepped roofline), the door kept where it was so routes survive.
- **Two shapes per building:** simple colliders (boxes, capsules) for movement; the detailed
  mesh for drawing and picking.
- **Imported or generated models**: check up axis, front, the pivot on the ground and the true
  extent, standing next to a resident, before any placement data refers to them.
- **Conflicts show in the preview:** blocked door, overlap, too steep, step off the map — the
  `guided-placement` ring goes red with the reason, before the drop.

Gate: the same building placed flat, rotated 90° and 37°, and on the steepest allowed slope; a
resident walks road → door each time; upgrade it beside a neighbour; save, reload, walk again.

## 3. Ground surfaces with reasons

Every surface change has a physical cause sampled from the **same terrain coordinates gameplay
reads**: height over the waterline → wet bank and shingle, slope → bare rock, foot traffic → path,
exposure and height → snow. Paint at three scales: **town** (patches tens of metres across,
readable from the highest camera), **building** (low-frequency world-space breakup of every edge,
path cores kept continuous), **foot** (grain, pebbles, clumps). Fade the fine scales by their
screen footprint (`fwidth` of world position) before they go below a pixel, or far ground
sparkles. Seen from above, grass is darker and less saturated than its swatch. Weather writes a
persistent **coverage** value (wetness, snow depth) that the ground reads, so it outlasts the
particles and paths stay thinner.
Gate: circle the water's edge with the sun near the horizon, then pull back until a path is only a few pixels across — no visible
tile repeat, no sparkle, no grass on cliffs; reload and the patches haven't moved.

## 4. Sound as cue families

For each action, name the cue before finding a sound: event id, what emits it, the material, how
far away the player hears it. Keep several takes per cue, trimmed to the transient, and rotate
them. Fire on the **simulation crossing a contact marker** between last frame and this one, once
per action instance, cancelled if the action is interrupted. One audio context started by a user
gesture, suspended with the tab; buses for effects, ambience and music into a compressor; a
voice cap. Synthesised WebAudio is a good first pass and costs no assets.
Gate: loop one slow action and watch hit vs sound; then many workers, ambience and music at once;
mute, hide the tab and come back — nothing old replays.

## 5. Characters and assets

Approved image → a turnaround sheet that agrees with itself (trace one asymmetric detail all the
way round) → image-to-3D master → rig and idle → a reduced runtime GLB, each kept as its own
file. Face budgets: props ~500–1.5k, vehicles 2–5k, main characters 6–15k; spend on what the
player looks at most. Feet planted through the whole idle loop. Every generated or bought file
goes in `CREDITS.md` with the tool or source that made it.

## 6. Economy as data

Costs, yields, timers, build durations, speeds and capacities live in one values sheet; each
number carries a `source` (a design note, a playtest) or `estimated: true`. Tuning is a one-file
edit, and the self-test reads the same sheet, so a changed number is tested, not assumed.

## 7. Slice plan

Run in order; each slice ends on its gate, and nothing later starts on a red one.

1. Frame + one house + one walk (§1).
2. Placement and fit, then one upgrade tier (§2, `guided-placement`).
3. Build reveal and upgrade seating (`reversible-build-reveal`).
4. HUD: toolbar, inspector, upgrade panel (`glass-over-webgl`).
5. Sound for build, gather, place (§4).
6. Terrain surfaces and weather coverage (§3).
7. Characters (§5).
8. Economy loop from the values sheet (§6).
9. **Whole-loop self-test** (`scene-self-test`, steps in REFERENCE §7): place, build, gather,
   pay, upgrade, save, reload, walk. The game is ready when every step passes.

## Pitfalls

- **Detail before the frame.** A beautiful house whose door is 1.9 m tall is rebuilt, not fixed.
- **Tilting buildings to the slope.** Floors stay level; the plinth absorbs the ground.
- **Two openings.** A wall mesh gap and a nav gap authored separately drift apart on rotate.
- **Upgrades that move the door.** Every resident route through it breaks silently.
- **Sound on a timer instead of the contact.** It drifts from the hit the first time a frame drops.
- **Numbers in code.** A cost written inline is a number nobody tunes and no test sees.
