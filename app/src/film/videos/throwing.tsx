import { Y0 } from "../../library/build";
import type { Video } from "../types";

/** From the frame's top beam down to the middle of a ball on the table, in holes. */
const LAND = Y0 - 19 / 16;
const video: Video = {
  id: "throwing", kicker: "Lesson 2.3", title: "Through the air",
  scenes: [
    { show: "mech:catapult", say: "This machine throws a ball. Its motor isn't fast, but its arm is long, and that makes up for it.",
      acts: [{ look: { zoom: 1.05 } }] },
    { say: "The ball lies in a cup near the tip, ninety-two millimetres from the axle.", hold: 0.6,
      acts: [{ on: "The ball lies", label: { tag: "ball", text: "Ball in its cup", by: [80, -150] } }, { on: "from the axle", label: { tag: "arm", text: "Axle", hole: [0, 0, 1.6], by: [-150, -90] } }] },
    { say: "Turn the arm slowly and watch two points. The one near the axle goes about thirty-four millimetres. The ball goes about a hundred and twenty-eight, in the same time. So the tip of a long arm is fast.", hold: 0.8,
      acts: [
        { look: { zoom: 0.76, hole: [-4, 5, 0] } }, { on: "watch two points", label: [{ tag: "arm", hole: [3, 0, 1.4], text: "Near the axle", by: [-140, -60] }, { tag: "ball", text: "Ball", by: [130, 30] }] }, { on: "watch two points", wait: 0.6, turn: { to: -80, over: 3.4 } },
        { on: "goes about thirty-four", unlabel: true }, { on: "goes about thirty-four", label: { tag: "arm", hole: [3, 0, 0.5], text: "34 mm", by: [-140, -60] } }, { on: "The ball goes", label: { tag: "ball", text: "128 mm", by: [130, 30] } },
      ] },
    { say: "Now fast. The arm swings up at eight hundred degrees a second, and stops.", hold: 2,
      acts: [{ reset: true }, { on: "The arm swings", program: 0 }, { on: "The arm swings", big: "At 800° a second, the ball does 1.3 metres a second" }] },
    { say: "Here it is again. The motor stops the arm, but nothing stops the ball. It goes on the way it was moving, and gravity bends its path down to the table.", hold: 0.8,
      acts: [{ reset: true }, { on: "The motor stops", program: 0 }, { on: "down to the", label: { tag: "frame", hole: [-13, -LAND, 3], text: "Lands here", by: [-60, -120] } }] },
    { say: "The same swing at half the speed. The ball leaves the cup more slowly, and lands much closer.", hold: 2,
      acts: [{ reset: true }, { on: "The same swing", program: 1 }, { on: "and lands", label: { tag: "frame", hole: [-0.8, -LAND, 3], text: "Lands here", by: [-170, -90] } }] },
    { say: "Try it: in the first program, let the arm swing sixty degrees in place of eighty. Will the ball land nearer, or further away? The red line bends where it lands.", hold: 1.4,
      acts: [{ reset: true }, { tryit: <>In “Throw”, change <code>-80</code> to <code>-60</code> and <code>80</code> to <code>60</code>. Does the ball land nearer or further away?</> }] },
  ],
};
export default video;
