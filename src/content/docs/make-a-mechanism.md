---
title: Make your own mechanism
description: Copy one from the library or start from a motor, change it in the editor, and keep it in a file.
---

A mechanism is a small machine with one idea: a gear train, a linkage, a ratchet. Yours open on the same page as the ones in the library, with a slider to turn the motor, live numbers and programs.

![A copy of Chebyshev's straight line in the editor, with its build steps on the right](../../assets/mechanism-editor.jpg)

## Start

Open [Mechanisms](/app/#/mechanisms) and press **New mechanism**. Start from a motor on a frame, from a copy of one in the library, or from nothing. **Copy to yours** on a mechanism's page does the same. The original stays as it is.

Parts and steps work as they do in [a plan](/docs/make-a-plan/), with the same keys and the same checks. A mechanism doesn't need a hub.

## Say what it does

**About it**, on the right of the editor, holds what the page shows beside the model: a sentence, how it works, a formula and something to try. Empty ones are left out.

It also has:

- **Gravity and contact.** Off, only pins, axles, gears and belts move the parts, and the motion is exact. On, parts also fall and push what they touch. A catapult needs it, a gear train doesn't.
- **Programs.** Up to 12, in Python. **Edit code** opens one in the code editor.

To draw the path of a beam's last hole, select the beam and tick **Draw the path of its last hole**.

The live numbers are chosen for you: the motors, and up to two of the parts they move.

**Try it** opens the mechanism's page. There you turn the motor and run the programs. If the second gear stays still when the motor turns, the teeth don't meet: the gears are too far apart, or one sits further out on its axle.

## Keep it

Mechanisms are saved in this browser, like plans. **Export** saves one with its programs as a `.mechanism.json` file, and **Export all** puts all of them in one file. **Import**, or dropping a file on the page, adds what is in it and never replaces what you have.

Plans and mechanisms share one file format, so either page can import both. Each goes to its own page.

## What it can't do

- The live numbers can't be changed.
- Copies keep the motion and the programs of the original, but not its own readings, such as the ratio of a gear train.
- [The simulator's limits](/docs/limits/) apply here too.
