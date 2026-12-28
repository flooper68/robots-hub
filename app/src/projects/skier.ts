import { at, meet, Q, turn, type XY } from "../library/build";
import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * A skier with the hub as its body. One large motor turns one axle with a crank at each end, both pointing the same way.
 * Each crank moves a pole as the four-legged walker moves a back leg: crank 1, crank axle to rocker pivot 6, rocker 5, crank
 * pin to knee 5, crank pin to the pole's tip 10. The tip goes back below the level of the skis and forwards above it. While it
 * is down, the poles carry most of the weight and stay where they are, so the body goes forwards.
 *
 * Layers, from the middle outwards: motor -1.5 … 1.5, its beam and the tips of the skis 2, side beams and skis 3, legs 4,
 * cranks and rockers 5, poles 6. The motor's beam is fixed to a leg by two pins, so it belongs to the body and not to a chain.
 */
const PIVOT = 6, ARM = 5, TIP = 10, G = 0.47, Y = G + 8, SIDES = [1, -1];
/** The hill: how high it is, where its edge is, how steep it is, and where the finish is. */
const H = 9, EDGE = 20, HILL = (15 * Math.PI) / 180, FOOT = EDGE + H / Math.tan(HILL), FINISH = 88, RIDGE = 0.7;
const pose = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements; return { x: e[12] * 8, up: e[5], yaw: (Math.atan2(-e[2], e[0]) * 180) / Math.PI }; };
/** Whole turns of the cranks forwards. */
const turns = (w: World) => Math.max(0, Math.floor(-(w.hub.angles().A ?? 0) / 360 + 0.01));
/** Where the skier stands on the level snow at the bottom, in mm. */
const BOTTOM = (FOOT + 4.5) * 8 - 40;
/** How far the motor has turned in the last second of the program, or in so many seconds. Minus is forwards. */
const lately = (w: World, seconds = 1) => (w.hub.angles().A ?? 0) - (w.trail?.when(w.hub.time - seconds)[0] ?? 0);
/** How fast the skier moves, in holes a second. */
const pace = (w: World) => w.dyn?.pace(w.mech.root) ?? 0;
const fell = (w: World) => (pose(w).up < 0.8 ? "The skier has fallen over. Try it more slowly." : undefined);

const HEAD = `from hub import port, motion_sensor
import motor, runloop

def lean():
    return abs(motion_sensor.tilt_angles()[1] - level)

def on_the_hill():
    return lean() > 80
`;

export const skier = robot({
  id: "skier", name: "Skier", time: "about 40 min", level: "Intermediate", engine: "dynamic",
  blurb: "A skier pushes itself along with two poles. When the hub feels that the ground slopes down, it lifts the poles and glides down the hill.",
  build: b => {
    const long = (pos: V3, s: number, part = "smoothLongPin") => b.add(part, pos, s < 0 ? { rot: [0, Math.PI, 0] } : {});
    b.step("Hub and legs", "The hub is the skier's body. It will stand on its end, on four long legs.",
      ["Lay the hub flat, its lights up. The end without the USB socket will be the bottom.",
        "Push three black pins into each long side, near that end: into the lowest and the top hole of the column of three, and into the single hole next to it.",
        "Press a black Beam 15 onto the two lower pins on each side, with its 13th and its 15th hole. Its long part sticks out past the bottom end.",
        "Press the end hole of an azure Beam 13 onto the third pin on each side. It points the same way as the black one. It can still swing; the skis will hold it."],
      { check: "Four legs stick out past the bottom of the hub, and their ends are level." });
    b.add("hub", [-4.5, Y + 8, 0], { rot: orient([0, 1, 0], [1, 0, 0]) }, "hub");
    for (const s of SIDES) {
      b.beam(15, [-6, G, s * 4], [0, 0, Q], C.black, s > 0 ? "legR" : "legL");
      b.beam(13, [-4, G, s * 4], [0, 0, Q], C.azure, s > 0 ? "shinR" : "shinL");
      for (const p of [[-6, Y + 4], [-6, Y + 6], [-4, Y + 4]]) b.pin([p[0], p[1], s * 3.5]);
    }

    b.step("Skis", "Two long skis. They reach further to the front than to the back.",
      ["Push two black pins into the 13th and the 15th hole of a black Beam 15. Press a black Beam 9 onto them, with its 2nd and its 4th hole, so that it sticks out past the end. That is a ski. Build a second one the same. Turned over, it fits the other side.",
        "Push a black pin into the bottom hole of each leg, from the inner side.",
        "Press a ski onto the two pins on each side, with its 5th and its 7th hole from the back. The Beam 9 is on the inner side, at the front: the side with the hub's lights."],
      { check: "Stand the skier on the table. Both skis lie flat, and it doesn't rock.", tip: "The skis are long at the front. When the poles push, the back of the skis lifts a little, and <b>the front holds the skier up</b>. With much shorter skis it would fall on its nose." });
    for (const s of SIDES) {
      b.beam(15, [-10, G, s * 3], [0, 0, 0], C.black, s > 0 ? "skiR" : "skiL");
      for (const x of [-6, -4]) b.pin([x, G, s * 3.5]);
      b.beam(9, [1, G, s * 2], [0, 0, 0], C.black, s > 0 ? "tipR" : "tipL");
      for (const x of [2, 4]) b.pin([x, G, s * 2.5]);
    }

    b.step("Side beams", "A beam on the inner side of each pair of legs. Its front end will hold the axle.",
      ["Push a black pin into the 9th hole from below of each azure leg, from the inner side.",
        "Press an azure Beam 7 onto each pin with its 3rd hole. Its long end points to the front.",
        "From the outside, push the long end of a smooth long pin through the 9th hole from below of each black leg and into the back end hole of the side beam, up to the ring."],
      { check: "The two beams are level and reach equally far to the front." });
    for (const s of SIDES) { b.beam(7, [-6, Y, s * 3], [0, 0, 0], C.azure, s > 0 ? "sideR" : "sideL"); b.pin([-4, Y, s * 3.5]); long([-6, Y, s * 4], s); }

    b.step("Motor", "One large motor under the hub moves both poles.",
      ["Lay the large motor down with the turning part, the rotor, facing up and its cable to the left. Its face has two rows of three holes. Push a black pin into the hole at the left end of each row, next to the cable.",
        "Press a magenta Beam 5 across onto the two pins, with its end holes.",
        "Push the short end of a blue long pin into its 2nd and its 4th hole, up to the ring. Slide a black Beam 1 onto each.",
        "Turn the skier so that you look at its back, the side without the lights. Its right leg is now on your right. Slide the motor in from behind, under the hub and between the legs, its cable at the back and the rotor facing the right leg. It is a tight fit, so pull the legs apart a little. The right side beam goes between the two Beam 1s.",
        "Press the two long pins into the 8th and the 10th hole from below of the black right leg. Hold the leg from the outside."],
      { check: "You see the cross hole of the rotor through the end hole of the right side beam." });
    b.add("motorL", [0, Y, 1.5], { args: { port: "A" } }, "motor");
    b.beam(5, [-6, Y - 2, 2], [0, 0, Q], C.magenta, "mount");
    for (const y of [-2, 2]) b.pin([-6, Y + y, 1.5]);
    for (const y of [-1, 1]) { long([-6, Y + y, 3], -1, "longPin"); b.beam(1, [-6, Y + y, 3]); }

    b.step("Axle and cranks", "One axle goes through the motor to both sides. A Beam 2 at each end is a crank.",
      ["Turn the rotor with a finger until the mark on it is in line with the one on the motor. That is the motor's zero.",
        "Push an Axle 11 through the front end hole of one side beam, through the rotor and through the end hole of the other side beam, until it sticks out equally far on both sides.",
        "Push a Beam 2 onto each end by its cross hole, only until the end of the axle is level with its outer side. Hold the other end of the axle meanwhile. Both point straight up."],
      { mechanism: "crank", check: "Between each crank and its side beam there is a gap of one hole. Turn one crank by hand: the other one always points the same way." });
    b.axle(11, [0, Y, 0]);
    for (const s of SIDES) b.add("beam2", [0, Y, s * 5], { rot: turn(Q) }, s > 0 ? "crankR" : "crankL");

    b.step("Poles", "Each pole hangs on a crank at the hand and on a rocker further down.",
      ["Press an azure Beam 7 onto the free end of the smooth long pin in each black leg, with its 2nd hole. These are the rockers.",
        "Push a smooth pin into the end hole of the longer part of each rocker, from the outside.",
        "Hold a black Beam 15 on the outside of each rocker: the pole. Press its 10th hole from the top onto the smooth pin, with a finger behind the rocker.",
        "Push the long end of a smooth long pin through its 5th hole from the top and into the end of the crank, up to the ring. Hold the crank from behind, so that it doesn't slide along the axle."],
      { mechanism: "lambda", check: "Lift the skier a little and turn a crank by hand, from the top towards the back. The tips of the poles go back, a little lower than the skis, and then up and forwards.", tip: "While the tips go back, they are <b>a little lower than the skis</b>. So the poles carry most of the skier. They stay where they are on the floor, and the skier goes forwards." });
    for (const s of SIDES) {
      const a: XY = [0, Y + 1], o: XY = [-PIVOT, Y], k = meet(a, ARM, o, ARM, 1), dir = Math.atan2(k[1] - a[1], k[0] - a[0]);
      b.bar(7, at(o, -1, Math.atan2(k[1] - o[1], k[0] - o[0])), k, s * 5, C.azure, s > 0 ? "rockerR" : "rockerL");
      b.bar(15, at(a, TIP - 14, dir), at(a, TIP, dir), s * 6, C.black, s > 0 ? "poleR" : "poleL").add("smoothPin", [...k, s * 5.5] as V3);
      long([...a, s * 6] as V3, s);
    }

    b.step("Head and arms", "They don't move, but without them it is hard to see a skier.",
      ["Push a black pin into the lowest and the top hole of the upper column of three in each side of the hub. Low means near the back, away from the lights.",
        "Press an L-beam 3×5 onto the two pins on each side, with the end hole and the middle hole of its long leg. The corner is at the front, and the short leg points down.",
        "The top of the hub has two columns of three holes. Push a black pin into the middle hole of each. Press a black frame 5×7 upright onto them, with the two outer ones of the three holes in the edge of a long side.",
        "Push a black pin into each top corner of the frame, from the front. Press an azure Beam 7 onto them as a headband."],
      { check: "The frame stands straight up, and you can see the lights and press the button." });
    for (const s of SIDES) { b.add("lbeam", [-2, Y + 12, s * 4], { rot: orient([0, -1, 0], [-1, 0, 0]), args: { a: 3, b: 5 } }, s > 0 ? "armR" : "armL"); for (const x of [-6, -4]) b.pin([x, Y + 12, s * 3.5]); }
    for (const z of [-2, 2]) b.pin([-5, Y + 13.5, z], "y");
    b.add("frame", [-5, Y + 16, 0], { rot: orient([0, 0, 1], [0, 1, 0]), args: { l: 7, w: 5 } }, "head");
    for (const z of [-3, 3]) b.pin([-4.5, Y + 18, z], "x");
    b.beam(7, [-4, Y + 18, -3], orient([0, 0, 1], [0, 1, 0]), C.azure, "band");

    const snow = { color: "#dce8f0", rubs: 0 };
    // level snow, the slope and level snow again, each with a low ridge between the skis: the track they run in
    for (const [y, wide, up] of [[0, 26, 0], [RIDGE, 2.4, 1]]) {
      const n = [Math.sin(HILL), Math.cos(HILL)], mid: XY = [(EDGE + FOOT) / 2 + n[0] * (y - 0.5), H / 2 + n[1] * (y - 0.5)];
      b.add("block", up ? [(EDGE - 24) / 2, H + y / 2, 0] : [(EDGE - 24) / 2, H / 2, 0], { args: { x: EDGE + 24, y: up ? y : H, z: wide, ...snow }, prop: true });
      b.add("block", [...mid, 0], { rot: [0, 0, -HILL], args: { x: H / Math.sin(HILL), y: 1, z: wide, ...snow }, prop: true });
      b.add("block", [(FOOT + FINISH + 24) / 2, y / 2 + 0.01, 0], { args: { x: FINISH + 24 - FOOT, y: y + 0.06, z: wide, ...snow }, prop: true });
    }
    for (const s of SIDES) b.add("block", [FINISH, 9, s * 14], { args: { x: 1, y: 18, z: 1, color: C.red }, prop: true }).add("block", [FINISH - 2.5, 15.5, s * 14], { args: { x: 4, y: 5, z: 0.4, color: C.red }, prop: true });
  },
  still: ["legR", "legL", "shinR", "shinL", "skiR", "skiL", "sideR", "sideL", "mount"],
  start: { y: H }, trail: ["A"],
  camera: { pos: [30, 20, 46], target: [-1, 12, 0] },
  programCamera: { pos: [38, 50, 122], target: [42, 5, 0] },
  done: "Every part is in. Lead the motor's cable up behind the right leg and tuck the rest away behind the hub, clear of the pole. Before each start, turn both cranks straight up. For the hill, lay a long smooth board, at least 15 cm wide, from a flat box down to the table, so steep that the skier glides down with its poles up. In the simulator it is 7 cm high. A strip of cardboard along the middle, a bit narrower than the gap between the skis, keeps it straight.",
  controls: [{ port: "A", label: "Poles, motor A", min: -720, max: 720, from: "Axle and cranks" }],
  demos: [{ caption: "Three pushes with the poles.", code: "await motor.run_for_degrees(port.A, -1080, 300)" }],
  components: [
    { name: "Hub", group: "Skier", job: "The computer and battery, and the skier's body. It feels when the skis tip downhill.", tags: ["hub"] },
    { name: "Motor", group: "Skier", port: "A", job: "Turns the axle with both cranks.", tags: ["motor"] },
    { name: "Skis", group: "Skier", job: "Slide over the snow and keep the skier from falling over.", tags: ["skiR", "skiL", "tipR", "tipL"] },
    { name: "Cranks", group: "Poles", job: "1 hole long. Both point the same way, so both poles push together.", tags: ["crankR", "crankL"] },
    { name: "Rockers", group: "Poles", job: "5 holes from pin to pin. Each guides its pole, so that the tip goes back low and forwards high.", tags: ["rockerR", "rockerL"] },
    { name: "Poles", group: "Poles", job: "Stand on the floor while the skier moves past them.", tags: ["poleR", "poleL"] },
  ],
  readouts: w => [{ label: "Skied", value: `${Math.round(pose(w).x / 10)} cm` }, { label: "Pushes", value: `${turns(w)}` }],
  programs: [
    {
      title: "Push off", goal: "The skier pushes itself 10 cm forwards or more.",
      desc: "One turn of the cranks is one push with both poles. Look at the tips: they stay where they are on the snow, and the skier moves past them. Five pushes take it about 11 cm. Now change SPEED to 100 and then to 800. What do you think happens? It gets there sooner or later, but not further. How far a push goes depends on how long the cranks are.",
      ideas: ["motor", "for", "crank"],
      uses: [{ sig: "for n in range(PUSHES):", desc: "does the same thing five times" }, { sig: "await motor.run_for_degrees(port.A, -360, SPEED)", desc: "one whole turn of the cranks. With these poles, minus is forwards" }],
      code: `from hub import port
import motor, runloop

# Start with both cranks straight up.
PUSHES = 5
SPEED = 300        # degrees a second

async def main():
    for n in range(PUSHES):
        await motor.run_for_degrees(port.A, -360, SPEED)

runloop.run(main())
`,
      check: w => fell(w) ?? (pose(w).x >= 100 ? undefined : `It has skied ${Math.max(0, Math.floor(pose(w).x / 10))} cm. The cranks made ${turns(w)} whole ${turns(w) === 1 ? "turn" : "turns"} forwards.`),
    },
    {
      title: "Down the hill", goal: "The skier comes to rest at the bottom of the hill, with its poles in the air.",
      desc: "How does the skier know where the hill begins? The hub feels which way is down. When the skis tip over the edge, the hub leans forwards with them. Then the program stops pushing and lifts the poles, and the skier glides down by its own weight.",
      ideas: ["tilt", "waiting", "function that answers"],
      uses: [{ sig: "motion_sensor.tilt_angles()[1]", desc: "how the hub leans to the front or the back, in tenths of a degree. This hub stands on its end, so the program looks at how much the angle has changed since the start" }, { sig: "await runloop.until(on_the_hill)", desc: "waits until the function on_the_hill answers True, while the motor goes on turning" }, { sig: "direction=motor.COUNTERCLOCKWISE", desc: "the cranks go on the way they were turning until the poles are up. The shorter way could be backwards, and then the poles touch the snow once more" }],
      code: `${HEAD}
async def main():
    motor.run(port.A, -300)
    await runloop.until(on_the_hill)
    await motor.run_to_absolute_position(port.A, 90, 300, direction=motor.COUNTERCLOCKWISE)
    await runloop.sleep_ms(3000)

level = motion_sensor.tilt_angles()[1]
runloop.run(main())
`,
      check: w => {
        const off = Math.abs((((w.hub.angles().A ?? 0) - 90) % 360 + 540) % 360 - 180);
        return fell(w) ?? (pose(w).x < BOTTOM ? "It isn't at the bottom of the hill yet." : off > 45 ? "It is at the bottom, but its poles aren't in the air." : Math.abs(lately(w, 0.1)) > 2 && pace(w) < 25 ? "The motor was still turning a moment ago. Lift the poles, then let the program wait until the skier has come to rest." : Math.abs(lately(w)) > 8 ? "The motor was still turning a moment ago. Lift the poles, then let the program wait until the skier has come to rest." : pace(w) > 4 ? "It is still gliding. Let the program wait longer." : undefined);
      },
    },
    {
      title: "To the finish", goal: "The skier gets past the red flags at the finish.",
      desc: "At the bottom the ground is level again, and the skier soon comes to a stop. So the program waits until the hub stands upright and pushes on. It does three things one after the other, and the hub feels each time when the next one begins.",
      ideas: ["tilt", "waiting", "one after the other"],
      uses: [{ sig: "def level_again():", desc: "answers True when the hub leans less than 2 degrees" }, { sig: "for n in range(8):", desc: "eight more pushes on the level snow" }],
      code: `${HEAD}
def level_again():
    return lean() < 20

async def main():
    motor.run(port.A, -300)
    await runloop.until(on_the_hill)
    await motor.run_to_absolute_position(port.A, 90, 300, direction=motor.COUNTERCLOCKWISE)
    await runloop.until(level_again)
    await runloop.sleep_ms(1000)
    for n in range(8):
        await motor.run_for_degrees(port.A, -360, 300)

level = motion_sensor.tilt_angles()[1]
runloop.run(main())
`,
      check: w => fell(w) ?? (pose(w).x >= (FINISH + 4.5) * 8 ? undefined : pose(w).x < BOTTOM ? "It isn't at the bottom of the hill yet." : lately(w) > 8 ? "The last pushes went backwards." : Math.abs(pose(w).yaw) > 8 ? "It is stuck at the foot of the hill. The poles have to be up in the air while it glides." : `It is ${Math.ceil(((FINISH + 4.5) * 8 - pose(w).x) / 10)} cm short of the flags. Let it push a few times more.`),
    },
    {
      title: "Against the clock", type: "Sandbox", goal: "How many seconds does it take to the bottom of the hill? The hub shows it.",
      desc: "The same run down the hill, and the hub stops the time. With SPEED at 300 it shows about 10 seconds. Which part of the run gets shorter when you change SPEED, and which part hardly changes?",
      ideas: ["measuring", "tilt", "variable"],
      uses: [{ sig: "time.ticks_ms()", desc: "a clock that counts thousandths of a second" }, { sig: "time.ticks_diff(time.ticks_ms(), start)", desc: "how long it is since the start" }],
      code: `from hub import port, motion_sensor, light_matrix
import motor, runloop, time

SPEED = 300        # degrees a second

def lean():
    return abs(motion_sensor.tilt_angles()[1] - level)

def on_the_hill():
    return lean() > 80

def level_again():
    return lean() < 20

async def main():
    start = time.ticks_ms()
    motor.run(port.A, -SPEED)
    await runloop.until(on_the_hill)
    print("at the edge after", time.ticks_diff(time.ticks_ms(), start) / 1000, "s")
    await motor.run_to_absolute_position(port.A, 90, 300, direction=motor.COUNTERCLOCKWISE)
    await runloop.until(level_again)
    seconds = time.ticks_diff(time.ticks_ms(), start) / 1000
    print("at the bottom after", seconds, "s")
    light_matrix.write(str(round(seconds)))

level = motion_sensor.tilt_angles()[1]
runloop.run(main())
`,
    },
  ],
});
export default skier;
