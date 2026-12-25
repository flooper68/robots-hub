# Making and reviewing a model

How the mechanisms (`src/library/mechanisms/<id>.ts`) and robots (`src/projects/<id>.ts`) are made, and what makes one good.
A model is a real thing somebody will build with the core and expansion set in front of them. It has to exist, stand, hold together and do what the page says.

## Tools

```
bun scripts/verify.ts <id | file.ts> [-v] [--no-run]     the strict check, its motion by hand, and its programs
bun scripts/look.ts <id | file.ts> out.png               six sides, as one picture
    --at=A:90      with motor A turned 90°        --move          six places along its range
    --run=0 --t=1,2,3   during program 0          --mark=12,13    only these parts solid, the rest faint
    --target=x,y,z --near=3   closer at a point   --page          one picture, from the page's own camera
```

`verify -v` numbers every part and lists every joint. The paths a mechanism traces are drawn in the pictures too. Look at the pictures every time you change where parts are: the check knows shapes and holes, not sense.
Both read only the file you name. Don't use `--all`, don't run `bun test`, and don't start a server: others are working at the same time.

## Space

One unit is one hole, 8 mm. x to the right, y up, z towards you. The table is y = 0. In robots x is forward and z is right. Rotations are Euler angles in radians. `Q` is a quarter turn, `orient(xAxis, yAxis)` (from `../orient`) turns a part so that its own x and y point those ways, `turn(angle)` turns it in the picture plane.

Where each part's holes are is in `src/parts/specs.ts` and, for the newer parts, `src/parts/more.ts`: read the entries of the parts you use. In short: a `beam` {n} has its first hole at its position and the rest along +x. `lbeam` {a,b} has its corner at the position, a holes along +x, b along +y. `beam2` has a cross hole at the position and a round one at +x. `gear`, `bush`, `pin`, `axle` {length} are centred, along z. Fasteners: `pin` (2 holes long), `longPin` (3), the same without friction `smoothPin`, `smoothLongPin`; `axlePin` and `smoothAxlePin` (half pin, half axle), `axlePin3`, `halfBush`, `joiner`.

Gears, by distance between their axles in holes = (teeth + teeth) / 16: 12 + 20 → 2, 12 + 36 → 3, 20 + 28 → 3, 28 + 36 → 4, 20 + 20 → 2.5, 12 + 12 → 1.5, 36 + 36 → 4.5. The black double bevels mesh flat and at right angles (at right angles their two distances from the corner where the axles would cross add up to (teeth + teeth) / 16: 12 and 20 each sit 1 hole from it).

## The sets

Core and expansion together. The check counts, but plan with these numbers.
Beams 3:18, 5:13, 7:13, 9:13, 11:11, 13:10, 15:12, beam 1:4, beam2:4, L 2×4:13 (its long leg ends in a cross hole), L 3×5:15, T 3×3:9. There is no beam 4, 2 (all round) or 6.
Bent beams 4-4:9, 7-3:8, 6-4:2, double:9. Triangle:4. Frames 7×5:10, 11×7:6, 15×11:4, plate 19×11:2, `hframe` 3×5:10.
Axles 2:20, 3:24, 4:8, 5:10, 6:4, 7:6, 8:6, 9:6, 11:3, 12:2, 32:2. No 10.
Pins: friction 172, long 50, smooth 12, smooth long 8, smooth axle pin 30, axle pin 24, axle pin 3 15. Bush 22, half bush 16, joiner 11.
Gears 12, 20, 28, 36: 5 each; `clutch: 1` 20: 2 (blue, a round hole: it turns freely on an axle and does not slip under load); rack 13: 2 (teeth on the middle 8.8 holes, so 64 mm of travel), rack 7: 2 (teeth on 2.4 holes); turntable 28: 2, 60: 2. No worm, no differential housing, no universal joint, no springs, no string.
Pulleys 2; belts 33 mm:4, 24:2, 15:2. Wheels 56 mm:4, 88:4, 24:3. Ball:2, tooth:2. (There is a thin `link` too, but its ends only take ball pins: use a beam.)
Cross blocks: `crossBlock` 2:16, 3:8; `crossBlockP`:12; angle connectors 0°:5, 180°:5, 157.5°:4, 135°:5, 112.5°:4, 90°:17; `block3`:18 (its side holes are blind); `crossPins`:12, `cornerPins`:4, `rodEnd`:4.
Colours are the sets' own, given to the parts by themselves, whatever colour you ask for: beam 3 yellow (or white), 5 magenta, 7 azure, 9 black, 11 magenta, 13 azure, 15 black, beam 2 azure, L 2×4 yellow, L 3×5 azure (or white), T black (or yellow), `block3` magenta (or black). So choose lengths that also look different where it helps, and never name another colour in the text.
Large motors 2, medium motors 2 (4 in all), hub 1, colour sensor 2, force sensor 1, distance sensor 1. The hub has six ports, A to F.

## What makes it physical

- **Two parts are locked** by two pins, or an axle through cross holes. One pin is a hinge. Four beams with a pin in each corner fold flat; brace corners with an L- or T-beam, or use a frame.
- **Cross holes on one axle** stand at quarter turns to each other: a crank at 30° to another on the same axle can't be built.
- **A pin goes all the way in**: one hole deep in each part it joins. Two pins can't share a hole.
- **An axle that turns** sits in round holes in two places if it carries a load off to one side, and something keeps it from sliding out both ways: a bush, a gear or a beam on each side of a hole. `freeAxle` does it for a light gear.
- **A slider** is held on every side, on a length of track longer than it is wide. `keepers` does it.
- **Pivots that swing** use smooth pins (the builder swaps them while the sets have some). Friction pins hold a joint still.
- **A light part on one pin** (a mark, a flag) stays where it is put only by friction. Name its tag in a robot's `still`: its pins keep their ridges, and the check accepts it if it weighs up to 2 g and a friction pin holds it. Nothing may push it.
- **It stands**: flat on the table, its weight well inside its feet, also when an arm is out.
- **Forces**: a large motor holds about 18 N·cm, a medium one 8, and less the faster it already turns (they top out at 1050 and 1110 degrees a second). Like the real ones they speed up and slow down by 1000 degrees a second, each second, unless the program gives `acceleration` and `deceleration` (10000 at most). A long arm with a motor at its end doesn't lift itself. Beams a metre from their support bend.
- **Nothing is magic**: motion that comes from gravity, friction, contact or a throw is only shown with `engine: "dynamic"`, where the physics decides it. If the simulation simplifies something, say so in `note`.
- **It is buildable by hand, in the order of its steps**: every part has a way in, and each step's parts join what is there.

## A mechanism

One file with a default export; `crank.ts` is a good one to read first, and `src/library/mech/kit.ts` has the type and helpers for readouts. The `Build` class in `src/library/build.ts` has the parts and helpers: read it. Most stand on `frame(x0, n, cx)`: a beam on edge at height `Y0` = 8.5 with the large motor behind it at hole x0, on an open frame on the table. `board` adds rows, `keepers` a track, `driveAxle` / `freeAxle` / `crank` / `bar` / `join` the rest. Not everything needs a motor or this frame; use what suits the idea.

- Name its steps with `.step(title, goal)`: three to eight, each a sensible piece of work. The goal says what to do and what to notice.
- Show the idea and nothing else: as few parts as make it clear and solid. Nothing decorative.
- `tag` the parts that matter, name them in `anatomy`, and give live `readouts` that let you see the law at work. Readouts come from the model (`turnOf`, `slideOf`, `pointOf`, …), not from a formula, wherever they can.
- `trace` draws the path of a point: use it where the path is the point.
- `hand`: the range the motor can really turn through. `programs`: two or three that show something, each ending by itself. A program can have a `check: (w, m) => string | undefined`: it looks at the model when the program ends and says what went wrong if the goal wasn't reached. Give one wherever the page promises a result, and to every program of a dynamic model.
- A history note or an example from the world is something you looked up (WebSearch, two sources that don't copy each other), not something you remember. No source: leave it out.
- `camera`: the working side visible, nothing important hidden.

## A robot

One file, `src/projects/<id>.ts`, with a named and a default export made by `robot({…})` from `src/projects/build.ts`. Read `buggy.ts` first, then `RobotDef` and `Robot` in `build.ts`. x is forward, z is right.

- `build: b => …` adds parts like a mechanism does; every helper of `Build` works. Start with `b.step(title, goal, [one instruction a line], { check, tip, mechanism })`. Each step's parts join what is already there. Four to twelve parts a step, and the instructions name the parts, how many, and which hole.
- `b.base({ wheel: 56 | 88, front })` gives a drive base in five steps, motors A (left) and B (right). Use it when the robot is about something on top of a base. Its comment says which holes are left. Anything that isn't about driving around has its own body: a hub on a wide foot, with room for the cables.
- The tray, the Cables step, the port letters and the last step, "Program it", are made for you. Cables find their own way round the parts; `b.cable("C", [[x, y, z], …])` makes one go past given places when it would be in the way of something that moves. It may still cut a corner near them; `true` as the third argument makes it go through every one. Keep the middle of a motor's back end free: its cable comes out there, and the check doesn't notice a part that covers it. An axle joiner, like a bush, doesn't go through a round hole: join the axles after they are in. Leave 2 holes free in front of the sockets and where a motor's cable comes out.
- The hub: `add("hub", …)`, 11 × 4 × 7 holes, x 11, its light matrix up. Large and medium motors, two of each, and the sensors take `args: { port }`. Give the drive motors A and B. An axle in the force sensor's button, with beams locked to it by their cross holes, is a bumper: on a sensor that points along the floor, scenery that touches it anywhere across its width counts. Make such scenery at least 2 holes thick, or a fast robot can miss it. Beams pinned on to those beams don't. `beetle.ts` uses one.
- `controls`: a slider for every motor, with the range it can really turn through. The check sweeps all of them.
- On the physics engine the check moves the motors too, but only reports what a motor carries running into what stands still. Hinges there have almost no friction: say so in `note` when it matters, or let a robot's pin rub with `rubs`.
- `engine: "dynamic"` when something is pushed, carried, thrown, climbed or walked on. Gravity, weight, friction and the motors' real force then decide. Every robot stands freely in it. A wheeled one skids a little when it turns, like the real one, so a program there corrects itself or allows for it (turn by the hub's yaw, drive to a wall), and its `check` leaves room. The 56 and 88 mm tyres are round from side to side, so a bike falls over (`motorbike.ts`). Without it wheels roll exactly and nothing can be pushed over: right for robots that only drive, and for ones that stand still and move their own parts.
- Scenery is a part with `prop`: `b.add("block", [x, y, z], { args: { x, y, z, color }, prop: true })` is a fixed obstacle, turned by `rot` a ramp; with `loose: 1` in its args it is a loose box that can be pushed. With a `shape` (a finger, a card, a cat, a hand) only the sensors notice it: in the physics nothing bumps into it. On a robot without the physics engine, `grip: 1` makes it a block that two fingers can pick up and carry (`src/sim/grip.ts`; one such block a robot). `ball` is a loose ball, `tape` a line on the floor for the colour sensor.
- `rain`: drops on a pane of scenery, `b.add("glass", [x, y, z], { args: { x, y }, prop: true }, "glass")`. `blades` are the tags of the beams that wipe it, `perSecond` how many drops land while a program is at work, `first` how many are there at the start. `wipers.ts` uses it.
- `pen: { tag, on, width }`: a felt-tip pen of your own that leaves a line on the floor. `b.add("pen", [x, 0, z], { args: { color }, prop: true }, "pen")` puts its tip at that point, 1 hole thick and 17 long, and `on` is the tag of a part that carries it. Give it paper: white `tape`. `w.pen` has the line: `points`, `corners()`, `length`. Sensors don't see it. `turtle.ts` uses it.
- `passers`: somebody who comes past for a distance sensor to notice. `list` has one entry for each: `tag` (a `block` of scenery, put where the path ends or in its middle, with `shape: "cat"` or `"hand"` or none), `name` and `color` for the button on the page, and `path`, places as `[seconds, x, y, z]` from where the block was put. With `stay` they wait at the end, with `back` they return the same way, and `takes` is the tag of scenery they carry off. If a moving part of the robot is in their way, they pull back and leave. `visits` says who comes when, in seconds from when the program first looks at the distance sensor. Nobody sets out while the program hasn't looked for a second: they come when it looks again. `w.passers` has `took` (who got what they came for), `turned` (whom the robot has made turn round) and `left` (who has gone, with the motors' angles at that moment). `alarm.ts` uses it, and `door.ts` for cats that stop on their way: a place that is twice in the `path`.
- `toast: { tag, on }`: a slice of bread that browns. `b.add("toast", [x, y, z], { args: { x, y }, prop: true }, "toast")` puts the middle of its bottom edge at that point, x wide, y high and 0.8 holes thick, and `on` is the tag of the part that carries it. It browns while a program is at work and it is less than a hole above where it was built. `w.toast` has `seconds`, `name` (pale, golden, dark, burnt), `raised` and `down`. Sensors don't see it. `toaster.ts` uses it.
- `drums`: what sticks knock on. For each, `on` is the tag of the part that is hit and `by` the tag of the stick, `tip` the middle of the stick's end from its own origin, and `at` the point where the two meet as built, on top of the drum. A knock counts when the middle of the tip comes within 0.6 holes of `at` after it was more than 1.1 away, while a program is at work. It makes a sound of `tone` hertz and a ring in `color`, and the program page and the clip show a strip with a dot for each. `w.drums` has `knocks` and `times(k)`, when the drum with number k was hit. A program stops the stick where it touches: without the physics engine nothing holds it back. Judge a rhythm by the gaps between the knocks, not by the clock: every `sleep_ms` ends a little late. `drummer.ts` uses it.
- `loader`: somebody who puts the next block into a robot with `engine: "dynamic"`. `tags` are the loose pieces of scenery in the order they are given: a `block` with `loose: 1`, or a real connector block, `b.add("block3", [x, y, z], { args: { loose: 1 }, prop: true })`, with its real weight. `first` of them are in their place at the start. `place` is where the middle of a block goes, `from` how far from there the hand brings it in, and `closed` has the two angles, from -180 to 180, between which each finger motor counts as closed. When a program is at work and every finger has been open for 0.4 seconds, the next block goes from its pile to its place in one second. It is held there, and passes through everything, until all the fingers are closed. When the program ends before that, the hand puts it back. So a program waits about 2 seconds before it closes them. `w.loader.given` counts the blocks that were let go in their place, the ones that were there at the start among them. `stacker.ts` uses it.
- `pan`: somebody who puts things on the pan of a scale, on a robot with `engine: "dynamic"`. `on` is the tag of the part that is the pan, `place` where the middle of a thing goes, as built. `things` are loose blocks of scenery with a `tag`, a `name` and a `color`, and `density` in a block's args gives its weight: grams / 0.54 / its volume in holes. Visitors bring `visitors`, by their place in the list, one after the other: each time they wait until the pan and the motors have been at rest for `wait` seconds, put it on, wait again and take it off. They come only while a program is at work that has read the tilt sensor. The program page gets a button for each thing after the words `ask`. `w.pan` has `on` (what lies there now, or null) and `was` (everything that was put on), both by their place in `things`. `scale.ts` uses it.
- `rubs`: pins that rub as they turn, on a robot with `engine: "dynamic"`: `{ pivot: 0.2 }` gives the hinge with the pin tagged `pivot` 0.2 N·cm of friction. Name one pin of each hinge. It is less when the hinge hardly turns, so a balance settles in the right place. Without it something that hangs swings on for minutes. `scale.ts` uses it.
- `programCamera`: where the page that runs a program looks from, when the robot drives further than `camera` shows. The robot's own page uses it too while its program runs. It can stand at most 140 from its target. Look at the start and at the end of the ride.
- `lever`: a lever on a motor that no program drives, on a robot with `engine: "dynamic"`. A hand turns it to `on` degrees, its friction holds it there, and whatever pushes hard enough turns it back. `visitors` says how long after it went off somebody flips it again, but only while the program is looking at the motor. The program page gets a button that says `label`. `w.leverOn` lists for how many seconds it was on each time. `uselessbox.ts` uses it.
- `cards`: coloured cards that somebody holds in front of a colour sensor, one `block` of scenery with a tag. `list` names them, `visitors` says from when to when each is held, in seconds from when the program first looks at the sensor. The program page gets a button for each, after the words "Hold up a card"; `ask` changes them. With `from`, visitors' cards slide in from that far away and out again, except those marked `kept`. With `shape: "card"` in the block's args it is a flat card, thin along x, and a card with `sign: "rock"`, `"paper"` or `"scissors"` in the list has that picture on the side that looks along +x. The sensor sees only its colour. `rps.ts` uses that, and `barrier.ts` plain cards. They press a force sensor too: make the scenery a `block` with `shape: "finger"`, its lower end 0.3 holes below the top of the button, and give `tap` the seconds that a click on the page presses for. Visitors who press come only when the program has looked at the button within the last second. `toaster.ts` does that.
- `programs`: two to four, the first the easiest. Python as the real hub runs it, using only what `SHIM` in `src/sim/python.ts` knows: `motor`, `motor_pair`, `runloop`, the three sensors, `orientation`, `time` (`ticks_ms`, `ticks_diff`), and from `hub` the `port`, `light_matrix`, `sound` and `motion_sensor` (`tilt_angles()` gives yaw, pitch and roll in tenths of a degree; yaw to the left is positive; `reset_yaw(0)`). Each ends by itself. Give every program with a goal that can be measured a `check: (w, m) => undefined | "what went wrong"`, taken from the world at the end (`w.bodyMatrix(...)`, `turnOf`, `pointOf`), not from the program's own prints. `bun scripts/verify.ts` runs them and reports a goal that isn't reached.
- `components` name its pieces and what each is for. `demos` move one piece at a time with a line of code. `done` says what to try first, with the hands, when it is finished.
- `free`: the tags of parts that are meant to swing or roll by themselves.
- Level: Beginner up to about 40 parts, one motor or a plain base; Intermediate has two things to coordinate; Advanced needs care to build or to program.

## Its clip

Every robot and every mechanism has a short clip without sound. A model isn't finished without it. Somebody deciding whether to build it should see in a few seconds what it does.

- **It shows the model working**, from the first second, with one or two short lines of text. A mechanism's clip takes 5 to 12 seconds. A robot's takes up to 25: it does its job, then its build goes past in fast motion with the number of parts and steps and the building time.
- **It is written** in `app/src/film/clips.tsx`, as `mech("<id>", …)` or `robot("<id>", …)`. `scripts/videos/README.md` says how to film it.
- **It is reviewed** by somebody who didn't make it, a person or another agent, who looks at the film itself and gives it a mark out of 10. Below 9, change it and film it again.
- **It goes** on the model's own page and in the docs by itself, once `bun scripts/index-models.ts` has run. The tests fail if a model has no clip.
- **The building time is an estimate** until somebody has built the robot from real parts. Say "about".

## Words

Plain, short and specific, for a curious twelve-year-old and for an adult who hasn't done this before. British spelling. Say what it does and why. No sales talk, no exclamation marks, no "simply" or "just", no questions as headings.
Every number is right: work it out, then see that the model agrees. Every claim about the model is true of this model.
`uses.examples` are real machines, `uses.history` is one or two sentences you are sure of; leave it out when you aren't. Credit whoever a mechanism is named after or came from. Take ideas from anywhere, but design the model yourself: no copied build, text or drawing.
`combines` lists ids that exist.
