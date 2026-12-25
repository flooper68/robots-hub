import { r0, r1 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { V3 } from "./types";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * The hub is the beam of a balance. It hangs between two stands on two smooth pins, with the motor under it, so its
 * weight lies below the pivot and it always comes back to one place. The tray sticks out on the left. An arm on the
 * motor swings two wheels to the side until the hub is level. The hub feels that itself, with its tilt sensor.
 *
 * Empty, the motor's long end makes the right side heavy, and the arm has to stand about 33 degrees to the left. Every
 * gram on the tray moves it about 2.5 degrees to the right. It goes by the sine of the angle, but from 33 to -33 degrees
 * that is as good as a straight line: half a gram out at most.
 *
 * Layers from the middle to the front: 3.5 the hub's side, 4 the frame that holds the motor, 5 the rails of the tray and
 * the L-beam it all hangs by, 6 the stand, 7 and 8 the arm, 8.5 … 12 the wheels. The same to the back, without an arm.
 */
const UP: V3 = [0, 1, 0], PIVOT = 14.5, ROW = PIVOT - 1, ROTOR = ROW - 4, TRAY = -8, SIDE = 4;
/** What somebody puts on the tray. All the same size, so that nobody can see which is the heaviest. */
export const THINGS = [{ tag: "red", name: "Red", color: "#e5484d", grams: 8 }, { tag: "green", name: "Green", color: "#30a46c", grams: 22 }, { tag: "blue", name: "Blue", color: "#3e63dd", grams: 12 }];

/** How far the right side is up, in degrees. */
const lean = (w: World) => w.tilt()[1];
const arm = (w: World) => w.hub.angles().B ?? 0;
const level = (w: World) => (Math.abs(lean(w)) > 1 ? `The hub leans ${r1(Math.abs(lean(w)))}° to the ${lean(w) > 0 ? "left" : "right"}.` : undefined);
/** What was put on the tray, in grams, one after the other. */
const weighed = (w: World) => (w.pan?.was ?? []).map(k => THINGS[k].grams);
const shows = (w: World, want: number, within = 0) => (/^\d+$/.test(w.hub.matrix) && Math.abs(+w.hub.matrix - want) <= within ? undefined : `The lights show ${w.hub.matrix || "nothing"}, not ${want}.`);

const PRE = `from hub import light_matrix, motion_sensor, port
import motor, orientation, runloop

light_matrix.set_orientation(orientation.LEFT)   # upright for you
`, LEAN = `
def lean():            # in tenths of a degree
    return motion_sensor.tilt_angles()[1]

async def level():
    calm = 0
    while calm < 6:    # until level 6 times in a row
        motor.run(port.B, -lean() // 2)
        calm = calm + 1 if abs(lean()) < 5 else 0
        await runloop.sleep_ms(50)
    motor.stop(port.B)
    return motor.relative_position(port.B)

async def change():    # until something goes on or off
    while abs(lean()) < 20:
        await runloop.sleep_ms(10)
`, program = (main: string, more = "") => `${PRE}${more}${LEAN}
async def main():
${main}
runloop.run(main())
`;

export const scale = robot({
  id: "scale", name: "Scale", time: "about 40 min", level: "Beginner+", engine: "dynamic",
  blurb: "The hub hangs like the beam of a balance. An arm with two wheels brings it level, and the angle of the arm tells you how many grams are on the tray.",
  build: b => {
    b.step("Pins in the hub", "The hub is the beam of the scale. Eight long pins will hold everything that hangs on it.",
      ["Lay the hub flat, its lights up and its USB socket on the right. The long side towards you is the front.", "Push the short end of a long pin into the lowest hole of both columns on the front, and into the two single holes between them.", "Do the same on the back."],
      { check: "Four long pins stick out of the front in one row, and four out of the back. Each sticks out 2 holes." });
    b.add("hub", [0, ROW + 1.5, 0], {}, "hub");
    const long = (x: number, s: number) => b.add("longPin", [x, ROW, 4 * s], s < 0 ? { rot: [Math.PI, 0, 0] } : {});
    for (const s of [1, -1]) for (const x of [-4, -2, 2, 4]) long(x, s);

    b.step("Frames and hooks", "A frame hangs down on each side. The front one will hold the motor. The two azure L-beams are the hooks that the scale hangs by.",
      ["Take a magenta frame 7×11. Counted from the left, press the first, second, fourth and fifth hole of its long side, the corner included, onto the four front pins. The rest of the frame hangs below the hub.", "Lay the long leg of an azure L-beam 3×5 along the top of the frame, its short leg on the left, pointing up. The corner counts as the first hole: press the third and the fifth hole of the long leg onto the two pins on the right.", "Put the other frame and the other L-beam on the back in the same places. They sit right behind the front ones."],
      { check: "Both short legs stand upright, one behind the other, in the middle of the hub. The two pins on the left still stick out 1 hole on each side." });
    for (const s of [1, -1]) {
      b.add("frame", [1, ROW - 3, 4 * s], { args: { l: 11, w: 7 } }, s < 0 ? "backFrame" : "frontFrame");
      b.add("lbeam", [0, ROW, 5 * s], { rot: orient(UP, [1, 0, 0]), args: { a: 3, b: 5 } }, s < 0 ? "backHook" : "hook");
    }

    b.step("Motor", "The motor hangs under the hub. Its weight pulls the scale back when it leans.",
      ["Look from the front. On the right side of the front frame, count the holes from the top, the corner included: you need the second and the fourth. You also need the hole to the left of the fourth, in the bottom side. Push a black pin into each of the three from behind.", "Hold the large motor level behind the frame, its rotor facing you and its cable on the right. Press it onto the three pins."],
      { check: "The rotor looks out through the frame, straight below the short leg of the L-beam.", tip: "<b>Heavy at the bottom.</b> Most of the weight hangs below the pivot, the point that the scale turns on. So it swings back like a pendulum and doesn't tip over." });
    for (const [x, y] of [[6, 2], [6, -2], [4, -2]]) b.pin([x, ROTOR + y, 3.5]);
    b.add("motorL", [0, ROTOR, 3.5], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { port: "B" } }, "motor");

    b.step("Tray", "A frame on two rails, out on the left.",
      ["Lay a yellow Beam 3 along the outside of each short side of a black frame 5×7.", "Push a long pin through each end hole of the yellow beams into the frame, so that 1 hole sticks out.", "Hold the tray to the left of the hub, one yellow beam in front and one at the back.", "Take a black Beam 9 for the front. Counted from the left, press its second and fourth hole onto the pins of the tray, and its seventh and ninth hole onto the two free pins of the hub. Do the same at the back."],
      { check: "The tray is right next to the hub and level with the top of the frames.", tip: "<b>Far from the pivot.</b> The middle of the tray is 8 holes from the pivot, so a few grams there are enough to tip the hub." });
    b.add("frame", [TRAY, ROW, 0], { rot: orient([0, 0, 1], [1, 0, 0]), args: { l: 7, w: 5 } }, "tray");
    for (const s of [1, -1]) {
      b.beam(3, [TRAY - 1, ROW, 4 * s], [0, 0, 0], PLASTIC.yellow);
      for (const x of [-1, 1]) long(TRAY + x, s);
      b.beam(9, [-10, ROW, 5 * s], [0, 0, 0], PLASTIC.black, s < 0 ? "backRail" : "rail");
    }

    b.step("Back stand", "A wide foot and the first of two uprights. The pin at the top is the pivot.",
      ["Put the hub aside. The picture shows where it will hang.", "Lay the base plate 11×19 on the table, a long side towards you. Its back edge has nine holes. Counted from the left, push a black pin into the second, the fifth and the seventh.", "Stand an azure frame 11×15 upright behind the plate. Its lower side has six holes, the corners included. Press the first, the fourth and the sixth onto the three pins.", "From the front, push a smooth pin into the fourth hole from the left of the upper side."],
      { check: "The smooth pin points towards you, straight above the middle pin in the plate." });
    b.add("frame", [0, 0.5, 0], { rot: [-Math.PI / 2, 0, 0], args: { l: 19, w: 11 } }, "plate");
    for (const x of [-6, 0, 4]) b.pin([x, 0.5, -5.5]);
    b.add("frame", [-1, 7.5, -6], { rot: orient(UP, [-1, 0, 0]), args: { l: 15, w: 11 } }, "backStand");
    b.add("smoothPin", [0, PIVOT, -5.5], {}, "backPivot");

    b.step("Front stand", "The second upright. When it is on, the scale hangs freely between the two.",
      ["Push three black pins into the front edge of the plate, in the same places as at the back.", "Lay the other azure frame 11×15 in front of you, a short side towards you. On its left side and on its right side, count the holes from the bottom, the corner included: push a black pin into the fifth and the sixth. Press the second and the fourth hole of a magenta Beam 5 onto each pair of pins.", "Push a smooth pin into the third hole from the left of the upper side, the corner included, on the same side of the frame as the magenta beams. When you turn the frame round, it is the fourth from the left.", "Hang the hub on the back stand: the smooth pin goes into the middle hole of the short leg of the back L-beam. Hold it there.", "Bring the frame to the front, the magenta beams on the inside. Its smooth pin goes into the middle hole of the short leg of the front L-beam, and its lower side onto the three pins."],
      { check: "Push the tray down with a finger. It stops when a black rail lies on a magenta beam. Let go, and the hub swings back.", tip: "<b>Smooth pins</b> turn easily. Black pins would hold the hub wherever you put it, and it couldn't feel a few grams." });
    for (const x of [-6, 0, 4]) b.pin([x, 0.5, 5.5]);
    b.add("frame", [-1, 7.5, 6], { rot: orient(UP, [-1, 0, 0]), args: { l: 15, w: 11 } }, "stand");
    b.add("smoothPin", [0, PIVOT, 5.5], {}, "pivot");
    for (const x of [-6, 4]) { for (const y of [8.5, 10.5]) b.pin([x, y, 5.5]); b.beam(5, [x, 7.5, 5], orient(UP, [-1, 0, 0]), PLASTIC.magenta, x < 0 ? "stop" : "rightStop"); }

    b.step("Arm", "An arm with two wheels as a weight. The motor swings it to the side that needs more.",
      ["Turn the rotor until the mark on it is in line with the one on the motor. That is the motor's zero.", "Push an Axle 5 through the open frame into the rotor, until three and a half holes stick out. Slide on two grey bushes.", "Push the cross hole of a yellow L-beam 2×4 onto the axle, its long leg pointing down from the hub, its short leg to the left.", "Push two black pins into the front of that L-beam: one into the corner and one into the hole above it.", "Hold another L-beam 2×4 with its corner at the top and its short leg to the right. Its cross hole is at the bottom. From the front, push an Axle 5 through the cross hole until half a hole sticks out at the back. Put a yellow half bush on that end.", "Keep the L-beam that way round, the long end of the axle towards you. Press the corner and the hole below it onto the two pins.", "Push two 56 mm wheels onto the axle, one against the other."],
      { mechanism: "balance", check: "The right side of the hub is lower, because the motor is heavier on that side. The arm leans with the hub. The wheels are clear of the table.", tip: "<b>Weight times distance.</b> The further out the arm brings the wheels, the more they push their side down. That is how two wheels can balance many different weights." });
    b.axle(5, [0, ROTOR, 5.4]).bush([0, ROTOR, 5]).bush([0, ROTOR, 6]);
    b.add("lbeam", [0, ROTOR - 3, 7], { rot: orient([-1, 0, 0], UP), args: { a: 2, b: 4 } }, "arm");
    for (const y of [2, 3]) b.pin([0, ROTOR - y, 7.5]);
    b.add("lbeam", [0, ROTOR - 2, 8], { rot: orient([1, 0, 0], [0, -1, 0]), args: { a: 2, b: 4 } }, "armEnd");
    b.axle(5, [0, ROTOR - 5, 9.5]).add("halfBush", [0, ROTOR - 5, 7.25]);
    b.add("wheel", [0, ROTOR - 5, 9.375], { args: { d: 56, w: 14 } }, "wheel").add("wheel", [0, ROTOR - 5, 11.125], { args: { d: 56, w: 14 } }, "frontWheel");
    THINGS.forEach((t, k) => b.add("block", [-17, SIDE / 2, 6 * (k - 1)], { args: { x: SIDE, y: SIDE, z: SIDE, loose: 1, color: t.color, density: t.grams / 0.54 / SIDE ** 3 }, prop: true }, t.tag));
  },
  rubs: { pivot: 0.2 },
  pan: { ask: "Put on the tray", on: "tray", place: [TRAY, ROW + 0.5 + SIDE / 2, 0], things: THINGS.map(({ grams: _, ...t }) => t), visitors: [0, 1, 2], wait: 1.5 },
  camera: { pos: [-2, 32, 44], target: [-5, 8.5, 0] },
  done: "Every part is in. Tuck the cable up so that it touches neither the stand nor the arm. Then put a finger on the tray and press very lightly: the hub moves at once. Swing the wheels out to the left by hand and look for the place where the empty scale is level. The blocks on screen are only scenery. The tray is open in the middle, so lay a piece of card on it before you start a program, and then weigh small things of your own, such as an eraser or a few coins. If the hub sticks, tap the table.",
  controls: [{ port: "B", label: "Arm, motor B", min: -75, max: 75, from: "Arm" }],
  demos: [
    { caption: "The arm swings to the left until the empty hub is level, and back.", code: "await motor.run_for_degrees(port.B, 33, 60)\nawait runloop.sleep_ms(1500)\nawait motor.run_for_degrees(port.B, -33, 60)", from: "Arm" },
  ],
  components: [
    { name: "Hub", group: "Beam", job: "The beam of the balance. Its tilt sensor feels which side is lower, and its lights show the grams.", tags: ["hub"] },
    { name: "Tray", group: "Beam", job: "Holds what you weigh, 8 holes from the pivot.", steps: ["Tray"] },
    { name: "Motor", group: "Beam", port: "B", job: "Swings the arm and knows its angle to a degree. Its own weight keeps the scale from tipping over.", tags: ["motor"] },
    { name: "Arm", group: "Beam", job: "Two wheels, 36 g together, 5 holes from the rotor. Further out they push their side down more.", steps: ["Arm"] },
    { name: "Hooks", group: "Pivot", job: "Two L-beams that the scale hangs by, each on one smooth pin.", tags: ["hook", "backHook"] },
    { name: "Stands", group: "Pivot", job: "Two uprights on a wide plate. The magenta beams stop the scale when the tray is about 10 degrees down, or the other side about 20.", steps: ["Back stand", "Front stand"] },
  ],
  readouts: w => [{ label: "On the tray", value: w.pan?.on === null || !w.pan ? "nothing" : `${THINGS[w.pan.on].grams} g` }, { label: "Arm", value: `${r0(arm(w))}°` }, { label: "Hub", value: Math.abs(lean(w)) < 0.5 ? "level" : `${r1(Math.abs(lean(w)))}° down on the ${lean(w) > 0 ? "left" : "right"}` }],
  programs: [
    {
      title: "Bring it level", goal: "The arm brings the empty hub level, and again each time a block goes onto the tray or comes off.",
      desc: "The program reads how the hub leans, twenty times a second. The more it leans, the faster the arm goes to the other side, so it slows down by itself as the hub comes level. The smile means that it is level. On screen somebody puts three blocks on the tray, one at a time. You can do it yourself with the buttons under the picture.",
      ideas: ["feedback", "function", "while"],
      uses: [{ sig: "motion_sensor.tilt_angles()[1]", desc: "how far the hub leans, in tenths of a degree. When the tray is down it is more than 0, when the motor's side is down it is less" }, { sig: "motor.run(port.B, -lean() // 2)", desc: "the arm's speed is half that number, in degrees a second. The minus sends the arm away from the side that is down. If your arm goes the wrong way, put a minus in front of motion_sensor, in the line under def lean()" }],
      code: program(`    await level()
    light_matrix.show_image(light_matrix.IMAGE_HAPPY)
    for thing in range(3):
        for way in ["on", "off"]:
            await change()
            light_matrix.clear()
            await level()
            light_matrix.show_image(light_matrix.IMAGE_HAPPY)
`),
      check: w => level(w) ?? (weighed(w).length < 3 ? `Only ${weighed(w).length} blocks were on the tray.` : undefined),
    },
    {
      title: "How many grams", goal: "The lights show the weight of each block, to within 1 gram.",
      desc: "First the scale finds out where the arm stands when the tray is empty. A block makes the arm turn from there, about 2.5 degrees for every gram, so the program divides the turn by 2.5. For your own scale, weigh something on a kitchen scale first, then change GRAM until both say the same. It can weigh from about 4 to 30 grams. It doesn't notice less than that. A little more than 30 comes out too high, and from about 38 grams the arm goes right round and never gets the hub level.",
      ideas: ["measuring", "variable", "division"],
      uses: [{ sig: "return motor.relative_position(port.B)", desc: "level() gives back the angle of the arm once the hub is level" }, { sig: "round((empty - await level()) / GRAM)", desc: "how far the arm turned, divided by the degrees for one gram, to the nearest whole number" }],
      code: program(`    empty = await level()
    for thing in range(3):
        await change()
        light_matrix.clear()
        grams = round((empty - await level()) / GRAM)
        print(grams, "grams")
        await light_matrix.write(str(grams))
        await change()
        await level()
`, `
GRAM = 2.5      # degrees of the arm for one gram
`),
      check: w => shows(w, weighed(w).at(-1) ?? 0, 1),
    },
    {
      title: "Which is the heaviest?", goal: "Weigh three blocks. At the end the lights show which one was the heaviest: 1, 2 or 3.",
      desc: "The blocks are all the same size, so you can't see which is the heaviest. The program doesn't need grams for this. It remembers the furthest turn of the arm so far, and which block it was. Guess before you run it.",
      ideas: ["comparing", "if", "variable"],
      uses: [{ sig: "if turn > most:", desc: "only when this block turned the arm further than every one before it" }],
      code: program(`    empty = await level()
    most = 0
    for number in [1, 2, 3]:
        await change()
        turn = empty - await level()
        print("Block", number, "turned the arm", turn, "degrees")
        if turn > most:
            most = turn
            heaviest = number
        await change()
        await level()
    light_matrix.write(str(heaviest))
`),
      check: w => { const all = weighed(w); return shows(w, all.indexOf(Math.max(...all)) + 1); },
    },
    {
      title: "Without the arm", type: "Challenge", goal: "Once the empty hub is level, the arm stays still. The lean alone tells the weight, to within 1 gram, or the lights show ! for too heavy.",
      desc: "The heavier the thing, the further the hub leans: about 0.65 degrees for every gram. That is quicker, but the stops end it at 10 degrees, so anything over 14 grams is too heavy. The arm can weigh twice as much. Try the same thing both ways on your own scale. Which one is closer to a kitchen scale?",
      ideas: ["measuring", "if", "comparing"],
      uses: [{ sig: "await runloop.sleep_ms(1500)", desc: "wait until the hub has stopped swinging" }, { sig: "lean() / GRAM", desc: "GRAM is now the lean for one gram, in tenths of a degree" }],
      code: program(`    await level()
    for thing in range(3):
        await change()
        await runloop.sleep_ms(1500)
        if lean() > MOST:
            light_matrix.write("!")
        else:
            light_matrix.write(str(round(lean() / GRAM)))
        while lean() > 15:
            await runloop.sleep_ms(10)
        await runloop.sleep_ms(1500)
`, `
GRAM = 6.5      # tenths of a degree for one gram
MOST = 95       # more than this is the stop
`),
      check: w => { const last = weighed(w).at(-1) ?? 0; return last > 14 ? (w.hub.matrix === "!" ? undefined : "The lights don't show that it is too heavy.") : shows(w, last, 1); },
    },
  ],
});
export default scale;
