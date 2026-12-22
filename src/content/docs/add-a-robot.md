---
title: Add a robot
description: One file with parts, steps and programs. The motion follows from the connections.
---

This page is about adding a robot to the workshop's code. To put one together in the browser, [make a plan](/docs/make-a-plan/).

A robot is one TypeScript file in `app/src/projects/`. You say where the parts are, not how they move. The windmill is the shortest one to copy from: `app/src/projects/windmill.ts`.

## 1. Place the parts

Coordinates are in holes: 1 is 8 mm. For the driving robots x is forward, y is up and z is to the right.

```ts
const P: Placement[] = [];
const add = (step: number, part: string, pos: V3, opts: Partial<Placement> = {}) =>
  P.push({ step, part, pos, ...opts });

add(1, "hub", [0, 2, 0]);
add(1, "pin", [4, 0.5, 3.5]);
add(2, "beam", [4, 0.5, 4], { rot: [0, 0, Math.PI / 2], args: { n: 15, color: PLASTIC.black } });
add(3, "motorL", [4, 12.5, 2.5], { args: { port: "B" } });

phaseGears(P); // last: turns each gear so its teeth fit its partner
```

- `step` is the build step that adds the part.
- Part names are the keys of `CATALOG` in `app/src/parts/catalog.tsx`. Their connectors are in `app/src/parts/specs.ts`.
- A motor needs a `port`. So does a distance sensor.
- Scenery, such as a box, takes `prop: true` and stays out of the parts list.

## 2. Describe it

Export a `Project`. The type is in `app/src/projects/types.ts`, with a comment on each field. It needs `steps` with the instructions, `programs`, `components` for the anatomy view, and a `camera`.

The first step is the parts tray (`tray: true`) and the last is the program (`program: true`). Neither counts as a build step.

Set `engine: "dynamic"` if the robot has to push or hold loose things. Leave it out otherwise, and it runs on [exact kinematics](/docs/simulation/#exact-kinematics).

## 3. List it

Add it to `PROJECTS` in `app/src/projects/index.ts`. The app has no other list to update. If a page on this site links to it, add its id to `APP_ROUTES` in `scripts/check-links.mjs`.

## 4. Check it

Open `/app/#/audit`. It lists the bodies and joints it found, pins that aren't in a hole, parts that aren't attached, and parts that overlap. Fix what it reports before writing programs.

Then build it for real, if you can. [The simulator won't tell you everything](/docs/limits/).

## A part that isn't there yet

1. Add its LDraw number to the list in `app/scripts/fetch-ldraw.mjs` and run the script. It needs a copy of the LDraw library, and says at the top where to put it.
2. Add it to `CATALOG` with its 3D shape, and to `SPECS` with its connectors.

The [credits page](/credits/) reads the packed files when the site is built, so the new part and its author appear there without further work.
