import type { World } from "../sim/World";
import { robot } from "./build";

const PRE = "from hub import port, light_matrix\nimport motor_pair, runloop\n\nmotor_pair.pair(motor_pair.PAIR_1, port.A, port.B)\n\n";
/** How far it has come from where it started, forwards and to the right, in mm, and how far it has turned, in degrees. */
const went = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements; return { x: e[12] * 8, z: e[14] * 8, yaw: (Math.atan2(-e[2], e[0]) * 180) / Math.PI }; };
/** How far the two wheels have rolled forwards on average, in mm. A turn on the spot adds nothing. The left motor is mounted mirrored. */
const rolled = (w: World) => { const { A = 0, B = 0 } = w.hub.angles(); return (((B - A) / 2) * Math.PI * 56) / 360; };

export const buggy = robot({
  id: "buggy", name: "Buggy", time: "about 20 min", level: "Beginner",
  blurb: "The simplest robot here that drives: a hub, two motors with a wheel each, and two small free wheels in front. It steers by turning its big wheels at different speeds.",
  build: b => { b.base(); },
  camera: { pos: [-22, 20, 34], target: [1, 3.5, 0] },
  done: "Every part is in. Tuck the spare length of the cables between the side beams, in front of the hub, off the table and clear of the wheels. Push the buggy over the table by hand: the small wheels roll, the big ones turn the motors. Now give it a distance to drive.",
  controls: [{ port: "A", label: "Left wheel, motor A", min: -360, max: 360, from: "Drive wheels" }, { port: "B", label: "Right wheel, motor B", min: -360, max: 360, from: "Drive wheels" }],
  demos: [
    { from: "Drive wheels", caption: "Both wheels forwards by the same amount: it drives straight. One turn of the wheels is 176 mm of table.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 360, 0, velocity=360)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, -360, 0, velocity=360)" },
    { from: "Drive wheels", caption: "Only the left wheel turns: the buggy swings to the right, round the wheel that stands still.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 485, 50, velocity=300)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, -485, 50, velocity=300)" },
    { from: "Drive wheels", caption: "One wheel forwards, one backwards: it turns on the spot, here a quarter turn.", code: "await motor_pair.move_for_degrees(motor_pair.PAIR_1, 242, 100, velocity=300)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, -242, 100, velocity=300)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. The frame is pinned to it.", tags: ["hub"] },
    { name: "Side beams", group: "Body", job: "The chassis. The motors and the front legs hang on them.", steps: ["Side beams"] },
    { name: "Left motor", group: "Drive", port: "A", job: "Turns the left wheel. Faster than the right one, it steers to the right." },
    { name: "Right motor", group: "Drive", port: "B", job: "Turns the right wheel. Faster than the left one, it steers to the left. At the same speed they drive straight." },
    { name: "Drive wheels", group: "Drive", job: "56 mm across, so one turn rolls 176 mm.", steps: ["Drive wheels"] },
    { name: "Front wheels", group: "Drive", job: "They carry the front and turn freely. They can't steer, so in a bend they skid sideways a little.", steps: ["Front wheels"] },
  ],
  programs: [
    {
      title: "Drive 30 cm", goal: "Stop 30 cm from where it started, within half a centimetre.", desc: "Work out how far the wheels have to turn for a distance, then drive it. If the real buggy drives backwards, the two plugs are swapped: the left motor belongs in A, the right one in B.",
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
      check: w => { const { x, z } = went(w); return Math.hypot(x - 300, z) < 5 ? undefined : `It stopped ${(x / 10).toFixed(1)} cm ahead of its start and ${(Math.abs(z) / 10).toFixed(1)} cm to the side.`; },
    },
    {
      title: "There and back", goal: "Drive away, turn round, come back to where it began, and face the way it did at first.",
      desc: "Out, half a turn, back, half a turn. The front wheels skid when it turns, so on a real floor it may turn a little too little: make TRACK_MM larger until it comes back facing the right way.",
      ideas: ["for", "steering", "track width"],
      uses: [{ sig: "move_for_degrees(pair, HALF_TURN, 100)", desc: "steering 100: the left wheel forwards, the right one backwards, so it turns right on the spot" }],
      code: `${PRE}WHEEL_MM = 56      # across a big wheel
TRACK_MM = 151     # between the middles of the two big wheels
HALF_TURN = round(180 * TRACK_MM / WHEEL_MM)

async def main():
    print("for half a turn each wheel turns", HALF_TURN, "degrees")
    for way in ("OUT", "BACK"):
        light_matrix.write(way)
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, 600, 0, velocity=450)    # 29 cm
        await runloop.sleep_ms(300)
        await motor_pair.move_for_degrees(motor_pair.PAIR_1, HALF_TURN, 100, velocity=300)

runloop.run(main())
`,
      check: w => {
        const { x, z, yaw } = went(w), d = Math.hypot(x, z), far = rolled(w);
        if (far < 200) return `It has only driven ${Math.round(far / 10)} cm forwards in all.`;
        return d < 15 && Math.abs(yaw) < 5 ? undefined : `It ended ${Math.round(d)} mm from where it began, turned by ${Math.round(Math.abs(yaw))}°.`;
      },
    },
    {
      title: "Your own route", type: "Sandbox", goal: "No goal. It drives an S. Make a figure of eight of it.",
      desc: "One bend to the right, one to the left. With 3231 in place of both 900s each bend becomes a whole circle, 35 cm across, and the two make a figure of eight. On a real floor, stand a mug in the middle of each circle: 18 cm to the right and 18 cm to the left of the middle between the big wheels at the start.",
      ideas: ["steering", "curves"], uses: [{ sig: "steering", desc: "0 straight, 50 the right wheel stands still, 100 on the spot; negative is to the left" }],
      code: `${PRE}async def main():
    # steering 30: the inner wheel turns 0.4 times as far as the outer one
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 900, 30, velocity=360)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 900, -30, velocity=360)

runloop.run(main())
`,
    },
  ],
});
export default buggy;
