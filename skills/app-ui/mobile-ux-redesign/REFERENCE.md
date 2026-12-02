# Mobile UX Redesign — building blocks

Genericized from the working code. Names are examples: `chat` is any overlay (an assistant, a detail view), `Backdrop`
is any live visualization behind it, `Scene` is any three.js / R3F page with a HUD. CSS tokens (`--bg`, `--card`,
`--ink`, `--ink-2`, `--ink-3`, `--hair`, `--fill`, `--link`, `--sans`, `--display`, `--ease`) stand for your own.

## 1. One breakpoint

```ts
// phone.ts — below this width the app is laid out for a phone. The same number is in every
// `@media (max-width: 640px)` block of the CSS: keep them in step.
import { useSyncExternalStore } from 'react'

export const PHONE = '(max-width: 640px)'
const mq = typeof matchMedia === 'function' ? matchMedia(PHONE) : null

/** For event handlers and module code: opening an overlay, deciding whether to focus. */
export const isPhone = () => mq?.matches ?? false

/** For rendering: re-renders when the window crosses the breakpoint. */
export const usePhone = () =>
  useSyncExternalStore(
    (cb) => {
      mq?.addEventListener('change', cb)
      return () => mq?.removeEventListener('change', cb)
    },
    isPhone,
  )
```

- **One component, two layouts.** Inside the component: `if (phone) return renderPhone()`, a function sharing the
  component's state and handlers. The desk JSX stays as it was, so the desk cannot regress by accident.
- **Phone styles that must beat a desk selector go under a class the component sets** (`<section className={`panel
  ${phone ? 'phone' : ''}`}>` → `.panel.phone { … }`). A media query adds no specificity.
- `index.html`: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`.
  `viewport-fit=cover` makes `env(safe-area-inset-*)` real, to keep bars above the home indicator. Leave
  `interactive-widget` at its default (§4 says why).

## 2. Tab bar and More sheet

At most four destinations at the thumb. Each tab is one screen's one thing; a floating button (an assistant, a
"new" action) becomes a tab and carries its status dot; everything else goes to More.

```tsx
// TabBar.tsx — the desk's top-bar links and floating button, at the thumb. Hidden above the breakpoint (CSS).
const more = createLayers('more') // §3: Back closes the sheet

export function TabBar({ route }: { route: string }) {
  const { busy, unread } = useChatState() // the overlay's store mirrors these for the tab
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const off = more.onChange((d) => d < 1 && setOpen(false))
    const nav = () => setOpen(false)
    addEventListener('hashchange', nav)
    return () => (off(), removeEventListener('hashchange', nav))
  }, [])
  const show = () => (more.push(1), setOpen(true))
  const hide = () => (more.backTo(0) ? undefined : setOpen(false))
  return (
    <>
      <nav className="tabbar" aria-label="Sections">
        <a href="#/" aria-current={route === 'home' ? 'page' : undefined}>
          <HomeIcon /> <span>Home</span>
        </a>
        <button type="button" onClick={chat.open} aria-label={busy ? 'Ask: answering' : unread ? 'Ask: answered' : 'Ask'}>
          <span className="tab-icon">
            <ChatIcon />
            {(busy || unread) && <i className={busy ? 'pulse' : 'dot'} aria-hidden />}
          </span>
          <span>Ask</span>
        </button>
        <a href="#/scene" aria-current={route === 'scene' ? 'page' : undefined}>
          <SceneIcon /> <span>Scene</span>
        </a>
        <button type="button" className={open ? 'on' : undefined} onClick={show} aria-haspopup="dialog" aria-expanded={open}>
          <MoreIcon /> <span>More</span>
        </button>
      </nav>
      {open && (
        <div className="more-wrap" onClick={hide}>
          <div className="more-sheet" role="dialog" aria-modal="true" aria-label="More" onClick={(e) => e.stopPropagation()}>
            <i className="grab" aria-hidden />
            <div className="more-list">
              {PAGES.map((p) => (
                // a link out of a sheet unwinds the sheet's entry first (§3 leaveTo)
                <a key={p.href} href={p.href} onClick={(e) => (e.preventDefault(), more.leaveTo(p.href))}>
                  {p.label}
                  <small>{p.note}</small>
                </a>
              ))}
            </div>
            <ThemeSwitch />
            <AccountRow />
          </div>
        </div>
      )}
    </>
  )
}
```

```css
.tabbar { display: none; }
@media (max-width: 640px) {
  :root { --tabbar: calc(58px + env(safe-area-inset-bottom)); }
  body { padding-bottom: var(--tabbar); }              /* content never ends under the bar */
  .topbar .links, .topbar .account, .fab, .footer { display: none; } /* now tabs and More */
  .tabbar {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 50;
    display: grid; grid-template-columns: repeat(4, 1fr);
    height: var(--tabbar); padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
    background: color-mix(in srgb, var(--bg) 80%, transparent); backdrop-filter: saturate(180%) blur(20px);
    border-top: 1px solid color-mix(in srgb, var(--hair) 60%, transparent);
  }
  .tabbar a, .tabbar button {
    display: grid; justify-items: center; align-content: center; gap: 3px; min-height: 48px;
    border: 0; background: none; color: var(--ink-2); font: 500 11px/1 var(--sans); -webkit-tap-highlight-color: transparent;
  }
  .tabbar [aria-current='page'], .tabbar .on { color: var(--link); }
  .tab-icon { position: relative; display: grid; }
  .tab-icon .dot, .tab-icon .pulse { position: absolute; top: -3px; right: -6px; width: 10px; height: 10px; border-radius: 50%; border: 2px solid var(--bg); }
  .more-wrap { position: fixed; inset: 0; z-index: 70; display: flex; align-items: flex-end; background: rgb(0 0 0 / 0.34); }
  .more-sheet {
    width: 100%; max-height: 86dvh; overflow-y: auto; overscroll-behavior: contain;
    display: grid; align-content: start; gap: 18px; padding: 8px 16px max(20px, env(safe-area-inset-bottom));
    border-radius: 22px 22px 0 0; background: var(--bg);
  }
  .more-list a { display: grid; gap: 2px; min-height: 58px; padding: 10px 16px; font-size: 17px; }
}
/* a full-height page (a 3D scene, a map) fills what the tab bar leaves */
@media (max-width: 640px) { .scene-page { height: calc(100dvh - var(--tabbar)); } }
```

- The top bar keeps the mark, a full-width search (on the page that has one) and a status light. On a page that is
  one big visual (a 3D scene), hide the top bar too: the tab bar already says where you are.
- The tab that opens an overlay is "current" while the overlay's own pages are shown; the overlay covers the tab bar
  (z-index above it) and has its own close.

## 3. Layers on history

```ts
// layers.ts — on a phone, Back (the button or an edge swipe) closes what is open, as in an app. Each open level is a
// history entry at the same URL; close buttons go back through those entries, so a button and Back always agree.
export function createLayers(key: string) {
  const depth = (): number => (typeof history.state?.[key] === 'number' ? history.state[key] : 0)
  // A reload keeps history.state: the entry it lands on has nothing open any more.
  if (depth()) history.replaceState({ ...history.state, [key]: 0 }, '')
  return {
    depth,
    /** Open level n (1: the overlay, 2: something inside it). One entry per level, never two. */
    push(n: number) {
      if (depth() < n) history.pushState({ ...(history.state ?? {}), [key]: n }, '')
    },
    /** Close down to level n through history; false when there is nothing to go back through (opened on a desk). */
    backTo(n: number) {
      const d = depth()
      if (d <= n) return false
      history.go(n - d)
      return true
    },
    /** Leave for another page: unwind these entries first, or Back from that page lands on a dead entry. */
    leaveTo(href: string) {
      const d = depth()
      if (!d) return void location.assign(href)
      addEventListener('popstate', () => location.assign(href), { once: true })
      history.go(-d)
    },
    /** The new depth after every Back, Forward and backTo. */
    onChange(cb: (d: number) => void) {
      const on = () => cb(depth())
      addEventListener('popstate', on)
      return () => removeEventListener('popstate', on)
    },
  }
}
```

The overlay's store owns level 1; the component owns level 2:

```ts
const layers = createLayers('chat')
let layered = false // opened on a phone, with its own entry: only then does history close it
const closeNow = () => ((layered = false), set({ open: false }))
export const chat = {
  open() {
    if (isPhone()) {
      if (!state.open) (layers.push(1), (layered = true))
      return set({ open: true }) // no browser full screen on a phone
    }
    set({ open: true }) // + the desk's own behaviour
  },
  close: () => (layered && layers.backTo(0) ? undefined : closeNow()), // the popstate below finishes it
}
layers.onChange((d) => d < 1 && state.open && layered && closeNow())
addEventListener('hashchange', () => state.open && layered && closeNow()) // another page is another screen

// in the component: a source, a guide or the options sheet is level 2
const showSource = (s: Source) => (setSource(s), isPhone() && layers.push(2))
const closeLayer = () => (isPhone() && layers.backTo(1) ? undefined : (setSource(null), setMenu(false)))
useEffect(() => layers.onChange((d) => d < 2 && (setSource(null), setMenu(false))), [])
```

- `history.go` is asynchronous: the state change happens in `popstate`, never next to the `go` call.
- Moving sideways inside one level (options sheet → a guide it links to) swaps the state and keeps the depth.
- Two independent overlays get two keys.
- The `layered` flag keeps an overlay opened on a desk (no entry) from closing on someone else's history move.

## 4. Keyboard-fit overlay

iOS shrinks only the **visual** viewport when the keyboard opens, and may scroll it; `100dvh` and `position: fixed;
bottom: 0` stay where they were, under the keyboard. Follow the visual viewport instead, on both platforms.

```ts
/** While `active` (a phone overlay is open): --vvh / --vvt on <html>, the page under it locked, and the keyboard. */
export function useVisualViewport(active: boolean) {
  const [kb, setKb] = useState({ h: 0, top: 0 }) // keyboard height (what the visual viewport lost below), iOS scroll
  useEffect(() => {
    if (!active) return
    const root = document.documentElement
    root.classList.add('vv-lock')
    const vv = window.visualViewport
    const on = () => {
      const h = Math.round(vv?.height ?? innerHeight)
      const top = Math.round(vv?.offsetTop ?? 0)
      root.style.setProperty('--vvh', `${h}px`)
      root.style.setProperty('--vvt', `${top}px`)
      const k = Math.max(0, innerHeight - h - top)
      setKb((o) => (o.h === k && o.top === top ? o : { h: k, top })) // scroll events fire a lot: same object, no render
    }
    on()
    vv?.addEventListener('resize', on)
    vv?.addEventListener('scroll', on)
    addEventListener('resize', on)
    return () => {
      vv?.removeEventListener('resize', on)
      vv?.removeEventListener('scroll', on)
      removeEventListener('resize', on)
      root.classList.remove('vv-lock')
      root.style.removeProperty('--vvh')
      root.style.removeProperty('--vvt')
    }
  }, [active])
  return kb
}
```

```css
html.vv-lock, html.vv-lock body { overflow: hidden; overscroll-behavior: none; }
.panel.phone {
  position: fixed; z-index: 1001; inset: 0 0 auto 0; width: auto;
  height: var(--vvh, 100dvh); transform: translateY(var(--vvt, 0px)); /* exactly the visible part */
  display: flex; flex-direction: column;
}
.panel.phone .bottom { padding: 10px 12px max(12px, env(safe-area-inset-bottom)); }
.panel.phone.kb .bottom { padding-bottom: 8px; }      /* keyboard up (kb.h > 80): it covers the home indicator */
.panel.phone textarea { font-size: 16px; min-height: 48px; border-radius: 24px; }
```

The text box:

```tsx
const keep = (e: React.MouseEvent) => e.preventDefault() // a tap here keeps the keyboard up: no blur, no layout jump
<textarea enterKeyHint="send" onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} … />
<button type="submit" onMouseDown={keep}>…</button>          {/* likewise each chip sitting on the box */}
// after sending on a phone: input.blur() — the keyboard goes down and the work can be watched full screen
// on open and after an answer: focus the box on a desk only
```

- Without `keep`, the tap blurs the box first, the keyboard and the content above it move, and the click lands on
  whatever slid under the finger.
- `interactive-widget=resizes-content` would make Android resize the layout viewport instead: every canvas and 3D
  scene behind the overlay then re-lays out on each keyboard open. The visual-viewport route behaves the same on both.

## 5. Chat over a live view: `Ask | Graph`

The desk shows a chat beside a visualization of what it is doing (an assistant's search lighting up a knowledge
graph). On a phone they become two modes of one screen:

- **Ask**: the visualization fills the screen *behind* the chat and keeps moving. It frames itself in whatever is
  visible: below the header and caption, above the text box, the cards sitting on it, and the keyboard.
- **Graph**: the visualization in front (pan, pinch, tap an item to read it), the chat reduced to its text box, the
  answer's sources as chips, and a "Read the answer" button.

**The activity store** (outside React: the canvas reads it every frame, captions subscribe):

```ts
export type Activity = {
  typing: string[] // stems of the words being typed, before sending
  question: string | null
  step: string | null // the latest progress line
  events: { kind: string; ids: string[]; at: number }[] // each lookup and what it touched, with performance.now()
  cites: { id: string; n: number }[] // what the answer cites, numbered as the answer numbers it
  busy: boolean
}
```

Fed by: the draft (stems, debounced ~120 ms), the response stream's progress and lookup lines, the result's
citations. The backdrop paints from it on an overlay canvas (rings that open and fade on new events, a pulse on the
current one, numbered badges on citations), so the graph itself is never redrawn for it.

**States of the Ask screen.**

| State | When | Shows |
|---|---|---|
| bare | no conversation | a one-line greeting and example chips at the bottom; the graph framed above them |
| quiet | typing a non-empty draft, or the assistant working | the conversation fades out (opacity + `visibility`, layout kept so its scroll survives); a status card on the text box: the question and the current step |
| reading | the conversation shown | the backdrop's caption hidden (it would show between messages); a scrim under the conversation |

```tsx
function renderPhone() {
  const typing = focused && draft.trim().length > 0
  const quiet = view === 'graph' || busy || typing
  const reading = view === 'ask' && !quiet && turns.length > 0
  const layer = guide ?? (source ? 'source' : null)
  // the backdrop frames itself between the caption and whatever covers the bottom (keyboard included)
  const inset = { top: kb.top + (view === 'graph' ? CAPTION + 20 : CAPTION), bottom: kb.h + bottomH + 8 }
  return (
    <>
      <Backdrop inset={inset} interactive={view === 'graph' && !layer && !menu} frame={view === 'graph' ? citedOrFound : undefined} behind={reading} />
      <section className={`panel phone v-${view}${kb.h > 80 ? ' kb' : ''}${layer ? ' layered' : ''}`} role="dialog" aria-modal="true">
        <header>{layer ? <Back onClick={closeLayer} /> : <Close onClick={chat.close} />}{layer ? <Title /> : <Switch value={view} onChange={setView} />}{!layer && <NewAndOptions />}</header>
        <div ref={body} className={`body${quiet ? ' quiet' : ''}${turns.length ? '' : ' bare'}`} aria-hidden={quiet}>
          {turns.map(renderTurn)}
        </div>
        <div ref={bottom} className="bottom">
          {busy ? <StatusCard /> : view === 'graph' ? <SourceChips /> : turns.length === 0 && !typing ? <Greeting /> : null}
          <Composer />
        </div>
        {layer && <div className="layer">{/* a source or a guide, over the conversation, which keeps its place */}</div>}
        {menu && <OptionsSheet />}
      </section>
    </>
  )
}
```

```css
.panel.phone { background: none; pointer-events: none; }  /* what the chat leaves bare belongs to the graph behind */
.panel.phone > * { pointer-events: auto; }
.panel.phone header { height: calc(56px + env(safe-area-inset-top)); padding-top: env(safe-area-inset-top);
  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; } /* the switch stays centred */
.panel.phone.layered header { grid-template-columns: auto minmax(0, 1fr); } /* back, then the title, left-aligned */
.panel.phone .body { position: relative; flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column;
  background: linear-gradient(transparent, color-mix(in srgb, var(--bg) 78%, transparent) 18%, color-mix(in srgb, var(--bg) 94%, transparent) 46%);
  transition: opacity 0.25s var(--ease), visibility 0s; }
.panel.phone .body > :first-child { margin-top: auto; } /* anchored at the bottom; justify-content: flex-end would hide an overflowing top */
.panel.phone .body.bare { background: none; }
.panel.phone .body.quiet { opacity: 0; visibility: hidden; transition: opacity 0.2s var(--ease), visibility 0s linear 0.2s; }
.panel.phone .layer { position: absolute; inset: calc(56px + env(safe-area-inset-top)) 0 0; z-index: 2; overflow-y: auto; background: var(--bg); }
.backdrop.passive { pointer-events: none; }           /* Ask: scenery; the chat scrolls */
.backdrop.phone .caption { z-index: 2; top: calc(64px + env(safe-area-inset-top)); transform: translateY(var(--vvt, 0px)); }
.backdrop.phone::before { content: ''; position: absolute; z-index: 1; inset: 0 0 auto; height: calc(196px + env(safe-area-inset-top));
  transform: translateY(var(--vvt, 0px)); pointer-events: none; background: linear-gradient(var(--card) 62%, transparent); } /* no dots through the caption's words */
.backdrop.behind .caption, .backdrop.behind::before { opacity: 0; }
.chips { display: flex; gap: 8px; overflow-x: auto; margin: 0 -12px; padding: 2px 12px; scrollbar-width: none; scroll-snap-type: x mandatory; }
```

- **Measure the bottom stack** (`ResizeObserver` on `.bottom`) and pass its height plus the keyboard's into the
  backdrop's inset: typing with the keyboard up leaves a band of ~200 px, and the graph glides into it.
- **A new answer opens at its question**: scroll the body so the turn's top is at the top, and only when the last
  turn changes state (key: `id + working|answer|error`), so rating an answer or a progress line moves nothing.
- **The working indicator inside the conversation is hidden on a phone**: the status card says it.
- **Options out of the screen**: answer style, scope, recent conversations, guides in a ⋯ sheet (level 2, §3).
- **Others' activity** (who else is being answered) shrinks to one line on the bottom stack, only when it is others.
- **Measure the layout's shape before transposing it**: the graph here was 2.2 : 1 wide; a portrait (transposed)
  layout framed worse in the wide band above the keyboard, where watching the search matters most.

## 6. Touch canvas graph (d3-force on a canvas)

**Build once, keep the layout.** Rebuilding per mount re-runs a multi-second layout every time the overlay opens;
restarting it on resize scatters it whenever the keyboard opens.

```ts
const built = new WeakMap<Data, Map<string, Graph>>()
export function graphFor(data: Data, key: string, build: () => Graph) {
  let byKey = built.get(data)
  if (!byKey) built.set(data, (byKey = new Map()))
  let g = byKey.get(key)
  if (!g) byKey.set(key, (g = build()))
  return g
}
const settled = new WeakSet<Graph>() // laid out already: drawn again it is re-framed, not laid out again
// startLayout: seed a node near its cluster only when it has no position yet (`if (n.x != null) continue`)
// in the draw effect: if (settled.has(graph)) { sim.stop(); fit() } else sim.on('end', () => (settled.add(graph), fit(true)))
```

**Frame into the inset, follow the settling layout, glide.**

```ts
const fit = (glide = false) => {
  if (touched || !nodes.length) return
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
  const only = frameIds.size ? nodes.filter((n) => frameIds.has(n.id)) : []
  if (only.length) {
    // a few items (the answer's sources): them and their neighbourhood, never closer than a neighbourhood's width
    for (const n of only) (x0 = Math.min(x0, n.x)), (x1 = Math.max(x1, n.x)), (y0 = Math.min(y0, n.y)), (y1 = Math.max(y1, n.y))
    const grow = (lo: number, hi: number, min: number) => {
      const pad = Math.max((min - (hi - lo)) / 2, (hi - lo) * 0.25)
      return [lo - pad, hi + pad]
    }
    ;[x0, x1] = grow(x0, x1, MIN_W) // MIN_W / MIN_H: a cluster's typical size in layout units
    ;[y0, y1] = grow(y0, y1, MIN_H)
  } else if (settled.has(graph) || nodes.length < 200) {
    for (const n of nodes) (x0 = Math.min(x0, n.x)), (x1 = Math.max(x1, n.x)), (y0 = Math.min(y0, n.y)), (y1 = Math.max(y1, n.y))
  } else {
    // still settling: the first ticks fling a few nodes far out; frame all but the furthest 1 % each way
    const xs = nodes.map((n) => n.x).sort((a, b) => a - b)
    const ys = nodes.map((n) => n.y).sort((a, b) => a - b)
    const lo = Math.floor(nodes.length * 0.01)
    const hi = Math.ceil(nodes.length * 0.99) - 1
    ;[x0, x1, y0, y1] = [xs[lo], xs[hi], ys[lo], ys[hi]]
  }
  const top = inset.top ?? 0, bottom = inset.bottom ?? 0, w = size.w - (inset.right ?? 0)
  const h = Math.max(60, size.h - top - bottom)
  const k = Math.min(3, 0.94 * Math.min(w / Math.max(1, x1 - x0), h / Math.max(1, y1 - y0)))
  const to = { k, x: w / 2 - ((x0 + x1) / 2) * k, y: top + h / 2 - ((y0 + y1) / 2) * k }
  cancelAnimationFrame(glideFrame)
  if (!glide || reducedMotion) return ((view = to), draw())
  const from = { ...view }, t0 = performance.now()
  const step = (now: number) => {
    if (touched) return
    const t = Math.min(1, (now - t0) / 420), e = 1 - (1 - t) ** 3
    view = { k: from.k + (to.k - from.k) * e, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e }
    draw()
    if (t < 1) glideFrame = requestAnimationFrame(step)
  }
  glideFrame = requestAnimationFrame(step)
}
// while settling, untouched, follow it: the first frame jumps, the rest glide
let fitted = settled.has(graph)
const follow = setInterval(() => (settled.has(graph) ? clearInterval(follow) : (fit(fitted), (fitted = true))), 1500)
// React side: refit (glide) when inset.top/right/bottom or the frame ids change; going passive lets go of `touched`
```

**Pinch, pan, tap.**

```ts
const pick = (wx: number, wy: number, touch: boolean) => sim.find(wx, wy, (touch ? 24 : 14) / view.k) // a fingertip is wider
const fingers = new Map<number, { sx: number; sy: number }>()
let pinch: { d: number; wx: number; wy: number; k: number } | null = null
const spread = () => {
  const [a, b] = [...fingers.values()]
  return { d: Math.hypot(a.sx - b.sx, a.sy - b.sy), mx: (a.sx + b.sx) / 2, my: (a.sy + b.sy) / 2 }
}
down = (e) => {
  canvas.setPointerCapture(e.pointerId); touched = true; cancelAnimationFrame(glideFrame)
  if (e.pointerType === 'touch') fingers.set(e.pointerId, local(e))
  if (fingers.size >= 2) {
    releaseDraggedNode(); press = null // a second finger turns whatever the first was doing into the pinch
    const s = spread()
    pinch = { d: Math.max(1, s.d), wx: (s.mx - view.x) / view.k, wy: (s.my - view.y) / view.k, k: view.k }
    return
  }
  press = { ...local(e), node: pick(...toWorld(e), e.pointerType === 'touch'), moved: false }
}
move = (e) => {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, local(e))
  if (pinch) {
    if (fingers.size < 2) return
    const s = spread()
    const k = clamp(pinch.k * (s.d / pinch.d), 0.05, 8)
    view = { k, x: s.mx - pinch.wx * k, y: s.my - pinch.wy * k } // zoom about the midpoint, which pans with the fingers
    return draw()
  }
  if (press) return panOrDrag(e)
  if (e.pointerType === 'touch') return // nothing hovers on a touch screen
  hover(e)
}
up = (e) => {
  fingers.delete(e.pointerId)
  if (pinch) return void (fingers.size < 2 && (pinch = null)) // the end of a pinch is never a tap
  clickIfNotMoved()
}
```

- `touch-action: none` on the canvas box; the wheel handler stays for mice and trackpads.
- Cap the canvas at `devicePixelRatio` 2: a phone's 3× draws thousands of nodes far slower and looks the same.
- Labels clamped inside the box pile up at its edge when zoomed in: they read as "that way", which is acceptable.

## 7. 3D scene with a bottom sheet (R3F + drei `CameraControls`)

The phone's HUD is one sheet at the bottom; the camera frames the scene, or the selected object, in what is above
the sheet *as it rests*. On a desk the same code keeps a right-hand rail clear.

```ts
export type Hud = { rail: number; sheet: number; phone: boolean } // px covered at the right (desk), at the bottom (phone)
const railWidth = (rail: number, W: number) => Math.min(rail, W * 0.5)   // beyond half the canvas it is just an overlay
const sheetHeight = (sheet: number, H: number) => Math.min(sheet, H * 0.6)
const MARGIN = 12 // a phone keeps its whole HUD in the sheet: the rest is free but for a margin
const DESK = { top: 78, bottom: 78, left: 20, right: 20 } // your desk HUD's strips

/** The part of the canvas the HUD leaves free, in normalised device coordinates. */
function freeWindow(canvas: HTMLCanvasElement, hud: Hud) {
  const W = canvas.clientWidth || 1, H = canvas.clientHeight || 1
  if (hud.phone) return { x0: -1 + (2 * MARGIN) / W, x1: 1 - (2 * MARGIN) / W, y0: -1 + (2 * (sheetHeight(hud.sheet, H) + MARGIN)) / H, y1: 1 - (2 * MARGIN) / H }
  const right = railWidth(hud.rail, W) || DESK.right
  return { x0: -1 + (2 * DESK.left) / W, x1: 1 - (2 * right) / W, y0: -1 + (2 * DESK.bottom) / H, y1: 1 - (2 * DESK.top) / H }
}

/** The closest pose from direction `dir` (target → eye, unit) whose projection of `box` fits the window, centred in it. */
function poseInWindow(cam: THREE.PerspectiveCamera, box: THREE.Box3, dir: THREE.Vector3, win: ReturnType<typeof freeWindow>, minDist: number) {
  const probe = new THREE.PerspectiveCamera(cam.fov, cam.aspect, cam.near, cam.far)
  const corners: THREE.Vector3[] = []
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z))
  const at = box.getCenter(new THREE.Vector3()).setY(box.min.y)
  const bounds = (dist: number) => {
    probe.position.copy(at).addScaledVector(dir, dist)
    probe.lookAt(at)
    probe.updateMatrixWorld()
    const b = new THREE.Box2()
    for (const c of corners) { const p = c.clone().project(probe); b.expandByPoint(new THREE.Vector2(p.x, p.y)) }
    return b
  }
  const hx = ((win.x1 - win.x0) / 2) * 0.965, hy = ((win.y1 - win.y0) / 2) * 0.965
  let lo = minDist, hi = Math.max(minDist * 4, box.getSize(new THREE.Vector3()).length() * 10)
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2, s = bounds(mid).getSize(new THREE.Vector2()); if (s.x / 2 <= hx && s.y / 2 <= hy) hi = mid; else lo = mid }
  const v = THREE.MathUtils.degToRad(cam.fov / 2), h = Math.atan(Math.tan(v) * cam.aspect)
  const cx = (win.x0 + win.x1) / 2, cy = (win.y0 + win.y1) / 2
  for (let i = 0; i < 2; i++) { // projection is only linear at the target's depth: nudge twice
    const c = bounds(hi).getCenter(new THREE.Vector2())
    at.addScaledVector(new THREE.Vector3().setFromMatrixColumn(probe.matrixWorld, 0), (c.x - cx) * hi * Math.tan(h))
      .addScaledVector(new THREE.Vector3().setFromMatrixColumn(probe.matrixWorld, 1), (c.y - cy) * hi * Math.tan(v))
  }
  return { eye: at.clone().addScaledVector(dir, hi), at, dist: hi }
}

/** Where the orbit target goes so a point shows at the free window's centre: right by the rail's share, down by the sheet's. */
function hudOffset(c: CameraControls, canvas: HTMLCanvasElement, hud: Hud, dist: number) {
  const cam = c.camera as THREE.PerspectiveCamera
  const v = THREE.MathUtils.degToRad(cam.fov / 2), h = Math.atan(Math.tan(v) * cam.aspect)
  const W = canvas.clientWidth || 1, H = canvas.clientHeight || 1
  const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize()
  const off = right.multiplyScalar((railWidth(hud.rail, W) / W) * dist * Math.tan(h))
  if (!hud.sheet) return off
  const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1).normalize()
  return off.addScaledVector(up, -(sheetHeight(hud.sheet, H) / H) * dist * Math.tan(v))
}
// locate:  const off = hudOffset(c, canvas, hud, d); c.moveTo(p.x + off.x, p.y + lift + off.y, p.z + off.z, true); c.dollyTo(d, true)
// follow:  the same every frame with c.distance
```

**When the HUD changes** (the sheet grows into a card, the rail opens):

```ts
useEffect(() => {
  const was = prev.current
  prev.current = { rail, sheet, focus }
  if (!c || !framed || (was.rail === rail && was.sheet === sheet) || was.focus !== focus) return
  if (focus) return focusPose(focus)            // re-frame the focused thing in the new window
  if (follow) return                            // the follow loop re-offsets every frame
  if (pristine.current) return overview(true)   // the untouched overview re-fits
  const dx = ((railWidth(rail, W) - railWidth(was.rail, W)) / W) * c.distance * Math.tan(h)
  const dy = -((sheetHeight(sheet, H) - sheetHeight(was.sheet, H)) / H) * c.distance * Math.tan(v)
  c.truck(dx, dy, true) // sheet grew → camera down → what was centred stays centred above it
}, [rail, sheet, focus, follow])
```

- **The orbit boundary must let the target sit below the floor on a phone** (`setBoundary` min y ≈ −6 m). A ground
  floor object shown above the sheet needs the target below it; a boundary at y = 0 clamps the offset away.
- **A zone wider than tall frames no closer than the whole scene on a portrait phone** (both are width-bound).
  Crop the zone's box to its middle (about 44 % of the width) on a phone; a drag shows the rest.
- **A wall or board facing the camera** (camera nearly level): shift the target down by the sheet's slide in world y.
- **Gate the first framing on the sheet's first measured height** (`ready = data && (!phone || sheetPx > 0)`), or the
  first frame ignores the sheet and a re-fit animates at load.

**The sheet.**

```tsx
function PhoneSheet({ onCover }: { onCover: (px: number) => void }) {
  const selected = useScene((s) => s.selected)
  const [open, setOpen] = useState(false) // the lists pulled up
  const sheet = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLDivElement>(null)
  // what the camera keeps clear: the sheet as it rests (its head, or a card), never the list pulled up over the view
  useLayoutEffect(() => {
    const el = selected ? sheet.current : head.current
    if (!el) return
    const ro = new ResizeObserver(() => onCover(Math.round(el.offsetHeight) + 8)) // + its gap to the edge
    ro.observe(el)
    return () => ro.disconnect()
  }, [!!selected, onCover])
  useEffect(() => void (selected && setOpen(false)), [selected]) // a card is the one thing now
  // grabber: a drag up opens the lists, down closes them (or the card); a tap toggles
  const drag = useRef<{ y: number; dy: number } | null>(null)
  const down = (e: React.PointerEvent) => ((drag.current = { y: e.clientY, dy: 0 }), e.currentTarget.setPointerCapture(e.pointerId))
  const move = (e: React.PointerEvent) => {
    if (!drag.current || !sheet.current) return
    drag.current.dy = e.clientY - drag.current.y
    sheet.current.style.transition = 'none'
    sheet.current.style.transform = `translateY(${Math.max(-24, drag.current.dy)}px)` // up only gives a little
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (sheet.current) (sheet.current.style.transition = ''), (sheet.current.style.transform = '')
    if (!d) return
    if (Math.abs(d.dy) < 8) return void (!selected && setOpen((o) => !o))
    if (d.dy < -30 && !selected) setOpen(true)
    else if (d.dy > 30) selected ? deselect() : setOpen(false)
  }
  return (
    <div ref={sheet} className={`sheet${open ? ' open' : ''}${selected ? ' card' : ''}`}>
      <div ref={head} className="sheet-head">
        <div className="grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><i /></div>
        {!selected && <><Summary onToggle={() => setOpen((o) => !o)} /><ViewAndZoneChips /></>}
      </div>
      {selected ? <ObjectCard /> : (
        <div className="sheet-more" inert={!open}>
          <div className="sheet-list"><div className="sheet-list-in"><Lists /></div></div>
        </div>
      )}
    </div>
  )
}
```

```css
.sheet { position: absolute; left: 8px; right: 8px; bottom: 8px; z-index: 2; display: flex; flex-direction: column;
  max-height: calc(100% - 16px); border-radius: 22px; overflow: hidden; transition: transform 0.25s var(--ease);
  background: color-mix(in srgb, var(--card) 86%, transparent); backdrop-filter: saturate(180%) blur(20px); }
.sheet.card { max-height: 58%; }
.grab { display: grid; place-items: center; height: 24px; touch-action: none; }
.grab i { width: 38px; height: 5px; border-radius: 3px; background: color-mix(in srgb, var(--ink-3) 60%, transparent); }
.sheet-more { min-height: 0; display: grid; grid-template-rows: 0fr; transition: grid-template-rows 0.3s var(--ease); }
.sheet.open .sheet-more { flex: 1 1 auto; grid-template-rows: 1fr; }
.sheet-list { min-height: 0; overflow-y: auto; overscroll-behavior: contain; } /* no padding here: a 0fr row can't squeeze it */
.sheet-list-in { padding: 12px 6px 14px; border-top: 1px solid var(--hair); }
.chips-row { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none;
  mask-image: linear-gradient(to right, #000 calc(100% - 36px), transparent); } /* the fade says: more to scroll */
```

- The summary's dot: red when something failed, green when something works, grey when quiet. An amber "all
  quiet" dot reads as a warning.
- Views and zones (overview, a board, each floor) are one chip row in the sheet's head, zones bottom to top, with
  their full names: single letters that rely on a hover title say nothing on a phone.

## 8. Floors and resets for the phone layer

- **Inputs 16 px** (iOS zooms the page into anything smaller), every target ≥ 44 px (tabs 48, list rows 56), and
  nothing tappable under 24 px.
- **Safe areas**: the tab bar, sheets and the text box pad by `env(safe-area-inset-bottom)`; a header by
  `env(safe-area-inset-top)`; drop the bottom inset while the keyboard is up.
- **Dark sheets stand on a raised surface** (`#1c1c1e`, lists `#2c2c2e`): black on black vanishes.
- **Reset what the page's global CSS would put into new containers** (`section + section` margins, element defaults),
  and prefix state classes so they never match page classes.
- **Horizontal scrollers**: hidden scrollbar, an edge fade, `scroll-snap` for cards.
- **Short screens** (`@media (max-height: 620px)`): drop secondary copy, such as a greeting's second line.
- **Reduced motion**: no sheet slides, no glides; state changes still happen.
