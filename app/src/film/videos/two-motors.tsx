import type { Video } from "../types";

const both = (left: number, right: number, over: number, on?: string) => [{ on, turn: { port: "A", to: -left, over } }, { on, turn: { port: "B", to: right, over } }];
const again = [{ reset: true as const }];
/** What the right wheel does, written beside it. */
const right = (on: string, text: string, by: [number, number] = [90, 130]) => ({ on, label: { tag: "wheelB", text: `Right wheel: ${text}`, by } });
const video: Video = {
  id: "two-motors", kicker: "Lesson 3.2", title: "Steering with two motors",
  scenes: [
    { show: "mech:diff", say: "This base has no steering wheel. It has two motors, one for the left wheel and one for the right. That is enough to steer.", hold: 0.5,
      acts: [
        { look: { zoom: 1, az: -45, el: 12, over: 0.1 } },
        { on: "one for the left", label: { tag: "motorA", text: "Left motor", by: [-170, -110] } }, { on: "one for the right", label: { tag: "motorB", text: "Right motor", by: [170, 110] } },
      ] },
    { say: "Turn both wheels by the same amount. Both sides go equally far, so it drives straight.", hold: 1,
      acts: [{ look: { zoom: 0.62, hole: [9, 0, 2] } }, { readouts: ["Left wheel", "Right wheel", "Base turned"] }, ...both(360, 360, 4, "Turn both")] },
    { say: "Now the right wheel turns half as far as the left. The left side covers more ground in the same time, so it swings round the slower side. The base curves to the right.", hold: 1,
      acts: [...again, ...both(600, 300, 6, "Now the right"), right("half as far", "half as far")] },
    { say: "If the right wheel stands still, the base turns round that wheel.", hold: 1.6, acts: [...again, ...both(434, 0, 4, "If the right"), right("stands still", "stands still", [-110, 130])] },
    { say: "If it goes back while the left one goes forwards, the base spins on the spot.", hold: 1.6, acts: [...again, ...both(434, -434, 5, "If it goes"), right("goes back", "goes back", [-230, -20])] },
    { say: "So the steering is the difference between the two wheels. The bigger the difference, the more it turns.", hold: 1.6,
      acts: [{ readouts: false }, ...again, { wait: 0.4, program: 0 }, { big: "Same = straight.  Different = a curve.  Opposite = a spin." }] },
    { show: "robot:buggy", say: "The buggy steers the same way. Its left wheel turns more, and it goes to the right. Its right wheel turns more, and it goes to the left.", hold: 1.6,
      acts: [{ look: { zoom: 0.58, still: true, hole: [15, 0, 2] } }, ...both(520, 130, 3, "Its left wheel"), { on: "Its left wheel", label: { tag: "BU-03", hole: [0, 3, 2], text: "Left turns more", by: [-60, -150] } }, { on: "Its right wheel", unlabel: true }, ...both(650, 650, 3, "Its right wheel"), { on: "Its right wheel", label: { tag: "BU-04", hole: [0, 0, 2.9], text: "Right turns more", by: [60, 150] } }] },
    { show: "mech:diff", say: "Try it: turn only the left wheel, but backwards. Say first which way the base will turn.", hold: 1.4,
      acts: [{ look: { zoom: 0.75, hole: [4, -1, 0] } }, { tryit: "Drag motor A to plus: the left wheel goes backwards. Which way will the base turn? Say it first." }] },
  ],
};
export default video;
