---
title: Add a robot
description: One file with parts, steps and programs. The motion follows from the connections.
---

This page is about adding a robot to the workshop's code. To put one together in the browser, [make a plan](/docs/make-a-plan/).

A robot is one TypeScript file in `app/src/projects/`. You say where the parts are, not how they move. The buggy is a good one to copy from: `app/src/projects/buggy.ts`. `app/MODELS.md` has the longer version of this page: which holes are where, what the sets hold, and what makes a model hold together.

## 1. Place the parts

Coordinates are in holes: 1 is 8 mm. x is forward, y is up and z is to the right.

```ts
import { robot } from "./build";

export const nodder = robot({
  id: "nodder", name: "Nodder", time: "about 10 min", level: "Beginner",
  blurb: "What it does, in a sentence.",
  build: b => {
    b.step("The hub", "What is there when the step is done.", ["One instruction a line."]);
    b.add("hub", [0, 2, 0]).pin([4, 0.5, 3.5]);
    b.step("The motor", "…", ["…"]);
    b.add("motorL", [4, 12.5, 2.5], { args: { port: "B" } });
  },
  // camera, controls, components and programs: the type says what each is for
});
export default nodder;
```

- Everything added after `b.step` belongs to that build step.
- `b.base()` adds a drive base with two motors in five steps.
- Part names are the keys of `CATALOG` in `app/src/parts/catalog.tsx`. Their connectors are in `app/src/parts/specs.ts`.
- Motors and sensors need a `port`. Their cables, and the step that plugs them in, are made for you.
- Scenery, such as a box, takes `prop: true` and stays out of the parts list.

## 2. Describe it

`RobotDef` in `app/src/projects/build.ts` has a comment on each field. A program can have a `check`, which looks at the model when the program ends and says whether the goal was reached.

Set `engine: "dynamic"` if the robot has to push, carry or climb. Leave it out otherwise, and it runs on [exact kinematics](/docs/simulation/#exact-kinematics).

## 3. List it

Put its id in a lesson in `app/src/library/course.ts` and run `bun scripts/index-models.ts` in `app/`. If a page on this site links to it, add its id to `APP_ROUTES` in `scripts/check-links.mjs`.

## 4. Check it

```bash
bun scripts/verify.ts nodder -v
```

Run it in `app/`. It builds the robot step by step and says what couldn't be built, what would fall off, which parts the sets don't have, and which program doesn't reach its goal. `bun scripts/look.ts nodder nodder.png` makes a picture from six sides.

Then build it for real, if you can. [The simulator won't tell you everything](/docs/limits/).

## A part that isn't there yet

1. Add its LDraw number to the list in `app/scripts/fetch-ldraw.mjs` and run the script. It needs a copy of the LDraw library, and says at the top where to put it.
2. Add it to `CATALOG` with its 3D shape, and to `SPECS` with its connectors.

The [credits page](/credits/) reads the packed files when the site is built, so the new part and its author appear there without further work.
