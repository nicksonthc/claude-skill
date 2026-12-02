# scene-self-test — reference

Copy-paste blocks for the hook contract, the files the runner reads and writes, and the
image maths. Proven on React Three Fiber 8 + drei 9 + three 0.16x + Next 14 (dev server),
Playwright-core driving a cached Chromium; the runner is plain Node ≥ 18.

## 1. The hook contract

One object on `window`, dev builds only. Every method reads or drives the scene's **own**
state: the runner never infers a result from pixels when the scene can say it.

```ts
// selftest.ts — the contract (no three.js import, so the DOM side can use it too)
export type CameraState = {
  zoom: number // lens zoom: must stay 1 (pinch dollies, never zooms)
  fov: number // must not change under a pinch
  distance: number // camera → orbit target, metres
  minDistance: number
  maxDistance: number
}
export type SceneState = {
  view?: string // the view the scene believes it is at: the runner asserts it after go()
  programs: number // renderer.info.programs.length
  calls: number // draw calls of the last frame, summed over every render pass
  triangles?: number
  camera?: CameraState // present in views with a user orbit
}
export type ActResult = { passed: boolean; detail: string } // detail: what was measured
export type SelfTest = {
  version: 1
  ready(): boolean // first frame drawn with every lazy group up and shaders compiled
  go(view: unknown): void | Promise<void> // a cut, never a flight: land settled
  state(): SceneState
  hold?(o: { clock?: number; light?: unknown; idle?: boolean }): void // freeze what moves
  act?(name: string, args?: unknown): ActResult | Promise<ActResult>
  aim?(target: unknown): [number, number] | null // CSS px of a clickable thing, or null
  hud?(): { drawn: boolean; detail?: string }
}

const parts: Partial<SelfTest> = { version: 1 }
/** Each side (overlay, scene, game logic) provides the methods it owns. */
export function provideSelfTest(p: Partial<SelfTest>) {
  if (process.env.NODE_ENV === 'production') return
  Object.assign(parts, p)
  ;(window as unknown as { __selftest?: Partial<SelfTest> }).__selftest = parts
}
```

A method the runner needs and doesn't find fails its step with "not measured": wiring a
hook is part of the work, never a reason to skip the step.

## 2. The scene side (R3F 8)

```tsx
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type * as THREE from 'three'
import { provideSelfTest } from './selftest'

/** Dev only. Mount once inside <Canvas>. */
export function SelfTestProbe({ controls }: { controls?: { distance: number; minDistance: number; maxDistance: number } | null }) {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const last = useRef({ calls: 0, triangles: 0 }).current // one object across renders
  useEffect(() => {
    // post-processing renders several passes a frame: with autoReset on, info holds only the
    // last pass (often a full-screen quad, 1 call). Sum the frame, reset once in useFrame.
    gl.info.autoReset = false
    provideSelfTest({
      state: () => ({
        view: currentViewId(), // from your router / store / scroll chapter
        programs: gl.info.programs?.length ?? 0,
        calls: last.calls,
        triangles: last.triangles,
        camera: controls
          ? { zoom: camera.zoom, fov: camera.fov, distance: controls.distance, minDistance: controls.minDistance, maxDistance: controls.maxDistance }
          : undefined,
      }),
    })
    return () => void (gl.info.autoReset = true)
  }, [gl, camera, controls])
  useFrame(() => {
    last.calls = gl.info.render.calls
    last.triangles = gl.info.render.triangles
    gl.info.reset()
  }, 1000) // after the frame's render passes
  return null
}
```

`ready()` belongs to whatever knows the scene is truly up: the loader's last suspense
boundary, a "compiled and warmed" flag, a `performance.mark` per lazy group. Gate on all of
them; a still taken while a group pops in compares as a regression.

## 3. Wiring go / hold / act / aim / hud

```ts
// scroll-driven page: go = jump the scroll and tell the rig to snap, not ease
provideSelfTest({
  go: (p) => { window.scrollTo({ top: progressToY(p as number), behavior: 'instant' }); rig.snap = true },
  hold: ({ clock, light, idle }) => { sim.clock.pin(clock); sky.set(light); attract.enabled = !idle },
})

// orbit app: go = a named pose (the same table the UI's shots use)
provideSelfTest({ go: (id) => shots.cut(id as string) })

// builder game: act names the core loop, measured from game state
provideSelfTest({
  act: async (name, args) => {
    if (name === 'place') {
      const before = world.structures.length
      await placeAt(args as PlaceArgs)
      const s = world.structures.at(-1)
      return { passed: world.structures.length === before + 1 && s.onGround && s.doorReachable, detail: `${world.structures.length} structures; door path ${s.pathLength.toFixed(1)} m` }
    }
    if (name === 'build') {
      build.seek(1)
      return { passed: build.matchesLoaded(), detail: `final state vs loaded: ${build.diff()}` }
    }
    return { passed: false, detail: `no act "${name}"` }
  },
  // aim: where a visitor would click, projected from the object's anchor
  aim: (id) => { const p = anchorOf(id as string)?.clone().project(camera); return p && p.z < 1 ? [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight] : null },
  hud: () => ({ drawn: !!document.querySelector('[data-hud] .value')?.textContent, detail: hudSummary() }),
})
```

With `aim`, the runner clicks the returned point with the real mouse and then calls
`act(name)` to read what happened, so the click goes through the same pointer path a visitor's
does (overlays, pass-through layers, drag thresholds).

## 4. `views.json` (input)

```jsonc
{
  "viewport": [1440, 900], "dpr": 1,
  "init": "window.__clockHold = 0",            // JS run before page scripts (addInitScript)
  "hold": { "clock": 0, "light": { "el": 45 }, "idle": true },
  "hideCss": "[data-hud],[data-dev-panel]{display:none!important}", // stills only
  "canvas": "canvas",                          // where the pinch lands
  "budgets": { "likeness": 60, "calls": 1500, "triangles": 3e6, "frameMsP95": 20, "programsGrowth": 0, "settleMs": 2500 },
  "values": "values.json", "questions": "questions.json",
  "steps": ["still"],                          // default per view
  "views": [
    { "id": "overview", "go": 0, "steps": ["hud", "perf", "still"], "hud": ["[data-hud]"], "reference": "refs/overview.png" },
    { "id": "explore", "go": "explore", "steps": ["camera", "act", "still"], "act": [{ "name": "pick", "aim": "robot-0" }] },
    { "id": "village", "go": "village", "steps": ["act", "still"], "act": [{ "name": "place", "args": { "kind": "house", "x": 4, "z": -2 } }, { "name": "build" }], "likeness": 70 }
  ]
}
```

Paths resolve from the views file's folder. `programsCheck: false` skips the second pass.

## 5. `self-test.json` (output)

```json
{
  "version": 1, "url": "http://localhost:3000/?q=high", "when": "…", "viewport": [1440, 900],
  "renderer": "ANGLE (Apple, ANGLE Metal Renderer…)", "software": false, "passed": false,
  "steps": [
    { "step": "ready", "view": null, "passed": true, "detail": "up in 41.2 s on ANGLE (…)" },
    { "step": "camera", "view": "explore", "passed": true, "detail": "pinch dollied 38.0 → 12.0 → 90.0 m, zoom 1, fov 40" },
    { "step": "still", "view": "overview", "passed": false, "detail": "54% like refs/overview.png, needs 60%", "shot": "…/overview.png", "likeness": 54 },
    { "step": "programs", "view": null, "passed": true, "detail": "loaded 212 → overview 212 → … → second pass 212" }
  ],
  "values": { "count": 14, "sourced": 9, "unsourced": [] },
  "open": [{ "id": "q3", "question": "Does the gate swing in or out?" }],
  "errors": []
}
```

Step names: `ready`, `hold`, `view`, `camera`, `act:<name>`, `hud`, `perf`, `still`,
`errors` (new console/GL errors during a view), `programs`, `values`. Exit code 0 only when
every step passed.

## 6. `values.json` (the values sheet)

Every number that shapes how the scene plays or reads: speeds, clearances, timings,
thresholds, budgets. Each has a `source` (spec page, measured from a capture, a function in
the original, a standard) or `"estimated": true`.

```json
{ "version": 1, "values": [
  { "name": "walk speed", "group": "movement", "value": 1.4, "unit": "m/s", "source": "brief §2" },
  { "name": "door clear height", "group": "structures", "value": 2.2, "unit": "m", "estimated": true },
  { "name": "build duration", "group": "construction", "value": 6, "unit": "s", "source": "measured: reference capture 00:41–00:47" }
] }
```

The runner checks the sheet is complete and readable. It does **not** prove the scene uses
the values: a literal in the code is not a measurement. Where a value matters, measure it in
an `act` (e.g. `act('walk')` returns metres per second measured over 3 s of play).

## 7. `questions.json` (open questions)

```json
{ "version": 1, "questions": [
  { "id": "q1", "question": "Is the roofline stepped or flat at tier 3?", "status": "open" },
  { "id": "q2", "question": "Pinch speed on a trackpad", "status": "resolved", "resolution": "×3 gain", "evidence": ["camera@explore", "out/explore.png"] }
] }
```

Write one whenever a decision rests on a guess. Close it with what settled it (step ids,
shots). The runner prints the open ones; the summary names whatever is still open.

## 8. Blank detection and likeness

Both run in a spare page of the same browser, so the runner needs no image library.

- **Blank:** draw the shot to 160×90, take luma `0.299R + 0.587G + 0.114B`; standard
  deviation < 2 means one colour: nothing was drawn (a lost context, a shader that failed to
  compile, a camera inside a wall).
- **Likeness** (0–100) = 50 × (layout + detail), both pictures at 160×90:
  - *layout*: mean colour of 16×9 blocks, `1 − mean|Δ| / 255`, catches a wrong view, a
    missing building, the wrong time of day;
  - *detail*: Pearson correlation of gradient magnitude (edges), clamped ≥ 0, catches lost
    geometry, smeared post, a missing texture.
- **Calibrate per scene.** Score one still against itself (100) and against the
  neighbouring view (in a small test scene: 51). Set `likeness` between the two, nearer the
  top for views that should not move. Animated content lowers the score: `hold` it.

## 9. Running

```bash
npm i -D playwright-core           # once, in the project (the runner looks there first)
npx playwright install chromium    # if no Chromium is cached
npm run dev                        # the hooks are dev-only
node <skill>/scripts/self-test.mjs "http://localhost:3000/?q=high" selftest/views.json --out selftest/out
node <skill>/scripts/self-test.mjs … --fps      # frame-rate budgets only: vsync off
```

`CHROME_PATH` picks a browser; `chromeArgs` in the views file adds flags. Keep
`selftest/views.json`, `values.json`, `questions.json` and `refs/` in the repo; ignore
`selftest/out/`.
