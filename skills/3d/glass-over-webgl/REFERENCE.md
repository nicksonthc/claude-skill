# glass-over-webgl: reference

These are copy-paste building blocks, made generic. Each comment explains a
constraint that came from a bug fixed in the source.

## 1. Glass tokens and fallbacks (CSS)

```css
:root {
  /* ink first: these were chosen before the backing (see §1b) */
  --ink: #13171c;        /* body text */
  --ink-2: #4b535d;      /* secondary */
  --ink-3: #5f6771;      /* muted: hints only, never an icon's only colour */
  --ink-off: #8a929c;    /* disabled, paired with a non-colour cue */
  --accent: #b5541b;

  /* the backing: its alpha is what makes text read when blur is off */
  --glass: rgb(247 245 240 / 0.82);
  --glass-strong: rgb(247 245 240 / 0.92);
  --glass-edge: rgb(19 23 28 / 0.14);                 /* outer hairline */
  --glass-lip: inset 0 1px 0 rgb(255 255 255 / 0.6);  /* inner highlight */
  --glass-blur: 16px;
  --glass-shadow: 0 18px 50px -18px rgb(16 24 36 / 0.35);
}
:root[data-theme='dark'] {
  --ink: #eef1f4; --ink-2: #b4bcc6; --ink-3: #9aa2ac; --ink-off: #6f7782;
  --glass: rgb(17 21 26 / 0.80);
  --glass-strong: rgb(17 21 26 / 0.90);
  --glass-edge: rgb(255 255 255 / 0.14);
  --glass-lip: inset 0 1px 0 rgb(255 255 255 / 0.06);
}

.glass {
  background: var(--glass);
  border: 1px solid var(--glass-edge);
  box-shadow: var(--glass-lip), var(--glass-shadow);
  color: var(--ink);
  /* blur last: polish, not structure */
  backdrop-filter: blur(var(--glass-blur)) saturate(1.3);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.3);
}

/* flat glass: no blur support, the visitor asked for less transparency, a weak GPU
   (the canvas redraws every frame, so each blurred panel re-samples it every frame),
   or a test forcing it (data-glass="flat") */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass { background: var(--glass-strong); }
}
@media (prefers-reduced-transparency: reduce) {
  .glass { background: var(--glass-strong); backdrop-filter: none; -webkit-backdrop-filter: none; }
}
:root[data-tier='low'] .glass,
:root[data-glass='flat'] .glass {
  background: var(--glass-strong);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

/* a see-through sheet over the scene on a phone: half-clear, a light blur, and a
   halo of the backing colour round the text, which is what keeps it readable */
@media (max-width: 760px) {
  .sheet.glass {
    background: color-mix(in srgb, var(--glass-strong) 56%, transparent);
    --glass-blur: 3px;
  }
  :root[data-theme='dark'] .sheet.glass {
    background: color-mix(in srgb, var(--glass-strong) 60%, transparent); /* light ink needs a touch more */
  }
  .sheet :is(h2, p, li) {
    color: var(--ink);
    text-shadow: 0 0 8px var(--glass-strong), 0 0 2px var(--glass-strong);
  }
}

/* real controls: a hit target and a visible focus */
.glass :is(button, [role='slider'], a) { min-height: 36px; }
.glass :focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
```

## 1b. Contrast check with blur off (Node, no deps)

Composite each backing over flat black and flat white (the worst cases a scene
can put behind it), then measure each ink. Run it in CI or by hand after touching
a token.

```js
// node glass-contrast.mjs
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c) => {
  const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const over = (rgb, a, bg) => rgb.map((v, i) => v * a + bg[i] * (1 - a));

const THEMES = {
  light: { base: [247, 245, 240], alphas: { glass: 0.82, strong: 0.92, sheet: 0.92 * 0.56 },
           inks: { ink: '#13171c', 'ink-2': '#4b535d', 'ink-3': '#5f6771' } },
  dark:  { base: [17, 21, 26], alphas: { glass: 0.80, strong: 0.90, sheet: 0.90 * 0.6 },
           inks: { ink: '#eef1f4', 'ink-2': '#b4bcc6', 'ink-3': '#9aa2ac' } },
};
const FLOOR = { ink: 4.5, 'ink-2': 4.5, 'ink-3': 3 }; // ink-3 is for icons and hints: 3:1
let fail = 0;
for (const [theme, t] of Object.entries(THEMES))
  for (const [bgName, bg] of [['black', [0, 0, 0]], ['white', [255, 255, 255]]])
    for (const [layer, a] of Object.entries(t.alphas))
      for (const [ink, h] of Object.entries(t.inks)) {
        // the half-clear phone sheet sets all its text in full ink with a halo (§1), so only ink is checked
        // there, at 3:1; the halo carries the rest, so read the sheet in the six shots too
        if (layer === 'sheet' && ink !== 'ink') continue;
        const r = ratio(hex(h), over(t.base, a, bg));
        const floor = layer === 'sheet' ? 3 : FLOOR[ink];
        if (r < floor) { fail++; console.log(`FAIL ${theme}/${layer} over ${bgName}: ${ink} ${r.toFixed(2)} < ${floor}`); }
      }
console.log(fail ? `${fail} failing pairs` : 'all pairs pass with blur off');
process.exit(fail ? 1 : 0);
```

## 2. Anchored inspector bubble

The position is written from the render loop. React only mounts the card and
measures it.

```ts
// anchor.ts: plain DOM + three
import * as THREE from 'three'

export type PinBox = { w: number; h: number; top: number } // card size, and the inset its top stays below
const MARGIN = 10   // px kept inside the screen edges
const GAP = 14      // px between the point and the card
const v = new THREE.Vector3()

/** Place `el` (a zero-size fixed wrapper) over world point `p`. Call every frame the camera or object moves. */
export function placeBubble(el: HTMLElement, p: THREE.Vector3, camera: THREE.Camera, canvas: HTMLCanvasElement, box: PinBox) {
  v.copy(p).project(camera)
  const r = canvas.getBoundingClientRect()
  const onScreen = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 // z ≥ 1: behind the camera
  el.dataset.on = onScreen ? '1' : ''
  if (!onScreen) return
  // whole pixels: a sub-pixel translate blurs the text
  const x = Math.round(r.left + ((v.x + 1) / 2) * r.width)
  const y = Math.round(r.top + ((1 - v.y) / 2) * r.height)
  el.style.transform = `translate(${x}px, ${y}px)`
  // slide the card to stay inside the margins; the arrow keeps pointing at x
  const half = Math.min(box.w / 2, innerWidth / 2 - MARGIN)
  const dx = Math.min(Math.max(x, MARGIN + half), innerWidth - MARGIN - half) - x
  el.style.setProperty('--dx', `${Math.round(dx)}px`)
  // no room above under the header: hang below the point
  el.dataset.below = y - GAP - box.h < box.top ? '1' : ''
}
```

```tsx
// useAnchoredBubble.tsx: R3F 8
import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { placeBubble, type PinBox } from './anchor'

export function useAnchoredBubble(anchor: ((out: THREE.Vector3) => THREE.Vector3) | null, topInset: () => number) {
  const wrap = useRef<HTMLDivElement>(null) // fixed, 0×0, at 0,0
  const card = useRef<HTMLDivElement>(null)
  const box = useRef<PinBox>({ w: 0, h: 0, top: 0 })
  const p = useRef(new THREE.Vector3())
  const { camera, gl } = useThree()

  // measure on open AND whenever the content resizes (late text otherwise flips it wrong)
  useLayoutEffect(() => {
    const c = card.current
    if (!anchor || !c) return
    const measure = () => (box.current = { w: c.offsetWidth, h: c.offsetHeight, top: topInset() + 8 })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(c)
    return () => ro.disconnect()
  }, [anchor, topInset])

  useFrame(() => {
    if (!anchor || !wrap.current) return
    placeBubble(wrap.current, anchor(p.current), camera, gl.domElement, box.current)
  })
  return { wrap, card }
}
```

`useFrame` only runs inside the `<Canvas>`. Mount the hook in a component under
the canvas, and render the card into the overlay with a portal (or pass the refs
out through a module-level store).

```css
.pin { position: fixed; left: 0; top: 0; width: 0; height: 0; visibility: hidden; z-index: 15; }
.pin[data-on='1'] { visibility: visible; }
.pinCard {
  position: absolute; left: 0; bottom: 12px;
  translate: calc(-50% + var(--dx, 0px)) 0;
  width: max-content; max-width: min(300px, calc(100vw - 20px));
}
.pinCard::after { /* the arrow: clamped inside the card's corners so sliding never detaches it */
  content: ''; position: absolute; bottom: -6px; width: 12px; height: 12px;
  left: clamp(16px, calc(50% - var(--dx, 0px)), calc(100% - 16px));
  translate: -50% 0; rotate: 45deg; background: inherit;
}
.pin[data-below='1'] .pinCard { bottom: auto; top: 12px; }
.pin[data-below='1'] .pinCard::after { bottom: auto; top: -6px; }
```

Close the bubble when its object stops being visible (walk `.visible` up the
parents) or when the context it belongs to (a chapter, a mode) changes. A click
on empty scene also puts it away.

## 3. Pointer pass-through and the picker

```html
<div class="stage"><canvas></canvas></div>          <!-- pointer-events: none (auto in free-camera mode) -->
<main data-stage-pass>                               <!-- the overlay; empty space falls to the scene -->
  <section class="caption glass" data-ui>…</section>
  <div class="pin" data-ui>…</div>
  <div class="tip" aria-hidden style="pointer-events:none"></div>
</main>
```

```ts
/** May this event drive the scene? The canvas, or the overlay outside any UI. */
export function passesToStage(t: EventTarget | null) {
  if (!(t instanceof Element)) return false
  if (t.tagName === 'CANVAS') return true
  return !!t.closest('[data-stage-pass]') && !t.closest('[data-ui], a, button, input, textarea, select, label')
}

const DRAG_PX = 6     // a click that travelled further was a drag
const BEACON_PX = 20  // a small on-screen dot wins within this radius, before the raycast

export function bindPicker(hit: (x: number, y: number) => { pick(): void } | null, onEmpty: () => boolean) {
  let down: { x: number; y: number } | null = null
  const onDown = (e: PointerEvent) => { down = passesToStage(e.target) ? { x: e.clientX, y: e.clientY } : null }
  // capture phase: runs before the overlay's own tap handler, which checks defaultPrevented
  const onClick = (e: MouseEvent) => {
    const d = down; down = null
    if (!d || !passesToStage(e.target) || Math.hypot(e.clientX - d.x, e.clientY - d.y) > DRAG_PX) return
    const h = hit(e.clientX, e.clientY)
    if (h) { e.preventDefault(); h.pick() }
    else if (onEmpty()) e.preventDefault() // e.g. it closed the pinned bubble
  }
  addEventListener('pointerdown', onDown, { passive: true })
  addEventListener('click', onClick, true)
  return () => { removeEventListener('pointerdown', onDown); removeEventListener('click', onClick, true) }
}

// the overlay's own "tap empty scene" behaviour (fold a sheet, hide the HUD) stands down for used clicks:
addEventListener('click', (e) => { if (!e.defaultPrevented && passesToStage(e.target)) toggleWatchMode() })
```

The hover tip: on `pointermove`, store the position and set a `moved` flag. In the
render loop, re-raycast only when `moved` is set and the pointer isn't a touch.
Write `tip.textContent` and `tip.style.transform` directly.

## 4. Escape stack

```ts
import { useEffect, useRef } from 'react'
const stack: { close: () => void }[] = []
let bound = false
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || e.isComposing || !stack.length) return
  e.preventDefault()            // also stops a native <dialog>'s own close
  e.stopImmediatePropagation()  // nothing under the top popup closes on the same press
  stack[stack.length - 1].close()
}
/** While `open`, Escape calls `close` if this popup is the one opened last. */
export function useEscape(open: boolean, close: () => void) {
  const latest = useRef(close); latest.current = close
  useEffect(() => {
    if (!open) return
    const entry = { close: () => latest.current() }
    stack.push(entry)
    if (!bound) { addEventListener('keydown', onKey, true); bound = true }
    return () => { const i = stack.lastIndexOf(entry); if (i >= 0) stack.splice(i, 1) }
  }, [open])
}
/** Hand focus back to the opener on the next frame, if focus was inside the closing popup. */
export function refocus(within: Element | null, el: () => HTMLElement | null | undefined) {
  if (within && !within.contains(document.activeElement)) return
  requestAnimationFrame(() => el()?.focus({ preventScroll: true }))
}
```

## 5. Get out of the way: outside press, real scroll

```ts
import { useEffect, type RefObject } from 'react'
/** A floating panel over the scene closes on a press outside it or a scroll past `px`. */
export function useDismiss(open: boolean, root: RefObject<HTMLElement>, close: () => void, px = 48) {
  useEffect(() => {
    if (!open) return
    const y0 = scrollY
    const onScroll = () => { if (Math.abs(scrollY - y0) > px) close() }
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) close() }
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('pointerdown', onDown, { passive: true })
    return () => { removeEventListener('scroll', onScroll); removeEventListener('pointerdown', onDown) }
  }, [open, root, close, px])
}
```

## 6. The six shots (Playwright)

This needs two debug hooks from the scene, its extension points. One holds the
camera on a pose; the other holds the light at a time of day.

```js
// node glass-shots.mjs http://localhost:3000
import { chromium } from 'playwright-core'
const url = process.argv[2]
const POSES = { // from the real scene: brightest, darkest, busiest
  bright: { pos: [40, 6, 30], tgt: [0, 20, -200] },
  dark:   { pos: [-30, 3, 60], tgt: [-80, -2, 160] },
  busy:   { pos: [25, 12, 25], tgt: [0, 4, 0] },
}
const LIGHT = { noon: { el: 56, night: 0 }, dusk: { el: 6, night: 0.6 } }
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] })
for (const flat of [false, true])
  for (const vw of [1440, 360]) {
    const page = await browser.newPage({ viewport: { width: vw, height: vw > 500 ? 900 : 780 }, deviceScaleFactor: 2 })
    await page.goto(url)
    await page.waitForFunction(() => window.__scene?.ready)
    if (flat) await page.evaluate(() => (document.documentElement.dataset.glass = 'flat'))
    for (const [p, pose] of Object.entries(POSES))
      for (const [l, light] of Object.entries(LIGHT)) {
        await page.evaluate(([pose, light]) => { window.__scene.view(pose.pos, pose.tgt); window.__scene.light(light) }, [pose, light])
        await page.waitForTimeout(800) // let the damped camera and the light settle
        for (const sel of ['.caption', '.toolbar', '.pinCard'])
          if (await page.locator(sel).isVisible())
            await page.locator(sel).screenshot({ path: `shots/${vw}-${flat ? 'flat' : 'blur'}-${p}-${l}-${sel.slice(1)}.png` })
      }
    await page.close()
  }
await browser.close()
```

For a recording, export at the same device pixel ratio as the live capture. Crop
the panel at 100 % from both and compare them side by side or with `pixelmatch`.
Motion blur from a cursor should only touch the pointer, never the panel's text.
