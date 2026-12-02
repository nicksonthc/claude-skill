#!/usr/bin/env node
// scene-self-test runner: visits every view of a browser 3D scene through its dev-only
// window.__selftest hooks, measures each step from the scene's own state, saves a still per
// view, and writes self-test.json. Exit code 0 only when every step passes.
//
//   node self-test.mjs <url> <views.json> [--out dir] [--values values.json]
//                      [--questions questions.json] [--fps] [--headed] [--bootstrap]
//
// Needs playwright-core (resolved from the current project first, then next to this script)
// and a Chromium: $CHROME_PATH, else the newest one Playwright has cached. No image library:
// blank detection and likeness run in a spare browser page. Schemas: ../REFERENCE.md.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GL_RE = /GL_INVALID|WebGL:|THREE\.WebGLProgram|Shader Error|CONTEXT_LOST/i

// ---------- arguments ----------
const argv = process.argv.slice(2)
const flags = {}
const pos = []
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]
  if (a === '--fps' || a === '--headed' || a === '--bootstrap') flags[a.slice(2)] = true
  else if (a.startsWith('--')) flags[a.slice(2)] = argv[++i]
  else pos.push(a)
}
const [url, viewsPath] = pos
if (!url || !viewsPath) {
  console.error('usage: node self-test.mjs <url> <views.json> [--out dir] [--values f] [--questions f] [--fps] [--headed] [--bootstrap]')
  process.exit(2)
}
const cfg = JSON.parse(fs.readFileSync(viewsPath, 'utf8'))
const cfgDir = path.dirname(path.resolve(viewsPath))
const rel = (p) => (p ? path.resolve(cfgDir, p) : null)
const out = path.resolve(flags.out ?? rel(cfg.out) ?? 'self-test')
fs.mkdirSync(out, { recursive: true })
const B = {
  likeness: 60, // 0-100, see REFERENCE §8; calibrate per scene
  calls: Infinity,
  triangles: Infinity,
  frameMsP95: Infinity, // judged only with --fps (headless otherwise caps at ~30 fps)
  programsGrowth: 0,
  settleMs: 2500,
  readyTimeoutMs: 240000,
  ...cfg.budgets,
}

// ---------- browser ----------
function loadPlaywright() {
  for (const from of [path.join(process.cwd(), 'noop.js'), path.join(HERE, 'noop.js')]) {
    try {
      return createRequire(from)('playwright-core')
    } catch {}
  }
  console.error('playwright-core not found: install it in the project (npm i -D playwright-core) or next to this script.')
  process.exit(2)
}
function findChromium() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH
  const roots = {
    darwin: path.join(os.homedir(), 'Library/Caches/ms-playwright'),
    linux: path.join(os.homedir(), '.cache/ms-playwright'),
    win32: path.join(process.env.LOCALAPPDATA ?? '', 'ms-playwright'),
  }
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? roots[process.platform]
  if (!root || !fs.existsSync(root)) return undefined
  const dirs = fs
    .readdirSync(root)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
  const exes = [
    'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
    'chrome-linux64/chrome',
    'chrome-linux/chrome',
    'chrome-win64/chrome.exe',
    'chrome-win/chrome.exe',
  ]
  for (const d of dirs) for (const e of exes) if (fs.existsSync(path.join(root, d, e))) return path.join(root, d, e)
  return undefined
}
const { chromium } = loadPlaywright()
// Without GPU flags headless Chromium renders in software: slow frames, and a quality detector
// in the page may serve its lowest tier. Frame-rate flags only with --fps: uncapped frames flood
// the GPU queue and make load-time GL calls stall, so never time loading with them.
const args = [
  ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  '--ignore-gpu-blocklist',
  '--enable-gpu',
  ...(flags.fps ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
  ...(cfg.chromeArgs ?? []),
]
const browser = await chromium.launch({ executablePath: findChromium(), headless: !flags.headed, args })
const [W, H] = cfg.viewport ?? [1440, 900]
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: cfg.dpr ?? 1 })
const lab = await browser.newPage({ viewport: { width: 200, height: 200 } }) // image maths only

const errors = []
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 240)))
page.on('console', (m) => {
  const t = m.text()
  if (m.type() === 'error' || GL_RE.test(t)) errors.push(`${m.type()}: ${t.slice(0, 240)}`)
})
if (cfg.init) await page.addInitScript({ content: cfg.init }) // holds clocks etc. before page code runs

// ---------- report ----------
const steps = []
const add = (step, view, passed, detail, extra = {}) => {
  steps.push({ step, view: view ?? null, passed: !!passed, detail, ...extra })
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${view ? view + ' · ' : ''}${step}: ${detail}`)
}
const report = { version: 1, url, when: new Date().toISOString(), viewport: [W, H], renderer: null, software: null }
const finish = async (code) => {
  report.passed = steps.length > 0 && steps.every((s) => s.passed)
  report.steps = steps
  fs.writeFileSync(path.join(out, 'self-test.json'), JSON.stringify(report, null, 2))
  console.log(`\n${report.passed ? 'READY' : 'NOT READY'}: ${steps.filter((s) => !s.passed).length} of ${steps.length} steps fail · ${path.join(out, 'self-test.json')}`)
  await browser.close()
  process.exit(code ?? (report.passed ? 0 : 1))
}

const hooks = () => page.evaluate(() => (window.__selftest ? Object.keys(window.__selftest) : null))
const state = () => page.evaluate(() => window.__selftest.state())
const missing = (name) => `not measured: window.__selftest.${name} is missing (an unmeasured step fails)`

// ---------- ready ----------
const t0 = Date.now()
let readyDetail = null
try {
  await page.goto(url, { waitUntil: 'load', timeout: B.readyTimeoutMs })
  await page.waitForFunction(() => !!window.__selftest && window.__selftest.ready() === true, null, {
    timeout: B.readyTimeoutMs,
    polling: 500,
  })
} catch (e) {
  const h = await hooks().catch(() => null)
  readyDetail = h
    ? `hooks present but ready() still false after ${Math.round((Date.now() - t0) / 1000)} s`
    : `window.__selftest missing (a production build has no dev hooks; run against the dev server): ${e.message.split('\n')[0]}`
}
report.renderer = await page
  .evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl')
    if (!gl) return 'no WebGL'
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
  })
  .catch(() => 'unknown')
report.software = /swiftshader|llvmpipe|software|basic render/i.test(report.renderer)
if (readyDetail) {
  add('ready', null, false, readyDetail)
  for (const v of cfg.views ?? []) add('view', v.id, false, 'not measured: the scene never became ready')
  await finish(1)
}
const soft = report.software ? ' (software rendering: frame and timing numbers mean nothing)' : ''
add('ready', null, errors.length === 0, `up in ${((Date.now() - t0) / 1000).toFixed(1)} s on ${report.renderer}${soft}` + (errors.length ? `; ${errors.length} error(s), first: ${errors[0]}` : ''))

if (cfg.hold) {
  const ok = await page.evaluate((h) => (window.__selftest.hold ? (window.__selftest.hold(h), true) : false), cfg.hold)
  if (!ok) add('hold', null, false, missing('hold') + ': stills from a moving clock never compare')
}
await page.waitForTimeout(B.settleMs)
const s0 = await state()
const programs = [['loaded', s0.programs]]

// ---------- image maths (in the spare page: no native image library) ----------
const mime = (p) => ({ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' })[path.extname(p).toLowerCase()] ?? 'image/png'
async function analyse(shot, ref) {
  const pack = (p) => (p ? `data:${mime(p)};base64,${fs.readFileSync(p).toString('base64')}` : null)
  return lab.evaluate(
    async ({ a, b }) => {
      const load = async (src) => {
        const img = new Image()
        img.src = src
        await img.decode()
        return img
      }
      // one 160x90 sample per picture: luma for blank + edges, rgb blocks for layout
      const sample = (img) => {
        const c = document.createElement('canvas')
        c.width = 160
        c.height = 90
        const x = c.getContext('2d', { willReadFrequently: true })
        x.imageSmoothingQuality = 'high'
        x.drawImage(img, 0, 0, 160, 90)
        const d = x.getImageData(0, 0, 160, 90).data
        const L = new Float32Array(160 * 90)
        for (let i = 0; i < L.length; i++) L[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]
        return { d, L }
      }
      const A = sample(await load(a))
      const mean = A.L.reduce((s, v) => s + v, 0) / A.L.length
      const sd = Math.sqrt(A.L.reduce((s, v) => s + (v - mean) ** 2, 0) / A.L.length)
      const blank = sd < 2 // almost every pixel the same brightness: nothing was drawn
      if (!b) return { blank, sd }
      const Bs = sample(await load(b))
      // layout: mean colour of 10x10-pixel blocks (16x9 of them), compared
      const blocks = (d) => {
        const o = new Float32Array(16 * 9 * 3)
        for (let y = 0; y < 90; y++)
          for (let x = 0; x < 160; x++) {
            const k = (Math.floor(y / 10) * 16 + Math.floor(x / 10)) * 3
            const i = (y * 160 + x) * 4
            o[k] += d[i] / 100
            o[k + 1] += d[i + 1] / 100
            o[k + 2] += d[i + 2] / 100
          }
        return o
      }
      const ba = blocks(A.d)
      const bb = blocks(Bs.d)
      let diff = 0
      for (let i = 0; i < ba.length; i++) diff += Math.abs(ba[i] - bb[i])
      const layout = 1 - diff / (ba.length * 255)
      // detail: correlation of edge strength (gradient magnitude) at 160x90
      const grad = (L) => {
        const g = new Float32Array(L.length)
        for (let y = 1; y < 89; y++)
          for (let x = 1; x < 159; x++) {
            const i = y * 160 + x
            g[i] = Math.hypot(L[i + 1] - L[i - 1], L[i + 160] - L[i - 160])
          }
        return g
      }
      const ga = grad(A.L)
      const gb = grad(Bs.L)
      const m = (g) => g.reduce((s, v) => s + v, 0) / g.length
      const ma = m(ga)
      const mb = m(gb)
      let num = 0
      let da = 0
      let db = 0
      for (let i = 0; i < ga.length; i++) {
        num += (ga[i] - ma) * (gb[i] - mb)
        da += (ga[i] - ma) ** 2
        db += (gb[i] - mb) ** 2
      }
      const detail = Math.max(0, num / Math.sqrt(da * db || 1))
      return { blank, sd, layout, detail, score: 50 * (layout + detail) }
    },
    { a: pack(shot), b: pack(ref) },
  )
}

// ---------- steps ----------
const STEPS = {
  async camera(v) {
    const before = (await state()).camera
    if (!before) return add('camera', v.id, false, missing('state().camera'))
    const box = await page.locator(cfg.canvas ?? 'canvas').first().boundingBox()
    if (!box) return add('camera', v.id, false, `no visible ${cfg.canvas ?? 'canvas'} to pinch on`)
    // real input, not events dispatched on the canvas: an element over the canvas that eats
    // the wheel fails here and passes a dispatched-event test
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    const pinch = async (dy, n) => {
      await page.keyboard.down('Control')
      for (let i = 0; i < n; i++) {
        await page.mouse.wheel(0, dy)
        await page.waitForTimeout(40)
      }
      await page.keyboard.up('Control')
      await page.waitForTimeout(700)
      return (await state()).camera
    }
    const pinIn = await pinch(-120, 15)
    const pinOut = await pinch(120, 30)
    const within = (c) => c.distance >= c.minDistance - 1e-3 && c.distance <= c.maxDistance + 1e-3
    const moved = Math.abs(pinIn.distance - before.distance) > 1e-3 || Math.abs(pinOut.distance - before.distance) > 1e-3
    const bad = []
    for (const [k, c] of [['in', pinIn], ['out', pinOut]]) {
      if (c.zoom !== 1) bad.push(`pinch ${k}: lens zoom ${c.zoom} (pinch went to ZOOM, not dolly)`)
      if (c.fov !== before.fov) bad.push(`pinch ${k}: fov ${before.fov} → ${c.fov}`)
      if (!within(c)) bad.push(`pinch ${k}: distance ${c.distance.toFixed(2)} outside [${c.minDistance}, ${c.maxDistance}]`)
    }
    if (!moved) bad.push('distance never changed: the pinch never reached the camera (something over the canvas takes the wheel, or this view has no orbit)')
    add('camera', v.id, bad.length === 0, bad.length ? bad.join('; ') : `pinch dollied ${before.distance.toFixed(1)} → ${pinIn.distance.toFixed(1)} → ${pinOut.distance.toFixed(1)} m, zoom 1, fov ${before.fov}`)
  },
  async act(v) {
    const acts = [].concat(v.act ?? [])
    if (!acts.length) return add('act', v.id, false, 'not measured: the view lists act but gives no { name } to run')
    for (const a of acts) {
      if (!(await hooks()).includes('act')) return add('act', v.id, false, missing('act'))
      if (a.aim !== undefined) {
        const pt = await page.evaluate((t) => window.__selftest.aim?.(t) ?? null, a.aim)
        if (!pt) {
          add(`act:${a.name}`, v.id, false, `aim(${JSON.stringify(a.aim)}) gave no screen point (off screen, hidden, or aim missing)`)
          continue
        }
        await page.mouse.click(pt[0], pt[1]) // real click, the way a visitor does it
        await page.waitForTimeout(a.waitMs ?? 600)
      }
      const r = await page.evaluate(async ({ name, args }) => window.__selftest.act(name, args), { name: a.name, args: a.args ?? null })
      add(`act:${a.name}`, v.id, r?.passed, r?.detail ?? 'act returned nothing')
    }
  },
  async hud(v) {
    const bad = []
    let own = null
    if ((await hooks()).includes('hud')) own = await page.evaluate(() => window.__selftest.hud())
    if (own && !own.drawn) bad.push(own.detail ?? 'hud() says not drawn')
    for (const sel of v.hud ?? []) {
      const r = await page.evaluate((sel) => {
        const el = document.querySelector(sel)
        if (!el) return 'missing'
        const b = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        if (b.width < 1 || b.height < 1 || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return 'not shown'
        if (b.right < 0 || b.bottom < 0 || b.left > innerWidth || b.top > innerHeight) return 'off screen'
        const cx = Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2))
        const cy = Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2))
        const top = document.elementFromPoint(cx, cy)
        if (top && top !== el && !el.contains(top) && !top.contains(el)) return `covered by <${top.tagName.toLowerCase()}${top.className ? '.' + String(top.className).split(' ')[0] : ''}>`
        return 'ok'
      }, sel)
      if (r !== 'ok') bad.push(`${sel}: ${r}`)
    }
    if (!own && !(v.hud ?? []).length) return add('hud', v.id, false, 'not measured: no hud() hook and no hud selectors for this view')
    add('hud', v.id, bad.length === 0, bad.length ? bad.join('; ') : `drawn${own?.detail ? ': ' + own.detail : ''}${v.hud?.length ? `; ${v.hud.length} element(s) shown, on screen, uncovered` : ''}`)
  },
  async perf(v) {
    const st = await state()
    const frames = await page.evaluate(
      () =>
        new Promise((res) => {
          const ts = []
          const f = (t) => {
            ts.push(t)
            if (ts.length < 91) requestAnimationFrame(f)
            else {
              const d = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b)
              res({ median: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1) })
            }
          }
          requestAnimationFrame(f)
        }),
    )
    const bad = []
    if (typeof st.calls !== 'number') bad.push(missing('state().calls'))
    else if (st.calls > B.calls) bad.push(`${st.calls} draw calls > ${B.calls}`)
    if (typeof st.triangles === 'number' && st.triangles > B.triangles) bad.push(`${st.triangles} triangles > ${B.triangles}`)
    if (flags.fps && frames.p95 > B.frameMsP95) bad.push(`p95 frame ${frames.p95} ms > ${B.frameMsP95}`)
    const fr = `frame median ${frames.median} / p95 ${frames.p95} ms${flags.fps ? '' : ' (capped: judged only with --fps)'}`
    add('perf', v.id, bad.length === 0, (bad.length ? bad.join('; ') + '; ' : '') + `${st.calls} calls, ${st.triangles ?? '?'} tris, ${st.programs ?? '?'} programs, ${fr}`)
  },
  async still(v, arrived) {
    // the overlay off the picture for the still only: hud was judged with it on
    if (cfg.hideCss)
      await page.evaluate((css) => {
        const s = document.createElement('style')
        s.setAttribute('data-selftest-hide', '')
        s.textContent = css
        document.head.appendChild(s)
      }, cfg.hideCss)
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    const file = path.join(out, `${v.id}.png`)
    await page.screenshot({ path: file })
    if (cfg.hideCss) await page.evaluate(() => document.querySelectorAll('style[data-selftest-hide]').forEach((n) => n.remove()))
    const ref = rel(v.reference)
    if (ref && !fs.existsSync(ref)) return add('still', v.id, false, `reference ${v.reference} not found: not compared, so it can't pass`, { shot: file })
    const r = await analyse(file, ref)
    const need = v.likeness ?? B.likeness
    const bad = []
    if (!arrived.ok) bad.push(arrived.detail)
    if (r.blank) bad.push(`blank (luma spread ${r.sd.toFixed(1)}): nothing was drawn`)
    if (ref && r.score < need) bad.push(`${r.score.toFixed(0)}% like ${v.reference}, needs ${need}%`)
    // no reference is unmeasured, so it fails — except in the --bootstrap run, which only takes the stills
    // that become the references (look at each one before copying it to refs/)
    if (!ref && !flags.bootstrap) bad.push('no reference: not compared, so it can\'t pass (take the first ones with --bootstrap)')
    const like = ref ? `${r.score.toFixed(0)}% like ${v.reference} (layout ${(r.layout * 100).toFixed(0)}, detail ${(r.detail * 100).toFixed(0)})` : 'no reference (--bootstrap): likeness not scored'
    add('still', v.id, bad.length === 0, bad.length ? bad.join('; ') : `not blank; ${like}`, { shot: file, ...(ref && { likeness: +r.score.toFixed(1) }) })
  },
}

// ---------- views ----------
for (const v of cfg.views ?? []) {
  const errBefore = errors.length
  const has = await hooks()
  if (!has?.includes('go')) {
    add('view', v.id, false, missing('go'))
    continue
  }
  await page.evaluate(async (g) => window.__selftest.go(g), v.go ?? v.id)
  await page.waitForTimeout(v.settleMs ?? B.settleMs)
  const st = await state()
  // assert something only this view has: a passing check on the wrong view is the worst kind
  const arrived = st.view === undefined || st.view === v.id ? { ok: true } : { ok: false, detail: `arrived at view "${st.view}", not "${v.id}"` }
  for (const name of v.steps ?? cfg.steps ?? ['still']) {
    const fn = STEPS[name]
    if (!fn) add(name, v.id, false, `unknown step "${name}" (camera, act, hud, perf, still)`)
    else await fn(v, arrived)
  }
  programs.push([v.id, (await state()).programs])
  if (errors.length > errBefore) add('errors', v.id, false, `${errors.length - errBefore} new console/GL error(s), first: ${errors[errBefore]}`)
}

// ---------- programs stay put across a second pass ----------
if (typeof s0.programs === 'number' && cfg.programsCheck !== false) {
  const afterFirst = programs[programs.length - 1][1]
  for (const v of [...(cfg.views ?? [])].reverse()) {
    await page.evaluate(async (g) => window.__selftest.go(g), v.go ?? v.id)
    await page.waitForTimeout(900)
  }
  const end = (await state()).programs
  programs.push(['second pass', end])
  const grew = end - afterFirst
  add('programs', null, grew <= B.programsGrowth, `${programs.map(([k, n]) => `${k} ${n}`).join(' → ')}` + (grew > B.programsGrowth ? `: ${grew} program(s) compiled on a second pass (a mesh or material mounted late, or a material key changes per frame)` : ''))
}

// ---------- values sheet and open questions ----------
const valuesPath = flags.values ? path.resolve(flags.values) : rel(cfg.values)
if (valuesPath) {
  try {
    const sheet = JSON.parse(fs.readFileSync(valuesPath, 'utf8'))
    const vals = sheet.values ?? []
    const loose = vals.filter((x) => !x.source && x.estimated !== true).map((x) => x.name)
    const src = vals.filter((x) => x.source).length
    add('values', null, loose.length === 0 && vals.length > 0, `${vals.length} values (${src} sourced, ${vals.length - src - loose.length} estimated)` + (loose.length ? `; neither source nor estimated: ${loose.slice(0, 8).join(', ')}${loose.length > 8 ? ` and ${loose.length - 8} more` : ''}` : '') + '. Readable only: whether the scene uses them is not measured.')
    report.values = { count: vals.length, sourced: src, unsourced: loose }
  } catch (e) {
    add('values', null, false, `values sheet unreadable: ${e.message}`)
  }
}
const qPath = flags.questions ? path.resolve(flags.questions) : rel(cfg.questions)
if (qPath && fs.existsSync(qPath)) {
  const qs = JSON.parse(fs.readFileSync(qPath, 'utf8')).questions ?? []
  report.open = qs.filter((q) => q.status !== 'resolved').map((q) => ({ id: q.id, question: q.question }))
  if (report.open.length) console.log(`\nopen questions (settle what one more look can; name the rest in the summary):\n${report.open.map((q) => `  - ${q.id}: ${q.question}`).join('\n')}`)
}
report.errors = errors.slice(0, 40)
await finish()
