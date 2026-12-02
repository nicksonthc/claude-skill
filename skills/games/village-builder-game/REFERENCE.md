# Village Builder Game — reference

Generic TypeScript for three.js (works unchanged under R3F: call these from `useMemo` /
`useFrame`). Names in `UPPER_CASE` are your constants; every function takes the ground as a
`heightAt(x, z)` callback so it works with a heightfield, a raycast or an analytic terrain.

## 1. The frame module

```ts
// world.ts — every later number is read against these. Metres, +Y up.
export const FRAME = {
  residentH: 1.7,
  door: { h: 2.2, w: 1.2 },        // clearance, not the frame's outer size
  roadW: 3.2,
  maxPlinth: 1.2,                  // deeper than this and the slope is too steep to build on
  maxStepRise: 0.22,               // a step's rise; the walk fails above it
  waterY: 0,
  camera: { minDist: 12, maxDist: 70, minPolar: 0.35, maxPolar: Math.PI / 2 - 0.12 },
} as const

export type HeightAt = (x: number, z: number) => number
```

## 2. A structure, in its own frame

```ts
import * as THREE from 'three'

type V2 = [number, number]            // (x, z) in the building's local frame, metres
export type Socket = { id: string; at: V2; yaw: number; kind: 'wall' | 'fence' | 'bridge' | 'road' }

export type StructureDef = {
  id: string
  footprint: V2[]                      // closed polygon, counter-clockwise, origin at its centre
  entrance: { at: V2; facing: number } // the threshold point and the yaw a resident walks in along
  steps: { from: V2; to: V2; width: number; drop: number }[]   // a run: bottom (from) → top (to, at floor level); drop = its designed height
  sockets: Socket[]
  collider: { center: V2; size: V2 }[] // boxes for movement; the render mesh is separate
  doorGap: { at: V2; width: number }   // the opening cut from the nav obstacle (same as the mesh)
  tiers: { id: string; model: string; change: string; cost: Record<string, number> }[]
  // `change` is the one thing a player sees from the camera at this tier ("adds a watch gallery")
}

export type Placement = { def: string; x: number; z: number; yaw: number; floorY: number; tier: number }

/** One transform for every part of the building: the only way local points reach the world. */
export function toWorld(p: Placement, [lx, lz]: V2, ly = 0): THREE.Vector3 {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw)
  return new THREE.Vector3(p.x + lx * c + lz * s, p.floorY + ly, p.z - lx * s + lz * c)
}
export const yawToWorld = (p: Placement, localYaw: number) => p.yaw + localYaw
```

The mesh's group gets `position (x, floorY, z)` and `rotation.y = yaw`; colliders, sockets, steps,
the entrance and the door gap all go through `toWorld`. Nothing is placed in world space by hand.

## 3. Fit to the slope

```ts
export type Fit = {
  floorY: number; plinth: number; ok: boolean
  problems: string[]                   // shown in the placement preview, in words
}

/** Sample the footprint, level the floor, measure the plinth, check the threshold and both ends of every step. */
export function fitToGround(def: StructureDef, at: Omit<Placement, 'floorY' | 'tier'>, heightAt: HeightAt, F = FRAME): Fit {
  const pts: V2[] = [...def.footprint, [0, 0]]
  // edge midpoints catch a ridge running between two corners
  def.footprint.forEach((a, i) => { const b = def.footprint[(i + 1) % def.footprint.length]; pts.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) })
  const p0 = { ...at, floorY: 0, tier: 0 }
  const hs = pts.map(q => { const w = toWorld(p0, q); return heightAt(w.x, w.z) })
  const floorY = Math.max(...hs) + 0.05            // the floor clears the highest ground; a plinth fills the rest
  const plinth = floorY - Math.min(...hs)
  const problems: string[] = []
  if (plinth > F.maxPlinth) problems.push(`too steep: plinth ${plinth.toFixed(1)} m`)

  const placed = { ...p0, floorY }
  const ground = (q: V2) => { const w = toWorld(placed, q); return heightAt(w.x, w.z) }
  // the threshold: a resident steps from the ground outside the door onto the floor
  const [ex, ez] = def.entrance.at
  const outside: V2 = [ex + Math.sin(def.entrance.facing) * 0.8, ez + Math.cos(def.entrance.facing) * 0.8]
  const doorRise = floorY - ground(outside)
  if (def.steps.length === 0 && doorRise > F.maxStepRise) problems.push(`door ${doorRise.toFixed(2)} m above the ground`)
  // both ends of every run: the top meets the floor; the bottom must land on the ground, neither hanging nor buried
  for (const run of def.steps) {
    const gap = (floorY - run.drop) - ground(run.from)   // + : last step in the air, - : sunk into the ground
    if (gap > 0.05) problems.push(`steps end ${gap.toFixed(2)} m above the ground`)
    else if (gap < -0.15) problems.push(`steps buried ${(-gap).toFixed(2)} m at the bottom`)
    if (ground(run.to) > floorY + 0.02) problems.push('ground rises above the floor at the top step')
  }
  return { floorY, plinth, ok: problems.length === 0, problems }
}
```

Plug it into `guided-placement`'s `freePlacement(resolve)`: `resolve` snaps to the grid, calls
`fitToGround`, checks overlaps against placed colliders and that the door gap faces open ground,
and returns `{ point, valid: fit.ok, reason: fit.problems[0] }`.

## 4. A bridge from two surveyed endpoints

```ts
export type Abutment = { x: number; z: number; y: number }   // y = the approach's walk height

/** Deck centreline sampled every `step` m: a shallow arch over the gap, one curve for both the mesh and the nav path. */
export function bridgeDeck(a: Abutment, b: Abutment, heightAt: HeightAt, { step = 0.5, camber = 0.06, clearance = 1.2, waterY = FRAME.waterY } = {}) {
  const len = Math.hypot(b.x - a.x, b.z - a.z)
  const n = Math.max(2, Math.ceil(len / step))
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t
    const chord = a.y + (b.y - a.y) * t
    const arch = 4 * t * (1 - t) * camber * len
    // never lower than the ground under it, and clear of the water
    const floor = Math.max(heightAt(x, z), waterY + clearance) + 0.1
    pts.push(new THREE.Vector3(x, Math.max(chord + arch, t === 0 || t === 1 ? chord : floor), z))
  }
  const grade = Math.max(...pts.slice(1).map((p, i) => Math.abs(p.y - pts[i].y) / step))
  return { pts, len, ok: grade < 0.25, grade }          // steeper than 1:4 needs steps, not a ramp
}
```

The two `Abutment`s are surveyed from the ground at each bank (`heightAt` + the road height
there), never typed in. Extrude the deck along `pts`; give the nav system the same `pts`.

## 5. Walls that meet a gate at its jambs

```ts
/** Snap a wall run's free end to the nearest compatible socket within `radius`. */
export function snapWallEnd(end: THREE.Vector3, placed: Placement[], defs: Map<string, StructureDef>, radius = 1.5) {
  let best: { pos: THREE.Vector3; yaw: number; d: number } | null = null
  for (const p of placed) for (const s of defs.get(p.def)!.sockets) {
    if (s.kind !== 'wall') continue
    const pos = toWorld(p, s.at)
    const d = pos.distanceTo(end)
    if (d < radius && (!best || d < best.d)) best = { pos, yaw: yawToWorld(p, s.yaw), d }
  }
  return best      // null: free end; else the wall ends exactly at the jamb, aligned to it
}
```

A gate's jamb sockets sit at `±(doorGap.width / 2 + jambThickness)` along its local x. The nav
obstacle for the gate is its walls minus `doorGap`, through the same `toWorld`, so the opening
you see is the opening residents use.

## 6. Ground with reasons (fragment excerpt)

```glsl
// inputs: vWorld (world position), vNormal (world normal), uWaterY, uSnow (0..1 coverage), uWet (0..1)
// sample the SAME fields gameplay reads: export the traffic map the pathfinder writes as a texture.
float h      = vWorld.y - uWaterY;
float slope  = 1.0 - vNormal.y;                                  // 0 flat … 1 vertical
float bank   = 1.0 - smoothstep(0.0, 1.2, h + (vn(vWorld.xz * 0.4) - 0.5) * 0.5);   // wet near the water, edge broken
float rock   = smoothstep(0.35, 0.6, slope + (vn(vWorld.xz * 0.2) - 0.5) * 0.15);
float path   = texture2D(uTraffic, worldToTrafficUv(vWorld.xz)).r;                 // core stays continuous
// three scales, all in world space
float town     = vn(vWorld.xz * 0.012);                          // tens of metres: patches read from the top zoom
float building = vn(vWorld.xz * 0.15);                           // metres: breaks every boundary
float foot     = vn(vWorld.xz * 9.0);                            // centimetres: grain
float px       = fwidth(vWorld.x) + fwidth(vWorld.z);            // metres per pixel here
foot *= 1.0 - smoothstep(0.03, 0.12, px);                        // fade before it drops under a pixel (no sparkle)
// snow settles on flat, exposed ground, thinner on paths
float snow = uSnow * smoothstep(0.5, 0.2, slope) * (1.0 - 0.7 * path);
```

Then mix grass → dry patches by `town`, → path by `path`, → rock by `rock`, → wet silt by `bank`,
→ snow by `snow`; darken and lower roughness by `uWet`. Grass seen from above: pull chroma ~20 %
and value ~15 % below the swatch. Keep `uSnow` / `uWet` as persistent state the weather writes
over minutes, not per-particle.

## 7. Cues: a family registry and a crossing scheduler

```ts
export type CueFamily = { id: string; emitter: string; material: string; distance: 'near' | 'mid' | 'far'; takes: AudioBuffer[] | ((ctx: AudioContext, out: AudioNode) => void)[]; bus: 'fx' | 'amb' | 'music'; gain: number }

export class CueBank {
  private last = new Map<string, number>()      // family → last take index (rotate, never repeat)
  private voices = 0
  constructor(private ctx: AudioContext, private buses: Record<CueFamily['bus'], GainNode>, private maxVoices = 12) {}
  play(f: CueFamily) {
    if (this.voices >= this.maxVoices) return
    const i = ((this.last.get(f.id) ?? -1) + 1) % f.takes.length
    this.last.set(f.id, i)
    const g = this.ctx.createGain(); g.gain.value = f.gain; g.connect(this.buses[f.bus])
    const t = f.takes[i]
    if (typeof t === 'function') t(this.ctx, g)
    else { const s = this.ctx.createBufferSource(); s.buffer = t; s.connect(g); s.start(); this.voices++; s.onended = () => this.voices-- }
  }
}

/** Fire each marker the action's clock crossed since the last frame, once per action instance. */
export function crossMarkers(action: { id: string; t: number; prevT: number; markers: { at: number; cue: string }[]; fired: Set<string> }, play: (cue: string) => void) {
  if (action.t < action.prevT || action.t - action.prevT > 0.5) { action.prevT = action.t; return }   // backwards or a jump: silent
  for (const m of action.markers) {
    const key = `${action.id}:${m.at}`
    if (action.prevT < m.at && action.t >= m.at && !action.fired.has(key)) { action.fired.add(key); play(m.cue) }
  }
  action.prevT = action.t
}
```

Context: create on the first pointer/key gesture; `suspend()` on `visibilitychange` hidden,
`resume()` on visible; buses → `DynamicsCompressor` → destination. On an interrupted action, drop
its pending markers (clear its `markers` or mark them fired). The build-side version of this —
markers on a build clock, seeking silently — lives in `reversible-build-reveal`.

## 8. The values sheet

```jsonc
// economy.json — one file, read by the game and by the self-test
{
  "version": 1,
  "values": [
    { "name": "house.cost.wood",      "value": 20,  "unit": "wood",   "source": "design note: first house affordable after ~2 min of gathering" },
    { "name": "house.build_time",     "value": 6,   "unit": "s",      "estimated": true },
    { "name": "woodcutter.yield",     "value": 2,   "unit": "wood/trip", "source": "playtest 3" },
    { "name": "resident.walk_speed",  "value": 1.4, "unit": "m/s",    "source": "human walking pace" }
  ]
}
```

```ts
type Value = { name: string; value: number | string | boolean; unit?: string; source?: string; estimated?: boolean }
export function loadValues(sheet: { version: number; values: Value[] }) {
  const bad = sheet.values.filter(v => !v.source && !v.estimated).map(v => v.name)
  if (bad.length) console.warn(`values with neither a source nor "estimated": ${bad.join(', ')}`)
  return new Map(sheet.values.map(v => [v.name, v.value]))
}
```

Every gameplay number reads `V.get('house.cost.wood')`; none is written inline. Before a release,
review the `estimated` ones: each is a guess somebody still owes a playtest.

## 9. Whole-loop self-test steps

The runner, hooks and report format belong to `scene-self-test`; these are the steps a builder
game reports, each measured from the game's own state (never from a screenshot):

| Step | Drive | Passes when |
| --- | --- | --- |
| `place` | place a house on flat ground, then on the steepest allowed slope, rotated | both `fit.ok`, colliders and door gap at the transformed positions |
| `reject` | try a slope past `maxPlinth`, and a spot that blocks a neighbour's door | refused, with the reason the preview showed |
| `build` | run the build clock to the end; also seek to ½ and back | final state equals a freshly loaded built house (meshes, colliders, pickable) |
| `walk` | a resident from the road to each door | arrives, path length within 1.5× the straight line |
| `gather` | one worker trip | stock rises by the sheet's yield |
| `pay` | buy the next tier | stock falls by the sheet's cost; the tier's `change` is visible |
| `upgrade` | upgrade beside a neighbour | door unchanged, neighbour's route still walks |
| `save` | save, reload, repeat `walk` | same placements, tiers, stock; walks pass |
| `hud` | open the inspector on a building | tier, next tier, price and change are drawn and on screen |
| `sound` | one build with sound on | each marker's cue fired once; none after a seek back |
