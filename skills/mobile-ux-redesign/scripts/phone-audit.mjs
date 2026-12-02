#!/usr/bin/env node
// Phone audit (mobile-ux-redesign): a screenshot and measured findings for every route on every phone, before a
// redesign and again after it.
//
//   node phone-audit.mjs --base http://127.0.0.1:5173 --routes "/,/#/office,/#/settings"
//        [--out ./phone-audit] [--devices "iPhone SE,iPhone 15 Pro,Pixel 7"] [--wait 3000]
//        [--block "**/api/chat**,**/api/**/feedback"]
//
// Writes <out>/<device>/<n>-<route>.png, <out>/report.md and <out>/report.json. Exit code 1 when a page scrolls
// sideways, has a control past the screen's edge, or an input under 16 px (iOS zooms the page into it on focus).
// --block aborts requests the pages fire on load that must not reach the server (writes, paid AI calls).
// A state behind clicks (an open chat, a selected object): import { measure } and call it on your own page.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { GL_ARGS, args, list, loadPlaywright, slug } from './_lib.mjs'

/** What a phone user would trip over on the page as it is now. Run in the page; returns plain data. */
export function measure(page) {
  return page.evaluate(() => {
    const W = innerWidth
    const H = innerHeight
    const vis = (el) => {
      const s = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0 && r.width > 0 && r.height > 0
    }
    const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40)
    const tag = (el) => (el.id ? `#${el.id}` : el.classList[0] ? `.${el.classList[0]}` : el.tagName.toLowerCase())
    const box = (r) => [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    const controls = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab]')].filter(vis)

    // 1. The page scrolls sideways: something is wider than the phone.
    const overflowX = Math.max(0, document.documentElement.scrollWidth - W)
    // 2. Controls past the left or right edge can't be reached (a close or send button cut off). A chip row that
    //    scrolls sideways on purpose is fine.
    const inScroller = (el) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const s = getComputedStyle(p)
        if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && p.scrollWidth > p.clientWidth) return true
      }
      return false
    }
    const offscreen = controls
      .filter((el) => {
        const r = el.getBoundingClientRect()
        return (r.right > W + 1 || r.left < -1) && !inScroller(el)
      })
      .map((el) => ({ control: label(el), box: box(el.getBoundingClientRect()) }))
    // 3. Inputs iOS zooms the page into when they get focus.
    const smallInputs = [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea, select')]
      .filter(vis)
      .map((el) => ({ input: label(el), px: parseFloat(getComputedStyle(el).fontSize) }))
      .filter((x) => x.px < 16)
    // 4. Touch targets: under 24 px fails WCAG 2.5.8; under 44 px is cramped for a thumb. Links inside text are exempt.
    const tiny = []
    let cramped = 0
    for (const el of controls) {
      if (el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.closest('p, li, td')) continue
      // a checkbox or radio is tapped through its label: measure that
      const hit = /^(checkbox|radio)$/.test(el.type) ? (el.closest('label') ?? (el.id && document.querySelector(`label[for="${el.id}"]`)) ?? el) : el
      const r = hit.getBoundingClientRect()
      if (r.width < 24 || r.height < 24) tiny.push({ control: label(hit), box: box(r) })
      else if (Math.min(r.width, r.height) < 43.5) cramped++
    }
    // 5. Floating layers (fixed, sticky or absolute UI smaller than the screen, not inside another one): how much of the
    //    screen each covers, and where two cover each other (a round button over a toolbar).
    const all = [...document.querySelectorAll('body *')].filter((el) => {
      const p = getComputedStyle(el).position
      if (p !== 'fixed' && p !== 'sticky' && p !== 'absolute') return false
      if (!vis(el)) return false
      const r = el.getBoundingClientRect()
      const area = Math.max(0, Math.min(r.right, W) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, H) - Math.max(r.top, 0))
      return area > 900 && area < W * H * 0.97
    })
    const floats = all.filter((el) => !all.some((o) => o !== el && o.contains(el)))
    const seen = (r) => Math.max(0, Math.min(r.right, W) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, H) - Math.max(r.top, 0))
    const covers = floats
      .map((el) => ({ layer: tag(el), share: Math.round((100 * seen(el.getBoundingClientRect())) / (W * H)) }))
      .filter((x) => x.share >= 20)
      .sort((a, b) => b.share - a.share)
    const overlaps = []
    for (let i = 0; i < floats.length; i++)
      for (let j = i + 1; j < floats.length; j++) {
        const a = floats[i].getBoundingClientRect()
        const b = floats[j].getBoundingClientRect()
        const w = Math.min(a.right, b.right, W) - Math.max(a.left, b.left, 0)
        const h = Math.min(a.bottom, b.bottom, H) - Math.max(a.top, b.top, 0)
        if (w > 0 && h > 0 && w * h > 400) overlaps.push({ a: tag(floats[i]), b: tag(floats[j]), px: Math.round(w * h) })
      }
    overlaps.sort((a, b) => b.px - a.px)
    return { viewport: [W, H], overflowX, offscreen, smallInputs, tiny, cramped, covers, overlaps: overlaps.slice(0, 8) }
  })
}

export const failed = (m) => m.overflowX > 0 || m.offscreen.length > 0 || m.smallInputs.length > 0

async function main() {
  const o = args({ out: './phone-audit', devices: 'iPhone SE,iPhone 15 Pro,Pixel 7', wait: '3000' })
  if (!o.base || !o.routes) {
    console.error('usage: node phone-audit.mjs --base <url> --routes "/,/#/page" [--out dir] [--devices "iPhone SE,Pixel 7"] [--wait ms] [--block "glob,glob"]')
    process.exit(2)
  }
  const { chromium, devices } = await loadPlaywright()
  const browser = await chromium.launch({ args: GL_ARGS })
  const rows = []
  for (const d of list(o.devices)) {
    if (!devices[d]) throw new Error(`Unknown device "${d}". Some known: ${Object.keys(devices).filter((k) => /^(iPhone \d|iPhone SE|Pixel \d|Galaxy S)/.test(k) && !/landscape/.test(k)).slice(-10).join(', ')}`)
    const ctx = await browser.newContext({ ...devices[d] })
    for (const glob of list(o.block)) await ctx.route(glob, (r) => r.abort())
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)))
    fs.mkdirSync(path.join(o.out, slug(d)), { recursive: true })
    for (const [i, route] of list(o.routes).entries()) {
      await page.goto('about:blank') // a fresh load per route: a hash change alone would keep the last page's state
      await page.goto(new URL(route, o.base).href)
      await page.waitForTimeout(Number(o.wait))
      const shot = path.join(o.out, slug(d), `${i + 1}-${slug(route)}.png`)
      await page.screenshot({ path: shot })
      rows.push({ device: d, route, shot, ...(await measure(page)), errors: errors.splice(0) })
      console.log(`${failed(rows.at(-1)) ? 'FAIL' : 'ok  '} ${d} ${route}`)
    }
    await ctx.close()
  }
  await browser.close()

  const cell = (n, names) => (n ? `**${n}**${names ? `: ${names}` : ''}` : '0')
  const md = [
    `# Phone audit: ${o.base}`,
    '',
    `${new Date().toISOString().slice(0, 16).replace('T', ' ')} · ${list(o.devices).join(', ')} · waited ${o.wait} ms per page`,
    '',
    '| Device | Route | Sideways scroll | Controls off screen | Inputs < 16 px | Targets < 24 px | < 44 px | Covering ≥ 20 % | Overlaps | Screenshot |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...rows.map((r) =>
      [
        r.device,
        `\`${r.route}\``,
        r.overflowX ? `**${r.overflowX} px**` : '0',
        cell(r.offscreen.length, r.offscreen.slice(0, 3).map((x) => `"${x.control}"`).join(', ')),
        cell(r.smallInputs.length, r.smallInputs.slice(0, 2).map((x) => `"${x.input}" ${x.px} px`).join(', ')),
        cell(r.tiny.length),
        r.cramped,
        r.covers.map((c) => `\`${c.layer}\` ${c.share} %`).join(', ') || '-',
        r.overlaps.slice(0, 3).map((x) => `\`${x.a}\` × \`${x.b}\``).join(', ') || '-',
        `[png](${path.relative(o.out, r.shot)})`,
      ].join(' | ').replace(/^/, '| ').replace(/$/, ' |'),
    ),
    '',
    ...rows.filter((r) => r.errors.length).map((r) => `- ${r.device} \`${r.route}\` page errors: ${r.errors.join(' / ')}`),
  ].join('\n')
  fs.writeFileSync(path.join(o.out, 'report.md'), md + '\n')
  fs.writeFileSync(path.join(o.out, 'report.json'), JSON.stringify(rows, null, 1))
  console.log(`\n${path.join(o.out, 'report.md')}`)
  process.exit(rows.some(failed) ? 1 : 0)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((e) => {
    console.error(e)
    process.exit(2)
  })
