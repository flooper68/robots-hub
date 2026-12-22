# The Robots Hub app

Step-by-step 3D build guides for robots, with a simulator and a real Python interpreter.
The robots were designed here. The part shapes come from the LDraw library: see
[THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

```bash
bun install      # also copies the Python runtime (Pyodide) into public/pyodide
bun run dev      # http://localhost:4322/app/
```

## What's where

| Path | What it does |
|---|---|
| `src/projects/forklift.ts` | A robot: every part with its position, the build steps, the starter program |
| `src/parts/` | Part models (`basic`, `electronics`, `Wheel`, `gears`, `props`) and `specs.ts`, where each part's connectors are |
| `src/parts/catalog.tsx` | Part registry: name, 3D model, connectors, how it lies in the parts tray |
| `src/kinematics/assemble.ts` | Finds rigid bodies and joints from which connectors line up |
| `src/kinematics/solve.ts` | Moves the bodies from the motor angles |
| `src/sim/hub.ts` | Simulated hub: motors, pairs, timers, light matrix, sound |
| `src/sim/python.ts` | Pyodide + the hub Python modules (`hub`, `motor`, `motor_pair`, `distance_sensor`, `runloop`…) |
| `agent/` | What agents use to build: the tools (`tools.ts`), the server at `/mcp` (`worker.ts`), the tool for one computer (`cli.ts`) and the guide. `bun run build:agent` puts them in `.worker/` and `dist/agent/`. In the open page, `src/webmcp.ts` offers the same tools with WebMCP |
| `src/sim/World.ts` | Ties it together for one build step: mechanism, solver, hub, pallet, sensors |
| `src/plans/` | Your own plans and mechanisms (a mechanism is a plan with a `mech` part): `plan.ts` (what a plan is), `file.ts` (reading and writing files), `store.ts` (local storage), `link.ts` and `libraries.ts` (libraries from a link or an address), `snap.ts` (where a part fits), `checks.ts`. `bun run test` runs their tests |
| `src/scene/` | three.js stage, the model view (one group per rigid body), parts tray |
| `src/screens/` | Screens: Robots (`#/build`), a robot (`#/robot/rover`), its steps (`#/build/rover`), step player (`#/play/3`), plan editor (`#/edit/<plan>`), Programs (`#/program`), editor + simulator (`#/code/P01`), Mechanisms, Parts library and checklist, Anatomy |
| `src/components/` | Sidebar, shared UI bits, model check (`#/audit`) |
| `src/library/` | The mechanisms (one file each in `mechanisms/`), the course they are in (`course.ts`), part descriptions, and `kit.json`: every element of the core and expansion sets (generated) |
| `docs/set-inventory.json` | The two sets' part lists with LDraw files and colours; `node scripts/fetch-ldraw.mjs` packs those parts and regenerates `kit.json` |
| `docs/part-spec.md` | Real dimensions and colours of the parts |

## How movement works

Nothing is animated by hand. Motion comes only from motor angles:

1. **Connectors.** Every part declares its pin holes, cross holes, pins, axles, gear teeth, wheels and sensor eyes (`src/parts/specs.ts`).
2. **Joints.** `assemble()` matches connectors that line up:
   - A pin in a round hole is a hinge.
   - An axle in a cross hole locks the two parts together.
   - An axle in a round hole turns, and it also slides unless a bush, gear or wheel on it stops it.
   - Two hinges on different lines lock.
   - Beams lying side by side can slide along each other.
   - A motor's rotor is a driven hinge.
   - Gear teeth on a gear or rack couple two joints.
3. **Rigid bodies.** Parts locked together form one body. Pins and axles fold into the parts they join. The result is a tree of joints from the hub.
4. **Solving.** Each frame `Solver.update(motorAngles)` sets the motor joints, propagates gears and racks, and stops slides where the rack runs out of teeth or a part would hit the floor; a blocked motor stalls. It moves the chassis from how far the floor wheels turned (differential drive), and rolls free wheels with it.
5. **The world.** The pallet rests on the floor until something rises into it from below. The distance sensor casts a ray from each eye.
6. **Python.** The program runs in real CPython. `await motor.run_for_degrees(...)` resolves when the simulated motor gets there, in simulation time.

Open `#/audit` (Model check) to see the bodies and joints found, pins that aren't in a hole, and parts that pass through each other.

## Adding a mechanism or a robot

[`MODELS.md`](MODELS.md) is the guide: what the sets hold, what makes a model physical, and how the words should read. In short: write `src/library/mechanisms/<id>.ts` or `src/projects/<id>.ts`, put its id in a lesson in `src/library/course.ts`, run `bun scripts/index-models.ts`, then `bun scripts/verify.ts <id>` until it finds nothing wrong, and look at it with `bun scripts/look.ts <id> out.png`.

## Scripts

They need the development server running.

- `node scripts/screens.mjs [name…]` saves a screenshot of every screen to `shots/`, using your installed Chrome.
- `node scripts/lift-test.mjs` checks the lift height against the gear angle.
- `node scripts/run-program.mjs` runs the forklift program headless and logs motor angles, chassis pose, sensor and pallet.
- `node scripts/audit.mjs` prints the model check.

## How it is built

The site at the root of this repository serves this app at `/app/`. It has its own dependencies and lockfile (React 18). The root `bun run build` builds it into `dist/app/`, and the root `bun run dev` starts it together with the site.

Asset paths use `import.meta.env.BASE_URL`, which `vite.config.ts` sets to `/app/`. `licences.ts` writes `licences.txt` into the build, with the licence of every package in the bundle.

`public/ldraw/` holds the part shapes the app uses, extracted from the LDraw library by `scripts/fetch-ldraw.mjs`. The script reads a copy of the library in `.ldraw-cache/`, which is not committed. `vendor/pyodide/` holds the language server's Python wheels, so installing needs no extra download.
