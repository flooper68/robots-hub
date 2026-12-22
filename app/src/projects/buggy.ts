import { robot } from "./build";

const PRE = "from hub import port, light_matrix\nimport motor_pair, runloop\n\nmotor_pair.pair(motor_pair.PAIR_1, port.A, port.B)\n\n";
/** How far it has come from where it started, along its own first direction and sideways, in mm. */
const went = (w: import("../sim/World").World) => { const e = w.bodyMatrix(w.mech.root).elements; return { x: e[12] * 8, z: e[14] * 8 }; };

export const buggy = robot({
  id: "buggy", name: "Buggy", time: "about 20 min", level: "Beginner",
  blurb: "The simplest robot that drives: a hub, two motors, two wheels, and two small ones that follow.",
  build: b => { b.base(); },
  camera: { pos: [-22, 20, 34], target: [1, 3.5, 0] },
  done: "Every part is in. Push it over the table by hand: the small wheels roll, the big ones turn the motors. Now give it a distance to drive.",
  controls: [{ port: "A", label: "Left wheel, motor A", min: -360, max: 360, from: "Drive wheels" }, { port: "B", label: "Right wheel, motor B", min: -360, max: 360, from: "Drive wheels" }],
  demos: [
    { from: "Drive wheels", caption: "Both wheels forwards by the same amount: it drives straight. One turn of the wheel is 176 mm of table.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=360)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, -360, 0, velocity=360)" },
    { from: "Drive wheels", caption: "One wheel forwards, one backwards: it turns on the spot.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 242, 100, velocity=300)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, -242, 100, velocity=300)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. The frame is pinned to it.", tags: ["hub"] },
    { name: "Side beams", group: "Body", job: "The chassis. The motors and the front legs hang on them.", steps: ["Side beams"] },
    { name: "Left motor", group: "Drive", port: "A", job: "Turns the left wheel." },
    { name: "Right motor", group: "Drive", port: "B", job: "Turns the right wheel. At the same speed as the left one it drives straight." },
    { name: "Drive wheels", group: "Drive", job: "56 mm across, so one turn rolls 176 mm.", steps: ["Drive wheels"] },
    { name: "Front wheels", group: "Drive", job: "They carry the front and turn freely.", steps: ["Front wheels"] },
  ],
  programs: [
    {
      title: "Drive 30 cm", goal: "Stop 30 cm from where it started, within half a centimetre.", desc: "Work out how far the wheels have to turn for a distance, then drive it.",
      ideas: ["function", "circumference", "await"],
      uses: [{ sig: "motor_pair.move_for_degrees(pair, degrees, steering, velocity=…)", desc: "turn both wheels this far; steering 0 is straight" }],
      code: `${PRE}WHEEL_CM = 5.6 * 3.1416        # one turn of the wheel rolls this far

def degrees_for(cm):
    return int(cm / WHEEL_CM * 360)

async def main():
    light_matrix.write("GO")
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, degrees_for(30), 0, velocity=400)
    light_matrix.write("30")
    print("wheels turned", degrees_for(30), "degrees")

runloop.run(main())
`,
      check: w => { const { x } = went(w); return Math.abs(x - 300) < 5 ? undefined : `It stopped after ${(x / 10).toFixed(1)} cm.`; },
    },
    {
      title: "There and back", goal: "Drive away, turn round, and come back to where it began.", desc: "Out, half a turn, back, half a turn.",
      ideas: ["for", "steering"], uses: [{ sig: "move_for_degrees(pair, 484, 100)", desc: "steering 100: one wheel forwards, one backwards, half a turn" }],
      code: `${PRE}async def main():
    for way in ("OUT", "BACK"):
        light_matrix.write(way)
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, 600, 0, velocity=450)
        await runloop.sleep_ms(300)
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, 484, 100, velocity=300)   # half a turn

runloop.run(main())
`,
      check: w => { const { x, z } = went(w), d = Math.hypot(x, z); return d < 15 ? undefined : `It ended ${Math.round(d)} mm from where it began.`; },
    },
    {
      title: "Your own route", type: "Sandbox", goal: "No goal. Put two shoes on the floor and drive a figure of eight round them.", desc: "An open floor.",
      ideas: ["anything"], uses: [{ sig: "steering", desc: "0 straight, 50 one wheel stands still, 100 on the spot; negative is left" }],
      code: `${PRE}async def main():
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 900, 30, velocity=360)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 900, -30, velocity=360)

runloop.run(main())
`,
    },
  ],
});
export default buggy;
