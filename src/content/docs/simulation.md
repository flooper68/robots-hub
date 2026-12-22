---
title: How the simulation works
description: How the app gets from holes and pins to a robot that moves.
---

No motion is animated by hand. The app looks at which holes the pins and axles go through, works out what can turn or slide, and lets the motors drive the rest.

## Connectors

Every part declares where it can connect: round holes, cross holes, pins, axles, gear teeth, racks, wheels, pulleys, and the point a sensor looks from. Positions are on the hole grid, where 1 is 8 mm.

## Joints

When two connectors line up, they make a joint:

| Connection | Result |
|---|---|
| Axle in a cross hole | Locked together |
| Pin in a round hole | A hinge |
| Axle in a round hole | Turns and slides. A bush, gear or wheel beside the hole stops the sliding |
| Two hinges on different lines | Locked |
| Two beams side by side, not held otherwise | They slide along each other |
| Motor rotor | A driven hinge, the only input |
| Gear on a gear or a rack | One drives the other |
| Wheel on the floor | Rolls |

Parts locked together become one rigid body. The [model check](/app/#/audit) shows the bodies and joints found for every model. It also lists pins that aren't in a hole and parts that overlap.

## Exact kinematics

The forklift, the rover, the windmill and 32 of the 37 mechanisms move this way. It answers one question: given the motor angles, where is everything?

- Gears, belts and racks follow their ratio exactly.
- Linkages are closed loops. The free joints are solved numerically each frame, so that every pin stays in its hole.
- Driven wheels move the robot by how far they turn. They never slip.
- A slide stops where its rack runs out of teeth, or where a part would go through the floor. The motor then stalls.
- On a mechanism's own page, a move that would push one part through another is refused, like a jam. The robots don't have this check while they drive.

The forklift's pallet is a special case. When the forks rise into it from below, it rides with them, and it stays where it is put down. It can't tip or slide off.

There is no weight, no friction and no force in any of this.

## Rigid-body physics

Some things only work because of gravity and contact. The grabber, the catapult, the ratchet, the cam, the slipping clutch and the ball sorter run on [Rapier](https://rapier.rs/), a physics engine.

- The hinges and slides come from the same connections.
- Every part is solid, made of simple boxes, cylinders and balls. Parts collide with each other and the floor.
- Motors pull towards their target with a limited torque, so a jam holds them.
- Gears and belts are still pushed to their ratio, not driven tooth by tooth. The clutch gear slips above a set torque.
- The engine takes 600 steps per simulated second.

## The hub

The simulated hub keeps the angle of each motor and a clock. Each frame it moves the motors, gives the angles to the mechanism, and reads back how far they got. When a motor is blocked for about a third of a second, a move such as `run_for_degrees` gives up and the program continues.

The distance sensor sends a ray from each eye to the box or pallet in the scene and reports the nearer hit.

## The parts on screen

Shapes come from the LDraw library and are only for looking at and for measuring sizes. Movement uses the connectors. A shape that looks slightly off does not change how the robot moves. Whose shapes they are is on the [credits page](/credits/).
