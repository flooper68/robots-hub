---
title: What the simulator does not tell you
description: A model that works on screen can still fail on the table. Two examples and a list.
---

## The forklift, twice

A forklift's forks sit on a carriage that slides up and down two upright beams, the masts. The first carriage only rested against the front of them. On screen it went up and down without complaint. On the real build nothing held it there.

Once it was guided, the rack, the toothed bar that the motor's gear lifts, started skipping teeth under load. The simulator treats a rack and gear as always meshed, so it could never show that.

Both fixes came from building the real thing. A guide is hooked round each mast, and a bush, a small ring on an axle, presses on the back of the rack, opposite the gear. They are steps 14 and 15 of the [build](/app/#/build/forklift).

## What is missing

The app moves models in two ways. Most follow [exact kinematics](/docs/simulation/#exact-kinematics): it works out where everything goes, and leaves out weight and force. The others run with gravity and contact.

- **Weight and strength.** On exact kinematics nothing is heavy, and nothing tips over. With gravity and contact things do, but a beam still doesn't bend and a pin still doesn't pull out.
- **Skipping gears.** Teeth always mesh, in the physics engine too. Only the belt in the slipping clutch can slip.
- **Wheel slip.** On exact kinematics a robot goes exactly as far as its wheels turn. On a real floor, distances and quarter turns need adjusting.
- **Motor behaviour.** Torque and friction are approximate, and the battery is always full.
- **Friction in pins and axles.** Tyres, plastic and the floor have an estimated grip, but a hinge has almost none. Anything that hangs freely swings longer than the real one, except the scale, whose pivot rubs. A real balance or arm can stop a little off. A cart that rolls freely is slowed only by its motor, not by friction in its axles.
- **Collisions while driving.** Robots on exact kinematics don't check for them. The rover can drive through its box if the program tells it to.
- **Sensor trouble.** The sensors have no noise and no drift, and they only see what is in the scene. The distance sensor looks straight ahead along two thin lines; a real one hears echoes from a wider cone, and sees your furniture. The colour sensor reads the colour at one point, and a real one is also affected by the light in the room.
- **Cables.** They are drawn on the built-in robots, but they don't pull, catch or fall out.
- **The hub's Python.** Here it is full CPython with its standard library. An `import` that works on screen can fail on the hub.

## What it is good for

Ratios, directions, ranges and program logic: whether the arm goes up or down and how far, whether the loop ends, whether the port is right. Get those right on screen, then expect to fix something on the table.
