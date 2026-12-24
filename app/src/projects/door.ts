import { r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A doorway with the works overhead: three rails one above the other (z = 0), a slider in each gap between them, a rack
 * on each slider (z = 1) and one gear between the racks. The doors (z = 3) hang from the sliders. x = 0 is the middle of the
 * doorway, the cat comes from the front, z > 0.
 *
 * Two posts (z = −1) carry the rails. The hub is the left one's foot, a frame behind an L-beam the right one's. The large motor
 * lies behind the rails with its tail to the left. The distance sensor stands in front of the doors, at the left, and looks across.
 */
const Y = 10.5, POST = 7, HUB = -11, FOOT = 9, CAT = "#e08a3c", GREY = "#8b8f94";
const Q = Math.PI / 2, OPEN = 225;

const gap = (w: World) => ((w.hub.angles().A ?? 0) / 360) * 76.8;
/** Cats that are past the doors, with those who have left. One that a door touched goes back where it came from. */
const through = (w: World) => (w.passers ? w.passers.left.filter(l => !w.passers!.turned.has(l.who)).length + [0, 1].filter(who => (w.passers!.offset(who)?.[2] ?? 0) < -5.5).length : 0);
/** What went wrong, if anything: a door that touched a cat, a cat still on its way, or doors that aren't just shut. */
const passed = (w: World, cats: number) => {
  if (w.passers!.turned.size) return "A door touched the cat, and it ran back.";
  if (through(w) < cats) return cats > 1 ? "Two cats have to get through." : "No cat has got through.";
  return gap(w) > 1 ? "The doors are still open." : gap(w) < -1 ? "The doors were driven into each other." : undefined;
};

const PRE = `from hub import port
import distance_sensor, motor, runloop

`;
const LIGHTS = `from hub import port, light_matrix
import distance_sensor, motor, orientation, runloop

`;
const SOUND = `from hub import port, sound
import distance_sensor, motor, runloop

`;
const NEAR = `def near():
    mm = distance_sensor.distance(port.E)
    return 0 < mm < 150                # -1 means nothing there

`;
const GONE = `def gone():
    return not near()

`;
const DOORS = `OPEN = 225                             # degrees

async def doors(angle):
    await motor.run_to_relative_position(port.A, angle, 500)

`;

export const door = robot({
  id: "door", name: "Sliding door", time: "about 40 min", level: "Beginner+",
  blurb: "Two doors slide apart when the cat comes. They stay open until the whole cat is through, however long it stands there.",
  build: b => {
    b.step("Left post", "The hub is the foot of the left post.",
      ["Lay the hub flat, light matrix up. Turn it so that ports B, D and F face you.",
        "On the side that faces you, push a black pin into each of the three holes of the right-hand column.",
        "Stand an azure Beam 13 upright and press its lowest three holes onto the pins."],
      { check: "The post stands upright by itself.", tip: "<b>Three pins</b> in a row hold the post upright. On one pin it would lean over." });
    b.add("hub", [HUB, 2, -5], {}, "hub");
    for (const y of [0.5, 1.5, 2.5]) b.pin([-POST, y, -1.5]);
    b.beam(13, [-POST, 0.5, -1], [0, 0, Q], PLASTIC.azure, "postA");

    b.step("Right post", "A frame is the foot of the other post.",
      ["Lay a black frame 7×5 flat, a long side facing you. Push a black pin into the middle hole and one into the right hole of that side.",
        "Press an azure L-beam 3×5 onto them, its long leg lying along the frame and its short leg pointing up at the left. The pins go into the third hole and the end hole, counting the corner as the first.",
        "Push 2 black pins into the front of the short leg: into its two upper holes.",
        "Stand a second Beam 13 upright and press its second and its third hole from below onto them."],
      { check: "Both posts are equally high. The rails join them in the next step." });
    for (const x of [FOOT, FOOT + 2]) b.pin([x, 0.5, -2.5]);
    b.add("frame", [FOOT, 0.5, -5], { rot: [-Q, 0, 0], args: { l: 7, w: 5 } }, "foot");
    b.add("lbeam", [POST, 0.5, -2], { rot: orient([0, 1, 0], [1, 0, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } }, "brace");
    for (const y of [1.5, 2.5]) b.pin([POST, y, -1.5]);
    b.beam(13, [POST, 0.5, -1], [0, 0, Q], PLASTIC.azure, "postB");

    b.step("Rails", "Three beams join the posts. The two gaps between them are the tracks for the doors.",
      ["Push 3 black pins into the front of each post: into the top hole, and then into every second hole below it.",
        "Press a black Beam 15 across at each height, from post to post, with its end holes on the pins."],
      { check: "The doorway stands by itself. Each gap is one hole high, all along." });
    for (const y of [-2, 0, 2]) {
      for (const s of [-1, 1]) b.pin([POST * s, Y + y, -0.5]);
      b.beam(15, [-7, Y + y, 0], [0, 0, 0], PLASTIC.black, y ? undefined : "rail");
    }

    b.step("Motor", "A large motor lies behind the rails, its axis in the middle of the doorway.",
      ["From behind, push 4 long pins into the rails, short end first, up to the ring: into the top rail and the bottom rail, each time in the middle hole and, seen from the front, in the fourth hole from the left.",
        "Hold the large motor behind them, its rotor facing you and its long end pointing left. Press it onto the pins: two go in above and below the rotor, two further left."],
      { check: "The rotor sits right behind the middle hole of the middle rail." });
    for (const x of [-4, 0]) for (const y of [-2, 2]) b.longPin([x, Y + y, -1]);
    b.add("motorL", [0, Y, -1.5], { args: { port: "A" } }, "motor");

    b.step("Two sliders", "Two beams with racks lie in the tracks. Each will carry a door.",
      ["Make the same slider twice. Lay a black Beam 15 in front of you. Counting from the left, push the round end of an axle pin into its first and its eleventh hole. Press the cross holes of a long rack onto them, teeth towards you.",
        "Lay a T-beam on the other end of the beam, next to the rack: its crossbar across the thirteenth hole, its stem along the last holes. Push a black pin through the end of the stem into the last hole.",
        "Push a long pin from the front through the middle of the crossbar into the thirteenth hole, long end first, up to the ring. One hole of it sticks out.",
        "Lay one slider in the upper gap, teeth down, its T-beam on the right. Lay the other one in the lower gap, teeth up, its T-beam on the left.",
        "Push each slider so that its rack sticks out one and a half holes past the rails. Hold them there."],
      { mechanism: "rack", check: "The two sliders are the same, only turned round." });
    for (const s of [1, -1]) {
      const y = Y + s, mid = -2.5 * s, x = 4.5 * s;
      b.beam(15, [s > 0 ? mid - 5 : mid - 9, y, 0], [0, 0, 0], PLASTIC.black, s > 0 ? "upper" : "lower")
        .add("rack", [mid, y, 1], { rot: [0, 0, s * Q], args: { n: 13 } }, s > 0 ? "upperRack" : "lowerRack")
        .add("axlePin", [mid - 5, y, 0.5]).add("axlePin", [mid + 5, y, 0.5])
        .add("tbeam", [x, y, 1], s > 0 ? {} : { rot: [0, Math.PI, 0] }, s > 0 ? "rightT" : "leftT").pin([x + 2 * s, y, 0.5]).longPin([x, y, 1]);
    }

    b.step("Gear", "One gear between the two racks moves both sliders at once.",
      ["Push an Axle 4 through the middle hole of the middle rail into the motor, until its end is one hole in front of the rail.",
        "Slide a 12-tooth gear onto it, between the racks. Move both sliders a little until the teeth slip into each other."],
      { mechanism: "twinrack", check: "Push one slider: the other one goes the other way. Then push them back until each rack sticks out one and a half holes past the rails.", tip: "<b>One gear, two racks.</b> The top of the gear goes right while its bottom goes left. So both doors move, each by the same distance." });
    b.driveAxle(0, 1, Y).gear(12, [0, Y, 1], "gear");

    b.step("Keepers", "Two short beams keep the sliders in their tracks.",
      ["Put a Beam 1 on a long pin: push the long end through it, up to the ring. Make 4 of these.",
        "Push two of them from the front into the top rail, and two into the bottom rail: into the sixth and the tenth hole from the left. One hole of each pin sticks out.",
        "Press a magenta Beam 5 upright onto each two pins, with its end holes. It crosses both racks."],
      { check: "The sliders move left and right, and you can't pull them out forwards." });
    for (const x of [-2, 2]) {
      for (const s of [-1, 1]) b.beam(1, [x, Y + 2 * s, 1]).longPin([x, Y + 2 * s, 1]);
      b.beam(5, [x, Y - 2, 2], [0, 0, Q]);
    }

    b.step("Doors", "Each door hangs from its own slider.",
      ["Hang an azure Beam 7 on each long pin that sticks out, by its top hole. Push a black pin through the hole below it into the T-beam.",
        "Push 2 black pins into the front of the right beam: into its fifth and its seventh hole from the top. In the left beam, which hangs lower, take the third and the fifth.",
        "Press a black frame 7×5 upright onto each pair, with its upper outer corner on the upper pin."],
      { check: "Shut, the two doors touch in the middle and are equally high. If they leave a gap, pull the gear forwards out of the teeth, shut the doors and push it back." });
    for (const s of [-1, 1]) {
      const x = 4.5 * s, y = Y + s;
      b.beam(7, [x, y, 2], [0, 0, -Q], PLASTIC.azure, s < 0 ? "leftHanger" : "rightHanger").pin([x, y - 1, 1.5])
        .pin([x, 5.5, 2.5]).pin([x, 7.5, 2.5])
        .add("frame", [2.5 * s, 4.5, 3], { rot: [0, 0, Q], args: { l: 7, w: 5 } }, s < 0 ? "left" : "right");
    }

    b.step("Eyes", "The distance sensor stands in front of the doors, at the left, and looks across.",
      ["On the side of the hub that faces you, push a black pin into the bottom hole of the left-hand column and one into the low hole to its right.",
        "Lay a magenta frame 11×7 flat, a short side towards the hub, and press that side onto the pins: its left and its middle hole.",
        "The left side of the frame has five holes. Push a black pin into each of them, but not into the middle one.",
        "Lay an azure L-beam 3×5 on edge along the two pins at the back, its short leg pointing up at the front. Press it on: the pins go into the third hole and the end hole of the long leg, counting the corner as the first. Do the same with another one on the two pins at the front.",
        "Push a black pin into the right side of each short leg, into its top hole.",
        "Press the back of the distance sensor onto these two pins, so that its eyes look to the right."],
      { check: "Look along the sensor: it looks past the doors, not at them.", tip: "<b>Across, not out.</b> Whatever stands in front of the doors is in its way, also when it doesn't move." });
    for (const x of [-15, -13]) b.pin([x, 0.5, -1.5]);
    b.add("frame", [-13, 0.5, 4], { rot: [-Q, 0, Q], args: { l: 11, w: 7 } }, "porch");
    for (const z of [0, 2, 6, 8]) b.pin([-16.5, 0.5, z], "x");
    for (const z of [4, 10]) b.add("lbeam", [-17, 0.5, z], { rot: orient([0, 1, 0], [0, 0, -1]), args: { a: 3, b: 5, color: PLASTIC.azure } });
    for (const z of [4, 10]) b.pin([-16.5, 2.5, z], "x");
    b.add("distance", [-13.35, 2.5, 7], { args: { port: "E" } }, "eyes");

    for (const [tag, color] of [["cat", CAT], ["grey", GREY]]) b.add("block", [0, 3.5, 3], { rot: [0, Q, 0], args: { x: 10, y: 7, z: 3, shape: "cat", color }, prop: true }, tag);
  },
  passers: {
    list: [
      { tag: "cat", name: "The ginger cat", color: CAT, path: [[0, 0, 0, 24], [1.75, 0, 0, 6.5], [3, 0, 0, 6.5], [3.6, 0, 0, 0], [5.6, 0, 0, 0], [7.1, 0, 0, -6], [9.5, 0, 0, -30]] },
      { tag: "grey", name: "The grey cat", color: GREY, path: [[0, 0, 0, 24], [1.75, 0, 0, 6.5], [3, 0, 0, 6.5], [6.4, 0, 0, -30]] },
    ],
    visits: [[0.2, 0], [9, 1]],
  },
  camera: { pos: [17, 23, 42], target: [-3, 5, 1] },
  done: "Every part is in. Shut the doors by hand before each start: the program counts from there. Then let something walk through, a soft toy or your own hand.",
  controls: [{ port: "A", label: "Doors, motor A", min: 0, max: OPEN, from: "Doors" }],
  demos: [{ from: "Doors", caption: "Both doors open and shut together.", code: `await motor.run_for_degrees(port.A, ${OPEN}, 400)\nawait runloop.sleep_ms(600)\nawait motor.run_for_degrees(port.A, -${OPEN}, 400)` }],
  components: [
    { name: "Hub", group: "Doorway", job: "The computer and battery, and the foot of the left post.", tags: ["hub"] },
    { name: "Doorway", group: "Doorway", job: "Two posts and three rails. The gaps between the rails are the tracks.", steps: ["Left post", "Right post", "Rails"] },
    { name: "Door motor", group: "Doors", port: "A", job: "Turns the gear between the two racks." },
    { name: "Sliders", group: "Doors", job: "One rack above the gear and one below it. They always move in opposite directions.", steps: ["Two sliders", "Gear", "Keepers"] },
    { name: "Doors", group: "Doors", job: "Each hangs from its own slider and moves 24 mm.", tags: ["left", "right"] },
    { name: "Distance sensor", group: "Senses", port: "E", job: "Looks across in front of the doors. It measures how far away the next thing is." },
  ],
  readouts: w => [{ label: "Opening", value: `${r0(gap(w))} mm` }, { label: "Cats through", value: String(through(w)) }],
  programs: [
    {
      title: "Open for the cat", goal: "The doors open when the cat comes, and shut again when it is through.",
      desc: "The sensor sees the cat in front of the doors. They open, wait 6 seconds and shut. This cat likes to stand in doorways. Try 2000 for WAIT.",
      ideas: ["sensor", "function"],
      uses: [{ sig: "runloop.until(function)", desc: "wait until the function says True" }, { sig: "motor.run_to_relative_position(port, position, velocity)", desc: "turn to an angle, counted from where the motor was when the program set it to 0" }],
      code: `${PRE}WAIT = 6000                            # ms

${NEAR}${DOORS}async def main():
    motor.reset_relative_position(port.A, 0)       # shut
    await runloop.until(near)
    await doors(OPEN)
    await runloop.sleep_ms(WAIT)
    await doors(0)

runloop.run(main())
`,
      check: w => passed(w, 1),
    },
    {
      title: "Wait for the tail", goal: "The doors stay open for as long as the cat stands there, and shut soon after it is through.",
      desc: "Nobody knows how long a cat will stand in a doorway. So the program asks the sensor instead of the clock. The sensor looks across in front of the doors, so when it sees nothing, the tail is still between them. That is what the last second is for. Try 100 for PAUSE.",
      ideas: ["sensor", "function", "not"],
      uses: [{ sig: "not near()", desc: "the opposite: True when near() says False" }],
      code: `${PRE}PAUSE = 1000                           # ms

${NEAR}${GONE}${DOORS}async def main():
    motor.reset_relative_position(port.A, 0)       # shut
    await runloop.until(near)
    await doors(OPEN)
    await runloop.until(gone)
    await runloop.sleep_ms(PAUSE)
    await doors(0)

runloop.run(main())
`,
      check: w => passed(w, 1),
    },
    {
      title: "Two cats", type: "Challenge", goal: "Two cats come, a slow one and a quick one. Both get through, and the hub's lights show 2.",
      desc: "The same again and again, in a loop. It counts a cat each time the doors have shut behind one.",
      ideas: ["while", "counting"],
      uses: [{ sig: "while cats < 2:", desc: "repeat as long as fewer than two cats have come" }, { sig: "light_matrix.write(text)", desc: "show a text on the hub's lights. str() turns a number into text" }],
      code: `${LIGHTS}${NEAR}${GONE}${DOORS}async def main():
    motor.reset_relative_position(port.A, 0)       # shut
    light_matrix.set_orientation(orientation.LEFT) # upright for you
    cats = 0
    while cats < 2:
        await runloop.until(near)
        await doors(OPEN)
        await runloop.until(gone)
        await runloop.sleep_ms(1000)
        await doors(0)
        cats = cats + 1
        light_matrix.write(str(cats))

runloop.run(main())
`,
      check: w => passed(w, 2) ?? (w.hub.matrix !== "2" ? `The lights show ${w.hub.matrix || "nothing"}, not 2.` : undefined),
    },
    {
      title: "Your own door", type: "Sandbox", goal: "No goal. Beep when a cat comes, let only one in, or open again when somebody comes while the doors are shutting.",
      desc: "Send a cat through with the buttons below the robot.",
      ideas: ["anything"], uses: [{ sig: "sound.beep(440, 200)", desc: "a tone, 0.2 seconds long" }],
      code: `${SOUND}${NEAR}${GONE}${DOORS}async def main():
    motor.reset_relative_position(port.A, 0)       # shut
    await runloop.until(near)
    await sound.beep(440, 200)
    await doors(OPEN)
    await runloop.until(gone)
    await runloop.sleep_ms(1000)
    await doors(0)

runloop.run(main())
`,
    },
  ],
});
export default door;
