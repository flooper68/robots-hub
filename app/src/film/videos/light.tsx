import type { Video } from "../types";

const FOLLOW = `from hub import port
import color_sensor, motor_pair, runloop

PAIR = motor_pair.PAIR_1
motor_pair.pair(PAIR, port.A, port.B)
EDGE = 53       # halfway between line and floor
RED = 9

async def main():
    while color_sensor.color(port.D) != RED:
        if color_sensor.reflection(port.D) < EDGE:
            motor_pair.move(PAIR, 40, velocity=200)
        else:
            motor_pair.move(PAIR, -40, velocity=200)
        await runloop.sleep_ms(10)
    motor_pair.stop(PAIR)

runloop.run(main())`;

/** Both wheels opposite ways: the robot turns on the spot, and the sensor swings across the line. */
const swing = (to: number, over: number, on?: string) => ["A", "B"].map(port => ({ on, turn: { port, to, over } }));

const video: Video = {
  id: "light", kicker: "Lesson 11.2", title: "Colour and light",
  reads: w => {
    const c = w.colour("D"), x = Math.round(c.light), drives = w.hub.motors.B?.mode === "run";
    return [
      { k: "Light that comes back", v: `${x} of 100`, c: "in" },
      { k: "Halfway is 53", v: c.colour === 9 ? "red: stop" : x < 53 ? `dark${drives ? ": steer right" : ""}` : `light${drives ? ": steer left" : ""}`, c: "out" },
    ];
  },
  scenes: [
    { show: "robot:linefollower", say: "This robot drives along a black line. Its one eye, a colour sensor, looks straight down.", hold: 0.4,
      acts: [{ look: { zoom: 0.8, hole: [8, 0, 0], over: 0.1 } }, { on: "a colour sensor", label: { tag: "LI-08", text: "Colour sensor", by: [60, -170] } }] },
    { say: "The sensor lights up the floor and measures how much light comes back. From the black line it is only twelve parts in a hundred. From the white floor it is ninety-four.", hold: 0.6,
      acts: [{ look: { tag: "LI-08", hole: [0, 0.5, -1.5], zoom: 1.7, az: -48, el: 26 } }, { on: "and measures", readouts: ["Light that comes back"] }, ...swing(10, 1.2, "and measures"), ...swing(-12, 1.6, "From the white")] },
    { say: "At the edge it is about halfway, and the robot follows this edge. Why not the middle of the line? If it drifted off there, it would see light on either side, and couldn't tell which side it was on.", hold: 0.6,
      acts: [...swing(0, 1.4), { on: "and the robot follows", label: [{ tag: "LI-08", hole: [3.5, -1, -6], text: "Line", by: [-170, -20] }, { tag: "LI-08", hole: [3.5, 2.6, -6], text: "Floor", by: [170, -20] }] }] },
    { say: "So the program needs two rules. Dark means it has drifted onto the line, so steer right. Light means it has drifted off, so steer left.", hold: 0.6,
      acts: [
        { readouts: true }, { look: { zoom: 0.55, hole: [8, 0, 0] } }, { code: { file: "follow_the_line.py", text: FOLLOW } },
        { on: "Dark means", mark: [11, 12] }, { on: "Light means", mark: [13, 14] },
      ] },
    { say: "Run it. The robot feels its way along the edge, a little right, a little left, several times a second. It is always slightly wrong, and always putting it right.", hold: 0.4,
      acts: [{ code: null }, { look: { zoom: 0.62, hole: [8, 0, -6], over: 1.2 } }, { on: "The robot feels", program: FOLLOW }] },
    { say: "And the sensor tells colours apart. When it sees the red strip, the program stops.", hold: 1.2,
      acts: [{ look: { tag: "LI-08", zoom: 1.1, az: 75, el: 10, over: 2 } }] },
    { say: "Try it: change both forties to twenty, so that the robot steers half as hard. Does it still get round the bends?", hold: 1.4,
      acts: [{ readouts: false }, { tryit: <>In “Left, right, left”, change <code>40</code> and <code>-40</code> to <code>20</code> and <code>-20</code>. Does it still get round the bends? Press Stop when you have seen enough.</> }] },
  ],
};
export default video;
