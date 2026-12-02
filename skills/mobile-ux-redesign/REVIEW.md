# Mobile UX review and verification

Work from the running app, never the code alone: every finding is a screenshot plus a number, and the same harness
runs before the redesign and after it. `<skill>` below is this skill's folder
(`~/.claude/skills/mobile-ux-redesign`).

**Done when** every route and every overlay state has a screenshot on three phones, every check in §2 has a verdict
(pass / partial / fail) with its evidence, and the findings are ranked: **blocker** (a task can't be finished: a
control past the edge, a panel that can't be closed), **major** (the main content hidden or cramped, the keyboard over
the text box), **minor** (polish).

## 1. Capture and measure

1. Run the app the way the project runs it. List every route, and the requests a page fires on load that must not
   reach the server (writes, paid AI calls).
2. Audit the routes on three phones (iPhone SE 375 × 548 visible, iPhone 15 Pro 393 × 659, Pixel 7 412 × 839):

   ```bash
   node <skill>/scripts/phone-audit.mjs --base http://127.0.0.1:5173 --routes "/,/#/scene,/#/settings" \
     --wait 6000 --block "**/api/ask**,**/api/**/feedback" --out <scratch>/audit-before
   ```

   It writes a screenshot per route and phone and `report.md`: sideways scroll, controls past the edge, inputs under
   16 px, targets under 24 / 44 px, floating layers covering ≥ 20 % of the screen, floating layers overlapping each
   other. It exits 1 on sideways scroll, an off-screen control or a small input. A 3D scene or a force layout needs
   `--wait` of 6 s or more in headless Chromium (software WebGL).
3. Capture the states behind clicks with the same measurement: every overlay open (empty, typing, working, answered,
   a source, its options), a selection in a 3D scene, a zone focus, a long list, a form error, and the keyboard up:

   ```js
   const skill = `${process.env.HOME}/.claude/skills/mobile-ux-redesign/scripts`
   const { loadPlaywright, GL_ARGS } = await import(`${skill}/_lib.mjs`)
   const { measure } = await import(`${skill}/phone-audit.mjs`)
   const { chromium, devices } = await loadPlaywright()
   const browser = await chromium.launch({ args: GL_ARGS })
   const ctx = await browser.newContext({ ...devices['iPhone 15 Pro'] })
   await ctx.route('**/api/ask**', (r) => r.abort()) // see Techniques for holding it instead
   const page = await ctx.newPage()
   await page.goto('http://127.0.0.1:5173/#/')
   await page.getByRole('button', { name: 'Ask' }).click()
   await page.waitForTimeout(3000)
   await page.screenshot({ path: 'shots/ask-open.png' })
   console.log(JSON.stringify(await measure(page)))
   ```

4. Open every screenshot. The numbers find the broken; only the shots show what the screen is *for*.

## 2. Checks, as a phone user

| # | Check | Pass when | How |
|---|---|---|---|
| 1 | **Sideways scroll** | 0 px on all three phones, in every state | audit `Sideways scroll` |
| 2 | **Reachable controls** | No control past the left or right edge, overlays open included (close and send above all) | audit + state captures |
| 3 | **One thing** | At rest, the screen's main content is visible and no floating layer covers more than a quarter of it | audit `Covering`, shot |
| 4 | **Floating overlap** | No floating layer over another (a round button over a toolbar, a summary over a panel) | audit `Overlaps` |
| 5 | **Thumb zone** | Navigation, the primary action and the text box sit in the bottom third | shot |
| 6 | **Inputs** | Every input ≥ 16 px | audit `Inputs < 16 px` |
| 7 | **Targets** | Nothing tappable under 24 px; what is used often ≥ 44 px | audit `Targets` |
| 8 | **Keyboard** | With the keyboard up the text box sits on it, and what typing affects stays in view | keyboard simulation (Techniques) |
| 9 | **Back** | Back closes the top layer, then the overlay; never leaves the page under an open overlay; a reload leaves no dead entries | `page.goBack()` and count the overlays |
| 10 | **Touch** | Canvases pan and pinch; nothing needs hover (a hover tooltip has a tap equivalent) | pinch simulation |
| 11 | **Focus** | No keyboard rises unasked: not on open, not after an answer | shot after open and after an answer |
| 12 | **Dark** | Sheets and overlays stand apart from the page | dark-mode shots |
| 13 | **Desk untouched** | The desktop changed only where intended | `desktop-diff.mjs` (§3) |

Write each finding as the user meets it: "On an iPhone 15 Pro the chat panel is 440 px wide, so its close and send
buttons are off the screen and the chat can't be closed" + its shot + its severity.

## 3. Verify after the build

1. Re-run the audit with the same routes and `--out <scratch>/audit-after`: exit 0 on all three phones.
2. Re-capture every state from §1.3 and pair each finding's before and after shots.
3. Walk what a screenshot can't show: open and close each overlay with its button and with Back, reload with an
   overlay open, type with the keyboard simulated, pinch the canvases, tap through the sheet's states.
4. Prove the desk is untouched: run the base commit beside the change and diff them at desktop size.

   ```bash
   git worktree add --detach <scratch>/base-wt <base>            # the code before the change
   ln -s "$PWD/node_modules" <scratch>/base-wt/node_modules        # and each workspace's node_modules
   (cd <scratch>/base-wt/<web dir> && npx vite --port 5174 --strictPort &)  # same API proxy as the main server
   node <skill>/scripts/desktop-diff.mjs --before http://127.0.0.1:5174 --after http://127.0.0.1:5173 \
     --routes "/,/#/scene" --wait 6000 --out <scratch>/desk-diff
   # then stop that server and: git worktree remove --force <scratch>/base-wt
   ```

   Open every `*-diff.png`: changed pixels are red over the faded after shot. Honest diffs are clocks, live counts,
   animation and anything laid out at random (a force graph). Anything else is a desk regression.

## Techniques

- **Hold a request to see the working state, then answer it**, so the review never asks for real (the dev API may
  hold real data, and others see what you write):

  ```js
  let release
  await page.route('**/api/ask**', async (route) => {
    await new Promise((r) => (release = r)) // held: the working state stays on screen
    await route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: lines.map((l) => JSON.stringify(l)).join('\n') + '\n' })
  })
  // … screenshots of the working state … then: release()
  ```

- **Real content, read only**: reopen existing records (a past conversation, a saved view) with the app's own GETs.
- **Drive the app's own stores** to stage a state the server would stream. Vite serves an edited module as
  `/src/x.ts?t=…`; importing `/src/x.ts` yourself gets a second, disconnected instance:

  ```js
  await page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/src/activity.ts'))
    const { activity } = await import(url)
    activity.set({ step: 'Reading battery.py' })
  })
  ```

- **The keyboard**: headless Chromium has none. Do what iOS does, shrinking only the visual viewport, then assert the
  text box sits above it:

  ```js
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => innerHeight - 320 })
    Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, get: () => 0 })
    visualViewport.dispatchEvent(new Event('resize'))
  })
  ```

- **A pinch**: two touch points through CDP, which the page receives as pointer events:

  ```js
  const cdp = await ctx.newCDPSession(page)
  const at = (d) => [{ x: 196 - d, y: 400, id: 1 }, { x: 196 + d, y: 400, id: 2 }]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(30) })
  for (let d = 34; d <= 110; d += 4) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(d) })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  ```

  Then check the view zoomed and that the pinch did not open anything (its end is not a tap).
- **Read layout state you can't see**: a temporary `window.__debug = { view, nodes }` hook in the component, read
  with `page.evaluate`, removed before the change is done. This is how a "graph frozen tiny" bug showed its cause (a
  fit taken while the first ticks had flung nodes 6 000 units out).
- **Before shots of the base code** come from the worktree server in §3.4, at the same device and wait.
