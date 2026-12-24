import type { Model } from "../library/build";
import { deg, pointAt, r0, turnOf, way } from "../library/mech/kit";
import { orient } from "../library/orient";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * Three skewers over the hub, held by two frames that stand on edge along its long sides. Their holes are 2 apart,
 * which is where a 20 and a 12 mesh: the 20s are 4 apart, on the skewers and on the motor, with a 12 between each two.
 *
 * Every 20 has a tooth pointing left, right, up and down when it stands straight, so each 12 stands half a tooth round.
 */
const TOP = 7.5, LOW = 5.5; // the skewers' height, and the motor's
const SKEWERS = [-4, 0, 4], MOTOR_X = -6, GEAR = 5; // GEAR: the layer of the gears, in front of the front frame
const HALF_12 = Math.PI / 12;

/** How far a skewer has turned, −180 to 180°, taken from two holes of the food on it. */
const turned = (w: World, m: Model, k: number) => { const a = pointAt(w, m, `food${k}`, [0, 1, 0]), b = pointAt(w, m, `food${k}`, [0, -1, 0]); return deg(Math.atan2(a.x - b.x, b.y - a.y)); };
const level = (w: World, m: Model) => { const off = SKEWERS.map((_, k) => Math.abs(turned(w, m, k))), worst = Math.max(...off); return worst > 3 ? `A skewer stopped ${r0(worst)}° away from where it began.` : undefined; };
const motorTurned = (w: World, want: number) => { const a = w.hub.angles().A ?? 0; return Math.abs(a - want) > 5 ? `The motor turned ${r0(a)}°, not ${want}°.` : undefined; };
const dark = (w: World) => (w.hub.pixels ? "The coals are still glowing." : undefined);

const PRE = "from hub import port, light_matrix\nimport motor, runloop\n\n";

export const grill = robot({
  id: "grill", name: "Turning grill", time: "about 25 min", level: "Beginner",
  blurb: "One motor turns three skewers through a row of gears, and the hub's lights glow like coals under them.",
  build: b => {
    const skewer = (k: number) => {
      const x = SKEWERS[k];
      b.axle(11, [x, TOP, 0]).gear(20, [x, TOP, GEAR], `gear${k}`);
      b.add("crossBlockP", [x, TOP + 1, 2], { rot: orient([0, 0, -1], [0, -1, 0]) }, `food${k}`);
      for (const z of [1.25, 0.75]) b.add("halfBush", [x, TOP, z]);
      b.add("crossBlock", [x, TOP - 1, 0], { rot: orient([0, 0, 1], [0, 1, 0]), args: { n: 3 } });
      b.add("crossBlockP", [x, TOP + 1, -2], { rot: orient([0, 0, -1], [0, -1, 0]) });
      b.bush([x, TOP, -5]);
    };
    const small = (x: number, tag: string) => b.add("smoothAxlePin", [x, TOP, 4.5], { rot: [0, 0, HALF_12] }).add("gear", [x, TOP, GEAR], { rot: [0, 0, HALF_12], args: { teeth: 12 } }, tag);

    b.step("Hub and frames", "The hub is the foot, and its lights will be the coals. A frame stands on each side of it.",
      ["Lay the hub flat, light matrix up. Turn it so that ports B, D and F face you.", "Each long side of the hub has a column of three holes near both ends. Push a black pin into the middle hole of each column, four in all.", "Hold a magenta frame 7×11 upright on its long side. Press the second and the sixth hole of its bottom row, counted from the left, onto the two pins at the front.", "Put the other frame on the back, exactly opposite the first."],
      { check: "Both frames stick out past the hub on the left. The hub still lies flat on the table.", tip: "<b>Two pins</b> lock each frame. One pin alone would let it tip over." });
    b.add("hub", [0, 2, 0], {}, "hub");
    for (const s of [-1, 1]) {
      for (const x of [-4, 4]) b.pin([x, 1.5, s * 3.5]);
      b.add("frame", [-1, 4.5, s * 4], { args: { l: 11, w: 7 } }, s < 0 ? "back" : "front");
    }

    b.step("Motor", "The motor goes behind the back frame, its rotor facing you.",
      ["Push two long pins into the front of the large motor: one straight above the rotor, one straight below.", "Hold the motor behind the back frame with its long end to the right.", "Press the pins into the left-hand column of the frame, into the top hole and the third hole from the top."],
      { check: "You can see the middle of the rotor through the second hole from the top." });
    for (const y of [LOW - 2, LOW + 2]) b.longPin([MOTOR_X, y, -5]);
    b.add("motorL", [MOTOR_X, LOW, -5.5], { rot: [0, 0, Math.PI], args: { port: "A" } }, "motor");

    b.step("The first two gears", "The motor's turn comes to the front, and the first small gear passes it on.",
      ["Turn the rotor until the mark on it is in line with the one on the motor. That is the motor's zero.", "From the front, push an Axle 12 through the left-hand column of both frames, in the second hole from the top, and into the motor. Stop when 1 hole of it sticks out at the front.", "Slide a 20-tooth gear onto that end.", "Push the round end of a smooth axle pin into the top hole of the same column, and slide a 12-tooth gear onto its cross end so that the teeth meet."],
      { mechanism: "gear", check: "Turn the big gear by hand. The small one turns the other way, and faster.", tip: "<b>Two gears that touch turn opposite ways.</b> 20 teeth push 20 teeth along, so the small gear with its 12 goes round 1⅔ times for each turn of the big one." });
    b.axle(12, [MOTOR_X, LOW, -0.5]).gear(20, [MOTOR_X, LOW, GEAR], "gearM");
    small(MOTOR_X, "small0");

    const load = "Before you push it on through the back frame, slide the food on:";
    b.step("First skewer", "An axle through both frames, with the food between them.",
      ["Push an Axle 11 from the front through the second hole of the front frame's top row.", `${load} a red cross block by its cross hole, pointing up; two yellow half bushes; a white cross block by one of its cross holes, pointing down; another red cross block, pointing up.`, "Push the axle on through the back frame until 1 hole of it sticks out at the front. Put a bush on its back end.", "Slide a 20-tooth gear onto the front end, against the small gear."],
      { mechanism: "idler", check: "Turn the motor's gear by hand. The skewer turns the same way, and the food touches nothing.", tip: "<b>A gear in between</b> changes the direction once more, so the skewer turns the same way as the motor." });
    skewer(0);
    b.step("Second skewer", "Another small gear, and another skewer.",
      ["Push a smooth axle pin into the third hole of the top row and slide a 12-tooth gear onto it.", "Make the second skewer like the first, in the fourth hole. Check that the first skewer's food points straight up before the gears meet, and point this food up as well."],
      { mechanism: "idler", check: "Both skewers turn the same way at the same speed. The small gears turn the other way.", tip: "<b>The small gears don't change the speed.</b> For every tooth that goes in, one goes out. So both 20-tooth gears turn equally fast, and the food browns evenly." });
    small(-2, "small1"); skewer(1);
    b.step("Third skewer", "The last small gear and the last skewer.",
      ["Push a smooth axle pin into the fifth hole of the top row and slide a 12-tooth gear onto it.", "Make the third skewer in the sixth hole, its food pointing up like the others."],
      { mechanism: "ladder", check: "Turn the motor's gear once round: seven gears turn, and all the food ends pointing up again." });
    small(2, "small2"); skewer(2);
  },
  camera: { pos: [9, 27, 27], target: [-0.5, 5.5, 0] },
  done: "Every part is in. Turn the motor's gear by hand and follow the turn along the row: this way, that way, this way. Then plug in the motor and light the coals.",
  controls: [{ port: "A", label: "Skewers, motor A", min: -720, max: 720 }],
  demos: [{ caption: "Half a turn there and back. The three skewers move together, and the small gears turn the other way.", code: "await motor.run_for_degrees(port.A, 180, 120)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, -180, 120)" }],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery, and the foot everything stands on. Its 25 lights are the coals.", tags: ["hub"] },
    { name: "Frames", group: "Body", job: "Each skewer turns in a hole of the front frame and one of the back frame.", tags: ["front", "back"] },
    { name: "Motor", group: "Drive", port: "A", job: "Turns the first big gear, and through the row all the others." },
    { name: "Big gears", group: "Drive", job: "One on the motor's axle and one on each skewer. They all have 20 teeth, so they all turn at the same speed.", tags: ["gearM", "gear0", "gear1", "gear2"] },
    { name: "Small gears", group: "Drive", job: "They pass the turn from one big gear to the next, and turn the other way. A gear that does only this is called an idler.", tags: ["small0", "small1", "small2"] },
    { name: "Skewers", group: "Grill", job: "Axles with food on them. The cross holes make the food turn with the axle.", steps: ["First skewer", "Second skewer", "Third skewer"] },
  ],
  readouts: (w, m) => { const s = turnOf(w, m, "gear0"), i = turnOf(w, m, "small1"); return [{ label: "Skewers", value: `${r0(Math.abs(s))}°${way(w.hub.angles().A ?? 0, -s)}` }, { label: "Small gears", value: `${r0(Math.abs(i))}°${way(w.hub.angles().A ?? 0, -i)}` }]; },
  programs: [
    {
      title: "Light the grill", goal: "The coals light up, every skewer turns twice, and the coals go out.", desc: "The hub has 25 lights. A list of 25 numbers says how bright each one is, from 0 to 100.",
      ideas: ["list", "motor"],
      uses: [{ sig: "light_matrix.show([100] * 25)", desc: "all 25 lights, as bright as they go" }, { sig: "motor.run_for_degrees(port, degrees, velocity)", desc: "turn this far, at this many degrees a second" }],
      code: `${PRE}async def main():
    light_matrix.show([100] * 25)
    await motor.run_for_degrees(port.A, 720, 120)      # two turns
    light_matrix.clear()

runloop.run(main())
`,
      check: (w, m) => motorTurned(w, 720) ?? level(w, m) ?? dark(w),
    },
    {
      title: "Glowing coals", goal: "The coals flicker for ten seconds while the food turns slowly.", desc: "Real coals glow brighter and darker. Here every light steps through the same seven brightnesses, but its neighbours are at another step.",
      ideas: ["for", "remainder", "list"],
      uses: [{ sig: "(light * 4 + step) % 7", desc: "the remainder after dividing by 7: a number from 0 to 6" }, { sig: "motor.run(port, velocity)", desc: "start turning, and go on with the program" }],
      code: `${PRE}GLOW = [100, 35, 80, 15, 60, 90, 40]      # brightness, step by step

async def main():
    motor.run(port.A, 60)
    for step in range(40):
        light_matrix.show([GLOW[(light * 4 + step) % 7] for light in range(25)])
        await runloop.sleep_ms(250)
    motor.stop(port.A)
    light_matrix.clear()

runloop.run(main())
`,
      check: w => { const a = w.hub.angles().A ?? 0; return a < 500 || a > 700 ? `The motor turned ${r0(a)}° in ten seconds.` : dark(w); },
    },
    {
      title: "Four sides", goal: "Every side of the food gets the same time over the coals, and the food ends where it began.", desc: "Turning all the time isn't the only way. This program waits, turns the food by a quarter, and waits again.",
      ideas: ["for", "counting"],
      uses: [{ sig: "sound.beep(freq, duration, volume)", desc: "a beep: how high, how long in thousandths of a second, how loud" }],
      code: `from hub import port, light_matrix, sound
import motor, runloop

SECONDS = 2      # for each side

async def main():
    for side in range(4):
        light_matrix.show([100] * 25)
        await runloop.sleep_ms(SECONDS * 1000)
        await sound.beep(660, 150, 60)
        await motor.run_for_degrees(port.A, 90, 200)
        print("Side", side + 1, "is done")
    light_matrix.clear()

runloop.run(main())
`,
      check: (w, m) => motorTurned(w, 360) ?? level(w, m) ?? dark(w),
    },
    {
      title: "Your own menu", type: "Sandbox", goal: "No goal. Write a menu, and choose how long and how hot each thing cooks.", desc: "Each line of the menu has a name, a time and a brightness for the coals. Add your own.",
      ideas: ["anything"], uses: [{ sig: "for name, seconds, heat in MENU", desc: "takes the three things from each line of the list" }, { sig: "light_matrix.set_pixel(x, y, intensity)", desc: "one light: x from the left, y from the top, both 0 to 4" }],
      code: `from hub import port, light_matrix, sound
import motor, runloop

MENU = [
    ("peppers", 4, 60),      # name, seconds, heat from 0 to 100
    ("onions", 6, 100),
]

async def main():
    for name, seconds, heat in MENU:
        print("Grilling", name)
        light_matrix.show([heat] * 25)
        await motor.run_for_time(port.A, seconds * 1000, 90)
        await sound.beep(880, 300, 60)
    light_matrix.clear()

runloop.run(main())
`,
    },
  ],
});
export default grill;
