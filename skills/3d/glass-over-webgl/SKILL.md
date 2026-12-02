---
name: glass-over-webgl
description: Glass UI over a live 3D canvas — frosted / translucent HUD panels, toolbars, captions and bottom sheets that stay legible while the camera, sky and time of day move; an inspector, bubble or tooltip anchored to a scene object (projected, clamped, flipped below); pointer pass-through so empty overlay space still drives the scene; and one Escape stack for every popup. Use when putting HTML panels over a three.js / R3F scene, when glass text is hard to read over bright sky or dark water, when a panel must follow an object, when an overlay eats drags, wheels or clicks meant for the canvas, or when auditing glass legibility with blur off.
---

# Glass over WebGL

The DOM layer over a live canvas: glass surfaces, a world-anchored bubble, input
that falls through to the scene, and one close order. Everything behind the glass
changes every frame, and this skill keeps the UI readable and out of the way.
Proven on React 18 / R3F 8 / three 0.16x. The core is plain DOM. Code is in
[REFERENCE.md](REFERENCE.md).

**What it owns, next to its siblings:** `interactive-3d-object` draws feedback
*inside* the canvas (rings, glow, a drei `Html` tooltip). This skill is the
overlay *outside* it: panels with controls, the pinned inspector, and input
routing. `mobile-ux-redesign` decides phone layout and the camera framing above
the sheet. This skill gives that sheet its glass. `calm-focused-ui` sets the
contrast floors and keeps glass off content. Over a scene, the scene *is* the
content, so glass is allowed here, and here is how it still meets those floors.
`ui-motion-system` owns panel motion.

## The layers

| Layer | Job | Pointer |
|---|---|---|
| Stage | the canvas, fixed, `100lvh` tall (a phone's address bar never resizes it) | `none`, except in a free-camera mode |
| Overlay root | the page over it, marked `data-stage-pass` | passes to the scene where it's empty |
| Toolbar | persistent: which tool or mode, always in the same place | `data-ui` |
| Caption / sheet | what this moment is about; folds to one line so the visitor can watch | `data-ui` |
| Inspector bubble | actions on the current selection, pinned to it in the world | `data-ui` |
| Hover tip | the name under the pointer, at the pointer | `none`, display only |

## Workflow

1. **Fix the hostile backgrounds.** Choose three camera poses from the real scene:
   the brightest (sky, sand, snow), the darkest (deep water, night ground) and the
   busiest (rooflines, foliage, text-like detail). Run each at noon and at dusk or
   night. Script all six (REFERENCE §6). *Done when* the six shots reproduce
   pixel-stable on a re-run.
2. **Ink first.** Settle the text, secondary, muted, accent and disabled colours
   before touching the backing. *Done when* REFERENCE §1b passes: body text ≥ 4.5:1
   and icons and control edges ≥ 3:1, with the backing composited over flat black
   **and** flat white, with blur off.
3. **Backing, edge, blur, in that order.** Pick the tint alpha that step 2 needs.
   Then add a hairline (an inset highlight plus an outer line) so the panel parts
   from the world. Add blur last, as polish. Add the fallbacks (REFERENCE §1): no
   `backdrop-filter`, `prefers-reduced-transparency`, the low GPU tier. *Done when*
   every panel reads in all six shots with blur forced off.
4. **Text at native density.** Keep HUD text in the DOM, never in a canvas
   texture. Translate anchored panels by whole pixels, and never scale a panel
   that holds text.
5. **Surfaces by job.** The toolbar holds the choice of tool. The inspector holds
   verbs for what is selected. An upgrade or tier row shows *now → next*, the
   cost, and in words what changes. After the action the inspector **stays open on
   the new state**, so the visitor sees what they bought.
6. **Anchor the inspector** (REFERENCE §2). Project the world point inside the
   render loop and write `transform` straight to the element, with no React state
   per frame. Measure the card when it opens and again when its content resizes.
   Slide it sideways to stay inside the margins while its arrow stays on the
   object. Hang it below the object when the space above is under the header.
   Hide it when the point goes behind the camera, and close it when its object
   hides or the context moves on.
7. **Route input** (REFERENCE §3–5). One window-level picker decides scene versus
   UI from the event target. A click that travelled more than ~6 px is a drag,
   not a pick. A click the scene used is marked `defaultPrevented`, so overlay-level
   tap handlers stand down. Real controls get hit targets of 36–44 px and a visible
   `:focus-visible`. Popups close one per Escape, last opened first. A floating
   panel closes on a press outside it or a real scroll.
8. **Prove it** (below).

## Pitfalls

- **Blur does not rescue a dark backdrop.** Blur averages detail, but over a
  uniformly dark area the backing alpha alone sets the contrast. Measured on a
  shipped scene, a 74 % warm-white tint over black left secondary text at 3.8:1.
  Size alpha against flat black and flat white, not against a flattering
  screenshot.
- **A see-through phone sheet needs a halo.** At ~50 % alpha with a 3 px blur,
  the text reads because of a `text-shadow` in the backing colour, not because
  of the blur. Turn the blur off and the halo is all that is left, so test it
  that way.
- **Blur costs every frame.** The backdrop is a redrawing canvas, so the browser
  re-samples it under every blurred panel each frame, and the cost grows with
  radius × area. Use a light radius on phones and none on the low tier.
- **Muted ink fails on icons.** A close `×` in the muted colour drops under 3:1
  over dark scenery. Icons and control edges need 3:1 as well.
- **Display-only layers swallow input.** A cover, still or tip that inherits
  `pointer-events` eats every drag and wheel once the canvas takes the pointer.
  Synthetic events dispatched on the canvas still pass, so a test that only
  dispatches misses it. Test with real mouse input.
- **Late content breaks the flip.** A card measured only when it opens keeps a
  stale height when its text arrives later, so it flips wrongly and its foot
  clips under the header. Re-measure with a `ResizeObserver`.
- **The arrow must be clamped.** Sliding the card without clamping the arrow
  inside the card's corners detaches the arrow from its object.
- **One Escape listener per popup closes all of them at once.** Use one
  capture-phase listener over a stack, with `stopImmediatePropagation`. Cancelling
  the keydown also stops a native `<dialog>` from running its own close.
- **Hover must not re-render React.** Set the tip's `textContent` and `transform`
  directly. Re-raycast only when the pointer moved, and never for touch, which
  has no hover.
- **Small targets lose to the raycast.** A beacon dot a few pixels wide should
  win within a ~20 px screen radius before the mesh raycast runs.

## Prove it

- [ ] Six shots (3 backgrounds × noon / dusk): every panel readable.
- [ ] The same six with blur forced off (REFERENCE §1 `data-glass="flat"`): still
      readable, and §1b passes.
- [ ] Narrow viewport (360 px) with the longest real label: no clipping, and the
      bubble keeps 10 px inside the edges.
- [ ] Bubble pinned to an object at the left edge, the right edge and just under
      the header: it slides, flips below, and its arrow stays on the object.
- [ ] Tab through every control with focus visible each time. Escape closes the
      top popup only, and focus returns to its opener.
- [ ] Real mouse drag and wheel over empty overlay space move the camera. A click
      after a > 6 px drag picks nothing.
- [ ] A purchase or upgrade in the inspector: the panel stays open and shows the
      new tier.
- [ ] A recording: compare a 100 % crop of the panel in the export with the live
      panel at the same device pixel ratio.

## Extension points

- The world point of a selection: `anchor(out) => Vector3` per pinned item.
- The header element, or any top inset the bubble must stay below.
- The quality tier attribute that turns blur off (`data-tier="low"`).
- The scene's debug hooks for the six shots: hold the camera on a pose, and hold
  the light at a time of day.

Also composes with `r3f-hero-camera` (frames the selection) and `threejs-realism`
(the lit scene the glass must survive).
