# claude-skill

Version-controlled home for my personal Claude Code skills. This repo is the
source of truth; `~/.claude/skills/` holds symlinks back into it, so editing a
skill here immediately changes the skill Claude Code loads.

## Skills

### 3D and WebGL — `skills/3d/`

| Skill | What it does |
| --- | --- |
| [`r3f-hero-camera`](skills/3d/r3f-hero-camera/) | Cinematic camera rig for React Three Fiber: shot vocabulary, stutter-free follow cam, attract orbit, ortho/perspective switching, writer-priority ladder. |
| [`interactive-3d-object`](skills/3d/interactive-3d-object/) | AAA hover/select feedback for R3F objects: design tokens, status→color language, ObjectFX overlay (rings, glow, ripple, burst, label), hover tooltip, action previews. |
| [`guided-placement`](skills/3d/guided-placement/) | Multi-stage drag-to-place choreography for R3F: glow + lift + flowing path + holo ring + magnetic snap + success pop, with object-aware placement policies. |
| [`r3f-scene-world`](skills/3d/r3f-scene-world/) | Large hand-authored R3F worlds: one deformable authoring frame shared by geometry, placements, scatter and camera routes; merged bulk geometry; instanced-scatter triangle budget; per-frame store discipline; scripted first-person route with one camera owner; one-state weather with instanced drizzle and species-aware leaf shedding; Playwright stills + clearance sweeps. |
| [`threejs-glb-viewer`](skills/3d/threejs-glb-viewer/) | Show a Blender GLB on a web page: zero-dependency GLB report (box, triangles, draw calls, required decoders), a self-contained single-file viewer (GLTFLoader + DRACO/KTX2/Meshopt, OrbitControls, EffectComposer) that frames itself from the model's measured box, manifest gallery mode, and the colour-management + export gate that catches a bad export. |
| [`process-sim-3d`](skills/3d/process-sim-3d/) | Deck / Excel / prompt → a 3D process walkthrough or timing-accurate simulation of a machine, cell or line: one reviewed spec drives layout, panels, config, views and analysis (compare setups, sweep, sizing, fill-up + sensitivity); standalone single-file HTML or React + three.js templates that build and pass Playwright checks; parametric equipment components; STEP → GLB. |
| [`image-to-3d-blender`](skills/3d/image-to-3d-blender/) | Reference image → GLB with headless Blender: silhouette extrusion for flat/transparent images, or reference-guided procedural studies (buildings, boats, trees, figures) via a shared `studio.py` helper library, with transparent preview, .blend and manifest entry. |
| [`threejs-realism`](skills/3d/threejs-realism/) | Make a Blender scene or GLB read as photoreal in three.js (scale, bevels, PBR sets, baked light, HDRI, AgX, GTAO) and critique it in a screenshot loop. |
| [`reversible-build-reveal`](skills/3d/reversible-build-reveal/) | Build animation from one 0…1 clock that seeks, runs backwards and lands exactly on the finished model: clip-plane rise, per-instance shader wave, drawRange reveal for merged meshes, laying order, scaffolding, upgrades, sounds on forward marker crossings. |
| [`glass-over-webgl`](skills/3d/glass-over-webgl/) | Glass HTML over a live 3D canvas: tokens legible with blur off, three hostile backgrounds × noon/dusk, an anchored bubble that projects, clamps and flips, pointer pass-through, one Escape stack, a contrast check. |
| [`scene-self-test`](skills/3d/scene-self-test/) | A 3D scene isn't done until its self-test passes: a dev-only hook contract and a Playwright runner that measures ready, pinch (zoom stays 1), act, HUD, perf and stills (blank / likeness) per view into `self-test.json`, with a sourced values sheet and open questions. |

### App UI — `skills/app-ui/`

| Skill | What it does |
| --- | --- |
| [`system-status-popover`](skills/app-ui/system-status-popover/) | Honest system-status indicator for a SPA + API app: beating status dot → popover with backend health, Socket.IO state, and build provenance (git SHA → Docker build args → /health + bundle). |
| [`keyboard-first-hotkeys`](skills/app-ui/keyboard-first-hotkeys/) | Keyboard-first interaction system for kiosk / scan-gun React apps: one hotkey catalogue driving bindings + button hints + cheatsheet, a focus chain, and a focus guard that recovers focus lost to re-renders. |
| [`toast-notification-history`](skills/app-ui/toast-notification-history/) | Toasts with an audit trail: drop-in sonner wrapper that mirrors every toast into a capped localStorage history with the acting user stamped on, shown in a floating-bell slide-over with unread badge. |
| [`bilingual-copy-store`](skills/app-ui/bilingual-copy-store/) | Two-language (or N-language) UI with one shared copy dictionary, a Zustand-backed toggle that persists and stays in sync across every page of a multi-entry app, typed keys for dynamic/status text, and a safe overlay for translating strings that live in generator-owned JSON. |
| [`smart-task-guide`](skills/app-ui/smart-task-guide/) | In-app smart guide: Ctrl+K task search that navigates and spotlights each control until the user presses the final button, plus branching troubleshooting runbooks that read backend data read-only, suggest answers, stop with a reason and leave a copyable case summary; mock-backend + Playwright proof recipe. |
| [`guided-product-tour`](skills/app-ui/guided-product-tour/) | Chaptered, role-filtered product tour for a React app: a spotlight card over the real screens that navigates and opens the menus and dialogs it points at, per-terminal progress ticks, first-run auto-start, and a hands-on sandbox finale built from the app's real components. |
| [`focused-task-flow`](skills/app-ui/focused-task-flow/) | One-task operator / kiosk station screen: a derived task state, a big "Now" prompt, exactly one primary, bench-distance sizing tokens, inline why + how-to-fix error blocks keyed by API error codes, WebAudio success/error cues, and a 16-point review rubric. |
| [`calm-focused-ui`](skills/app-ui/calm-focused-ui/) | Calm, large, one-job-per-screen UI for React + Tailwind (or Vue) desk tools used by operators and technicians: semantic light/dark tokens (16 px body, 44 px controls, 3:1 control edges), one primary per surface, disclosure capped at two levels, fix-it form errors, one-action table rows, side-sheet details, honest states, and a browser check for the floors. Build only. |
| [`ui-motion-system`](skills/app-ui/ui-motion-system/) | Motion and feedback for dashboards and kiosks: one token set and CSS-only utilities, skeletons instead of blank or zeroed screens, arrival flashes for live rows, tweened counters, confirmation pops, tilt/lift touch cards, a toast countdown bar, and a reduced-motion mode that keeps outlines. |
| [`console-app-shell`](skills/app-ui/console-app-shell/) | Shell for a multi-role internal app or shared kiosk: one nav registry behind a role-filtered sidebar, per-terminal page reordering, collapsible groups, registry-fed hub pages, a hover-intent account menu, and settings split into validated line-wide server settings and per-terminal preferences. |
| [`mobile-ux-redesign`](skills/app-ui/mobile-ux-redesign/) | Review a desktop-first web app on phones and rebuild it as a phone layer, one thing per screen, desk untouched: a measured headless audit (screenshots, sideways scroll, off-screen controls, iOS-zooming inputs, covering panels) and a desk before/after pixel diff, then a bottom tab bar, history-backed sheets that Back closes, a keyboard-riding chat over a live graph (Ask \| Graph), pinch and auto-framing for a canvas graph, and a 3D scene with a bottom sheet the camera frames above. |

### Backend and data — `skills/backend/`

| Skill | What it does |
| --- | --- |
| [`socketio-realtime-hooks`](skills/backend/socketio-realtime-hooks/) | React hook suite for a Socket.IO feed: one authenticated connection, never-rebinding event listeners, auto re-joining rooms, X-Client-Id ↔ skip_sid echo suppression, presence, and poll-self-heal composition. |
| [`replayable-audit-trail`](skills/backend/replayable-audit-trail/) | Append-only audit events staged in the same transaction with name-based payloads, so a restore script can replay a wiped record onto reseeded reference data; deletions that take a reason and a snapshot, and a Deletion log read back from the trail. |
| [`request-error-logging`](skills/backend/request-error-logging/) | Database-backed access and error logging for FastAPI that can never break a request: a 500 guard, handlers that log and answer unchanged, user attribution from the bearer token, a noise gate for polling GETs, and an admin System Log page. |
| [`multi-repo-code-rag`](skills/backend/multi-repo-code-rag/) | Code knowledge base over several git repos: Postgres + pgvector index of ~60-line sections with word index and local code embeddings, cross-system contract links (which file calls which route of another system), a parallel scheduled refresh on a self-hosted runner, hybrid search, Claude answers with citations, and golden-question / search / answer-review evals. Audit an existing RAG with `rag-layer-audit`. |

### Workflow and GitHub — `skills/workflow/`

| Skill | What it does |
| --- | --- |
| [`harvest-skill`](skills/workflow/harvest-skill/) | Meta-skill: harvest a feature from whatever repo you're in into a new generic skill here — distill, genericize, author, symlink, commit. |
| [`open-issue`](skills/workflow/open-issue/) | Open an agent-ready issue labelled `groomed`, marked as AI-generated, after you approve the draft. |
| [`open-pr`](skills/workflow/open-pr/) | Open or update the current branch's PR, labelled `agent`, marked as AI-generated, with before/after screenshots when the UI changed. |
| [`review-pr`](skills/workflow/review-pr/) | Review a PR on two axes (Standards, Spec) and post one comment-only review; by hand it waits for approval, `--auto` posts. |
| [`rsync-pull`](skills/workflow/rsync-pull/) | Pull a whole directory from an SSH host into ~/Downloads with rsync, the password typed in a Terminal window. |

### Games — `skills/games/`

| Skill | What it does |
| --- | --- |
| [`village-builder-game`](skills/games/village-builder-game/) | Cozy village / settlement builder in three.js: frame first, structures fitted to slopes, bridges and gate jambs in one local frame, ground surfaces with physical reasons, sound cue families, a sourced economy sheet, and a slice plan with a gate per slice; routes camera, placement, build, HUD and checks to the 3D skills. |

### Diagrams — `skills/diagrams/`

| Skill | What it does |
| --- | --- |
| [`network-diagram`](skills/diagrams/network-diagram/) | Renders a printable engineering-blueprint network topology as one self-contained 1920x1080 HTML file. |

### Agent pipeline — `skills/agent-pipeline/` (path pinned: installs read it)

| Skill | What it does |
| --- | --- |
| [`agent-pipeline`](skills/agent-pipeline/) | Scheduled Claude Code cloud routines for any repo — audit → groom → gated implement → evaluate → `#redo` → release PR → weekly scorecard — run from one vendored generic core plus a per-repo `pipeline.yml` profile; install, sync, update-core and drift workflows, REST-only GitHub access, and cloud-only push-guard and AI-marker hooks. |


The R3F skills compose: `guided-placement` delegates camera framing to
`r3f-hero-camera` and layers onto `interactive-3d-object`'s hover/select base;
`r3f-scene-world` builds the world those three act in, and hands its GLB
authoring to `image-to-3d-blender`. `threejs-glb-viewer` closes that loop — it
displays and gates what `image-to-3d-blender` exports, before the asset is placed
in a world or made interactive. `process-sim-3d` builds process scenes from an
engineer's deck or sheet and borrows from all of them — GLBs through
`threejs-glb-viewer`, the look from `threejs-realism`, tour shots from
`r3f-hero-camera`. Each also stands alone.

`village-builder-game` sits on top of the 3D set for games: it owns structures,
ground, sound and the economy, and hands placement to `guided-placement`, the
build to `reversible-build-reveal`, the HUD to `glass-over-webgl` and the done
gate to `scene-self-test`.

### 3D skills at a pasar malam

Every 3D skill's README opens with a short render of what it does, set at a
Malaysian night market. Click through for the full GIF and details.

| | | |
|---|---|---|
| [![process-sim-3d](skills/3d/process-sim-3d/assets/process-sim-3d.gif)](skills/3d/process-sim-3d/)<br>`process-sim-3d` — robot ayam goreng van | [![threejs-glb-viewer](skills/3d/threejs-glb-viewer/assets/threejs-glb-viewer.gif)](skills/3d/threejs-glb-viewer/)<br>`threejs-glb-viewer` — kuey teow stall turntable | [![image-to-3d-blender](skills/3d/image-to-3d-blender/assets/image-to-3d-blender.gif)](skills/3d/image-to-3d-blender/)<br>`image-to-3d-blender` — biscuit stall from a picture |
| [![threejs-realism](skills/3d/threejs-realism/assets/threejs-realism.gif)](skills/3d/threejs-realism/)<br>`threejs-realism` — kopi & teh tarik van at night | [![interactive-3d-object](skills/3d/interactive-3d-object/assets/interactive-3d-object.gif)](skills/3d/interactive-3d-object/)<br>`interactive-3d-object` — select the ayam goreng van | [![guided-placement](skills/3d/guided-placement/assets/guided-placement.gif)](skills/3d/guided-placement/)<br>`guided-placement` — place a new canopy stall |
| [![r3f-hero-camera](skills/3d/r3f-hero-camera/assets/r3f-hero-camera.gif)](skills/3d/r3f-hero-camera/)<br>`r3f-hero-camera` — shots over the stall row | [![r3f-scene-world](skills/3d/r3f-scene-world/assets/r3f-scene-world.gif)](skills/3d/r3f-scene-world/)<br>`r3f-scene-world` — walk the whole street | [![reversible-build-reveal](skills/3d/reversible-build-reveal/assets/reversible-build-reveal.gif)](skills/3d/reversible-build-reveal/)<br>`reversible-build-reveal` — a canopy stall builds, then rewinds |
| [![glass-over-webgl](skills/3d/glass-over-webgl/assets/glass-over-webgl.gif)](skills/3d/glass-over-webgl/)<br>`glass-over-webgl` — glass inspector on the satay stall | [![scene-self-test](skills/3d/scene-self-test/assets/scene-self-test.gif)](skills/3d/scene-self-test/)<br>`scene-self-test` — the market passes its self-test | |

The shop-floor app skills compose the same way: `console-app-shell` hosts the
rest — the `system-status-popover` dot in its status row, the
`toast-notification-history` bell, `keyboard-first-hotkeys`, the
`guided-product-tour` action in its Guide group, and the admin pages of
`request-error-logging` and `replayable-audit-trail` in its management hub.
`calm-focused-ui` is the base look and layout every screen starts from, and
`ui-motion-system` is the motion vocabulary they share, and
`socketio-realtime-hooks` feeds their live data. `focused-task-flow` is the
station screen built on `keyboard-first-hotkeys`. Each also stands alone.

## Install

### With the skills CLI (any machine, one command)

```bash
npx skills add nicksonthc/claude-skill            # pick skills interactively
npx skills add nicksonthc/claude-skill -g         # global (~/.claude/skills)
npx skills add nicksonthc/claude-skill@r3f-hero-camera   # just one skill
```

The [skills CLI](https://skills.sh) scans the repo for `SKILL.md` files, so the
`skills/<category>/<name>/` layout here is picked up automatically.

### By symlink (my laptops — repo stays the live source of truth)

```bash
git clone git@github.com:nicksonthc/claude-skill.git
cd claude-skill
./link.sh            # every skill; again after a pull that moves one
./link.sh a b        # only these
./link.sh --check    # links into this repo that no longer resolve
```

Editing a skill in the repo then immediately changes what Claude Code loads.
Verify with `/skills`, or invoke one as `/<name>`.

## Layout

Skills are grouped by category: `skills/<category>/<name>/`. Claude Code reads
`~/.claude/skills` one level deep, so `link.sh` links each skill there flat by
name and the categories cost nothing at load time. Two exceptions sit directly
under `skills/`: `agent-pipeline` (installed repos read its path) and anything
in progress. `skills/private/` is excluded in `.git/info/exclude` and never
published.

```
skills/<category>/<name>/
├── SKILL.md            # entry point, frontmatter name + description
├── REFERENCE.md        # full spec, loaded only when needed
├── INPUT-TEMPLATE.md   # fill-in form for the skill's inputs
├── scripts/            # executables the skill runs, rather than re-deriving each time
└── examples/           # canonical reference output + provenance
```

`SKILL.md`'s `description` is the only text Claude sees when choosing a skill,
so it carries the trigger words. Keep detail in `REFERENCE.md`.

## Provenance

`network-diagram` began as a copy-paste prompt
(`skills/diagrams/network-diagram/examples/original-prompt.v1.md`) that lived only in
gitignored directories in two unrelated repos. It was converted to a skill and
corrected against its own reference render — see
[skills/diagrams/network-diagram/CHANGELOG.md](skills/diagrams/network-diagram/CHANGELOG.md) for
what was wrong.

Because it grew out of real client work, every identifier was genericised
before this repo was made public: the bundled reference render is a fictional
project on fictional hosts, and the skill now refuses to put credentials in a
drawing at all. The `v3` entry in that changelog lists exactly what changed.
