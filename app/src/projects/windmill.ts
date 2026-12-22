import { phaseGears } from "../kinematics/phase";
import { PLASTIC } from "../parts/materials";
import { PORTS } from "./forklift";
import type { Placement, Project, V3 } from "./types";

// ---------------------------------------------------------------------------
// The windmill: a tall beam pinned to the hub, a large motor at the top, and a
// 36 → 12 speed-up gear pair that spins a little fan three times as fast as
// the motor. Everything turns about real axles in real holes.
// ---------------------------------------------------------------------------
const Q = Math.PI / 2;
const HUB_Y = 2; // the hub lies on the table: its middle is 2 up
const TOWER_X = 4, TOWER_Z = 4; // a Beam 15 standing on the hub's right side, through its corner column
const MOTOR_Y = 12.5; // the motor's rotor at tower hole 13
const FAN_Y = MOTOR_Y - 3; // 36 + 12 teeth: 3 holes apart

const P: Placement[] = [];
const add = (step: number, part: string, pos: V3, opts: Partial<Placement> = {}) => P.push({ step, part, pos, ...opts });
const pin = (step: number, pos: V3) => add(step, "pin", pos);
const axle = (step: number, length: number, pos: V3) => add(step, "axle", pos, { args: { length } });

// 1 · hub + two pins in its right-hand corner column
add(1, "hub", [0, HUB_Y, 0]);
for (const y of [HUB_Y - 1.5, HUB_Y - 0.5]) pin(1, [TOWER_X, y, 3.5]);
// 2 · the tower
add(2, "beam", [TOWER_X, HUB_Y - 1.5, TOWER_Z], { rot: [0, 0, Q], args: { n: 15, color: PLASTIC.black } });
// 3 · large motor at the top, rotor facing the tower, pinned through its top-face holes
for (const y of [MOTOR_Y - 2, MOTOR_Y + 2]) pin(3, [TOWER_X, y, TOWER_Z - 1]);
add(3, "motorL", [TOWER_X, MOTOR_Y, TOWER_Z - 1.5], { args: { port: "B" } });
// 4 · the big gear on the motor's axle, outside the tower
axle(4, 5, [TOWER_X, MOTOR_Y, TOWER_Z - 0.5]);
add(4, "gear", [TOWER_X, MOTOR_Y, TOWER_Z + 1], { args: { teeth: 36 } });
// 5 · the small gear on a free axle three holes down
axle(5, 5, [TOWER_X, FAN_Y, TOWER_Z + 1.5]);
add(5, "gear", [TOWER_X, FAN_Y, TOWER_Z + 1], { args: { teeth: 12 } });
// 6 · the fan: two short beams with cross holes, opposite ways, on the small gear's axle
add(6, "beam2", [TOWER_X, FAN_Y, TOWER_Z + 2], { rot: [0, 0, Q], args: { color: PLASTIC.azure } });
add(6, "beam2", [TOWER_X, FAN_Y, TOWER_Z + 3], { rot: [0, 0, -Q], args: { color: PLASTIC.azure } });
// 7 · the motor's cable, from its back end down into port B
const [bx, by, bz] = PORTS.B, sy = by - 5 + HUB_Y; // the hub sits lower than on the forklift
const plug = (out: number): V3 => [bx, sy, bz + out];
add(7, "cable", [0, 0, 0], { args: { pts: JSON.stringify([[TOWER_X - 7.5, MOTOR_Y, TOWER_Z - 3], [TOWER_X - 8.1, MOTOR_Y - 0.6, TOWER_Z - 3], [-4.2, 8, 3.6], [-0.5, 5.2, 5.6], [bx, sy + 0.2, 5.8], plug(2.3), plug(1.6), plug(0.9)]) } });
phaseGears(P);

const PRE = "from hub import port, light_matrix\nimport motor, runloop\n\n";
const SPIN = `${PRE}async def main():
    light_matrix.write("ON")
    motor.run(port.B, 300)          # the motor: 300° a second
    await runloop.sleep_ms(3000)    # the fan: 900° a second, three times as fast
    motor.stop(port.B)

runloop.run(main())
`;
const COUNT = `${PRE}async def main():
    # one turn of the fan needs a third of a motor turn
    for turn in range(3):
        await motor.run_for_degrees(port.B, 120, 120)
        light_matrix.write(str(turn + 1))
        await runloop.sleep_ms(500)

runloop.run(main())
`;
const RAMP = `${PRE}async def main():
    for speed in range(100, 1001, 150):
        motor.run(port.B, speed)
        light_matrix.write(str(speed // 100))
        await runloop.sleep_ms(600)
    motor.stop(port.B)

runloop.run(main())
`;

export const windmill: Project = {
  id: "windmill",
  name: "Windmill",
  blurb: "A tower with a motor at the top. Speed-up gears spin its fan three times as fast as the motor.",
  time: "about 20 min",
  level: "Beginner",
  placements: P,
  code: SPIN,
  controls: [{ port: "B", label: "Motor B", min: -360, max: 360, fromStep: 6 }],
  mechanics: [{ fromStep: 6, caption: "The motor turns the big gear once; the small gear and the fan go round three times.", code: "await motor.run_for_degrees(port.B, 360, 180)" }],
  camera: { pos: [-10, 18, 30], target: [2, 8, 2] },
  done: "Every part is in. Turn motor B by hand: one turn of the big gear spins the fan three times. Now make it spin by itself.",
  labels: [{ step: 7, text: "B", pos: [bx, sy + 1.1, bz + 0.6] as V3, kind: "port" }],
  steps: [
    { title: "Find all the parts", tray: true, goal: "Everything for the windmill, laid out on the mat.", do: ["Charge the hub first."] },
    {
      title: "Pins in the hub", goal: "Two pins in the hub's right side will hold the tower.",
      do: ["Lay the hub flat, light matrix up, Bluetooth button towards you on the right.", "Push 2 black pins into the lowest two holes of the right-hand corner column, at the Bluetooth end."],
      tip: "<b>Two pins</b> in a row lock the tower so it can't swivel.",
    },
    { title: "Tower", check: "The tower stands straight up and doesn't wobble.", goal: "A black Beam 15 stands up on the pins.", do: ["Press a black Beam 15 onto the two pins, standing straight up."] },
    {
      title: "Large motor", goal: "The motor near the top of the tower, its rotor facing the tower.",
      do: ["Two black pins in the motor's top-face holes, either side of the rotor.", "Press it onto the inside of the tower with the rotor at hole 13."],
    },
    {
      title: "Big gear", mechanism: "gearup", check: "Turning the gear turns the motor's rotor.",
      goal: "A 36-tooth gear on the motor's axle, outside the tower.",
      do: ["Push a grey Axle 5 through the tower into the rotor.", "Slide the black 36-tooth gear onto it."],
    },
    {
      title: "Small gear", mechanism: "gearup", check: "The two gears' teeth mesh: turn one and the other turns the other way.",
      goal: "A 12-tooth gear three holes lower, on an axle that turns freely in the tower.",
      do: ["Push a grey Axle 5 through hole 10 of the tower.", "Slide the 12-tooth gear onto it so it meshes with the big gear."],
      tip: "<b>Speed up:</b> 36 teeth pass the small gear for every motor turn, but it only has 12, so it goes round three times.",
    },
    {
      title: "Fan", goal: "Two short azure beams make the fan.",
      do: ["Slide a Beam 2 onto the small gear's axle, pointing up.", "Slide a second one on, pointing down."],
    },
    { title: "Cable", goal: "The motor in port B.", ports: { A: "", B: "Large motor", C: "", D: "", E: "", F: "" }, do: ["Plug the motor into port B, on the hub's right side."] },
    { title: "Program it", program: true, goal: "Spin the fan.", do: ["Press Run.", "Try a faster speed."] },
  ],
  programs: [
    { id: "W01", title: "Spin the fan", type: "Program", needs: "", desc: "Run the motor for three seconds.", goal: "The fan spins three times as fast as the motor.", ideas: ["motor.run", "sleep_ms"], uses: [{ sig: "motor.run(port.B, velocity)", desc: "keep turning until stopped" }], code: SPIN },
    { id: "W02", title: "Count the turns", type: "Program", needs: "", desc: "Turn the fan exactly once, three times.", goal: "Each step turns the fan one whole turn.", ideas: ["for", "run_for_degrees"], uses: [{ sig: "motor.run_for_degrees(port.B, degrees, velocity)", desc: "120 motor degrees = 360 fan degrees" }], code: COUNT },
    { id: "W03", title: "Speed ramp", type: "Sandbox", needs: "", desc: "Faster and faster, then stop.", goal: "Show the speed on the light matrix.", ideas: ["range", "variables"], uses: [{ sig: "range(100, 1001, 150)", desc: "100, 250, 400 … 1000" }], code: RAMP },
  ],
  components: [
    { ref: "WM-01", name: "Hub", group: "Base", device: "Hub", job: "The base and the computer. The tower is pinned to its side.", match: p => p.part === "hub" },
    { ref: "WM-02", name: "Tower", group: "Base", job: "A Beam 15 standing on two pins: the frame for the motor and both axles.", match: p => p.step === 2 || (p.step === 1 && p.part === "pin") },
    { ref: "WM-03", name: "Large motor", group: "Drive", port: "B", device: "Large motor", job: "Turns the big gear.", match: p => p.step === 3 },
    { ref: "WM-04", name: "Big gear (36)", group: "Drive", job: "On the motor's axle. Its 36 teeth drive the small gear.", match: p => p.step === 4 },
    { ref: "WM-05", name: "Small gear (12)", group: "Drive", job: "Goes round three times for each turn of the big gear.", match: p => p.step === 5 },
    { ref: "WM-06", name: "Fan", group: "Drive", job: "Two short beams on the small gear's axle.", match: p => p.step === 6 },
  ],
};
