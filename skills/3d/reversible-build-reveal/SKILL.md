---
name: reversible-build-reveal
description: Build animation for three.js / React Three Fiber — a structure, building or whole site assembling in dependency order from ONE normalized 0…1 build clock that seeks, plays backwards and ends exactly on the finished model. Clip-plane rises, per-instance shader waves, drawRange reveals for merged meshes, instanced laying order, named-part seating, scaffolding, upgrades, and sounds fired on forward marker crossings. Use for a construction sequence, assemble / un-build / rewind animation, staged reveal, build time-lapse, scroll-driven build, or a placed building that must finish in its playable state.
---

# Reversible Build Reveal

A build is **a pure function of one number**. Every piece, front line, ring, lamp and
sound marker reads the same clock `t ∈ [0, 1]` (or scroll progress), and nothing
accumulates between frames. That is what makes it seekable (jump to ¼ and see what
playing to ¼ shows), reversible (scroll up, cancel, rewind) and testable (the final
frame *is* the normal model).

Proven on React Three Fiber 8.18 + drei 9.122 + three 0.186 (Next 14), as a
scroll-driven chapter that un-builds a finished hall, clears the floor and builds a
25-level structure back up. Copy-paste building blocks: [REFERENCE.md](REFERENCE.md).

**Sibling skills:**
- `guided-placement` — the drag, snap and success pop that *places* a structure; this
  skill takes over at the pop and assembles it.
- `interactive-3d-object` — hover/select on the finished model. Its picking must work on
  the frame the build finishes (Prove it, below).
- `r3f-scene-world` — the world and authoring frame the structure stands in, and the
  Playwright stills harness this skill's checks plug into.
- `r3f-hero-camera` — framing the build. Choose the reveal order from that camera.

## Moving parts

| Part | What it is | REFERENCE |
|---|---|---|
| **Build clock** | `t` from a game clock (start + duration, so seek = move the start) or scroll; a stage table of named windows; ±∞ sentinels for "finished" and "nothing yet" | §1 |
| **Reveal method** | chosen per asset, see the table below | §2–§6 |
| **Front** | one bright moving thing at the reveal edge (a line round the footprint, a ring under each powered piece) so the eye knows where to look | §2 |
| **Temporary parts** | scaffolding, dust, a solid core under a hollow shell: present only inside their stage, gone on finish or cancel | §3, §7 |
| **Cues** | sound markers on the clock, fired only on forward crossings | §8 |

### Pick the reveal method from the asset

| Asset | Method | Cost per frame |
|---|---|---|
| Many materials / a whole site rising from the ground | **clip plane**: every material discards fragments above one shared world-height uniform | one uniform write |
| Hundreds of instanced pieces (racking, posts, tiles) that each move | **per-instance shader wave**: delay from the instance's position, eased in the vertex shader | one uniform write |
| Merged, indexed mesh | **drawRange**: triangles sorted by stage then height once; advance a precomputed count | one integer write |
| Instanced pieces that simply appear | **laying order**: instances sorted once; advance `mesh.count` | one integer write |
| Named parts (GLB with post, beam, roof…) | **seat in local frame**: offset from the authored final transform along the part's own axis | a few matrices |

## Workflow

1. **Write the dependency order from the gameplay camera.** Foundation → frame → infill
   → roof → fittings (for a bridge: abutments → beams → deck). Stage the camera first; a
   stage the camera can't see is a stage the viewer won't read.
2. **Write the stage table** (§1): named windows on the clock, overlapping, so one system
   is always moving. Shape the tempo: slow where the eye learns what it sees, fast
   through repetition, eased into the payoff.
3. **Pick a method per asset** (table above) and patch the materials at load (§2, §4).
   Every patched or temporary mesh is mounted hidden at load, never mounted on demand.
4. **Add the front** and the temporary parts, all hidden outside their windows.
5. **Add cues** (§8) on stage marks: opt-in, forward only.
6. **Prove it** (below) before tuning looks.

## Core principles

1. **Seek == play.** Every visible value is `f(t)`. No `+= dt`, no "already revealed"
   flags, no tween libraries holding their own state.
2. **The authored final state is the truth.** A part's pose at `t = 1` is copied from
   its loaded transform, never reached by integrating offsets. The finished sentinel
   switches the build off entirely (clip at +∞, full drawRange, full count).
3. **Spatial order makes a stagger read as a wave.** Delay by position (front first, or
   nearest the camera first), plus a small per-line offset. Random delays read as noise.
4. **One uniform, many materials.** Share the uniform *object* across every patched
   material; moving one number moves them all, with no material rebuild.
5. **Temporary means scoped.** Scaffolding, dust and fill exist only inside their window
   and on cancel; nothing temporary survives into the finished frame.
6. **Upgrades overlap.** The old structure stays whole until the new pieces seat over
   it; then the old one hides. Never a frame with neither.

## Pitfalls

- **A patch that replaces the material's `onBeforeCompile`** silently drops earlier
  patches (tint, weathering). Chain: call the previous one, then append to
  `customProgramCacheKey`. A constant key makes differently patched materials share a
  program. And three's default key is the source text of the *current* `onBeforeCompile`,
  which after wrapping is the wrapper's: every patch in the chain sets its own key part.
- **Patching a cached GLB's materials** changes every other user of that GLB. Clone each
  material once (a `Map` from original to clone), patch the clone, dispose it on unmount.
- **Instanced meshes need `instanceMatrix` in the world height**: `modelMatrix *
  instanceMatrix * position`, or the whole batch clips at one height.
- **A wave shift applied after the instance transform** scales with the instance. Shift
  `transformed.y` before it, divided by the instance's Y scale, so it is metres in the world.
- **Hollow models look like noise under a clip plane.** A shell with nothing inside shows
  poles and floating tops. Fill a temporary solid core during the build and draw its open
  top as a lid (back faces lit as if facing up).
- **Rounding the clock into levels** gives visible jumps at reading speed. Keep it
  continuous and shape it with slopes that match at the joins.
- **Additive glow vanishes over sunlit surfaces.** The front line uses normal blending,
  `toneMapped: false`, a colour pushed past 1 if bloom is on.
- **Toggling a shadow caster's visibility** re-bakes a cached shadow map and hitches. Keep
  revealed layers receive-only, or stop a moving part casting at the start of its stage.
- **Late material changes recompile.** An `instanceColor` set after the first draw, a
  light added, a define toggled: each is a new program mid-animation. Write instance
  colours before the first frame; lights are always mounted, change intensity only.
- **GLSL traps:** `smoothstep(a, b, x)` with `a ≥ b` is undefined (NaN on some GPUs, a
  blank mesh). Write `1. - smoothstep(b, a, x)` or a clamp. `patch`, `sample`, `filter`,
  `input` and `output` are reserved names. Hot reload rarely swaps an injected shader:
  reload the page.
- **Clock-driven extras inside a scroll build** (walkers, idling machines) pop when
  scrolled back. Latch their position when their exit stage starts, drive the exit from
  the clock, and clear the latch when the clock goes back above the stage.
- **Rewriting thousands of instance matrices every tick.** Move them in the shader (§4),
  or rewrite only when `t` actually changed.
- **Sounds on a jump or a rewind.** Fire only when `t` moves forward by less than a small
  step. A seek, a navigator jump or scrolling back plays nothing (§8).

## Prove it

Not done until every line holds. Use a `seek(t)` dev hook and headless stills.

- [ ] Stills at `t` = 0.25, 0.5 and one frame before the end, from the gameplay camera:
      no floating roof sections, no beam through a wall, nothing hanging without the piece
      under it.
- [ ] **Seek vs play:** seek to 0.5, then play from 0 to 0.5. The two stills match pixel
      for pixel (with idle motion frozen).
- [ ] **Scrub backwards** from 1 to 0: everything un-builds in reverse order, temporary
      parts come back inside their windows, and no sound plays.
- [ ] At 30 fps and at an uncapped frame rate, the same `t` gives the same picture, and a
      dropped frame still fires a cue whose mark it skipped.
- [ ] **Reduced motion:** the build is cut to its final state, or to a few held stages.
      It never plays a fast version.
- [ ] **Interrupted build:** cancel at 0.6. Scaffolding and dust are gone, queued cues are
      cancelled, and the structure is either removed or rewound, never left half-clipped.
- [ ] **Hand-off:** the frame at `t = 1` matches a normally loaded finished model,
      including shadows, picking, collision and a walkable entrance.
- [ ] `renderer.info.programs.length` doesn't change across a full play and scrub once
      loading has settled.
