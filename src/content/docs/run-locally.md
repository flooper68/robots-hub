---
title: Run it locally
description: Install, develop, check and build, from the repository root.
---

You don't need this to build or program robots: the workshop runs in the browser. This page is for changing its code. The commands go in a terminal, the window where you type commands to the computer.

You need [Git](https://git-scm.com/), [Bun](https://bun.sh/) and Node.js 22.23.4 or newer. The scripts that run Chrome without a window also need Google Chrome installed.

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
| `bun run check` | Types for both, and the app's tests |
| `bun run build` | Builds both into `dist/` and checks the internal links |
| `bun run preview` | Serves `dist/` and the agents' server as they will be deployed. Run `bun run build` first |

The app's own dev server runs on port 4322. The site passes `/app/` through to it.

## Headless checks

These open the app in Chrome and need `bun run dev` running. Run them from `app/`:

```bash
node scripts/audit.mjs          # joints, loose pins and overlaps, for every model
node scripts/run-program.mjs    # runs "Pick up a pallet" and logs the robot
node scripts/lift-test.mjs      # compares the rack's height with the gear's angle
node scripts/screens.mjs        # screenshots of 12 screens, into shots/
```

`lift-test.mjs` ends with "Goal missed". That is expected: its program lifts 29 mm and its goal is 30. The line to read is the worst rack-vs-gear mismatch.

## Videos

The tutorial videos are filmed from the app by a script. `scripts/videos/README.md` says how to change one or make another.

## Networking

The app has no accounts and no analytics, and what you make stays in your browser. Python, the physics engine, the part shapes and the videos come from the same site. A library you open is fetched from its own address. The app's fonts come from Google Fonts, so Google sees that request. Without them it uses system fonts.
