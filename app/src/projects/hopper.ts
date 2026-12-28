import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot, type Robot } from "./build";

/** The hub and the motors' axles are at this height, the legs turn at x = AX, and the hub's middle is at x = HUB. */
const Y = 3.5, AX = -4, HUB = 2, SIDES = [1, -1], BAR = HUB + 5;
/** The tip of the nose, the line at the start, and the wall one metre further on. */
export const NOSE = 11.4, LINE = 12, WALL = LINE + 125;

const UP = orient([0, 1, 0], [0, 0, 1]), ACROSS = orient([0, 0, 1], [1, 0, 0]);

type Leg = { name: string; build: (b: Robot, s: number) => void };
export const LEGS: Leg[] = [
  { name: "Short", build: (b, s) => { b.beam(9, [AX - 4, Y, s * 9], [0, 0, 0], C.black, s > 0 ? "legR" : "legL"); } },
  { name: "Long", build: (b, s) => { b.beam(13, [AX - 6, Y, s * 9], [0, 0, 0], C.azure, s > 0 ? "legR" : "legL"); } },
  { name: "One-sided", build: (b, s) => { b.beam(9, [AX - 6, Y, s * 9], [0, 0, 0], C.black, s > 0 ? "legR" : "legL"); } },
  { name: "With feet", build: (b, s) => {
    b.beam(9, [AX - 4, Y, s * 9], [0, 0, 0], C.black, s > 0 ? "legR" : "legL");
    for (const e of [1, -1]) {
      for (const k of [3, 4]) b.pin([AX + e * k, Y, s * 9.5]);
      b.add("lbeam", [AX + e * 4, Y, s * 10], { rot: orient([-e, 0, 0], [0, e, 0]), args: { a: 2, b: 4 } });
    }
  } },
];

const pose = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements, d = 180 / Math.PI; return { x: e[12] * 8, z: e[14] * 8, up: e[5], nose: Math.asin(Math.max(-1, Math.min(1, e[1]))) * d }; };
const tilt = (w: World) => Math.round(pose(w).nose);

const HEAD = `from hub import port
import force_sensor, motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)
SPEED = 300`;

export const hopper = robot({
  id: "hopper", name: "Hopper", time: "about 40 min", level: "Intermediate", engine: "dynamic", blurb: "x",
  shapes: { ask: "Legs", step: "Legs", names: LEGS.map(l => l.name) },
  track: { from: LINE, to: WALL - 0.1, nose: [NOSE, Y + 6, 0] },
  build: (b, shape) => {
    b.base({ hub: HUB, wheels: false, front: true });

    b.step("Heels", "", ["TODO"], {});
    for (const z of [-2, 2]) { b.beam(7, [HUB - 6, 0.5, z], UP, C.azure, z > 0 ? "heelR" : "heelL"); for (const y of [Y, Y + 2]) b.pin([HUB - 5.5, y, z], "x"); }

    b.step("Nose", "", ["TODO"], {});
    b.beam(7, [BAR, Y + 4, -3], ACROSS, C.azure);
    for (const z of [-3, 3]) b.pin([BAR, Y + 3.5, z], "y");
    for (const z of [-1, 1]) b.pin([BAR, Y + 4.5, z], "y");
    b.add("force", [BAR + 1, Y + 6, 0], { args: { port: "C" } }, "nose");

    b.step("Legs", "", ["TODO"], {});
    for (const s of SIDES) { for (const d of [-1, 1]) b.pin([AX + d, Y, s * 8.5]); LEGS[shape].build(b, s); }

    b.add("tape", [LINE + 0.3, 0, 0], { args: { x: 0.6, z: 40, color: "#ffffff" }, prop: true }, "line");
    b.add("block", [WALL + 1, 8, 0], { args: { x: 2, y: 16, z: 40, color: C.yellow }, prop: true }, "wall");
  },
  camera: { pos: [25, 19, 34], target: [1, 5, 0] },
  programCamera: { pos: [60, 60, 130], target: [62, 0, 0] },
  trail: ["A", "B"], done: "",
  controls: [{ port: "A", label: "Left legs, motor A", min: -360, max: 360, from: "Legs" }, { port: "B", label: "Right legs, motor B", min: -360, max: 360, from: "Legs" }],
  demos: [], components: [],
  readouts: w => [{ label: "Track", value: w.track?.time == null ? "–" : `${w.track.time.toFixed(2)} s` }, { label: "Nose", value: `${tilt(w)}°` }],
  programs: [
    { title: "Hop to the wall", goal: "", desc: "", ideas: [], uses: [], code: `${HEAD}

async def main():
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=SPEED)
    while not force_sensor.pressed(port.C):
        await runloop.sleep_ms(10)
    motor_pair.stop(motor_pair.PAIR_1)

runloop.run(main())
` },
    { title: "There and back", goal: "", desc: "", ideas: [], uses: [], code: `${HEAD.replace("force_sensor, motor_pair", "force_sensor, motor, motor_pair")}
motor.reset_relative_position(port.B, 0)

async def main():
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=SPEED)
    while not force_sensor.pressed(port.C):
        await runloop.sleep_ms(10)
    motor_pair.stop(motor_pair.PAIR_1)
    turned = motor.relative_position(port.B)
    print(turned)
    await runloop.sleep_ms(500)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, -turned, 0, velocity=SPEED)

runloop.run(main())
` },
    { title: "As fast as it dares", goal: "", desc: "", ideas: [], uses: [], code: `${HEAD.replace("import port", "import motion_sensor, port").replace("runloop", "runloop, time").replace("SPEED = 300", "SPEED = 300\nLIMIT = 20")}

async def main():
    speed = SPEED
    start = time.ticks_ms()
    while not force_sensor.pressed(port.C):
        tilt = abs(motion_sensor.tilt_angles()[1]) / 10
        if tilt > LIMIT:
            speed = max(200, speed - 40)
        else:
            speed = min(1000, speed + 5)
        motor_pair.move(motor_pair.PAIR_1, 0, velocity=speed)
        await runloop.sleep_ms(20)
    motor_pair.stop(motor_pair.PAIR_1)
    print(time.ticks_ms() - start, speed)

runloop.run(main())
` },
  ],
});
export default hopper;
