---
title: What the simulator does not tell you
description: A model that works on screen can still fail on the table. Two examples and a list.
---

## The forklift, twice

The first forklift carriage only rested against the front of its masts. On screen it went up and down without complaint. On the real build nothing held it there.

Once it was guided, the rack started skipping teeth under load. The simulator treats a rack and gear as always meshed, so it could never show that.

Both fixes came from building the real thing. A guide is hooked round one mast, and a bush presses on the back of the rack, opposite the gear. They are steps 14 and 15 of the [build](/app/#/build/forklift).

## What is missing

- **Weight and strength.** On exact kinematics nothing is heavy. A beam doesn't bend, a pin doesn't pull out, a robot doesn't tip over.
- **Skipping gears.** Teeth always mesh, in the physics engine too. Only the clutch gear can slip.
- **Wheel slip.** The forklift and rover go exactly as far as their wheels turn. On a real floor, distances and quarter turns need adjusting.
- **Motor behaviour.** Torque and friction are approximate. Acceleration is ignored, and so is the battery.
- **Collisions while driving.** The forklift, rover and windmill don't check for them. The rover can drive through its box if the program tells it to.
- **Sensor trouble.** The distance sensor is exact to the millimetre, and sees only the box or the pallet. A real one is noisier and sees your furniture.
- **Cables.** They are drawn on the built-in robots, but they don't pull, catch or fall out.
- **The hub's Python.** Here it is full CPython with its standard library. An `import` that works on screen can fail on the hub.

## What it is good for

Ratios, directions, ranges and program logic. Does the arm go up or down, how far, does the loop end, is the port right. Get those right on screen, then expect to fix something on the table.
