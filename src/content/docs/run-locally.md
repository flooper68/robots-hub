---
title: Run it locally
description: Install, develop, check and build. Everything runs from the repository root.
---

You need [Bun](https://bun.sh/) and Node.js 22.23 or newer. The headless scripts also need an installed Google Chrome.

```bash
git clone https://github.com/flooper68/robots-hub.git
cd robots-hub
bun install
bun run dev
```

Open `http://localhost:4321`. The site is there, and the app is at `/app/`. The install also covers the app's own packages and copies the Python runtime into place.

| Command | What it does |
|---|---|
| `bun run dev` | Site and app together, with live reload |
| `bun run check` | Types, for both |
| `bun run build` | Builds both into `dist/` and checks the internal links |
| `bun run preview` | Serves `dist/` and the agents' server as they will be deployed |

The app's own dev server runs on port 4322. The site passes `/app/` through to it.

## Headless checks

These open the app in Chrome and need `bun run dev` running. Run them from `app/`:

```bash
node scripts/audit.mjs          # joints, loose pins and overlaps, for every model
node scripts/run-program.mjs    # runs "Pick up a pallet" and logs the robot
node scripts/lift-test.mjs      # compares the rack's height with the gear's angle
node scripts/screens.mjs        # a screenshot of every screen, into shots/
```

`lift-test.mjs` ends with "Goal missed". That is expected: its program lifts 29 mm and the lesson asks for 30. The line to read is the worst rack-vs-gear mismatch.

## Networking

After it has loaded, the app talks to nobody. Python, the physics engine and the part shapes are served with the site. The app's fonts come from Google Fonts, and it falls back to system fonts without them.
