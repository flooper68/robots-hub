# Make a library for Robots Hub

Robots Hub (https://robots.flooper.me/app/) shows robots and small mechanisms made of LEGO Technic parts from the SPIKE Prime sets. They move in the browser, and their programs are Python. <!-- local -->
A library is one JSON file with robots and mechanisms in it. You make it on this computer, and it opens from a link. There is no account.
<!-- /local -->
<!-- hosted -->
A library is a collection of robots and mechanisms with a link that opens it. `create_library` starts one and gives you its key and its link. Every other tool needs the key. There is no account, so whoever has the key can change the library.
<!-- /hosted -->
<!-- page -->
These tools work on the person's own robots and mechanisms, in the open page. The person sees every change as you make it, and can undo it.
<!-- /page -->

This page is written for agents. The tools have the same snapping and checks as the app's own editor.

<!-- local -->
## Two ways to do it

If you can connect to an MCP server on the web, `https://robots.flooper.me/mcp` has the same tools and nothing to install. The rest of this page is about the tool that runs on this computer.

## Get the tool

It is one file and needs Node 20.12 or newer. Ask the person before you download it.

```
curl -O https://robots.flooper.me/agent/robots-hub.mjs
node robots-hub.mjs help
node robots-hub.mjs help place
```

Every tool takes its arguments as JSON. If quotes are a problem in your shell, use `-` and send the JSON to standard input.

```
node robots-hub.mjs create_library '{"file": "library.json", "name": "Gears for beginners"}'
```

The same file is also a local MCP server, with the same tools. Use its full path:

```
claude mcp add robots-hub -- node /full/path/robots-hub.mjs mcp
codex mcp add robots-hub -- node /full/path/robots-hub.mjs mcp
```

<!-- /local -->
## The way to work

1. `examples` lists 50 mechanisms and 10 robots that work. Start from the closest one when there is one: `add_item` with `from`.
2. Otherwise `add_item` with `"from": "motor"`, which gives a large motor behind a beam, with an axle through both. If the beam is too short, make it longer: `change` with `"set": [{"index": 0, "args": {"n": 13}}]`.
3. Add parts with `place`, a few at a time: first the pin or axle, then what hangs on it. Read what it says back: `joins` is how many of the part's own holes, pins and axles meet something, `joinedTo` is what they meet, and `problems` should be empty. Look at `pos` and `rot` too, because a part can join well and still be upside down.
4. `motion` turns the motor and says what moves, how far, and what runs into something on the way. Compare that with what the mechanism should do. A mechanism that passes `check` can still do nothing. Turn it far enough for the slowest part to go round once: with 9 to 1 that is 3240°.
5. `change` writes the description, the explanation, the steps and the programs, and `hand`, the range of the slider that turns the motor. Take a range that `motion` found free.
6. `check` everything. Then `link`, and give the link to the person.

If you can look at web pages, open the link and look at the model. Numbers don't show everything.

## Positions

- One unit is one hole, 8 mm. x goes right, y goes up, z comes towards you. The table is y = 0.
- `pos` is where the part's origin is. `rot` is in radians: a three.js Euler rotation in "XYZ" order. A quarter turn is 1.5708.
- A beam starts at its first hole and runs along x. Its holes go through along z. `"rot": [0, 0, 1.5708]` makes it stand up.
- Beams, gears and wheels lie in layers one unit apart along z: a beam at z = 0, a gear in front of it at z = 1, the next one at z = 2.
- Pins and axles run along z, with the origin in the middle. A pin is 2 long and joins two layers, so between z = 0 and z = 1 its middle is z = 0.5.
- `parts` lists the holes, pins and axles of every part, and `show` with `"connectors": true` lists where they are in the model.

`place` with `at` does most of this for you: give a point near the hole or axle, and the part snaps on.

- `side` says which side of a hole: `[0, 0, 1]` is the front, `[0, 0, -1]` the back.
- `rot` turns it. Without it, the turn that joins most is chosen. Give it when up and down matter.
- `hold` says which of its own holes goes there: the `n` that `parts` shows, from 0.
- `to` turns a beam or link so that another of its holes comes to a second point.
- `slide` moves it by whole holes, + out of the hole, − deeper in. A pin or axle goes one hole deep and the rest sticks out: an axle of 4 in a hole at z = 0 has its middle at z = 1.5. With `"slide": -1` it is at z = 0.5 and comes out at the back.

## What joins what

- **Pins** (`pin`, `longPin`) go in round holes. Here one pin between two beams is a hinge, and two pins hold them still. (Real black pins grip. A hinge that should swing easily on a table needs a pin without friction, and `parts` has none.)
- **Axles** go in round holes and turn freely there. They go in cross holes and turn together with the part: gears, wheels, pulleys, and one end of `beam2`.
- **A motor** turns the axle in its rotor. Hold its body with at least two pins.
- **Gears** mesh by themselves when their axles are the right distance apart and they are in the same layer: teeth of both ÷ 16. So 12 and 36 are 3 holes apart, 20 and 28 are 3, 12 and 20 are 2, 36 and 28 are 4. The ratio is the driven gear's teeth ÷ the driving gear's.
- **A belt** goes round two pulleys, with its length in `args.len`. Copy an example that has one.
- **A pin on something that turns** makes a crank. `beam2` has a cross hole for the axle and a round hole for the pin.
- **Bushes** (`bush`) on an axle keep things apart and stop it from sliding out.
- **Two beams side by side** slide along each other when nothing else holds them and something pushes one. The `crank` example does that: a beam in front of the frame, with a link that ends in it.

Two solid parts can't be in the same place, also not while they move. If two bars have to pass each other, put them in different layers.

The starter frame has the beam at z = 0 and the motor's face at z = −1.5. The layer z = −1 between them is free where the two pins and the axle aren't.

## Linkages

Bars that make a closed loop have to meet exactly as you place them. Holes are whole units apart, so the easy triangles are straight lines and 3-4-5: a point 3 across and 4 up is 5 holes away, which is a beam of 6.

1. Put the pins at both ends first.
2. Place the bar with `at` the one pin and `to` the other: `{"part": "beam", "args": {"n": 7}, "at": [0, 8.5, 1], "to": [3, 12.5, 1]}`.
3. `joins` should be 2. If it is 1, the other end hangs loose. `check` accepts that, because a loose bar is allowed.

If the distance doesn't fit, `place` says which distances the part has. `fourbar`, `cheby` and `crank` are good ones to start from.

## Mechanisms and robots

A **mechanism** shows one idea and doesn't need a hub. It has a category, a sentence (`blurb`), a few points about how it works (`how`), an optional formula, something to try, and one or more programs. `hand` is the motor its slider turns and how far, in degrees. For a linkage that can't go all the way round, set the range it can do. `gravity` is only for things that fall, roll or get thrown.

`trace` draws the path of a point of a part, for example `[[4, 0, 0]]` for the fifth hole of a beam. It suits linkages. In `motion`, `points` says where such a point is at each angle: `"points": [{"part": 5, "at": [4, 0, 0]}]`.

The forms of the longer fields:

```json
"hand": {"port": "A", "min": 0, "max": 1080}
"how": ["One point.", "Another point."]
"steps": [{"title": "Frame", "goal": "What it is for.", "do": ["What to do.", "What to do next."]}]
"programs": [{"title": "One turn", "desc": "What it does.", "code": "from hub import port\n…"}]
```

A step that has no `goal` or `do` gets them from its parts. `steps` and `programs` replace all the ones there were.

A **robot** has a hub, motors on ports, build steps and one program (`code`). Number the parts' steps in the order somebody would build them: a part has to have something to hold on to when its step comes.

## Programs

They are Python as on the hub. These work in the app:

```python
from hub import port, light_matrix
import motor, motor_pair, distance_sensor, runloop

async def main():
    await motor.run_for_degrees(port.A, 360, 360)   # port, degrees, degrees per second
    await motor.run_for_time(port.A, 1000, 360)     # port, milliseconds, speed
    await motor.run_to_absolute_position(port.A, 90, 360)
    motor.run(port.A, 360)                          # until it is stopped
    await runloop.sleep_ms(500)
    motor.stop(port.A)
    motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 720, 0)
    distance = distance_sensor.distance(port.D)     # millimetres, or -1
    await light_matrix.write("HI")
    print(distance)

runloop.run(main())
```

Speeds up to about 1000 make sense. Use only ports that have something on them. The tool can't run programs. `check` finds unclosed brackets and quotes, and ports that nothing is on. If you can run Python, let it look at the grammar too (`python3 -m py_compile`). Keep them short, and tell the person if you haven't seen one run.

## An example

A gear train that turns three times slower. Each line is one command.

```
<!-- local hosted -->
create_library {"file": "library.json", "name": "Gears for beginners"}
<!-- /local hosted -->
add_item {"file": "library.json", "name": "Slow wheel", "kind": "mechanism", "from": "motor", "category": "Gears"}
place {"file": "library.json", "item": "Slow wheel", "part": "gear", "args": {"teeth": 12}, "at": [3, 8.5, 1], "step": 2}
place {"file": "library.json", "item": "Slow wheel", "part": "axle", "args": {"length": 4}, "at": [6, 8.5, 0.5], "side": [0, 0, 1], "step": 3}
place {"file": "library.json", "item": "Slow wheel", "part": "gear", "args": {"teeth": 36}, "at": [6, 8.5, 1], "step": 3}
motion {"file": "library.json", "item": "Slow wheel", "angles": [90, 360]}
change {"file": "library.json", "item": "Slow wheel", "blurb": "Three turns of the motor make one slow turn.", "how": ["The small gear has 12 teeth and the big one 36.", "They pass the same number of teeth, so the big one turns a third as far."], "formula": "ratio = 36 ÷ 12 = 3", "hand": {"port": "A", "min": 0, "max": 1080}, "steps": [{"title": "Frame and motor"}, {"title": "Small gear"}, {"title": "Big gear"}]}
check {"file": "library.json"}
<!-- local hosted -->
link {"file": "library.json"}
<!-- /local hosted -->
<!-- page -->
link {"name": "Gears for beginners"}
<!-- /page -->
```

`motion` answers that part 7, the big gear, has turned 30° after 90° of the motor, and the small one −90°. Seen from the front, + is anticlockwise, so they turn opposite ways.

<!-- local -->
## Give it to the person

- `link` puts the whole library in the link, after the `#`, which browsers don't send to a server. One mechanism takes about 2,000 to 4,000 characters, and all 50 of the app's own about 76 thousand.
- For a big library, or one that will change, the file can go online, for example in a public GitHub repository. Then `link` with `"url"` gives a link to that. Only put it online if the person asks you to.
- The app shows the name, the author and the contents, and asks before it opens a library. After that it is kept in that browser.
- Leave `by` empty unless the person told you which name to show. Everybody with the link sees it.
- A new link from the same file replaces the older version of the library in the app.

<!-- /local -->
<!-- hosted -->
## Give it to the person

- Give them the link from `create_library` or `link` as it is. It stays the same when the library changes, so they can open it early and press "Check for changes" later.
- The app shows the name, the author and the contents, and asks before it opens a library. After that it is kept in that browser.
- Leave `by` empty unless the person told you which name to show. Everybody with the link sees it.
- Tell them the key only if they want to go on in another chat, and that whoever has it can change the library.
- A library nobody opens or changes for 180 days is deleted. `delete_library` does it at once. Ask first.

<!-- /hosted -->
<!-- page -->
## On the person's screen

- A change shows up in the editor at once. `open` shows another one.
- Don't change or delete things you didn't make, unless the person asks for it.
- `link` puts what you name in one link, for sharing. Nothing is uploaded. Give it to the person as it is.
- They can run the programs with the Run button. You can't, so ask them how it went.

<!-- /page -->
## What it can't do

- Nothing bends, skips a tooth or falls over in this model, so something that works here can still fail on a table. Say so if they plan to build it.
- `motion` leaves out gravity and contact.
- Only the parts in `parts` can be used. `check` notes when the two sets don't have enough of one.
