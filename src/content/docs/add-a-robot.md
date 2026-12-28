---
title: Add a robot
description: One file with parts, steps and programs. The motion follows from the connections.
---

This page is about adding a robot to the workshop's code. To put one together in the browser, [make a plan](/docs/make-a-plan/).

A robot is one TypeScript file in `app/src/projects/`. You say where the parts are, not how they move. The buggy is a good one to copy from: `app/src/projects/buggy.ts`. The video uses the level-crossing gate, `gate.ts` in the same folder. `app/MODELS.md` has the longer version of this page: which holes are where, what the sets hold, and what makes a model hold together.

## 1. Place the parts

Coordinates are in holes: 1 is 8 mm. x is forward, y is up and z is to the right.

```ts
import { robot } from "./build";

export const nodder = robot({
  id: "nodder", name: "Nodder", time: "about 10 min", level: "Beginner",
  blurb: "What it does, in a sentence.",
  build: b => {
    b.step("The hub", "Two pins in its right side will hold the tower.", ["Push two black pins into the hub's right side."]);
    b.add("hub", [0, 2, 0]).pin([4, 0.5, 3.5]).pin([4, 2.5, 3.5]);
    b.step("The tower", "A beam stands up on the pins.", ["Press a Beam 15 onto the pins."]);
    b.beam(15, [4, 0.5, 4], [0, 0, Math.PI / 2]);
    b.step("The motor", "…", ["…"]);
    b.longPin([4, 9.5, 3]).longPin([4, 13.5, 3]);
    b.add("motorL", [4, 11.5, 2.5], { args: { port: "B" } });
  },
  // still needed: camera, done, controls, components and programs
});
export default nodder;
```

- Everything added after `b.step` belongs to that build step.
- `b.base()` adds a drive base with two motors in five steps. `b.base({ wheels: false })` leaves out the wheels, for a robot that walks or hops on it, as in `rabbit.ts`.
- Part names are the keys of `CATALOG` in `app/src/parts/catalog.tsx`. Their connectors are in `app/src/parts/specs.ts`.
- Motors and sensors need a `port`. Their cables, and the step that plugs them in, are made for you.
- Scenery, such as a box, takes `prop: true` and stays out of the parts list.
- `rain` puts drops on a pane of `glass`, and names the beams that wipe them off. `wipers.ts` has an example.
- `pen` leaves a line on the floor. It names the `pen` and the part that carries it. `turtle.ts` has an example. With `paper` it draws on a sheet that lies on another part and moves with it, as in `spinner.ts`.
- `passers` lets somebody come past the robot for a distance sensor to notice: a cat, a hand that takes something. `alarm.ts` has an example. With `touch` they come to press a force sensor instead, gently or hard, as in `cat.ts`.
- `drums` counts the knocks of a stick on a drum: each one makes a sound and a ring, and the program page draws them as a strip of dots. `drummer.ts` has an example.
- `toast` makes a slice of bread brown while a part that carries it is down. `toaster.ts` has an example.
- `loose` names things that are built of parts but only sit on the rest, and `saddle` watches such a figure and remembers when it fell off. Both work with `engine: "dynamic"`. `bull.ts` has an example.
- `towers` names the things in `loose` that stand on the robot. The world remembers when each one fell and how far it leans. `quake.ts` has an example.
- `throws` remembers where a ball came down that the robot has thrown, and whether it went into the box. Somebody brings the ball back and stands the box somewhere else after a hit. It works with `engine: "dynamic"`. `thrower.ts` has an example. It works with a paper dart and a flat mat too: see `dart.ts`.
- `finger` lets somebody push a force sensor on an arm, lightly or hard, and go along with the arm as it moves. `strongarm.ts` has an example.
- `rounds` counts how often balls go round on a tray that tips, and gives the page buttons for one ball or more. It works with `engine: "dynamic"`. `seesaw.ts` has an example.
- `freight` lets somebody load parcels onto the robot, each with its own weight. It works with `engine: "dynamic"`. `sleddog.ts` has an example.
- `start` can put the robot on top of a block of scenery, with `y`, and the block's `rubs` says how slippery it is. It works with `engine: "dynamic"`. `skier.ts` has a hill of snow.
- `die` is a cube with a colour on each side that the robot throws about. The world notes which side it lands on. It works with `engine: "dynamic"`. `dice.ts` has an example.
- `hold` puts things on the table for a hand that closes one finger against a force sensor. A thing slips when the grip is too loose and gets squashed when it is too firm. `helpinghand.ts` has an example.
- `loader` lets somebody put the next loose block between two fingers when a program has opened them. It works with `engine: "dynamic"`. `stacker.ts` has an example.
- `pan` lets somebody put loose blocks on the pan of a scale, one at a time, and take them off again. It works with `engine: "dynamic"`. `scale.ts` has an example.
- `rubs` names a pin that rubs as it turns, so that something that swings on it comes to rest. All other hinges turn almost without friction.
- `coasts` names the motors that turn freely while no program drives them, so that wheels can turn a motor, through a gear too. `push` lets somebody push such a robot and let go of it. Both work with `engine: "dynamic"`. `curling.ts` has an example.
- `dial` lets somebody turn a motor by hand to the numbers of a dial, so that a program can read a code. `solid` names parts that stop each other without the physics engine, for a bolt that keeps a door shut. `safe.ts` has an example of both.
- `slide` lets somebody pull a part along two axles, for a sensor to measure how far out it is. The axles need `rail: 1`. The program page gets a slider for it. `trombone.ts` has an example.
- `mistakes`, in a program, says that its code is broken on purpose: for each mistake what goes wrong, where to look and what belongs there. The check then mends them and looks whether the program reaches its goal. `cart.ts` has an example.
- `lever` lets somebody flip a lever that stands on a motor. The program reads the motor's angle, and another part can push the lever back, as in `uselessbox.ts`. Without the physics engine the motor itself puts it back, as in `fruits.ts`.
- `reels` counts what reels with pictures round them show when all of them have stopped. `stuck` ties scenery, such as a strip of paper, to the part it is stuck to. `fruits.ts` has an example of both.
- `upright` names parts that have to point exactly where you put them. Fitting the teeth of gears into each other turns their axles by a few degrees; with this the other gears turn instead. `deskclock.ts` has an example.
- `trail` names motors that the world remembers all positions of while a program is at work, so that a check can look back at each move. `dancer.ts` has an example.
- `cards` lets somebody hold coloured cards in front of a colour sensor: which cards there are, and when a visitor comes with one. `barrier.ts` has an example. With `stuck`, the card goes along with a robot that drives about, as in `puppy.ts`. A card can have a picture of a rock, a sheet of paper or scissors on the side that faces you, as in `rps.ts`. With a finger in place of the card, it presses a force sensor, as in `toaster.ts`.
- `tiles` lays coloured tiles on the floor in rows, for a colour sensor that looks down. Visitors can change the colour at each place. `treasure.ts` has an example. They can also be bricks that lie on a turning part, as in `recordplayer.ts`.
- `notes` names the notes the hub plays. The program page draws every beep in a strip, a row for each note. `recordplayer.ts` has an example. With one of the `drums` for each note as well, the same strip shows the strikes: see `xylophone.ts`.
- `riders` are passengers who get on and off a vehicle at its stops, through a door that a motor opens. Visitors choose who goes where. `bus.ts` has an example.

## 2. Describe it

`RobotDef` in `app/src/projects/build.ts` has a comment on each field. All of them are needed, except those with a question mark. A program can have a `check`, which looks at the model when the program ends and says whether the goal was reached.

Set `engine: "dynamic"` if the robot has to push things, walk, or move something loose. Leave it out otherwise, and it runs on [exact kinematics](/docs/simulation/#exact-kinematics).

## 3. List it

Put its id in a lesson in `app/src/library/course.ts` and run `bun scripts/index-models.ts` in `app/`.

## 4. Check it

```bash
bun scripts/verify.ts nodder -v
```

Run it in `app/`. It builds the robot step by step and says what couldn't be built, what would fall off, which parts the sets don't have, and which program doesn't reach its goal. `bun scripts/look.ts nodder nodder.png` makes a picture from six sides.

Then build it for real, if you can. [The simulator won't tell you everything](/docs/limits/).

## 5. Film it

Every robot has a short clip without sound, which shows it working and then its build in fast motion. It is on the robot's own page and in [the list of robots](/docs/robots/). Add a line for it in `app/src/film/clips.tsx`, then film it from the main folder:

```bash
node scripts/videos/record.mjs robot-nodder
```

It needs Chrome and ffmpeg. `scripts/videos/README.md` has the details.

## A part that isn't there yet

1. Add its LDraw number to the list in `app/scripts/fetch-ldraw.mjs` and run the script. It needs a copy of the LDraw library, and says at the top where to put it.
2. Run `bun scripts/bake-shapes.ts` with the part's number. It makes the file that the app loads.
3. Add it to `CATALOG` with its 3D shape, and to `SPECS` with its connectors.

The [credits page](/credits/) reads the packed files when the site is built, so the new part and its author appear there without further work.
