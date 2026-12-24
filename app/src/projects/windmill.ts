import { phaseGears } from "../kinematics/phase";
import { PLASTIC } from "../parts/materials";
import { PORTS } from "./forklift";
import type { Placement, Project, V3 } from "./types";

// ---------------------------------------------------------------------------
// The windmill: a tall beam pinned to the hub, a large motor near the top, and
// a 36 → 12 speed-up gear pair that spins four sails three times as fast as the
// motor. The sails' axle is carried in two places: in the top hole of the tower,
// and in a beam on the motor's back. Every part is in the core set.
// ---------------------------------------------------------------------------
const Q = Math.PI / 2;
const HUB_Y = 2; // the hub lies on the table: its middle is 2 up
const X = 4, TOWER_Z = 4; // a Beam 15 standing on the hub's right side, through its corner column
const hole = (n: number) => HUB_Y - 1.5 + n - 1; // height of the tower's nth hole, counted from the table
const MOTOR_Y = hole(12);
const SAIL_Y = hole(15); // 36 + 12 teeth: 3 holes above the motor
const BACK_Z = -1; // the beam on the motor's back
// With the motor at 0 a tooth of the big gear points straight up. The small gear needs a gap there,
// so it sits half a tooth round, and the axle and the sails with it.
const LEAN = Math.PI / 12;

const P: Placement[] = [];
const add = (step: number, part: string, pos: V3, opts: Partial<Placement> = {}) => P.push({ step, part, pos, ...opts });
/** A place on the sails: `out` holes from their axle, at this angle from the first sail. */
const onSails = (angle: number, out: number, z: number): V3 => [X + out * Math.cos(LEAN + angle), SAIL_Y + out * Math.sin(LEAN + angle), z];

// 1 · hub + two pins in its right-hand corner column, as far apart as it allows
add(1, "hub", [0, HUB_Y, 0]);
for (const n of [1, 3]) add(1, "pin", [X, hole(n), TOWER_Z - 0.5]);
// 2 · the tower
add(2, "beam", [X, hole(1), TOWER_Z], { rot: [0, 0, Q], args: { n: 15, color: PLASTIC.black } });
// 3 · the back beam on the motor, then the motor on the tower. Its rotor stands a hole proud, so long pins bridge the gap.
for (const n of [10, 14]) add(3, "pin", [X, hole(n), BACK_Z + 0.5]);
add(3, "beam", [X, hole(9), BACK_Z], { rot: [0, 0, Q], args: { n: 7, color: PLASTIC.azure } });
for (const n of [10, 14]) add(3, "longPin", [X, hole(n), TOWER_Z - 1]);
add(3, "motorL", [X, MOTOR_Y, TOWER_Z - 1.5], { args: { port: "B" } });
// 4 · the big gear on the motor's axle, in front of the tower
add(4, "axle", [X, MOTOR_Y, TOWER_Z - 0.5], { args: { length: 4 } });
add(4, "gear", [X, MOTOR_Y, TOWER_Z + 1], { args: { teeth: 36 } });
// 5 · the sails' axle through the tower's and the back beam's top holes; bush and small gear keep it there
add(5, "axle", [X, SAIL_Y, TOWER_Z], { rot: [0, 0, LEAN], args: { length: 11 } });
add(5, "bush", [X, SAIL_Y, TOWER_Z - 1], { rot: [0, 0, LEAN] });
add(5, "gear", [X, SAIL_Y, TOWER_Z + 1], { rot: [0, 0, LEAN], args: { teeth: 12 } });
// 6 · two beams crossed at their middle holes, each locked to the axle by a Beam 2 with a cross hole
const beam2 = (angle: number, z: number) => add(6, "beam2", [X, SAIL_Y, z], { rot: [0, 0, LEAN + angle], args: { color: PLASTIC.azure } });
const sails = (angle: number, z: number) => add(6, "beam", onSails(angle, -5, z), { rot: [0, 0, LEAN + angle], args: { n: 11, color: PLASTIC.magenta } });
beam2(0, TOWER_Z + 2);
add(6, "pin", onSails(0, 1, TOWER_Z + 2.5));
sails(0, TOWER_Z + 3);
sails(Q, TOWER_Z + 4);
add(6, "pin", onSails(Q, 1, TOWER_Z + 4.5));
beam2(Q, TOWER_Z + 5);
// 7 · the motor's cable, from its back end down into port B, behind the sails
const [bx, by, bz] = PORTS.B, sy = by - 5 + HUB_Y; // the hub sits lower than on the forklift
const plug = (out: number): V3 => [bx, sy, bz + out];
add(7, "cable", [0, 0, 0], { args: { pts: JSON.stringify([[X - 7.5, MOTOR_Y, TOWER_Z - 3], [X - 8.1, MOTOR_Y - 0.6, TOWER_Z - 3], [-4.2, 7.6, 3.4], [-0.5, 5.0, 5.4], [bx, sy + 0.2, 5.7], plug(2.2), plug(1.6), plug(0.9)]) } });
phaseGears(P);

const PRE = "from hub import port, light_matrix\nimport motor, runloop\n\n";
const SPIN = `${PRE}async def main():
    light_matrix.write("ON")
    motor.run(port.B, 300)          # the motor's speed, in degrees a second
    await runloop.sleep_ms(3000)    # the time, in thousandths of a second
    motor.stop(port.B)

runloop.run(main())
`;
const COUNT = `${PRE}async def main():
    # one turn of the sails needs a third of a motor turn
    for turn in range(3):
        await motor.run_for_degrees(port.B, 120, 120)
        light_matrix.write(str(turn + 1))
        await runloop.sleep_ms(500)

runloop.run(main())
`;
const RAMP = `${PRE}async def main():
    for speed in range(100, 901, 200):
        motor.run(port.B, speed)
        light_matrix.write(str(speed // 100))
        await runloop.sleep_ms(1000)
    motor.stop(port.B)

runloop.run(main())
`;

export const windmill: Project = {
  id: "windmill",
  name: "Windmill",
  blurb: "A tower with a motor near the top. Speed-up gears turn its sails three times as fast as the motor.",
  time: "about 20 min",
  level: "Beginner",
  placements: P,
  code: SPIN,
  controls: [{ port: "B", label: "Motor B", min: -360, max: 360, fromStep: 6 }],
  mechanics: [{ fromStep: 6, caption: "The motor turns the big gear once. The small gear and the sails go round three times, the other way.", code: "await motor.run_for_degrees(port.B, 360, 180)" }],
  camera: { pos: [-11, 19, 40], target: [2, 9.5, 2] },
  done: "Every part is in. Turn motor B by hand: one turn of the big gear takes the sails round three times. Now make them spin by themselves.",
  labels: [{ step: 7, text: "B", pos: [bx, sy + 1.1, bz + 0.6] as V3, kind: "port" }],
  steps: [
    { title: "Find all the parts", tray: true, goal: "Everything for the windmill, laid out on the mat. All of it is in the core set.", do: ["Charge the hub first, so it's ready when you program it.", "Count holes, not studs: a \"Beam 15\" has 15 holes in a row."] },
    {
      title: "Pins in the hub", check: "Two pins, one above the other, with an empty hole between them.",
      goal: "Two pins in the hub's right side will hold the tower.",
      do: ["Lay the hub flat with the light matrix up and ports B, D and F facing you. The Bluetooth button end is then on your right.", "Find the column of three holes at the right-hand end of that side. Push a black pin into the lowest hole and one into the highest."],
      tip: "On one pin a beam swivels. <b>Two pins</b> lock it, and the further apart they are, the less a tall tower wobbles.",
    },
    {
      title: "Tower", check: "The tower's foot is level with the bottom of the hub, so the hub still lies flat.",
      goal: "A black Beam 15 stands up on the pins.",
      do: ["Hold a black Beam 15 upright and press its first and third holes from the bottom onto the pins, as far as they go."],
    },
    {
      title: "Large motor", check: "The rotor touches the tower at hole 12, and the azure beam reaches as high as the tower.",
      goal: "The motor sits behind the tower with its rotor facing it. A second beam on the motor's back will carry the far end of the sails' axle.",
      do: [
        "Turn the motor over. In its back, find the two holes in line with the rotor, one at each long edge. Push a black pin into each.",
        "Press an azure Beam 7 onto them with its holes 2 and 6. One hole sticks out past the motor at each end.",
        "On the rotor side, push a blue long pin one hole deep into the hole on each side of the rotor, again at the two long edges.",
        "Hold the motor level, its long end to the left, and press the long pins into the tower from behind, in holes 10 and 14 counted from the bottom.",
      ],
      tip: "The rotor stands one hole proud of the motor's face. <b>Long pins</b> bridge that gap; short ones would hold by only half.",
    },
    {
      title: "Big gear", mechanism: "gearup", check: "Turn the gear by hand: the motor's rotor turns with it.",
      goal: "A 36-tooth gear on the motor's axle, in front of the tower.",
      do: ["Push a black Axle 4 through hole 12 of the tower and into the rotor, until one hole of it is left in front.", "Slide the black 36-tooth gear onto it, up to the tower."],
    },
    {
      title: "Small gear", mechanism: "gearup", check: "Turn the big gear: the small one turns the other way, and its axle can't slide out.",
      goal: "A 12-tooth gear at the top of the tower, on an axle held in two places.",
      do: [
        "Push a yellow Axle 11 from the front through the tower's top hole.",
        "Slide a grey bush onto it behind the tower. Then push the axle on through the azure beam's top hole, until its end is level with the back of that beam.",
        "Slide the bush up to the tower from behind and the 12-tooth gear up to it from the front, with a hair's breadth of play. If the teeth don't fit between each other, turn the axle a little.",
      ],
      tip: "<b>Speed up:</b> 36 teeth pass the small gear for every motor turn, but it only has 12, so it goes round three times. In exchange it turns with a third of the force.",
    },
    {
      title: "Sails", check: "Hold the big gear still and nudge a sail: it has a little play between the teeth, and no more.",
      goal: "Two magenta beams, crossed at their middles, make four sails.",
      do: [
        "Push a black pin into the round hole of each azure Beam 2.",
        "Slide one Beam 2 onto the axle by its cross hole, up to the small gear, with its pin towards you.",
        "Slide on a magenta Beam 11 by its middle hole, and press the hole next to the middle onto that pin.",
        "Slide on the second Beam 11 by its middle hole, square across the first.",
        "Add the other Beam 2 with its pin pointing back, into the hole next to the middle of the second beam. It ends level with the axle.",
      ],
      tip: "A beam's holes are round, so it spins freely on an axle. The Beam 2 has a <b>cross hole</b> that grips the axle, and its pin takes the sail along.",
    },
    { title: "Cable", check: "The cable hangs behind the sails and clear of the gears.", goal: "The motor in port B.", ports: { A: "", B: "Large motor", C: "", D: "", E: "", F: "" }, do: ["Bring the motor's cable down to the left of the tower, behind the sails.", "Plug it into port B, the one next to the tower."] },
    { title: "Program it", program: true, goal: "Spin the sails.", do: ["Keep your fingers out of the sails.", "Press Run.", "Try a faster speed."], tip: "A windmill that grinds corn works the other way round: the wind turns its big sails slowly, and gears turn the millstone faster." },
  ],
  programs: [
    { id: "W01", title: "Spin the sails", type: "Program", needs: "", desc: "Run the motor for three seconds.", goal: "The sails go round about seven times while the motor turns a little less than two and a half times.", ideas: ["motor.run", "sleep_ms"], uses: [{ sig: "motor.run(port.B, velocity)", desc: "keep turning until stopped" }], code: SPIN },
    { id: "W02", title: "Count the turns", type: "Program", needs: "", desc: "Turn the sails exactly once, three times.", goal: "Watch the azure Beam 2 at the front: it comes back to the same place each time.", ideas: ["for", "run_for_degrees"], uses: [{ sig: "motor.run_for_degrees(port.B, degrees, velocity)", desc: "120 motor degrees = 360 sail degrees" }], code: COUNT },
    { id: "W03", title: "Speed ramp", type: "Sandbox", needs: "", desc: "Five speeds, each faster than the last, then stop.", goal: "Show the speed on the light matrix, in hundreds of degrees a second.", ideas: ["range", "variables"], uses: [{ sig: "range(100, 901, 200)", desc: "100, 300, 500, 700, 900" }], code: RAMP },
  ],
  components: [
    { ref: "WM-01", name: "Hub", group: "Base", device: "Hub", job: "The base and the computer. The tower is pinned to its side.", match: p => p.part === "hub" },
    { ref: "WM-02", name: "Tower", group: "Base", job: "A Beam 15 standing on two pins. It carries the motor and the front of the sails' axle.", match: p => p.step === 2 || (p.step === 1 && p.part === "pin") },
    { ref: "WM-03", name: "Large motor", group: "Drive", port: "B", device: "Large motor", job: "Turns the big gear. The beam on its back holds the far end of the sails' axle.", match: p => p.step === 3 },
    { ref: "WM-04", name: "Big gear (36)", group: "Drive", job: "On the motor's axle. Its 36 teeth drive the small gear.", match: p => p.step === 4 },
    { ref: "WM-05", name: "Small gear (12)", group: "Drive", job: "Goes round three times for each turn of the big gear, and turns the sails' axle.", match: p => p.step === 5 },
    { ref: "WM-06", name: "Sails", group: "Drive", job: "Two crossed beams, each locked to the axle by a Beam 2 and a pin.", match: p => p.step === 6 },
  ],
};

export default windmill;
