---
name: scene-self-test
description: Self-test a browser 3D scene (three.js / React Three Fiber) before calling it done — a dev-only `window.__selftest` hook contract plus a headless Playwright runner that visits every view, measures each step from the scene's own state (ready, real-input pinch keeps zoom 1 and distance in limits, pick/place/build acts, HUD shown and uncovered, draw calls, shader programs stable on a second pass, stills not blank and N% like a reference) and writes `self-test.json`; a values sheet where every number has a source or is marked estimated; open questions closed with evidence. Use when asked to verify, check, prove or regression-test a 3D scene, to take headless screenshots of every view, to check pinch/zoom, perf or program counts, or to set done criteria for 3D work.
---

# Scene Self-Test

**Ready means every step passes.** The scene exposes a small dev-only contract on `window`;
a runner drives it through every view and measures each step from the scene's *own* state
(its camera, its renderer counters, its game state), never from a guess about the code. Each
step is pass or fail with a detail line, and an unmeasured step fails. The work is done when
the report is all green, or when every red step is reported with its detail.

The shape comes from AI rebuild tools that won't call a game ready until its own
`--self-test` shows the core loop working (move, act, HUD) and a `--screenshot` isn't blank.
This skill brings that contract to scenes in a browser. Proven on R3F 8 + drei 9 + Next 14
with playwright-core and a cached Chromium. Blocks: [REFERENCE.md](REFERENCE.md). Runner:
`scripts/self-test.mjs`.

**Siblings:** `threejs-realism` judges how a still *looks* (critique, scores, fixes). This
skill decides whether it *works* and hands it the stills. `r3f-scene-world` §7 seeks and
photographs a world: point its seek handle at `go()` here. `mobile-ux-redesign` audits the
phone layout. Run the views at phone sizes with this runner as a second views file.
`r3f-hero-camera` owns the rig whose pinch handling the `camera` step proves.

## The contract (`window.__selftest`, dev builds only)

| Method | Does | Notes |
| --- | --- | --- |
| `ready()` | true once the scene is truly up | every lazy group loaded, shaders compiled |
| `go(view)` | cuts to a view | lands settled, a snap rather than an eased flight |
| `state()` | `{ view, programs, calls, triangles, camera }` | `camera` holds zoom, fov, distance and limits |
| `hold(o)` | freezes clocks, light, idle orbit | so stills compare run to run |
| `act(name, args)` | runs or reads one core-loop action | returns `{ passed, detail }` measured from state |
| `aim(target)` | gives the CSS-px point a visitor would click | the runner clicks there for real |
| `hud()` | `{ drawn, detail }` | the scene's own word that the overlay shows its values |

## Steps

| Step | Measured from | Fails when |
| --- | --- | --- |
| `ready` | `ready()`, console, renderer string | not ready in time; any page or GL error; no hooks |
| `camera` | `state().camera` after a real Ctrl+wheel pinch in and out | zoom ≠ 1, fov changed, distance outside limits, distance never moved |
| `act:<name>` | `act()` after an optional real click at `aim()` | the scene says the action didn't happen |
| `hud` | `hud()` and the view's selectors | missing, hidden, off screen, or covered at its centre |
| `perf` | `state()` and a 90-frame rAF sample | calls or triangles over budget; p95 frame over budget (with `--fps`) |
| `still` | the screenshot | blank (luma spread < 2); below the likeness bar; arrived at the wrong view |
| `programs` | `state().programs` after a reverse second pass | it grew: something compiled late |
| `values` | `values.json` | a value with neither `source` nor `estimated` |

## Workflow

1. **List every view.** Read them off the router, chapters, camera stops and modes (explore,
   build, menus). Include the phone size if the scene has a phone layout. Done when
   `views.json` (REFERENCE §4) has every view and each lists the steps it owes. Every view
   with a user orbit owes `camera`, every view with an action owes `act`, every view owes `still`.
2. **Wire the hooks** (§1–3), each from the side that owns the truth. Done when the runner's
   `ready` passes and no step says "not measured".
3. **Hold what moves** (`hold`, or `init` for clocks that start before hydration). Done when
   two runs back to back score each view ≥ 95 against the other's stills.
4. **Set references.** Run once with `--bootstrap` (the only run where a still without a
   reference can pass), take its stills, look at every one (hand the
   look to `threejs-realism` if it's in question), then copy the accepted ones to `refs/`.
   Calibrate `likeness` per §8. A reference nobody has looked at bakes in whatever is wrong.
5. **Write the values sheet and questions** (§6–7). Done when every number that shapes play
   or framing has a source or `estimated: true`, and every guess is an open question.
6. **Run → fix → run** until the runner prints READY. Fix the scene, not the bar. A budget
   change is a value change: it goes in `values.json` with its reason.
7. **Report.** List the pass count, every red step with its detail verbatim, the open
   questions, and the renderer if it was software. Done means all green and the open
   questions are named. If any step is red, say it isn't done, give the reason, and stop
   short of calling it finished.

## Rules

- **An unmeasured step fails.** A missing hook, a missing reference or a view that never
  arrived each counts as a fail.
- **The scene reports its own facts.** Pass/fail comes from the scene's state (camera,
  counters, game state). Pixels are evidence only for blank and likeness.
- **Real input for anything a person does.** Pinches, drags and clicks go through Playwright's
  mouse and keyboard. Events dispatched on the canvas skip the layers above it.
- **A green check on the wrong view is the worst kind.** `state().view` must match after
  every `go()`.
- **Same views, same clocks, every run**, so a before and an after can be compared.

## Pitfalls (each paid for once)

- **Software rendering.** Headless Chromium without GPU flags renders on SwiftShader. Frames
  take seconds, and an in-page quality detector serves its lowest tier or a still fallback.
  The runner passes `--use-angle=metal` on macOS and reports the renderer. Force the tier the
  test is for (a `?q=high` style override).
- **Frame rate.** Headless caps at ~30 fps. Measure frame rate only with `--fps` (vsync off).
  Never time loading with it: uncapped frames flood the GPU queue and stall the load's
  synchronous GL calls for seconds no real browser sees.
- **Draw calls from `renderer.info`.** With post-processing on, `autoReset` keeps only the
  last pass, often one full-screen quad. Turn it off, sum the frame, reset once (§2).
- **A dev overlay in the still.** A camera panel, load chip, pick cues or captions get baked
  into references. `hideCss` hides them for the still only (the `hud` step needs them).
  Hide cue rings through a scene flag, not CSS.
- **A still mid-travel.** `go()` that eases leaves the shot halfway along the path. Snap the
  rig, then settle for at least the damping time.
- **A still while a group loads.** Lazy groups that pop in later make the still flaky. Gate
  `ready()` on every group's mark.
- **Compile errors are silent in the image.** A shader that fails to compile draws nothing
  and logs `THREE.WebGLProgram`. After enough GL errors Chrome stops reporting them, so the
  first one fails the step.
- **Programs that grow on revisit.** A mesh or material mounted conditionally, or a material
  whose `customProgramCacheKey` or defines change, compiles mid-session and stalls a frame.
  Mount hidden at load.
- **The dev hooks are dev-only.** Against a production build the runner fails `ready` and
  says so. Run against the dev server, or ship a flag-gated test build.

## Extension points a new repo fills in

- `go()`: what a view id means (scroll progress, a shot name, a route, a mode).
- `act()`: the core loop's names (`pick`, `place`, `build`, `harvest`, `walk`), each measured
  from game state.
- `ready()`: the scene's real ready signal.
- `hold()`: every clock, light cycle and idle behaviour.
- `views.json`, `values.json`, `refs/` and the budgets.
