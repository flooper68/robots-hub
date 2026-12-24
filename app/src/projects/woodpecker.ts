import type { Model } from "../library/build";
import { deg, pointOf, r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * The hub stands on its end, its lights to the front, on a base plate: it is the tree. A medium motor beside it turns a
 * cam, a beam held at its middle. The bird stands on one smooth pin and leans on the tree, so its own weight brings the
 * beak down. Each end of the cam pushes the bird away and then lets it fall: two pecks in a turn. This needs the
 * physics engine, since nothing but gravity brings the bird back. A colour sensor looks along the bark and sees the
 * yellow beak arrive. (The bird presses with about 0.3 N, too little for the force sensor to be sure of.)
 *
 * Layers from the front of the hub (z 2) on: 2.5 the perch and the cam's spacer, 3.5 the cam and the bird's leg,
 * 4.5 the bird and the bark, 5.5 its wing and beak, and the sensor.
 */
const HUB_Y = 6.5, CAM = { x: 6, y: HUB_Y + 3 }, FOOT = [11, 5.5], BARK = { x: 2, y: HUB_Y + 5 };
/** From the bird's foot to where its neck bends, and from there to the tip of its beak. */
const NECK = 10, BEAK = 4;
/** How far the bird leans, in radians, when its beak touches the bark. */
const REST = (() => {
  let a = 0.2;
  for (let i = 0; i < 60; i++) a -= (FOOT[0] - NECK * Math.sin(a) - BEAK * Math.cos(a) - (BARK.x + 1)) / (BEAK * Math.sin(a) - NECK * Math.cos(a));
  return a;
})();
const U = [-Math.sin(REST), Math.cos(REST)], OUT = [-Math.cos(REST), -Math.sin(REST)];
/** A place k holes up the bird from its foot, and one n holes along the beak from its neck. */
const up = (k: number, z: number): [number, number, number] => [FOOT[0] + U[0] * k, FOOT[1] + U[1] * k, z];
const out = (n: number, z: number): [number, number, number] => { const [x, y] = up(NECK, z); return [x + OUT[0] * n, y + OUT[1] * n, z]; };

const lean = (w: World, m: Model) => { const low = pointOf(w, m, "leg", [0, 0, 0]), high = pointOf(w, m, "leg", [5, 0, 0]); return deg(Math.atan2(low[0] - high[0], high[1] - low[1])); };
const angle = (w: World) => w.hub.angles().E ?? 0;
const turned = (w: World, want: number) => (Math.abs(angle(w) - want) > 4 ? `The cam turned ${r0(angle(w))}°, not ${want}°.` : undefined);
const shows = (w: World, want: string) => (w.hub.matrix !== want ? `The hub's lights don't show ${want} at the end.` : undefined);

const PRE = "from hub import port, light_matrix\nimport motor, runloop\n\n";
const count = (pecks: number, speed: number) => `from hub import port, light_matrix
import color, color_sensor, motor, runloop

def touching():
    return color_sensor.color(port.A) == color.YELLOW

def away():
    return not touching()

async def main():
    light_matrix.write("0")
    motor.run(port.E, ${speed})
    for peck in range(1, ${pecks + 1}):
        await runloop.until(away)
        await runloop.until(touching)
        light_matrix.write(str(peck))
    motor.stop(port.E)

runloop.run(main())
`;

export const woodpecker = robot({
  id: "woodpecker", name: "Woodpecker", time: "about 30 min", level: "Beginner", engine: "dynamic",
  blurb: "A motor pushes the bird back, and its own weight brings the beak down. A sensor counts the pecks.",
  build: b => {
    b.step("Tree", "The hub is the tree. It stands upright on a wide foot.",
      ["Lay the base plate 11×19 on the table, a long side towards you.", "Count the rows of holes from the back: the row along the edge is the first. Push a black pin into the third row, into the fifth hole from the left. Push another one into the ninth hole of that row.", "Do the same in the fifth row from the back.", "Hold the hub upright, its lights facing you and the end with the USB socket at the top. Its lower end has six holes. Press the four in the corners onto the pins."],
      { check: "The hub stands straight and doesn't rock." });
    b.plate(3, 1.5);
    for (const z of [-1.5, 0.5]) for (const x of [-2, 2]) b.pin([x, 1, z], "y");
    b.add("hub", [0, HUB_Y, 0], { rot: orient([0, 1, 0], [0, 0, 1]) }, "hub");

    b.step("Motor", "The motor hangs on the right side of the hub, its rotor at the top.",
      ["The right side of the hub has a row of three holes near the top and another near the bottom, each running from front to back. Push the short end of a long pin into the front and the back hole of each row.", "Slide a black Beam 9 upright onto the two front pins, with its end holes. Slide another one onto the two back pins.", "Hold a medium motor upright, the rotor at the top and facing you, the cable at the bottom.", "Press its left side onto the ends of the four pins: with the two highest holes and the two lowest.", "Lead the cable round the back of the hub to port E, the lowest one on the left side."],
      { check: "The rotor's face is level with the front of the hub." });
    for (const z of [0.5, -1.5]) {
      for (const y of [HUB_Y - 4, HUB_Y + 4]) b.add("longPin", [4, y, z], { rot: [0, Math.PI / 2, 0] });
      b.beam(9, [4, HUB_Y - 4, z], orient([0, 1, 0], [0, 0, 1]), PLASTIC.black);
    }
    b.add("motorM", [CAM.x, CAM.y, 1], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { port: "E" } }, "motor");
    b.cable("E", [[5, 2.5, -3], [0, 3, -3.6], [-5.5, 3, -2]]);

    b.step("Bark", "The place the bird pecks at, and a sensor that watches it.",
      ["The front of the hub has a hole in each corner. Push a black pin into the two at the top. Press an azure Beam 7 onto them with its end holes.", "Push the short end of a long pin into the second hole of the beam from the left. Push another one into the second hole from the right.", "Hold the H-frame like the letter H. Slide the lowest hole of each upright onto the long pins. Push a black pin into the top hole of each upright.", "Hold a colour sensor in front of the H-frame, its eye to the right. Press it onto the two pins on the left, with the two holes in its side.", "Hold a magenta Beam 5 upright. Press its lowest and its middle hole onto the two pins on the right. That is the bark.", "Lead the sensor's cable to port A, the highest one on the left side."],
      { check: "The sensor looks past the front of the bark, not at it.", tip: "<b>Look, don't press.</b> The bird is so light that a force sensor would hardly notice it. The colour sensor touches nothing, so it doesn't matter how light the bird is." });
    for (const x of [-3, 3]) b.pin([x, BARK.y, 2]);
    b.beam(7, [-3, BARK.y, 2.5], [0, 0, 0], PLASTIC.azure);
    for (const x of [-BARK.x, BARK.x]) b.longPin([x, BARK.y, 3.5]).pin([x, BARK.y + 2, 4]);
    b.add("hframe", [0, BARK.y + 1, 3.5], { rot: [0, 0, Math.PI / 2] }, "holder");
    b.add("colour", [-BARK.x, BARK.y + 1, 5.5], { args: { port: "A" } }, "sensor");
    b.beam(5, [BARK.x, BARK.y, 4.5], [0, 0, Math.PI / 2], PLASTIC.magenta, "bark");

    b.step("Cam", "A beam that turns about its middle. Its ends will push the bird.",
      ["Turn the rotor until the mark on it is in line with the one on the motor, at the top. That is the motor's zero.", "Push the short end of a long pin into the top hole of the rotor and another into the bottom hole.", "Slide a yellow Beam 3 upright onto the pins with its end holes.", "Slide an azure Beam 7 upright onto the same pins, with its third and fifth holes."],
      { check: "The azure beam sticks out equally far above and below the rotor. Turn it once round by hand and stop where you began." });
    for (const k of [-1, 1]) b.longPin([CAM.x, CAM.y + k, 2.5]);
    b.beam(3, [CAM.x, CAM.y - 1, 2.5], [0, 0, Math.PI / 2], PLASTIC.yellow);
    b.beam(7, [CAM.x, CAM.y - 3, 3.5], [0, 0, Math.PI / 2], PLASTIC.azure, "cam");

    b.step("Perch", "A frame for the bird to stand on, and a stop behind it.",
      ["Go to the seventh row of the base plate from the back. Push a black pin into its third and its fifth hole from the right.", "Stand the black frame 5×7 upright on the two pins, on one of its short sides, its open middle facing you.", "Push a black pin into the middle one and the highest one of the three holes in its right side.", "Hold a yellow L-beam 2×4 with its long arm down and its short arm towards you. Press its corner onto the higher pin and its long arm onto the lower one."],
      { check: "The short arm of the L-beam sticks out in front of the frame. It keeps the bird from falling over backwards." });
    for (const x of [8, 10]) b.pin([x, 1, 2.5], "y");
    b.add("frame", [9, 4.5, 2.5], { rot: [0, 0, Math.PI / 2], args: { l: 7, w: 5 } }, "perch");
    for (const y of [4.5, 6.5]) b.pin([11.5, y, 2.5], "x");
    b.add("lbeam", [12, 6.5, 2.5], { rot: orient([0, 0, 1], [0, -1, 0]), args: { a: 2, b: 4 } }, "stop");

    b.step("Bird", "The bird stands on one smooth pin, so it can swing to the tree and back.",
      ["Lay a magenta Beam 11 on the table, one end towards you. That end is the foot, and the other end is the crest on the head. Push the short end of a long pin into the fourth hole from the foot, and another into the sixth.", "Take the black double-bent beam. Its long arm is the body, its short arm the beak. Slide the long arm onto the two pins with the second and fourth holes from its free end, the one away from the bend. The free end points to the foot, and the short arm to the left.", "Slide a magenta Beam 5 onto the same pins with its second and fourth holes. That is the wing.", "Push 2 black pins into the first two holes of the short arm, counted from the bend. Press a yellow Beam 3 onto them, so that it ends where the short arm ends. Now the beak is yellow.", "Push the round end of a blue axle-pin into the highest hole of the long arm. Push a bush onto its other end. That is the eye.", "Push a smooth pin into the right upright of the frame, into the third hole from the bottom. Slide the lowest hole of the leg onto it."],
      { check: "Let go, and the bird leans on the bark with its beak. Pull it back a little and let go again: it pecks.", tip: "<b>If it doesn't fall forward again,</b> the pin at its foot is too tight. Check that it is a smooth one, and that the leg doesn't rub on the frame." });
    b.pin([FOOT[0], FOOT[1], 3]);
    const along = orient([U[0], U[1], 0], [-U[1], U[0], 0]);
    b.beam(11, [FOOT[0], FOOT[1], 3.5], along, PLASTIC.magenta, "leg");
    for (const k of [3, 5]) b.longPin(up(k, 4.5));
    b.add("bent", up(NECK, 4.5), { rot: orient([-U[0], -U[1], 0], [OUT[0], OUT[1], 0]), args: { kind: "double" } }, "bird");
    b.beam(5, up(2, 5.5), along, PLASTIC.magenta, "wing");
    for (const n of [2, 3]) b.pin(out(n, 5));
    b.beam(3, out(2, 5.5), orient([OUT[0], OUT[1], 0], [-OUT[1], OUT[0], 0]), PLASTIC.yellow, "beak");
    b.add("axlePin", up(8, 5)).add("bush", up(8, 5.5));
  },
  camera: { pos: [9, 14, 46], target: [5, 8, 0] },
  done: "Every part is in. Turn the cam slowly by hand and watch its ends push the bird. Stop with the cam upright, then run the first program.",
  controls: [{ port: "E", label: "Cam, motor E", min: 0, max: 360, from: "Cam" }],
  demos: [{ caption: "Half a turn of the cam is one peck.", code: "await motor.run_for_degrees(port.E, 180, 180)", from: "Bird" }],
  components: [
    { name: "Hub", group: "Tree", job: "The computer and battery, and the trunk of the tree. Its lights show the number of pecks.", tags: ["hub"] },
    { name: "Bark", group: "Tree", job: "The beam that the beak knocks on.", tags: ["bark"] },
    { name: "Colour sensor", group: "Tree", port: "A", job: "Looks past the bark. It sees yellow whenever the beak is there.", tags: ["sensor"] },
    { name: "Motor", group: "Cam", port: "E", job: "Turns the cam." },
    { name: "Cam", group: "Cam", job: "Each of its two ends pushes the bird back once in a turn, and then lets it go.", tags: ["cam"] },
    { name: "Bird", group: "Bird", job: "Stands on one smooth pin and leans to the tree, so its weight brings the beak down.", steps: ["Bird"] },
    { name: "Perch", group: "Bird", job: "Holds the bird's pin. The L-beam behind it stops the bird from falling over.", steps: ["Perch"] },
  ],
  readouts: (w: World, m: Model) => [{ label: "Cam", value: `${r0(angle(w))}°` }, { label: "Bird leans", value: `${r0(lean(w, m))}°` }],
  programs: [
    {
      title: "Six pecks", goal: "The cam turns three times, and the bird pecks six times.", desc: "The cam has two ends, and each pushes the bird back once in a turn. The motor only pushes. The bird's own weight brings the beak down again.",
      ideas: ["motor", "angle"],
      uses: [{ sig: "motor.run_for_degrees(port, degrees, velocity)", desc: "turn this far, at this many degrees a second" }],
      code: `${PRE}async def main():
    light_matrix.write("GO")
    await motor.run_for_degrees(port.E, 3 * 360, 270)
    light_matrix.write("6")

runloop.run(main())
`,
      check: w => turned(w, 3 * 360),
    },
    {
      title: "Count the pecks", goal: "The hub counts the pecks that the sensor sees, and stops after the sixth.", desc: "The first program didn't check that there were six pecks. This one looks. A peck is two things in a row: first the beak is away, then it is there.",
      ideas: ["function", "sensor", "counting"],
      uses: [{ sig: "color_sensor.color(port)", desc: "the colour in front of the sensor" }, { sig: "runloop.until(touching)", desc: "wait until this function says True. Write its name without brackets" }, { sig: "motor.run(port, velocity)", desc: "keep turning until something stops it" }],
      code: count(6, 270),
      check: w => shows(w, "6"),
    },
    {
      title: "Fast, but not too fast", type: "Challenge", goal: "Nine pecks in less than 3.5 seconds.", desc: "A faster motor pecks faster, up to a point. The motor can hurry, but falling takes its time. Try 400, then 1000 degrees a second. With both, nine pecks take too long. Can you see why?",
      ideas: ["speed", "gravity", "testing"],
      uses: [{ sig: "motor.run(port.E, 600)", desc: "the number to change: degrees a second" }],
      code: count(9, 600),
      check: w => shows(w, "9") ?? (w.hub.time < 3.5 ? undefined : `It took ${w.hub.time.toFixed(1)} seconds.`),
    },
    {
      title: "Your own knock", type: "Sandbox", goal: "No goal. Change the numbers, and let the bird knock a rhythm of your own.", desc: "Every number in the list is a group of pecks, with a rest after it. Half a turn of the cam is one peck, so three pecks are three half turns.",
      ideas: ["list", "for", "calculating"],
      uses: [{ sig: "for pecks in [3, 1, 2]:", desc: "take the numbers of the list one after the other" }, { sig: "runloop.sleep_ms(ms)", desc: "wait this many thousandths of a second" }],
      code: `${PRE}async def main():
    for pecks in [3, 1, 2]:
        light_matrix.write(str(pecks))
        await motor.run_for_degrees(port.E, pecks * 180, 450)
        await runloop.sleep_ms(700)

runloop.run(main())
`,
    },
  ],
});
export default woodpecker;
