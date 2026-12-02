---
name: mobile-ux-redesign
description: Review a desktop-first web app on phones, then rebuild what fails as a phone layer that shows one thing per screen and leaves the desktop untouched — a measured headless review (iPhone and Android screenshots, sideways scroll, off-screen controls, iOS-zooming inputs, covering panels, a simulated keyboard, a desktop before/after diff), then one breakpoint with a bottom tab bar, sheets and overlays that Back closes, a chat that rides the keyboard over a live graph (Ask | Graph), pinch and auto-framing for a canvas graph, and a 3D scene with a bottom sheet the camera frames above. Use when asked to review the mobile UI/UX, when the mobile view is bad, cramped or just the desktop resized, or when a page, chat, graph or three.js scene must work on a phone.
---

# Mobile UX Redesign

Harvested from an internal operations dashboard whose phone view was its desktop resized: a fleet overview, a RAG
assistant answering over a code knowledge graph (full screen, the graph lighting up what it searches), and a
three.js "AI office" with floating HUD panels. Proven on React 19 · Vite 8 · TypeScript 7 · plain CSS · three
0.186 · @react-three/fiber 9 · drei 10 (camera-controls 3) · d3-force 3 on a canvas; reviewed with Playwright 1.65
Chromium (SwiftShader WebGL) as iPhone SE, iPhone 15 Pro and Pixel 7. **Simulated, not yet run on a device:** the iOS
keyboard path (visual viewport) and a phone's speed on a 9 k-node force layout. **Not redesigned:** a phone held
sideways (wider than 640 px keeps the desk layout).

## The idea in one line

**One screen, one thing; the desk stays as it was.** Below one breakpoint every screen shows the one thing it is
for, edge to edge; everything else is one tap away at the thumb (a tab, a sheet, a mode), and Back closes whatever
was opened.

## Moving parts

1. **One breakpoint**: 640 px in one hook (`usePhone`) and every CSS block. Phone DOM behind the hook; phone styles
   under a class the component sets, so they outrank desk selectors.
2. **Tab bar + More**: at most four destinations at the bottom; a floating action button becomes a tab carrying its
   busy/unread dot; everything else in a More sheet.
3. **Layers on history**: an overlay or sheet pushes a history entry at the same URL; Back pops it; close buttons go
   back through the entries, so a button and Back always agree.
4. **Keyboard-fit overlay**: sized to the visual viewport, so the text box rides on the keyboard on iOS and Android.
5. **Chat over a live view (`Ask | Graph`)**: the visualization stays alive behind the chat, framed into whatever the
   chat and keyboard leave visible; the conversation steps aside while a question is typed or answered; Graph mode
   brings the visualization to the front with the answer's sources as chips.
6. **Touch canvas graph**: pinch, a fingertip pick radius, framing that follows a settling layout and the items an
   answer cites.
7. **3D scene + bottom sheet**: one sheet (status and chips at rest, lists pulled up, a card for a selection); the
   camera frames the scene, or the selected object, in the area above the sheet as it rests.
8. **Review harness**: `scripts/phone-audit.mjs` (screenshots plus measured findings per route and phone),
   `scripts/desktop-diff.mjs` (desk before/after, pixel diff), `REVIEW.md` (states, mocks, keyboard and pinch
   simulation, the rubric).

## Workflow

1. **Review as a phone user** (`REVIEW.md` §1–2): audit every route on three phones, open every overlay and panel,
   simulate the keyboard. Done when every route and overlay state has a screenshot and every finding has its
   evidence (a shot plus a number) and a severity.
2. **Name the one thing per screen**: write "on a phone, this screen is for ___". Every element of the desk screen
   gets a phone home (a tab, a sheet, a chip row, a mode) or is cut. Done when no element is left without one.
3. **Build the frame** (`REFERENCE.md` §1–3): breakpoint, tab bar + More, history layers.
4. **Build each screen with its pattern**: chat §4–5, canvas graph §6, 3D scene §7; every screen meets §8's floors.
5. **Verify** (`REVIEW.md` §3): the audit passes on every phone, each step-1 finding has a before/after pair, Back,
   keyboard and pinch are walked, and `desktop-diff.mjs` shows the desk changed only where intended. Done when all
   four hold.

## Principles

- **The desk is the source; the phone is a layer.** Phone behaviour sits behind `usePhone()`, phone styles under its
  class; the desktop diff proves the desk is untouched.
- **Nothing covers the main content at rest.** A side panel becomes a sheet that rests small; a floating button
  becomes a tab.
- **Thumb at the bottom.** Navigation, the primary action and the text box live in the bottom third; status reads
  at the top or in the sheet's head.
- **Modes, not panes.** Two things that sit side by side on a desk (a chat and its graph) become a switch, each full
  screen, sharing one state.
- **Back is the universal close**: overlays, sheets, a source opened from an answer.
- **Measured, not eyeballed.** The audit's numbers and a screenshot back every finding and every fix.

## Pitfalls (each already paid for once)

- **A desk rule outranks the phone media query.** `.panel.full { width: clamp(440px, 36vw, 600px) }` beat
  `@media (max-width: 600px) { .panel { width: auto } }`: a 440 px panel on a 393 px phone, its close and send
  buttons past the edge. A media query adds no specificity; scope phone rules under the class `usePhone()` sets,
  and read computed widths, not the CSS you meant.
- **State classes collide with page classes.** A view class `ask` matched a page's `.ask { padding-bottom: 60px }`
  and opened a 60 px gap. Prefix state classes (`v-ask`).
- **Global spacing leaks into new containers.** `section + section { margin-top: 72px }` opened gaps inside sheets;
  reset it in each sheet.
- **Inputs under 16 px make iOS zoom the page** the moment they get focus.
- **`100dvh` and fixed bottoms ignore the iOS keyboard**: only the visual viewport shrinks, and iOS may scroll it.
  Size the overlay to `visualViewport` (§4).
- **Programmatic focus on a phone raises the keyboard** over what the user hasn't seen yet: no autofocus on open,
  none after an answer arrives.
- **Browser full screen on open is a desk move**: on a phone it fights the keyboard and the browser's own bars.
- **A force layout's first ticks fling nodes far out**: a fit taken then left the graph a speck (on the desk too).
  Follow the settling layout with a trimmed bounding box (§6).
- **Re-running a canvas layout on resize** scattered the graph each time the keyboard opened. Cache the built graph
  and only re-frame (§6).
- **A review that writes is not a review.** The dev API may hold real data and paid AI calls: route-mock writes and
  asks, and reopen existing records for real content (`REVIEW.md`).

## Extension points a new repo fills in

- The breakpoint and the four tabs: which page is each tab's one thing.
- For a chat: the activity store (what lights up: typed terms, lookups, citations) and the visualization's `frame`.
- For a 3D scene: the HUD insets the camera keeps clear, each object's locate target, the zone boxes (floors, rooms).
- For the review: the routes, the requests to block, and the states behind clicks (`measure(page)`).

## Sibling skills

`calm-focused-ui` is the desk base layer this adds a phone to. `console-app-shell` turns a sidebar console into a
phone strip; prefer this skill's tab bar when the app has at most four top destinations. `r3f-hero-camera` is the
camera rig whose shots §7 frames clear of the HUD. `multi-repo-code-rag` is an assistant whose search §5 shows live.
`open-pr` carries the before/after pairs into the pull request.
