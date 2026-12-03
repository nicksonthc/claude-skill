# claude-skill

**Practical skills for 3D worlds, focused interfaces, and agent workflows.**

A personal library of reusable Claude Code instructions, reference implementations,
scripts, and checks. Built from real work, kept in git, and designed to compose.

[![Watch the claude-skill showcase: 3D worlds, reversible builds, focused interfaces, and human-reviewed agent workflows](docs/assets/showcase.gif)](docs/assets/showcase.mp4)

**[Watch the showcase ↗](docs/assets/showcase.mp4)** · 32 seconds · sound on or off

[Static cover](docs/assets/showcase-poster.png) · [Full demo gallery](docs/gallery.md) · [Animation source](docs/showcase/)

**34 skills · 7 collections**

[Get started](#get-started) · [Find a skill](#find-a-skill) · [Combine skills](#combine-skills) · [Maintain the library](#maintain-the-library)

## Get started

Choose skills interactively with the [skills CLI](https://github.com/vercel-labs/skills):

```bash
npx skills add nicksonthc/claude-skill
```

Or install one skill for Claude Code, globally:

```bash
npx skills add nicksonthc/claude-skill --skill reversible-build-reveal -a claude-code -g
```

Invoke it directly, or describe a task that matches its purpose:

```text
/reversible-build-reveal
Make this stall assemble from one build clock, then rewind to the empty lot.
```

Each skill's `SKILL.md` explains its inputs, workflow, and verification steps.
Check that skill's prerequisites before running its scripts.

## Find a skill

| I want to… | Start here |
| --- | --- |
| Build an interactive 3D scene | [3D & WebGL](#3d--webgl) |
| Make an operator screen easier to use | [App UI](#app-ui) |
| Add live data, logs, or code search | [Backend & data](#backend--data) |
| Prepare issues, PRs, and reviews | [Workflow & GitHub](#workflow--github) |
| Build a cozy settlement game | [Games](#games) |
| Draw an engineering network topology | [Diagrams](#diagrams) |
| Run a scheduled, human-reviewed development loop | [Agent pipeline](#agent-pipeline) |

### 3D & WebGL

Camera, interaction, modeling, simulation, and verification. The demos share a
Malaysian night-market setting — [explore all eleven renders](docs/gallery.md).

| Skill | What you get |
| --- | --- |
| [r3f-hero-camera](skills/3d/r3f-hero-camera/) | Cinematic shots, follow cameras, attract orbits, and one camera owner. |
| [interactive-3d-object](skills/3d/interactive-3d-object/) | Hover and selection feedback, status colors, tooltips, and action previews. |
| [guided-placement](skills/3d/guided-placement/) | Lift, guide path, magnetic snap, and a success pop for drag-to-place interactions. |
| [r3f-scene-world](skills/3d/r3f-scene-world/) | Large authored worlds with shared coordinates, instanced scatter, routes, and weather. |
| [threejs-glb-viewer](skills/3d/threejs-glb-viewer/) | A measured GLB report and self-framing viewer with decoder and color-management checks. |
| [process-sim-3d](skills/3d/process-sim-3d/) | Engineer's deck, sheet, or prompt → a 3D walkthrough or timing-accurate process simulation. |
| [image-to-3d-blender](skills/3d/image-to-3d-blender/) | Reference image → editable Blender asset, GLB, preview, and manifest entry. |
| [threejs-realism](skills/3d/threejs-realism/) | Scale, materials, lighting, and post-processing, improved through screenshot critiques. |
| [reversible-build-reveal](skills/3d/reversible-build-reveal/) | A seekable build sequence that runs forward and backward from one clock. |
| [glass-over-webgl](skills/3d/glass-over-webgl/) | Readable glass HUDs and anchored inspectors over moving 3D scenery. |
| [scene-self-test](skills/3d/scene-self-test/) | Playwright checks for readiness, camera, actions, HUD, performance, and stills. |

### App UI

Focused work surfaces for operators and technicians, from the app shell to the
small details that make a busy screen understandable.

| Skill | What you get |
| --- | --- |
| [calm-focused-ui](skills/app-ui/calm-focused-ui/) | One-job screens, readable controls, clear errors, and honest loading and empty states. |
| [focused-task-flow](skills/app-ui/focused-task-flow/) | A station screen with a clear “Now” prompt, one primary action, and actionable errors. |
| [console-app-shell](skills/app-ui/console-app-shell/) | Role-filtered navigation, hub pages, account menus, and scoped settings. |
| [mobile-ux-redesign](skills/app-ui/mobile-ux-redesign/) | A measured phone audit and mobile redesign, with desktop before/after checks. |
| [keyboard-first-hotkeys](skills/app-ui/keyboard-first-hotkeys/) | One hotkey catalog, a focus chain, scan-gun support, and focus recovery. |
| [smart-task-guide](skills/app-ui/smart-task-guide/) | Searchable tasks, control spotlights, and evidence-based troubleshooting runbooks. |
| [guided-product-tour](skills/app-ui/guided-product-tour/) | Chaptered, role-aware tours through real screens, ending in a hands-on sandbox. |
| [ui-motion-system](skills/app-ui/ui-motion-system/) | Shared motion tokens, skeletons, live-row feedback, and reduced-motion support. |
| [system-status-popover](skills/app-ui/system-status-popover/) | Backend health, realtime connection state, and frontend/backend build provenance. |
| [toast-notification-history](skills/app-ui/toast-notification-history/) | Toasts mirrored into a capped, attributed notification history. |
| [bilingual-copy-store](skills/app-ui/bilingual-copy-store/) | Typed UI copy and a persistent language toggle shared across app entries. |

### Backend & data

| Skill | What you get |
| --- | --- |
| [socketio-realtime-hooks](skills/backend/socketio-realtime-hooks/) | A shared authenticated connection, stable listeners, room rejoin, and echo suppression. |
| [replayable-audit-trail](skills/backend/replayable-audit-trail/) | Transactional audit events, deletion snapshots, and replay onto reseeded reference data. |
| [request-error-logging](skills/backend/request-error-logging/) | Attributed FastAPI access/error logs, polling noise controls, and an admin viewer. |
| [multi-repo-code-rag](skills/backend/multi-repo-code-rag/) | A Postgres/pgvector code index, cross-repo contract links, hybrid search, and citation/evaluation workflows. |

### Workflow & GitHub

| Skill | What you get |
| --- | --- |
| [harvest-skill](skills/workflow/harvest-skill/) | Turn a working feature into a generic, reusable skill with references and scripts. |
| [open-issue](skills/workflow/open-issue/) | An agent-ready issue, drafted for approval and marked as AI-generated. |
| [open-pr](skills/workflow/open-pr/) | A labeled PR with a clear description and before/after screenshots for UI changes. |
| [review-pr](skills/workflow/review-pr/) | Standards and spec reviews, combined into one comment-only review. |
| [rsync-pull](skills/workflow/rsync-pull/) | Pull a directory from an SSH host with the password entered in a Terminal window. |

### Games

| Skill | What you get |
| --- | --- |
| [village-builder-game](skills/games/village-builder-game/) | A cozy three.js settlement builder with terrain-aware structures, economy, sound, and gated slices. |

### Diagrams

| Skill | What you get |
| --- | --- |
| [network-diagram](skills/diagrams/network-diagram/) | A printable, self-contained 1920×1080 HTML engineering network blueprint. |

### Agent pipeline

| Skill | What you get |
| --- | --- |
| [agent-pipeline](skills/agent-pipeline/) | Scheduled audit → groom → gated build → evaluate → revise → release → scorecard, from a generic core and per-repo profile. |

Humans approve the work and the merge. [See the workflow and its gates](skills/agent-pipeline/).

## Combine skills

Each skill stands alone. These combinations cover a larger job:

| Build | Put these together |
| --- | --- |
| An interactive world | `r3f-scene-world` + `r3f-hero-camera` + `interactive-3d-object` + `guided-placement` |
| A model-to-browser workflow | `image-to-3d-blender` → `threejs-glb-viewer` → `threejs-realism` |
| A village builder | `village-builder-game` + `guided-placement` + `reversible-build-reveal` + `glass-over-webgl` + `scene-self-test` |
| An operator console | `calm-focused-ui` + `console-app-shell` + `focused-task-flow` + `keyboard-first-hotkeys` |
| A live, inspectable app | `socketio-realtime-hooks` + `system-status-popover` + `toast-notification-history` + `request-error-logging` |

## Maintain the library

For a live, editable installation, clone the repo and link skills into Claude
Code's personal skills directory:

```bash
git clone git@github.com:nicksonthc/claude-skill.git
cd claude-skill
./link.sh                          # link every skill
./link.sh r3f-hero-camera           # or only named skills
./link.sh --check                  # report broken links into this clone
```

The repo stays the source of truth. Editing a linked skill changes the file
Claude Code reads. Run `./link.sh` again after a pull that moves a skill.
See the [Claude Code skill documentation](https://code.claude.com/docs/en/skills)
for loading and invocation behavior.

Skills live in `skills/<category>/<name>/`. `agent-pipeline` keeps its pinned
path at `skills/agent-pipeline/` because installed repositories read it there.
A skill can include:

```text
skills/<category>/<name>/
├── SKILL.md          # entry point: triggers, workflow, and checks
├── REFERENCE.md      # detailed patterns, loaded when needed
├── scripts/          # reusable executables
├── templates/        # starting configurations and implementations
└── examples/         # reference output and provenance
```

Keep trigger phrases in the `SKILL.md` description and longer implementation
detail in reference files. The [showcase source](docs/showcase/) includes its
editable timeline, local fonts, original audio generator, and rendering commands.

## Provenance

This library grew from practical projects. Client and project identifiers were
genericized before publication; demo projects and hosts are fictional.

`network-diagram` began as a copy-paste prompt, then became a skill checked against
its reference render. Its [changelog](skills/diagrams/network-diagram/CHANGELOG.md)
records the corrections and credential-handling rules.

The showcase uses the bundled illustrative demos. It presents the skills'
intended behaviors, rather than production benchmarks or autonomous-work claims.
