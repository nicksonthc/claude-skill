# Reversible Build Reveal — Reference

Copy-paste building blocks in TypeScript. Stack: R3F 8, drei 9, three 0.18x. Everything
reads one clock `t` and holds no state of its own between frames, except the cue
scheduler's record of what it has already fired. Rename freely. The extension points are
marked `EXTEND`.

## 1. The build clock and the stage table

No three.js here, so a UI overlay (a progress gauge, a level counter) can import it.

```ts
export type Window = [number, number]

/** EXTEND: your stages, as windows of the build clock (0 … 1). Overlap them so one
 *  system is always moving; a dead stretch reads as a stall. */
export const STAGES = {
  scaffold: [0.0, 0.12],   // scaffolding goes up
  rise:     [0.08, 0.78],  // the main body (clip plane / drawRange / wave)
  crown:    [0.78, 0.88],  // roof, rails, fittings: the plane carries on past the top
  power:    [0.86, 0.97],  // lamps, rings, "online"
  strike:   [0.9, 1.0],    // scaffolding and dust go away
} satisfies Record<string, Window>

export const local = (t: number, [a, b]: Window) => Math.min(1, Math.max(0, (t - a) / (b - a)))

/** A wave across a stage: a piece with `delay` (0 … 1, from its position) runs its own
 *  `len` of the window, sine-eased. Pieces with nearby delays move together. */
export function wave(t: number, delay: number, len = 0.35) {
  const k = Math.min(1, Math.max(0, (t - delay * (1 - len)) / len))
  return 0.5 - 0.5 * Math.cos(Math.PI * k)
}

/**
 * How far up the body is built: 0 = nothing above the ground, 1 = the top of the body,
 * 1 … 2 = the crown. Sentinels: +Infinity = FINISHED (switch every reveal off, so the
 * finished frame is the normal model), -Infinity = NOTHING YET.
 * Shaped, not linear: slow first levels (where the eye learns what it sees), constant
 * speed through the repetitive core, eased into the top-out. The first segment's slope
 * at its end must equal the core's slope, or the join shows as a hitch.
 */
const T_KNEE: [number, number] = [0.26, 0.76] // fractions of the rise stage
const H_KNEE: [number, number] = [0.16, 0.84] // fractions of the height
export function buildAt(t: number) {
  if (t >= STAGES.crown[1]) return Infinity
  if (t <= STAGES.rise[0]) return -Infinity
  if (t < STAGES.rise[1]) {
    const u = local(t, STAGES.rise)
    const [t1, t2] = T_KNEE, [h1, h2] = H_KNEE
    // slope match: the power p with h1 * p / t1 == (h2 - h1) / (t2 - t1)
    const p = ((h2 - h1) / (t2 - t1)) * (t1 / h1)
    if (u < t1) return h1 * (u / t1) ** p
    if (u < t2) return h1 + ((h2 - h1) * (u - t1)) / (t2 - t1)
    const v = (u - t2) / (1 - t2)
    return h2 + (1 - h2) * (1 - (1 - v) ** 2)
  }
  return 1 + (1 - (1 - local(t, STAGES.crown)) ** 3)
}

/** Build fraction → world height of the clip plane. EXTEND: your body top and crown top. */
export function buildY(h: number, bodyTop: number, crownTop: number) {
  if (h === Infinity) return 1e5     // clips nothing
  if (h === -Infinity) return -1     // clips everything above the ground
  return h <= 1 ? h * bodyTop : bodyTop + (h - 1) * (crownTop - bodyTop)
}

/**
 * A game build is a clock, not an accumulator: store when it started and how long it
 * takes, and derive t. Seek = move the start. A time-lapse changes the duration, never
 * the stage table, so the dependency order survives any speed.
 */
export class BuildClock {
  constructor(public start: number, public duration: number) {}
  at(now: number) { return Math.min(1, Math.max(0, (now - this.start) / this.duration)) }
  seek(now: number, t: number) { this.start = now - t * this.duration }
  timeLapse(now: number, factor: number) {
    const t = this.at(now)
    this.duration /= factor
    this.seek(now, t) // keep the current picture: only the rate changes
  }
}
```

Scroll builds: `t = local(scrollProgress, chapterWindow)`. The scroll *is* the clock, so
scrolling up plays it backwards for free.

## 2. Clip plane: one world-height uniform shared by every material

```ts
import * as THREE from 'three'

/** One uniform object for every patched material: writing .value moves them all. */
export const buildClip = { value: 1e5 }

/**
 * Discard fragments above the build plane. Chains onto the material's existing
 * onBeforeCompile and cache key, so earlier patches survive and differently patched
 * materials never share a program. Applied at load, so it is in the first compile.
 */
export function withBuildClip<T extends THREE.Material>(mat: T): T {
  const previous = mat.onBeforeCompile
  const previousKey = mat.customProgramCacheKey.bind(mat)
  mat.onBeforeCompile = (shader, renderer) => {
    previous.call(mat, shader, renderer)
    shader.uniforms.uBuildY = buildClip
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vBuildY;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 buildP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          buildP = instanceMatrix * buildP;   // without this the whole batch clips at one height
        #endif
        vBuildY = (modelMatrix * buildP).y;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vBuildY;\nuniform float uBuildY;')
      .replace('void main() {', 'void main() {\n  if (vBuildY > uBuildY) discard;')
  }
  mat.customProgramCacheKey = () => `${previousKey()}|build-clip`
  mat.needsUpdate = true // in case it has drawn already
  return mat
}

/** A shared GLB (useGLTF caches it): clip clones, never the originals other layers use. */
export function clipClone(scene: THREE.Object3D, cache: Map<THREE.Material, THREE.Material>) {
  const c = scene.clone(true)
  c.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const mat = m.material as THREE.Material
    if (!cache.has(mat)) cache.set(mat, withBuildClip(mat.clone()))
    m.material = cache.get(mat)!
  })
  return c
}
// dispose: useEffect(() => () => cache.forEach((m) => m.dispose()), [cache])
```

Driving it, plus the **front line** (the one bright thing to follow):

```tsx
function BuildDriver({ clock, bodyTop, crownTop }: { clock: () => number; bodyTop: number; crownTop: number }) {
  const front = useRef<THREE.Group>(null)
  useFrame(() => {
    const h = buildAt(clock())
    const y = buildY(h, bodyTop, crownTop)
    buildClip.value = y
    const g = front.current
    if (!g) return
    g.visible = Number.isFinite(h) && y > 0.02
    g.position.y = y
    // in over the first 30 cm; through the crown it flares on the rim, then fades
  })
  // EXTEND: the footprint's edges as thin boxes + vertical gradient quads (the halo).
  // MeshBasicMaterial, transparent, depthWrite false, toneMapped false, NORMAL blending
  // (additive vanishes over a sunlit surface), colour multiplied past 1 for bloom.
  // Mounted at load, hidden.
  return <group ref={front} visible={false}>{/* line + halo instanced meshes */}</group>
}
```

## 3. A temporary core under a hollow shell

When only the outer layer exists (only the top items of each stack are instanced, a
building with no interior), the plane reveals poles and floating tops. Fill each hollow
volume with one box per cell, shown only while the build is unfinished.

```ts
/** EXTEND: row height for the banding. Back faces (the cut seen from above) are lit as a lid. */
export function withCoreLook<T extends THREE.Material>(mat: T, rowH: number): T {
  // mat must be created with side: THREE.DoubleSide, and already carry withBuildClip (for vBuildY)
  const previous = mat.onBeforeCompile
  const previousKey = mat.customProgramCacheKey.bind(mat)
  mat.onBeforeCompile = (shader, renderer) => {
    previous.call(mat, shader, renderer)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float coreRow = fract(vBuildY / ${rowH.toFixed(4)});
        diffuseColor.rgb *= gl_FrontFacing ? mix(0.45, 1.0, step(0.09, coreRow)) : 0.82;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (!gl_FrontFacing) normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);`,
      )
  }
  mat.customProgramCacheKey = () => `${previousKey()}|core`
  mat.needsUpdate = true
  return mat
}
// useFrame: coreMesh.visible = Number.isFinite(buildAt(t))  (gone when finished)
```

## 4. Per-instance wave in the vertex shader (rise or sink)

Hundreds of instanced pieces, each eased on its own schedule, driven by two uniforms.
Nothing is rewritten on the CPU per tick.

```ts
export const pieceWave = { t: { value: 0 }, rise: { value: 1 } } // rise 1 = coming up, 0 = going down

/**
 * EXTEND: delayGLSL maps the instance's world position `at` to a delay 0 … 1 (front
 * first, nearest the camera first, plus a small cross offset so it reads as a diagonal
 * wave). DEPTH = how far a piece travels to be fully hidden (the tallest piece, in metres).
 */
export function withPieceWave<T extends THREE.Material>(mat: T, delayGLSL: string, DEPTH: number): T {
  const previous = mat.onBeforeCompile
  const previousKey = mat.customProgramCacheKey.bind(mat)
  mat.onBeforeCompile = (shader, renderer) => {
    previous.call(mat, shader, renderer)
    shader.uniforms.uWaveT = pieceWave.t
    shader.uniforms.uWaveRise = pieceWave.rise
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWaveT;\nuniform float uWaveRise;\nvarying float vWaveY;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 at = instanceMatrix[3].xyz;
          float yScale = max(1e-4, length(instanceMatrix[1].xyz));
        #else
          vec3 at = vec3(0.0);
          float yScale = 1.0;
        #endif
        float waveDelay = ${delayGLSL};                       // 0 … 1
        float waveK = clamp((uWaveT - waveDelay * 0.7) / 0.3, 0.0, 1.0);
        float waveE = 0.5 - 0.5 * cos(3.14159265 * waveK);    // clamp + cos: no smoothstep edge traps
        float waveDown = mix(waveE, 1.0 - waveE, uWaveRise);
        // shift BEFORE the instance transform, divided by its Y scale: metres in the world
        transformed.y -= waveDown * ${DEPTH.toFixed(2)} / yScale;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 waveP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          waveP = instanceMatrix * waveP;
        #endif
        vWaveY = (modelMatrix * waveP).y;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWaveY;')
      .replace('void main() {', 'void main() {\n  if (vWaveY < -0.01) discard;') // under the floor
  }
  mat.customProgramCacheKey = () => `${previousKey()}|piece-wave`
  return mat
}

// Example delay: rising back-first, sinking front-first, a slight diagonal across x.
// `mix(1.0 - back, back, uWaveRise) * 0.88 + side * 0.12`
//   where back = clamp((at.z - zMin) / (zMax - zMin), 0., 1.), side = clamp((at.x - xMin) / (xMax - xMin), 0., 1.)
// useFrame: pieceWave.rise.value = rising ? 1 : 0; pieceWave.t.value = local(t, rising ? STAGES.up : STAGES.down)
```

## 5. drawRange reveal for merged, indexed geometry

Sort complete triangles by (stage, local height) once at load, then reveal a prefix.
Within each material group, so groups stay intact.

```ts
/**
 * EXTEND: stageOf(centroid, triIndex) → integer stage (0 = foundation …). Use a height
 * band, a vertex attribute baked in Blender (e.g. `_stage`), or the node a triangle came
 * from before merging.
 */
export function prepareDrawRangeReveal(
  shared: THREE.BufferGeometry,
  stageOf: (c: THREE.Vector3, tri: number) => number,
  stageCount: number,
) {
  const geo = shared.clone()                      // the original may be shared by the finished copy
  if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()])
  const idx = geo.index!.array as ArrayLike<number>
  const pos = geo.attributes.position
  const groups = geo.groups.length ? geo.groups : [{ start: 0, count: idx.length, materialIndex: 0 }]
  const out = new (pos.count > 65535 ? Uint32Array : Uint16Array)(idx.length) // sized by vertex count
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  // cum[g][s] = indices of group g visible once stages < s are complete
  const cum: number[][] = []
  for (const g of groups) {
    const tris: { i: number; stage: number; y: number }[] = []
    for (let i = g.start; i < g.start + g.count; i += 3) {
      a.fromBufferAttribute(pos, idx[i]); b.fromBufferAttribute(pos, idx[i + 1]); c.fromBufferAttribute(pos, idx[i + 2])
      const centroid = a.add(b).add(c).multiplyScalar(1 / 3)
      tris.push({ i, stage: stageOf(centroid, i / 3), y: centroid.y })
    }
    tris.sort((p, q) => p.stage - q.stage || p.y - q.y)   // whole triangles only: never split one
    const counts = new Array(stageCount + 1).fill(0)
    tris.forEach((tri, k) => {
      for (let j = 0; j < 3; j++) out[g.start + k * 3 + j] = idx[tri.i + j]
      counts[tri.stage + 1] += 3
    })
    for (let s = 1; s <= stageCount; s++) counts[s] += counts[s - 1]
    cum.push(counts)
  }
  geo.setIndex(new THREE.BufferAttribute(out, 1))
  return { geo, groups: geo.groups.length ? geo.groups : null, cum }
}

/** u: 0 … stageCount (fractional = partway through that stage). Integer writes only. */
export function setReveal(r: ReturnType<typeof prepareDrawRangeReveal>, u: number) {
  const s = Math.min(Math.floor(u), r.cum[0].length - 2)
  const f = Math.min(1, u - s)
  r.cum.forEach((counts, gi) => {
    const n = counts[s] + Math.floor(((counts[s + 1] - counts[s]) / 3) * f) * 3
    if (r.groups) r.groups[gi].count = n           // per-group counts keep material groups intact
    else r.geo.setDrawRange(0, n)
  })
}
// finished (buildAt → Infinity): restore each group's original count (saved before the first
// reveal) or setDrawRange(0, Infinity), so the finished frame is the normal mesh
```

The renderer
intersects each group with the drawRange, so with groups you set group counts, not one
global range.

## 6. Instanced laying order and named-part seating

```ts
/** Instances that simply appear (tiles, posts): sort once into laying order, then advance count. */
export function layInOrder(mesh: THREE.InstancedMesh, items: { matrix: THREE.Matrix4; key: number }[]) {
  items.sort((p, q) => p.key - q.key)             // EXTEND key: row then column, eave to ridge…
  items.forEach((it, i) => mesh.setMatrixAt(i, it.matrix))
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()                    // for the full set, before count shrinks
}
// useFrame: mesh.count = t >= 1 ? total : Math.floor(total * local(t, STAGES.rise))
// Instance colours: set every one before the first draw; a late instanceColor is a new program.

/** Named parts: remember the authored transform at load, offset from it, land exactly on it. */
export function rememberFinal(root: THREE.Object3D) {
  root.traverse((o) => { o.userData.final ??= { p: o.position.clone(), q: o.quaternion.clone() } })
}
const _from = new THREE.Vector3()
/** k: 0 … 1 for this part's stage. `from`: local-frame offset it travels from (a post drops
 *  into its socket from above, a roof panel slides along its rafters). */
export function seat(part: THREE.Object3D, k: number, from: THREE.Vector3) {
  const f = part.userData.final as { p: THREE.Vector3; q: THREE.Quaternion }
  const e = 1 - (1 - k) ** 3
  part.visible = k > 0
  part.quaternion.copy(f.q)
  part.position.copy(f.p).addScaledVector(_from.copy(from).applyQuaternion(f.q), 1 - e)
  if (k >= 1) part.position.copy(f.p)             // copied, never integrated: no drift
}
```

## 7. Scaffolding, cancel and upgrade

```ts
/** Temporary parts are a function of t too: inside their window, and never once finished. */
export function scaffoldVisible(t: number, cancelled: boolean) {
  return !cancelled && t > STAGES.scaffold[0] && t < STAGES.strike[1]
}
// Scaffold height can follow buildY with a one-level lead, so it is always just above the work.

/** Cancel: either rewind (animate t back to 0 through the same functions) or remove at once.
 *  Both strike the scaffolding and cancel queued cues for this build id (§8). */

/** Upgrade: the old structure stays whole until the new one's crown seats over it. */
export const oldVisible = (tNew: number) => tNew < STAGES.crown[1]
```

## 8. Marker-crossing cue scheduler

Cues sit on marks of the clock. A cue plays when `t` crosses its mark **going forward by a
small step**, so a dropped frame still plays it (the crossing spans two frames). A seek, a
jump or a rewind plays nothing, and each build instance fires each mark once.

```ts
type Cue = { at: number; id: string }

export class CueScheduler {
  private last = new Map<string, number>()        // build id → previous t
  private fired = new Set<string>()               // `${buildId}:${cueId}`
  constructor(private cues: Cue[], private play: (cueId: string, buildId: string) => void, private maxStep = 0.02) {}

  /** Call every frame with each live build's t. */
  update(buildId: string, t: number) {
    const prev = this.last.get(buildId)
    this.last.set(buildId, t)
    if (prev === undefined) return
    if (t < prev) {                                // rewound: re-arm marks it went back below
      for (const c of this.cues) if (t < c.at - 0.005) this.fired.delete(`${buildId}:${c.id}`)
      return
    }
    if (t - prev > this.maxStep) return            // a jump, not playback
    for (const c of this.cues) {
      const key = `${buildId}:${c.id}`
      if (prev < c.at && t >= c.at && !this.fired.has(key)) { this.fired.add(key); this.play(c.id, buildId) }
    }
  }
  cancel(buildId: string) {                        // interrupted: forget it, nothing late plays
    this.last.delete(buildId)
    for (const k of [...this.fired]) if (k.startsWith(`${buildId}:`)) this.fired.delete(k)
  }
}
```

Audio rules:
- **Opt-in.** A sound toggle is the user gesture that creates or resumes the
  `AudioContext`. Keep the choice in `localStorage`. When it was left on, start the
  context at the next `pointerdown` or `keydown` (capture phase), not on load.
- **Synthesised or decoded once.** Short cues built from oscillators and filtered noise
  need no asset bytes. Decode each sample bank a single time; every hit gets its own new `AudioBufferSourceNode` (they are one-use).
- **Suspend on `visibilitychange`**, and resume when the tab is visible again. With the
  `maxStep` guard, the frames missed while hidden don't replay as a burst.
- **A bed under the build** (a low pad whose filter opens as `buildAt` rises) gives a
  continuous sound that runs backwards with the scroll. The one-shots stay forward-only.

## 9. Prove-it harness (Playwright)

```ts
// The page exposes, in dev only: window.__build = { seek(t), freeze(on), programs() }
for (const t of [0.25, 0.5, 0.999]) {
  await page.evaluate((t) => window.__build.seek(t), t)
  await page.waitForTimeout(300)                  // let damped cameras settle
  await page.screenshot({ path: `build-${t}.png` })
}
// seek vs play: freeze idle motion, seek(0.5) → shot A; seek(0) then step t to 0.5 over
// 60 frames → shot B; A and B must match (pixelmatch, threshold ~0).
// programs: record __build.programs() after load, play 0 → 1 and back, assert unchanged.
// hand-off: seek(1) vs a page that loads the finished model directly: same still, a pick
// at the entrance hits the model, the shadow map holds the structure.
```
