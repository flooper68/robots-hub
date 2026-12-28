---
title: Make your own plan
description: Put parts together in the browser, write the steps, and keep the plan in a file.
---

A plan is a robot of your own: parts, build steps and a program. It opens in the same screens as the 10 built-in robots.

![The plan editor: parts on the left, a windmill on the table with blue rings on the free holes, build steps on the right](../../assets/plan-editor.png)

## Start

The quickest way to learn the editor is to change something that works: copy the windmill and give it longer sails, or another colour.

Open [Robots](/app/#/build) and press **New plan**. Start from an empty table, from the hub, or from a copy of a built-in robot. **Copy to your plans** on a robot's page does the same. The original stays as it is. What a copy leaves out is [at the end of this page](#what-it-cant-do).

## Add parts

1. Click a part on the left. It is now in your hand.
2. Blue rings show where it fits. Point at one and the part snaps to it.
3. Click to put it there. Pins and bushes stay in your hand, so you can place several. **Esc** puts them away.

A beam needs a pin to hang on, and a gear needs an axle, so those go in first. For example, to put a gear on a motor: the motor, then an axle in its cross hole, then the gear on the axle. Anything can also be laid on the table.

| Key | With a part in your hand | With a part selected |
|---|---|---|
| R | Turn it 90° | Turn it 90° |
| F | Flip it, or use the other side of the hole | |
| H | Hold it by its next hole | |
| [ and ] | Slide it half a hole | |
| Arrows | Go to the next place it fits | Slide it half a hole |
| Shift + ↑ ↓ | | Move it up or down |
| Enter | Put it there | |
| M, D | | Move it, copy it |
| Delete | | Remove it |
| Esc | Put it away | Deselect it |

⌘Z undoes and ⇧⌘Z redoes. On Windows and Linux it is Ctrl.

Click a part on the table to change its size, colour, port, step or exact position.

## Write the steps

New parts go into the step selected on the right. Parts of later steps are drawn faintly. Give each step a title and instructions, one per line. If you leave them out, the step lists its parts instead.

**Build it** opens the plan in the step player.

## Write the program

**Exit** takes you from the editor to the plan's own page. Choose **Program** in the sidebar there. A new plan with a motor starts with a program that turns the motor once. [Write and run a program](/docs/programs/) explains the rest.

## What gets checked

The button at the top right of the model says whether the plan holds together. It reports:

- pins that aren't in a hole, and round pins in cross holes
- parts that aren't joined to the rest, or are in the same place as another part
- motors and sensors without a port, or sharing one
- more parts than the core set and the expansion set have together

A plan with problems can still be saved, built and exported.

## Where plans are kept

Plans are saved in this browser as you work, in its local storage. Nothing is sent anywhere. Clearing the browser's data deletes them, and another browser or computer won't have them.

**Export** saves a plan with its program as a `.robot-plan.json` file. **Export all** puts every plan in one file. To bring one back, press **Import** or drop the file on the Robots page. An import adds plans and never replaces the ones you have.

## What it can't do

- It doesn't draw cables for new motors. In a copied robot the cables stay where they were, even if you move the motor.
- A copy leaves out scenery, such as the forklift's pallet and the rover's box, and keeps only the robot's first program. Where a robot has a choice, as with the hopper's legs, the copy has the first kind. Plans have no gravity or contact, so a copy of the walker moves its legs but doesn't walk.
- Only parts whose connectors the simulator knows are on the list.
- The checks are about how parts connect. [The simulator doesn't tell you everything](/docs/limits/).

Mechanisms of your own work the same way: see [make your own mechanism](/docs/make-a-mechanism/). To add a robot to the workshop itself, see [add a robot](/docs/add-a-robot/).
