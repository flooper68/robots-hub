# Making and reviewing a model

How the mechanisms (`src/library/mechanisms/<id>.ts`) and robots (`src/projects/<id>.ts`) are made, and what makes one good.
A model is a real thing somebody will build with the core and expansion set in front of them. It has to exist, stand, hold together and do what the page says.

## Tools

```
bun scripts/verify.ts <id | file.ts> [-v] [--no-run]     the strict check, its motion by hand, and its programs
bun scripts/look.ts <id | file.ts> out.png               six sides, as one picture
    --at=A:90      with motor A turned 90°        --move          six places along its range
    --run=0 --t=1,2,3   during program 0          --mark=12,13    only these parts solid, the rest faint
    --target=x,y,z --near=3   closer at a point
```

`verify -v` numbers every part and lists every joint. Look at the pictures every time you change where parts are: the check knows shapes and holes, not sense.
Both read only the file you name. Don't use `--all`, don't run `bun test`, and don't start a server: others are working at the same time.

## Space

One unit is one hole, 8 mm. x to the right, y up, z towards you. The table is y = 0. In robots x is forward and z is right. Rotations are Euler angles in radians. `Q` is a quarter turn, `orient(xAxis, yAxis)` (from `../orient`) turns a part so that its own x and y point those ways, `turn(angle)` turns it in the picture plane.

Where each part's holes are is in `src/parts/specs.ts` and, for the newer parts, `src/parts/more.ts`: read the entries of the parts you use. In short: a `beam` {n} has its first hole at its position and the rest along +x. `lbeam` {a,b} has its corner at the position, a holes along +x, b along +y. `beam2` has a cross hole at the position and a round one at +x. `gear`, `bush`, `pin`, `axle` {length} are centred, along z. Fasteners: `pin` (2 holes long), `longPin` (3), the same without friction `smoothPin`, `smoothLongPin`; `axlePin` and `smoothAxlePin` (half pin, half axle), `axlePin3`, `halfBush`, `joiner`.

Gears, by distance between their axles in holes = (teeth + teeth) / 16: 12 + 20 → 2, 12 + 36 → 3, 20 + 28 → 3, 28 + 36 → 4, 20 + 20 → 2.5, 12 + 12 → 1.5, 36 + 36 → 4.5. The black double bevels mesh flat and at right angles (at right angles each gear's middle is the other's radius along).

## The sets

Core and expansion together. The check counts, but plan with these numbers.
Beams 3:18, 5:13, 7:13, 9:13, 11:11, 13:10, 15:12, beam 1:4, beam2:4, L 2×4:13, L 3×5:15, T 3×3:9. There is no beam 4, 2 (all round) or 6.
Bent beams 4-4:9, 7-3:8, 6-4:2, double:9. Triangle:4. Frames 7×5:10, 11×7:6, 15×11:4, plate 19×11:2, `hframe` 3×5:10.
Axles 2:20, 3:24, 4:8, 5:10, 6:4, 7:6, 8:6, 9:6, 11:3, 12:2, 32:2. No 10.
Pins: friction 172, long 50, smooth 12, smooth long 8, smooth axle pin 30, axle pin 24, axle pin 3 15. Bush 22, half bush 16, joiner 11.
Gears 12, 20, 28, 36: 5 each; `clutch` 20: 2; rack 13: 2, rack 7: 2; turntable 28: 2, 60: 2. No worm, no differential housing, no universal joint, no springs, no string.
Pulleys 2; belts 33 mm:4, 24:2, 15:2. Wheels 56 mm:4, 88:4, 24:3. Link:3, ball:2, tooth:2.
Cross blocks: `crossBlock` 2:16, 3:8; `crossBlockP`:12; angle connectors 0°:5, 180°:5, 157.5°:4, 135°:5, 112.5°:4, 90°:17; `block3`:18; `crossPins`:12, `cornerPins`:4, `rodEnd`:4.
Large motors 2, medium motors 2 (4 in all), hub 1, colour sensor 2, force sensor 1, distance sensor 1. The hub has six ports, A to F.

## What makes it physical

- **Two parts are locked** by two pins, or an axle through cross holes. One pin is a hinge. Four beams with a pin in each corner fold flat; brace corners with an L- or T-beam, or use a frame.
- **A pin goes all the way in**: one hole deep in each part it joins. Two pins can't share a hole.
- **An axle that turns** sits in round holes in two places if it carries a load off to one side, and something keeps it from sliding out both ways: a bush, a gear or a beam on each side of a hole. `freeAxle` does it for a light gear.
- **A slider** is held on every side, on a length of track longer than it is wide. `keepers` does it.
- **Pivots that swing** use smooth pins (the builder swaps them while the sets have some). Friction pins hold a joint still.
- **It stands**: flat on the table, its weight well inside its feet, also when an arm is out.
- **Forces**: a large motor holds about 18 N·cm, a medium one 8. A long arm with a motor at its end doesn't lift itself. Beams a metre from their support bend.
- **Nothing is magic**: motion that comes from gravity, friction, contact or a throw is only shown with `engine: "dynamic"`, where the physics decides it. If the simulation simplifies something, say so in `note`.
- **It is buildable by hand, in the order of its steps**: every part has a way in, and each step's parts join what is there.

## A mechanism

One file with a default export; `crank.ts` is a good one to read first, and `src/library/mech/kit.ts` has the type and helpers for readouts. The `Build` class in `src/library/build.ts` has the parts and helpers: read it. Most stand on `frame(x0, n, cx)`: a beam on edge at height `Y0` = 8.5 with the large motor behind it at hole x0, on an open frame on the table. `board` adds rows, `keepers` a track, `driveAxle` / `freeAxle` / `crank` / `bar` / `join` the rest. Not everything needs a motor or this frame; use what suits the idea.

- Name its steps with `.step(title, goal)`: three to eight, each a sensible piece of work. The goal says what to do and what to notice.
- Show the idea and nothing else: as few parts as make it clear and solid. Nothing decorative.
- `tag` the parts that matter, name them in `anatomy`, and give live `readouts` that let you see the law at work. Readouts come from the model (`turnOf`, `slideOf`, `pointOf`, …), not from a formula, wherever they can.
- `trace` draws the path of a point: use it where the path is the point.
- `hand`: the range the motor can really turn through. `programs`: two or three that show something, each ending by itself.
- `camera`: the working side visible, nothing important hidden.

## A robot

`placements` with a `step` each, `steps` with a title, a goal, what to do and what to check, cables from every motor and sensor to its port on the hub, `programs`, `components`, `controls`. x is forward. Read one that passes the check before you write one.

## Words

Plain, short and specific, for a curious twelve-year-old and for an adult who hasn't done this before. British spelling. Say what it does and why. No sales talk, no exclamation marks, no "simply" or "just", no questions as headings.
Every number is right: work it out, then see that the model agrees. Every claim about the model is true of this model.
`uses.examples` are real machines, `uses.history` is one or two sentences you are sure of; leave it out when you aren't. Credit whoever a mechanism is named after or came from. Take ideas from anywhere, but design the model yourself: no copied build, text or drawing.
`combines` lists ids that exist.
