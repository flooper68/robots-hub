import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { Thrown } from "../sim/throws";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * Two wheels lie flat on a plate, one hole apart, and an arm pushes a rolled paper dart between them. One motor turns a shaft
 * across the plate, and a pair of bevel gears at each end of the shaft turns a wheel: so the wheels always turn equally fast
 * and opposite ways. The whole plate tilts on an axle, from level to steep.
 *
 * There is no air here, so nothing glides: the dart flies like a thrown stone, and its fin keeps the nose in front (sim/dynamics.ts).
 */
const UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], RIGHT: V3 = [1, 0, 0], LEFT: V3 = [-1, 0, 0], BACK: V3 = [0, 0, -1], FRONT: V3 = [0, 0, 1];
const PLATE = orient(FRONT, RIGHT), ALONG = orient(RIGHT, BACK), UPRIGHT: V3 = [Math.PI / 2, 0, 0];
/** The plate that tilts, and the axle it tilts on. */
const DECK = 14.5, HINGE = { x: -2, y: 9.5 };
/** The two wheels, and the shaft across that turns them. */
const FORE = 8, SHAFT = DECK - 3;
/** The right side of the hub: all distances count from here. */
const ZERO = 7.5, MAT = { x: 10, z: 14 };
const PLACES = [150, 230, 310].map(mm => ({ name: `${mm / 10} cm`, mm }));

/** Where a dart came down, in words. */
const where = (t: Thrown) => t.in ? "on the mat" : t.mm < t.box[0] ? `${Math.max(1, Math.round(t.box[0] - t.mm))} mm in front of the mat` : t.mm > t.box[1] ? `${Math.max(1, Math.round(t.mm - t.box[1]))} mm behind the mat` : "beside the mat";
const flown = (w: World) => w.throws!.list;
/** The angle at which a dart left, and how fast motor B turned then. */
const tilt = (t: Thrown) => Math.round(t.from?.angle.A ?? 0), pace = (t: Thrown) => t.from?.pace.B ?? 0;
const NONE = "No dart has come down on the floor yet. The wheels have to turn forwards and fast enough before the arm pushes, the arm has to go to 45, the launcher can't point straight up, and the program has to wait until the dart has landed.";
const HAND = "The hand brings the dart back once the launcher is level and the arm is at 0 again.";
/** Why a dart came down behind the zero line, where nobody aims. */
const astray = (t: Thrown) => !t.from ? "A dart slid off the launcher before the arm pushed it. Tilt less, and leave the arm at 0 until the wheels turn."
  : pace(t) <= -20 ? "The wheels turned backwards, so the dart didn't fly towards the mat. Motor B has to turn forwards."
    : pace(t) < 20 ? "The wheels stood still, so the dart slid back down. Motor B has to turn before the arm pushes."
      : `At ${tilt(t)} degrees and this speed, a dart came down on the wrong side. Tilt less, or turn the wheels faster.`;
/** What is wrong, but first whether a dart wasn't launched at all or a launch is missing. One that comes down behind the zero line after a steep launch is a result like any other. */
const orLost = (w: World, wrong: string | undefined) => {
  const { list, pushes } = w.throws!, lost = list.find(t => t.mm < 0 && pace(t) < 20);
  if (lost) return astray(lost);
  return wrong && list.length && list.length < pushes ? `The arm pushed ${pushes} times, but only ${list.length === 1 ? "1 dart" : `${list.length} darts`} came down. After each launch, tilt back to 0 and leave the arm at 0, and wait until the hand has brought the dart back. If you tilt very far, a dart can also fall back onto the launcher.` : wrong;
};
/** The same speed for all: within a twentieth, because a motor is never quite even. */
const even = (all: Thrown[]) => { const v = all.map(pace); return Math.max(...v) - Math.min(...v) <= Math.max(...v) / 20; };
const UNEVEN = "The wheels didn't turn equally fast each time. Keep SPEED the same, and give them a second to get up to speed.";

const LAUNCH = `async def launch(angle):
    await motor.run_to_absolute_position(port.A, angle, 100)
    motor.run(port.B, SPEED)
    await runloop.sleep_ms(1000)  # the wheels get up to speed
    await motor.run_to_absolute_position(port.C, 45, 500)
    await motor.run_to_absolute_position(port.C, 0, 500)
    motor.stop(port.B)
    await motor.run_to_absolute_position(port.A, 0, 100)
    await runloop.sleep_ms(2000)  # level: the dart comes back
`;

export const dart = robot({
  id: "dart", name: "Dart launcher", time: "about 60 min", level: "Beginner+", engine: "dynamic",
  blurb: "Two wheels shoot a paper dart, and the launcher tilts from level to steep. At which angle does it get furthest?",
  build: b => {
    b.step("Foot and hub", "The hub stands on a wide plate. It is heavy and keeps the launcher on the table.",
      ["Lay a base plate 11×19 down, a short side towards you. The launcher will shoot to the right. Left and right are always as you see it from this side.",
        "Hold the hub with its lights up and its USB socket to the back. Push a grey corner with 4 pins into its front end and another one into its back end: into the lowest and the highest hole of the left-hand column. Their other pins point down.",
        "Press the hub with its corners onto the plate, the corners in the 4th row of holes from the right edge. 4 rows stay free in front of the hub and 4 behind it."],
      { check: "The hub sticks out 2 holes on the right." });
    b.add("frame", [0, 0.5, 0], { rot: PLATE, args: { l: 19, w: 11 } }, "foot");
    for (const s of [1, -1]) b.add("cornerPins", [2, 1.5, 6 * s], { rot: orient(s > 0 ? LEFT : RIGHT, UP) });
    b.add("hub", [4, 3, 0], { rot: orient(BACK, UP) }, "hub");

    b.step("Towers", "Two frames stand on the left half of the plate. They will carry the part that tilts.",
      ["A short side of a black frame 5×7 has 3 holes in its narrow edge. Push a black pin into the 1st and the 3rd of them, on both frames.",
        "Stand both frames upright on the plate, their faces to the front and the back. The pins go into the 3rd and the 5th row from the left edge: one frame in the 7th row from the front, the other one in the 7th row from the back.",
        "Push a black pin into the top hole in the left side of each frame, and press an azure Beam 7 across both pins."],
      { check: "Push gently against the towers. The beam holds them upright and the same distance apart." });
    for (const s of [1, -1]) {
      for (const x of [-3, -1]) b.pin([x, 1, 3 * s], "y");
      b.add("frame", [HINGE.x, 4.5, 3 * s], { rot: orient(UP, LEFT), args: { l: 7, w: 5 } }, s > 0 ? "towerFront" : "towerBack");
      b.pin([-4.5, 6.5, 3 * s], "x");
    }
    b.beam(7, [-5, 6.5, -3], orient(FRONT, UP), C.azure, "brace");

    b.step("Tilt motor", "A large motor stands in front of the front tower, and its rotor looks over the top.",
      ["From the front, push the short ends of two long pins into the two middle holes on the left of the front tower, and two more into those on the right. Press a yellow Beam 3 upright onto each pair.",
        "Turn the rotor of the large motor until the mark on it is in line with the one on the motor. That is the motor's zero.",
        "Hold the motor upright, its rotor at the top and towards the tower, and the cable down. Bend the cable to the left, so that it doesn't get squashed under the motor. Press the motor onto the four long pins.",
        "Go to the back tower. Push two black pins from behind into the top two holes of its right side, right as you see it from the front. Press an azure L-beam 3×5 onto them, its corner at the top and its short side to the left. Counted from the corner, the 3rd and the 5th hole of the long side go onto the pins."],
      { check: "Look from the front through the cross hole of the motor. You see the end hole of the L-beam's short side.", tip: "<b>An axle wants two holes.</b> The motor holds the front end of the long axle, and the L-beam holds the back end. In one hole alone it would hang crooked." });
    for (const x of [-4, 0]) { for (const y of [5.5, 3.5]) b.longPin([x, y, 4]); b.beam(3, [x, 3.5, 4], orient(UP, LEFT), C.yellow); }
    b.add("motorL", [HINGE.x, HINGE.y, 4.5], { rot: orient(UP, RIGHT), args: { port: "A" } }, "motorA");
    b.add("lbeam", [0, HINGE.y, -4], { rot: orient(LEFT, DOWN), args: { a: 3, b: 5, color: C.azure } }, "bearing").pin([0, 7.5, -3.5]).pin([0, 5.5, -3.5]);

    b.step("Plate that tilts", "Build the upper part on the table beside the lower one. The picture shows where it will go.",
      ["Take the other base plate 11×19, a long side towards you. Turn it over towards you, then right stays right. Push three black pins into its 4th row from the front: into the 3rd, the 7th and the 9th hole from the right edge. Do the same in the 4th row from the back.",
        "Press a long side of a magenta frame 7×11 onto each row of pins. The right end of the frames is 1 hole away from the right edge of the plate. Then turn everything over again.",
        "Find the left side of the front frame. From behind, on the side that looks at the other frame, push a black pin into the 2nd hole from the top.",
        "Press a yellow L-beam 2×4 onto it, with the 2nd hole of its long side. The long side points down and the short side to the right."],
      { check: "The cross hole of the yellow L-beam lies behind the 3rd hole of the frame. Look through both.", tip: "<b>A round hole and a cross hole.</b> An axle turns freely in the round holes of the frames. In the cross hole of the L-beam it can't, so the motor will take the whole plate with it." });
    b.add("frame", [0, DECK, 0], { rot: [-Math.PI / 2, 0, 0], args: { l: 19, w: 11 } }, "deck");
    for (const z of [2, -2]) {
      for (const x of [1, 3, 7]) b.pin([x, DECK - 0.5, z], "y");
      b.add("frame", [3, DECK - 4, z], { args: { l: 11, w: 7 } }, z > 0 ? "sideFront" : "sideBack");
    }
    b.add("lbeam", [HINGE.x, SHAFT + 1, 1], { rot: orient(RIGHT, DOWN), args: { a: 2, b: 4, color: C.yellow } }, "lock").pin([HINGE.x, SHAFT, 1.5]);

    b.step("Supports", "Each wheel will stand on an axle that goes down through the plate. A small beam under the plate gives this axle a second hole. Turn the picture to look at it from below.",
      ["The wheels will stand in the 2nd row from the right edge of the plate, one in the 2nd row from the front and one in the 2nd row from the back. From below, push two black pins into the plate, 1 and 2 holes to the left of each of these places.",
        "Press a yellow Beam 3 onto each pair of pins, its last hole under the place for the wheel."],
      { check: "Look from above through the place for each wheel. You see through the plate and the beam." });
    for (const z of [4, -4]) { for (const x of [FORE - 2, FORE - 1]) b.pin([x, DECK - 0.5, z], "y"); b.beam(3, [FORE - 2, DECK - 1, z], ALONG, C.yellow, z > 0 ? "underFront" : "underBack"); }

    b.step("Wheel motor", "One medium motor will turn both wheels. It lies on its side under the back of the plate. Turn the picture to look at it from behind.",
      ["Lay the motor on its side, the rotor to the back and the cable to the left. On its upper side there are two rows of holes. Push the short ends of three long pins into the front row.",
        "Slide a black Beam 1 onto the left pin and a yellow Beam 3 onto the two right ones.",
        "Press the motor with these pins from below into the 3rd row from the back of the plate. The pins go into the 4th, the 6th and the 12th hole from the right edge.",
        "Hold a gear with 36 teeth between the two frames, level with the rotor. Push a yellow Axle 7 from the back through the motor and the gear, until it is level with both."],
      { check: "Turn the rotor. The large gear turns in the middle between the frames and touches neither." });
    b.beam(1, [HINGE.x, DECK - 1, -3], UPRIGHT).beam(3, [4, DECK - 1, -3], ALONG, C.yellow);
    for (const x of [-2, 4, 6]) b.add("longPin", [x, DECK - 1, -3], { rot: UPRIGHT });
    b.add("motorM", [FORE - 3, SHAFT, -5.5], { rot: orient(RIGHT, DOWN), args: { port: "B" } }, "motorB");
    b.axle(7, [FORE - 3, SHAFT, -3]).gear(36, [FORE - 3, SHAFT, 0], "large");

    b.step("Shaft", "A shaft goes across under the plate, with a gear at each end for a wheel. Turn the picture to look at it from below.",
      ["Hold a gear with 12 teeth between the frames, to the right of the large gear, so that their teeth meet. Push a yellow Axle 7 through the 2nd hole from the top in the right side of the front frame, through the small gear and through the same hole of the back frame. It sticks out equally far at the front and the back.",
        "Press a gear with 20 teeth onto each end, up to the frame. Leave a hair of space, so that it doesn't rub."],
      { mechanism: "gearup", check: "Turn the large gear once. The shaft turns three times." });
    b.axle(7, [FORE, SHAFT, 0]).gear(12, [FORE, SHAFT, 0], "small");
    for (const z of [3, -3]) b.gear(20, [FORE, SHAFT, z], z > 0 ? "bevelFront" : "bevelBack");

    b.step("Wheels", "Two wheels lie flat above the plate, with a gap of 8 mm between them.",
      ["Push a red Axle 6 into each 56 mm wheel, so that it ends level with the hub of the wheel. Slide two bushes onto it, up to the wheel.",
        "Hold a gear with 12 teeth under the last hole of a yellow beam from step 5, so that its teeth go between those of the gear with 20 teeth. Push the axle of a wheel from above through the plate, the beam and the gear, until the lower bush lies on the plate. Leave a hair of space between gear and beam.",
        "Do the same on the other side."],
      { mechanism: "bevel", check: "Turn the large gear by hand. The wheels turn opposite ways, and always equally fast.", tip: "<b>One motor for both wheels.</b> With a motor each, one wheel could be a little faster, and the dart would leave crooked. Here gears join the two. 36 teeth drive 12, and then 20 drive 12: the wheels turn five times as fast as the motor." });
    for (const z of [4, -4]) {
      b.axle(6, [FORE, DECK + 0.5, z], "y").add("gear", [FORE, SHAFT + 1, z], { rot: UPRIGHT, args: { teeth: 12 } });
      b.add("bush", [FORE, DECK + 1, z], { rot: UPRIGHT }).add("bush", [FORE, DECK + 2, z], { rot: UPRIGHT });
      b.add("wheel", [FORE, DECK + 3, z], { rot: UPRIGHT, args: { d: 56, w: 14 } }, z > 0 ? "wheelFront" : "wheelBack");
    }

    b.step("Rails", "The dart lies in the groove between two rails, and they lead it between the wheels.",
      ["Lay two black Beams 9 on top of each other. Push the long ends of two long pins from below through the 2nd and the 8th hole of both. Make a second pair like this.",
        "Press both pairs onto the plate, one just in front of the middle row and one just behind it. Their left ends are in the 6th row from the left edge. The middle row stays free."],
      { check: "Lay a pencil into the groove. It points into the middle of the gap between the wheels." });
    for (const z of [1, -1]) {
      b.beam(9, [-4, DECK + 1, z], ALONG).beam(9, [-4, DECK + 2, z], ALONG, C.black, z > 0 ? "railFront" : "railBack");
      for (const x of [-3, 3]) b.add("longPin", [x, DECK + 1, z], { rot: UPRIGHT });
    }

    b.step("Arm", "A second medium motor turns an arm that pushes the dart.",
      ["The rotor of the motor will stand above the 9th hole from the left edge, in the 3rd row from the front. From above, push four black pins into the plate: in front of that hole, behind it, just to the right of it, and 7 holes to the left of it.",
        "Hold the plate from below. Turn the rotor to its zero, the two marks in line. Press the motor onto the pins, the rotor up and the cable to the left.",
        "Push a black pin into the rotor's right hole and one into its back hole. Press a yellow L-beam 2×4 onto them: the corner above the middle of the rotor, the short side to the right and the long side to the back.",
        "Push a yellow Axle 3 from above into the cross hole at the end of the long side, until it is level with the top."],
      { check: "The axle hangs down to the left of the place for the dart. Turn the arm by hand: the axle swings to the right and over the front rail. If it scrapes there, pull it up a little." });
    for (const [x, z] of [[-1, 2], [-1, 4], [0, 3], [-8, 3]]) b.pin([x, DECK + 0.5, z], "y");
    b.add("motorM", [-1, DECK + 3.5, 3], { rot: ALONG, args: { port: "C" } }, "motorC");
    b.pin([0, DECK + 4.5, 3], "y").pin([-1, DECK + 4.5, 2], "y");
    b.add("lbeam", [-1, DECK + 5, 3], { rot: ALONG, args: { a: 2, b: 4, color: C.yellow } }, "arm");
    b.axle(3, [-1, DECK + 4, 0], "y");

    b.step("Onto the towers", "One long axle joins the two parts. Two people can do this better than one.",
      ["Look at the top of the large motor: the two marks are still in line. If not, turn its rotor back.",
        "Somebody holds the upper part level above the towers, its wheels to the right. The two magenta frames go down between the towers, until the cross hole at the lower end of the yellow L-beam is in line with the rotor of the large motor and with the end hole of the azure L-beam. Look through from the front.",
        "Push a red Axle 12 from the front through the large motor. Slide a bush onto it, then go on through the front frame, the cross hole of the yellow L-beam and the back frame. Slide the second bush on, and push the axle into the azure L-beam, until its front end is level with the motor."],
      { check: "Tilt the plate by hand: the wheels go up and nothing rubs. Without power the motor holds it only a little, so the wheels may sink when you let go." });
    b.axle(12, [HINGE.x, HINGE.y, 1.5], "z").bush([HINGE.x, HINGE.y, 3]).bush([HINGE.x, HINGE.y, -3]);

    b.add("dart", [3.3, DECK + 3, 0], { args: { l: 8 }, prop: true }, "dart");
    b.add("mat", [ZERO + PLACES[1].mm / 8 + MAT.x / 2, 0, 0], { args: MAT, prop: true }, "mat");
    b.add("ruler", [ZERO, 0, 10], { args: { cm: 40 }, prop: true }, "ruler");
  },
  throws: { ask: "Mat at", ball: "dart", box: "mat", zero: ZERO, places: PLACES, first: 1, back: { A: [-3, 3], C: [-15, 15] }, push: "C" }, // at 4 degrees the dart has moved with the plate already, and the hand would take it away
  camera: { pos: [38, 36, 44], target: [2, 10, 0] },
  programCamera: { pos: [44, 44, 74], target: [23, 8, 0] },
  done: "Every part is in. Now make a dart. Cut a strip of thin card, 5.5 cm wide and 30 cm long, and roll it tightly round a pencil, until it is 12 mm thick. Tape the roll, then take the pencil out. Press the edge of the tail in a little, all the way round. Stick a small paper cone to the front. Stick one fin of paper to the top, 1 cm high and half a centimetre in front of the tail, so that the arm doesn't touch it. Put the dart into the groove, its tail against the axle of the arm. For the target, cut a mat of paper, 8 cm by 11 cm. Lay a ruler on the floor in front of the launcher, pointing to the right, its 0 level with the right side of the hub. Lay the mat behind the ruler, in line with the groove, a long side towards the launcher and 23 cm from the 0. Somebody has to bring the dart back between two launches: change 2000 in the programs to 8000, and wait until the wheels stand still. Never aim at a face, and keep fingers and hair away from the wheels.",
  controls: [
    { port: "A", label: "Tilt, motor A", min: 0, max: 75, from: "Onto the towers" }, { port: "B", label: "Wheels, motor B", min: 0, max: 360, from: "Wheels" }, { port: "C", label: "Arm, motor C", min: 0, max: 45, from: "Arm" },
  ],
  demos: [
    { caption: "One motor turns both wheels, one clockwise and the other one anticlockwise.", code: "motor.run(port.B, 200)\n    await runloop.sleep_ms(3000)\n    motor.stop(port.B)", from: "Wheels" },
    { caption: "The large motor tilts everything above the towers.", code: "await motor.run_to_absolute_position(port.A, 60, 60)\n    await runloop.sleep_ms(500)\n    await motor.run_to_absolute_position(port.A, 0, 60)", from: "Onto the towers" },
  ],
  components: [
    { name: "Hub", group: "Stand", job: "The computer and battery. It is heavy and stands low, so the launcher doesn't tip over.", tags: ["hub"] },
    { name: "Towers", group: "Stand", job: "Carry everything that tilts. The axle turns nearly 8 cm above the floor.", tags: ["towerFront", "towerBack", "brace"] },
    { name: "Tilt motor", group: "Tilt", port: "A", job: "Tilts the plate and holds it there. 0 is level, 90 would be straight up.", tags: ["motorA"] },
    { name: "Upper plate", group: "Tilt", job: "Carries the wheels, the rails and the arm. The long axle takes it along through the yellow L-beam.", tags: ["deck", "sideFront", "sideBack", "lock"] },
    { name: "Wheel motor", group: "Wheels", port: "B", job: "Turns the shaft, and the shaft turns both wheels.", tags: ["motorB"] },
    { name: "Shaft", group: "Wheels", job: "Runs across under the plate. A pair of gears at each end sends the turning round the corner to a wheel.", tags: ["large", "small", "bevelFront", "bevelBack"] },
    { name: "Wheels", group: "Wheels", job: "Their tyres press on the dart from both sides and throw it. Five turns for each turn of the motor.", tags: ["wheelFront", "wheelBack"] },
    { name: "Rails", group: "Arm", job: "Hold the dart in line with the gap between the wheels.", tags: ["railFront", "railBack"] },
    { name: "Arm motor", group: "Arm", port: "C", job: "Swings the arm to the right and back again.", tags: ["motorC"] },
    { name: "Arm", group: "Arm", job: "Pushes the dart between the wheels. When the plate is steep, it also keeps the dart from sliding down.", tags: ["arm"] },
  ],
  readouts: w => { const t = w.throws?.list, last = t?.[t.length - 1]; return [{ label: "Last launch", value: last ? `${tilt(last)}°: ${Math.round(last.mm)} mm, ${where(last)}` : "none yet" }]; },
  programs: [
    {
      title: "One launch", goal: "The dart lands on the mat.",
      desc: "First the large motor tilts the launcher. Then the wheels get up to speed, and the arm pushes the dart between them. Try ANGLE = 20 and ANGLE = 60. Each dart leaves a spot with its number on the floor, and one beside the ruler, where you can read how far it got. If one flies past the end of the ruler, Last launch still says how far. This dart doesn't glide like a paper plane with wings: it flies like a thrown stone, and its fin only keeps the nose in front.",
      ideas: ["angle", "motor speed", "one after the other"],
      uses: [{ sig: "motor.run_to_absolute_position(port.A, ANGLE, 100)", desc: "tilt the launcher. 0 is level, 90 would be straight up" }, { sig: "motor.run(port.B, SPEED)", desc: "turn both wheels until the program says something else. SPEED is in degrees a second" }],
      code: `from hub import port
import motor, runloop

SPEED = 600     # degrees a second
ANGLE = 45

async def main():
    await motor.run_to_absolute_position(port.A, ANGLE, 100)
    motor.run(port.B, SPEED)
    await runloop.sleep_ms(1000)  # the wheels get up to speed
    await motor.run_to_absolute_position(port.C, 45, 500)
    await motor.run_to_absolute_position(port.C, 0, 500)
    motor.stop(port.B)
    await runloop.sleep_ms(1000)  # the dart lands

runloop.run(main())
`,
      check: w => { const last = flown(w).at(-1); return !last ? NONE : last.mm < 0 ? astray(last) : last.in ? undefined : `The dart came down ${where(last)}. Change ANGLE or SPEED a little and try again.`; },
    },
    {
      title: "The best angle", goal: "Launch at four or more angles and the same speed. One of the angles in between gets furthest.",
      desc: "Level, the dart is quick over the floor, but it soon falls. Steep, it stays up long, but hardly moves forward. Somewhere between the two it gets furthest. Read the spots beside the ruler and write down the angle and the distance of each. Which angle would you try next to get even further? From the ground and without air, 45 degrees would be best. This launcher stands above the floor, so a flatter launch gets further.",
      ideas: ["function", "list", "for", "fair test"],
      uses: [{ sig: "for angle in ANGLES:", desc: "take the numbers of the list one after the other" }, { sig: "await launch(angle)", desc: "one whole launch at this angle. It is written once, under def" }],
      code: `from hub import light_matrix, port
import motor, runloop

SPEED = 600     # the same for all: a fair test
ANGLES = [0, 20, 40, 60]

${LAUNCH}
async def main():
    for angle in ANGLES:
        light_matrix.write(str(angle))
        await launch(angle)

runloop.run(main())
`,
      check: w => orLost(w, (() => {
        const all = [...flown(w)].sort((a, b) => tilt(a) - tilt(b)), angles = all.reduce<number[]>((kept, t) => (kept.length && tilt(t) - kept[kept.length - 1] < 5 ? kept : [...kept, tilt(t)]), []);
        if (!all.length) return NONE;
        if (angles.length < 4) return `Launch at four angles or more, each at least 5 degrees from the next one. So far ${angles.length === 1 ? "there is only one" : `there are ${angles.length}`}. ${HAND}`;
        if (!even(all)) return UNEVEN;
        const best = all.reduce((a, b) => (b.mm > a.mm ? b : a));
        if (tilt(best) === tilt(all[0]) && tilt(best) <= 5) return "The level launch got furthest: slow wheels send the dart down before it can use the height. Turn the wheels faster, or give them a second to get up to speed. Then an angle in between gets furthest.";
        return tilt(best) === tilt(all[0]) ? `The flattest launch, at ${tilt(best)} degrees, got furthest. Try a flatter one too, so that you know where it gets shorter again.` : tilt(best) === tilt(all[all.length - 1]) ? `The steepest launch, at ${tilt(best)} degrees, got furthest. Try a steeper one too, so that you know where it gets shorter again.` : undefined;
      })()),
    },
    {
      title: "Low and steep", goal: "Two darts land on the mat, at the same speed: one launched low and one at least 25 degrees steeper.",
      desc: "For most distances there are two angles. The low dart takes the short way and is there soon. The steep one goes up first and comes down on the same place later. Choose “15 cm” under the picture and look for the two angles again. For this place, even a level dart goes too far at this speed: which other number can you change?",
      ideas: ["comparing", "function", "trying out"],
      uses: [{ sig: "await launch(STEEP)", desc: "the same launch again, only the angle is different" }],
      code: `from hub import port
import motor, runloop

SPEED = 600
LOW = 0
STEEP = 45

${LAUNCH}
async def main():
    await launch(LOW)
    await launch(STEEP)

runloop.run(main())
`,
      check: w => orLost(w, (() => {
        const all = flown(w), hits = all.filter(t => t.in);
        if (!all.length) return NONE;
        if (all.length < 2) return `There was only one launch. It should be two. ${HAND}`;
        const pair = hits.flatMap(a => hits.filter(b => tilt(b) - tilt(a) >= 25).map(b => [a, b]));
        if (pair.some(even)) return undefined;
        if (pair.length) return UNEVEN;
        const miss = all.find(t => !t.in);
        return miss ? `The dart launched at ${tilt(miss)} degrees came down ${where(miss)}.` : "The darts hit the mat, but their angles are too close together. One should be at least 25 degrees steeper than the other one.";
      })()),
    },
    {
      title: "Your own game", type: "Sandbox", goal: "No goal. Lay the mat where you like and hit it.",
      desc: "Choose a place for the mat with the buttons under the picture and guess the angles. How many darts do you need? With the real robot you can draw rings on the mat and give each one its own points.",
      ideas: ["list", "for", "trying out"],
      uses: [{ sig: "ANGLES = [15, 25]", desc: "one launch for each number in the list. You can write more of them" }],
      code: `from hub import light_matrix, port
import motor, runloop

SPEED = 600
ANGLES = [15, 25]     # one launch for each number

${LAUNCH}
async def main():
    for angle in ANGLES:
        light_matrix.write(str(angle))
        await launch(angle)

runloop.run(main())
`,
    },
  ],
});
export default dart;
