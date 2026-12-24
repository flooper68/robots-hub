import type { Video } from "../types";

/** The app's "One brick", shorter and slower. Run twice, for two bricks. */
const SORT = `from hub import port
import color, color_sensor, motor, runloop

FLAP, STAR = port.A, port.B

async def turn_star(degrees):
    await motor.run_for_degrees(STAR, degrees, 60)
    await runloop.sleep_ms(1000)

async def sort_one():
    await turn_star(-47)
    await turn_star(27)       # under the sensor
    seen = color_sensor.color(port.C)
    to = 38 if seen == color.AZURE else -38
    await motor.run_to_relative_position(FLAP, to, 30)
    await turn_star(-70)      # lets go of the brick

runloop.run(sort_one())`;

const video: Video = {
  id: "sorting", kicker: "Lesson 12.2", title: "Sorting",
  reads: w => {
    const c = w.colour("C")?.colour, a = Math.round(w.hub.angles().A ?? 0);
    return [
      { k: "Sensor sees", v: c === 4 ? "azure" : c === 10 ? "white" : c === 7 ? "the yellow board" : "something else", c: "in" },
      { k: "Flap", v: Math.abs(a) < 2 ? "upright" : `${Math.abs(a)}° to the ${a > 0 ? "right" : "left"}`, c: "out" },
    ];
  },
  scenes: [
    { show: "robot:sorterbot", say: "Things arrive in a mix, and each kind has to go to its own place. This machine sorts small bricks by colour.", hold: 1.2,
      acts: [
        { look: { zoom: 1.0, over: 0.1 } }, { on: "This machine", look: { tag: "SO-03", hole: [3, 0, 1], zoom: 2.2, az: -18, el: 4 } }, { on: "and each kind", turn: { port: "B", to: -47, over: 1.5 } },
        { on: "small bricks", label: [{ tag: "SO-03", hole: [3.6, 2.6, 2], text: "Azure (light blue) brick", by: [-220, 110] }, { tag: "SO-03", hole: [6, -0.4, 2], text: "White brick", by: [210, -20] }] },
      ] },
    { show: "mech:flap", say: "First, how to send a thing left or right. Here is a flap, and a ball waits on its tip. Lean the flap to the right, and the right lane is shut. So the ball goes left.", hold: 0.8,
      acts: [
        { look: { zoom: 1.0, over: 0.1 } }, { on: "Here is a flap", label: { tag: "flap", text: "Flap", hole: [3, 0, 0.55], by: [-190, 20] } }, { on: "a ball waits", label: { tag: "ball", text: "Ball", by: [150, -40] } },
        { on: "Lean the flap", unlabel: true }, { on: "Lean the flap", readouts: ["Flap", "Ball"] }, { on: "Lean the flap", turn: { to: 30, over: 4.5 } },
      ] },
    { say: "The motor only chooses the way. The ball's own weight does the moving.", hold: 0.6 },
    { show: "robot:sorterbot", say: "To choose, the machine has to look first. A star with four arms carries each brick under a colour sensor.", hold: 1,
      acts: [
        { readouts: false }, { look: { tag: "SO-03", hole: [4, 0, 1], zoom: 2.2, az: -18, el: 4, over: 0.1 } }, { on: "A star", label: { tag: "SO-03", hole: [4, 0, 4], text: "Star", by: [190, 90] } }, { on: "A star", turn: { port: "B", to: -47, over: 2.2 } }, { on: "under a colour sensor", turn: { port: "B", to: -20, over: 1.6 } }, { on: "a colour sensor", label: { tag: "SO-10", text: "Colour sensor", hole: [-0.9, 0, 0.9], by: [-200, -40] } },
      ] },
    { say: "The program looks. It decides. Only then does it let the brick go. The flap has to be in place first, because a falling brick won't wait.", hold: 0.4,
      acts: [{ reset: true }, { look: { zoom: 0.9 } }, { code: { file: "sort_one_brick.py", text: SORT } }, { on: "The program looks", mark: [13] }, { on: "It decides", mark: [14] }, { on: "Only then", mark: [16] }, { on: "The flap has", mark: [15, 16] }] },
    { say: "First it looks, and sees azure, a light blue. Then it decides, and the flap leans to the right. Now the brick may drop, and it slides into the left lane.", hold: 1.5,
      acts: [{ code: null }, { readouts: true }, { look: { tag: "SO-03", hole: [0, 0, 1], zoom: 1.75, az: -18, el: 4 } }, { program: SORT }] },
    { say: "Run it again for the next brick. This one is white, so the flap leans the other way, and the brick goes to the right.", hold: 2,
      acts: [{ program: SORT }] },
    { say: "Try it: in the program “Until it is empty”, change left to minus thirty-eight, and right to thirty-eight. Where do the bricks go now?", hold: 1.4,
      acts: [{ readouts: false }, { look: { zoom: 0.92 } }, { tryit: <>In “Until it is empty”, change <code>LEFT</code> to <code>-38</code> and <code>RIGHT</code> to <code>38</code>. Where do the bricks go now?</> }] },
  ],
};
export default video;
