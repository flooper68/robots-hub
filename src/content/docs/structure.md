---
title: Project structure
description: Two builds in one repository, and what is in each folder.
---

The repository holds two things that are built together:

- **The site**, at the root: Astro, static pages. Landing, docs and credits.
- **The app**, in `app/`: Vite and React 18, with its own `package.json` and lockfile. Built with the base path `/app/` into the site's output.

Both end up in `dist/`, with [the agent tool](/docs/make-a-library/) in `dist/agent/`. Everything there is served as static files. The only server code is a small Worker. It answers [agents](/docs/make-a-library/#in-a-chat-app) at `/mcp`, serves the libraries they make at `/l/`, and sends videos in the parts a browser asks for. The Worker is built into `.worker/`, and `wrangler.jsonc` sets it up.

## The site

| Path | What it does |
|---|---|
| `src/pages/` | Landing page, credits, docs route |
| `src/content/docs/` | These pages, in Markdown |
| `src/config/docs.ts` | Their order in the menu |
| `src/lib/credits.ts` | Reads part authors and licences from the packed files at build time |
| `src/scripts/` | The landing page's 3D forklift, build steps and videos |
| `scripts/landing/` | Exports that forklift and its recorded run from the app, and records the videos |
| `scripts/videos/` | Films the tutorial videos from the app. Their scripts are in `app/src/film/` |
| `scripts/check-links.mjs` | Fails the build on a broken internal link |

## The app

| Path | What it does |
|---|---|
| `app/src/projects/` | The robots: parts, steps and programs |
| `app/src/library/` | The mechanisms, one file each in `mechanisms/`, the course that puts everything in order (`course.ts`), and the parts list of both sets |
| `app/src/verify/` | Checks whether a model can be built, holds together and does what it says |
| `app/scripts/` | `verify.ts` runs that check, `look.ts` makes pictures, `index-models.ts` writes the lists of models |
| `app/src/parts/` | Part shapes, and `specs.ts` with their connectors |
| `app/src/kinematics/` | `assemble.ts` finds bodies and joints, `solve.ts` moves them, `collide.ts` finds overlaps |
| `app/src/sim/` | The simulated hub, the Python modules, the physics engine |
| `app/src/hub/` | SPIKE Prime 3 BLE and USB serial protocol (COBS, CRC-32, binary messages, one-button deploy) |
| `app/src/gamepad/` | PS5 DualSense Web Gamepad reader, 10-byte tunnel relay and RC starter programs |
| `app/src/plans/` | Your own plans and mechanisms: the file format, storage, snapping and checks, with their tests |
| `app/agent/` | What agents use: `tools.ts` has the tools, `rpc.ts` the protocol, `worker.ts` and `hosted.ts` the server at `/mcp`, `cli.ts` and `local.ts` the tool for one computer, and `guide.md` the guide for all of them |
| `app/src/webmcp.ts` | Offers the same tools to an agent in the browser |
| `app/src/scene/` | The three.js stage, its floor and the model view |
| `app/src/screens/` | The screens |
| `app/src/components/` | Pieces that several screens use |
| `app/src/film/` | The scripts of the tutorial videos, and the stage they are filmed on |
| `app/src/editor/` | The code editor and its Python language server |
| `app/public/ldraw/` | Packed part shapes, from the LDraw library |
| `app/loader.ts` | What shows while the app loads. It is written into the page, so it appears before any script arrives |
| `app/licences.ts` | Writes the licences of the bundled packages into the build |
| `app/vendor/pyodide/` | Two Python wheels for the language server, so installing needs no extra download |
| `app/docs/` | Part dimensions and the set inventory |

## Screens

The app uses hash routes, so any screen can be linked:

| Address | Screen |
|---|---|
| `/app/#/course` | The course |
| `/app/#/course/ratio` | One lesson |
| `/app/#/build` | All robots |
| `/app/#/robot/rover` | One robot |
| `/app/#/build/rover` | Its build steps |
| `/app/#/program` | The programs of the last robot opened |
| `/app/#/anatomy` | How it works, part by part |
| `/app/#/parts/checklist` | Its parts list |
| `/app/#/edit/<plan>` | The editor for plans and mechanisms |
| `/app/#/play/3` | The step player, for the last robot opened |
| `/app/#/code/R01` | A program |
| `/app/#/mechanisms/fourbar` | A mechanism |
| `/app/#/parts` | All parts |
| `/app/#/libraries` | The libraries you opened |
| `/app/#/library/<id>` | One of them |
| `/app/#/open/<address, packed library or l.id>` | Asks whether to open a library |
| `/app/#/controller` | PS5 DualSense controller visual, hub connection, relay and RC starter presets |
| `/app/#/code/rc-<id>` | An RC starter program opened against its matching robot |
| `/app/#/audit` | The model check |
