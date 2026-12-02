// Shared by phone-audit.mjs and desktop-diff.mjs: find Playwright, read --flags, name files.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

/** Playwright from the project you run this in (npm i -D playwright), else the newest copy in the npx cache. */
export async function loadPlaywright() {
  try {
    return createRequire(path.join(process.cwd(), 'noop.js'))('playwright')
  } catch {}
  const cache = path.join(os.homedir(), '.npm', '_npx')
  const found = (fs.existsSync(cache) ? fs.readdirSync(cache) : [])
    .map((d) => path.join(cache, d, 'node_modules', 'playwright', 'package.json'))
    .filter((p) => fs.existsSync(p))
    .map((p) => ({ dir: path.dirname(p), v: JSON.parse(fs.readFileSync(p, 'utf8')).version.split('.').map(Number) }))
    .sort((a, b) => b.v[0] - a.v[0] || b.v[1] - a.v[1] || b.v[2] - a.v[2])
  if (found.length) return createRequire(import.meta.url)(found[0].dir)
  throw new Error('Playwright not found. In the project: npm i -D playwright && npx playwright install chromium')
}

/** --name value / --name=value / --flag, over defaults. */
export function args(defaults) {
  const out = { ...defaults }
  const a = process.argv.slice(2)
  for (let i = 0; i < a.length; i++) {
    const m = /^--([\w-]+)(?:=(.*))?$/.exec(a[i])
    if (!m) continue
    out[m[1]] = m[2] ?? (a[i + 1] !== undefined && !a[i + 1].startsWith('--') ? a[++i] : 'true')
  }
  return out
}

export const list = (s) => (s ? String(s).split(',').map((x) => x.trim()).filter(Boolean) : [])
export const slug = (s) => s.replace(/^[/#]+/, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'home'
// WebGL (three.js, canvases) in headless Chromium: software rendering, slow but faithful
export const GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
