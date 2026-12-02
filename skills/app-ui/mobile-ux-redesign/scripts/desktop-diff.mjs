#!/usr/bin/env node
// Desktop before/after (mobile-ux-redesign): proves a phone layer left the desktop alone. Screenshots every route on
// two running copies of the app (the base commit and the change) at one desktop size, and diffs them pixel by pixel.
//
//   node desktop-diff.mjs --before http://127.0.0.1:5174 --after http://127.0.0.1:5173 --routes "/,/#/office"
//        [--out ./desktop-diff] [--size 1440x900] [--wait 3000] [--block "glob,glob"] [--max 0.5]
//
// Writes <out>/<n>-<route>-{before,after,diff}.png (the diff: the after shot faded, changed pixels red) and
// <out>/report.md. Exit code 1 when a route changed more than --max % of its pixels (when --max is given).
// Expect small honest diffs: clocks, live counts, animation, anything laid out at random (a force graph).
import fs from 'node:fs'
import path from 'node:path'
import { GL_ARGS, args, list, loadPlaywright, slug } from './_lib.mjs'

const o = args({ out: './desktop-diff', size: '1440x900', wait: '3000' })
if (!o.before || !o.after || !o.routes) {
  console.error('usage: node desktop-diff.mjs --before <url> --after <url> --routes "/,/#/page" [--size 1440x900] [--wait ms] [--max %]')
  process.exit(2)
}
const [width, height] = o.size.split('x').map(Number)
const { chromium } = await loadPlaywright()
const browser = await chromium.launch({ args: GL_ARGS })
fs.mkdirSync(o.out, { recursive: true })

async function shoot(base, route, file) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })
  for (const glob of list(o.block)) await ctx.route(glob, (r) => r.abort())
  const page = await ctx.newPage()
  await page.goto(new URL(route, base).href)
  await page.waitForTimeout(Number(o.wait))
  const png = await page.screenshot({ path: file })
  await ctx.close()
  return png
}

// The diff runs in the browser (canvas pixels), so nothing beyond Playwright is needed.
const differ = await (await browser.newContext()).newPage()
async function diff(a, b, file) {
  const r = await differ.evaluate(
    async ([a, b]) => {
      const load = (src) =>
        new Promise((ok, no) => {
          const i = new Image()
          i.onload = () => ok(i)
          i.onerror = no
          i.src = src
        })
      const [ia, ib] = await Promise.all([load(a), load(b)])
      const w = Math.max(ia.width, ib.width)
      const h = Math.max(ia.height, ib.height)
      const pixels = (img) => {
        const c = new OffscreenCanvas(w, h).getContext('2d')
        c.drawImage(img, 0, 0)
        return c.getImageData(0, 0, w, h).data
      }
      const pa = pixels(ia)
      const pb = pixels(ib)
      const out = new OffscreenCanvas(w, h)
      const g = out.getContext('2d')
      g.fillStyle = '#fff'
      g.fillRect(0, 0, w, h)
      g.globalAlpha = 0.25
      g.drawImage(ib, 0, 0)
      const od = g.getImageData(0, 0, w, h)
      let n = 0
      let [x0, y0, x1, y1] = [w, h, -1, -1]
      for (let i = 0; i < w * h; i++) {
        const k = i * 4
        if (Math.max(Math.abs(pa[k] - pb[k]), Math.abs(pa[k + 1] - pb[k + 1]), Math.abs(pa[k + 2] - pb[k + 2])) <= 24) continue
        n++
        const x = i % w
        const y = (i / w) | 0
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
        od.data.set([255, 0, 0, 255], k)
      }
      g.putImageData(od, 0, 0)
      const blob = await out.convertToBlob({ type: 'image/png' })
      const url = await new Promise((ok) => {
        const fr = new FileReader()
        fr.onload = () => ok(fr.result)
        fr.readAsDataURL(blob)
      })
      return { share: (100 * n) / (w * h), box: n ? [x0, y0, x1, y1] : null, png: String(url).split(',')[1] }
    },
    [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`],
  )
  fs.writeFileSync(file, Buffer.from(r.png, 'base64'))
  return r
}

const rows = []
for (const [i, route] of list(o.routes).entries()) {
  const stem = path.join(o.out, `${i + 1}-${slug(route)}`)
  const a = await shoot(o.before, route, `${stem}-before.png`)
  const b = await shoot(o.after, route, `${stem}-after.png`)
  const d = await diff(a, b, `${stem}-diff.png`)
  rows.push({ route, share: d.share, box: d.box, stem: path.basename(stem) })
  console.log(`${d.share.toFixed(2).padStart(6)} %  ${route}${d.box ? `  changed in x ${d.box[0]}-${d.box[2]}, y ${d.box[1]}-${d.box[3]}` : ''}`)
}
await browser.close()
const md = [
  `# Desktop before/after at ${o.size}`,
  '',
  `before ${o.before} · after ${o.after}`,
  '',
  '| Route | Pixels changed | Where | Shots |',
  '|---|---|---|---|',
  ...rows.map((r) => `| \`${r.route}\` | ${r.share.toFixed(2)} % | ${r.box ? `x ${r.box[0]}–${r.box[2]}, y ${r.box[1]}–${r.box[3]}` : '-'} | [before](${r.stem}-before.png) · [after](${r.stem}-after.png) · [diff](${r.stem}-diff.png) |`),
].join('\n')
fs.writeFileSync(path.join(o.out, 'report.md'), md + '\n')
console.log(`\n${path.join(o.out, 'report.md')}`)
process.exit(o.max !== undefined && rows.some((r) => r.share > Number(o.max)) ? 1 : 0)
