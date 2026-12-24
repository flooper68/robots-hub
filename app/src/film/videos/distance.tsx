import type { Video } from "../types";

/** The wheels' speed is the difference itself, so the rover slows down as it gets there, and backs up when it is too close. */
const KEEP = `from hub import port
import motor_pair, distance_sensor, runloop

PAIR = motor_pair.PAIR_1
motor_pair.pair(PAIR, port.A, port.B)
WANT = 120      # millimetres from the box

async def main():
    while True:
        d = distance_sensor.distance(port.D)
        off = d - WANT
        if d < 0:       # the sensor sees nothing
            off = 0
        motor_pair.move(PAIR, 0, velocity=off)
        await runloop.sleep_ms(20)

runloop.run(main())`;

const video: Video = {
  id: "distance", kicker: "Lesson 11.1", title: "Distance",
  reads: w => {
    const d = w.distance("D"), off = d - 120, v = Math.round(w.hub.motors.B?.v ?? 0);
    return [
      { k: "Measured", v: d < 0 ? "nothing" : `${d} mm`, c: "in" },
      { k: "Difference from 120 mm", v: d < 0 ? "–" : off === 0 ? "0 mm" : `${off > 0 ? "+" : "−"}${Math.abs(off)} mm`, c: "ink" },
      { k: "Motors", v: v === 0 ? "0°/s" : `${Math.abs(v)}°/s ${v > 0 ? "forwards" : "backwards"}`, c: "out" },
    ];
  },
  scenes: [
    { show: "robot:rover", say: "This rover has to stop twelve centimetres from a box. Nobody has told it where the box is, so it has to look.", hold: 0.4,
      acts: [{ look: { zoom: 0.62, hole: [18, 1, 0], az: 22, el: -4, over: 0.1 } }] },
    { say: "Its distance sensor sends out a sound too high for you to hear, and times the echo from the box. That gives the distance in millimetres.", hold: 0.5,
      acts: [{ label: { tag: "RH-07", text: "Distance sensor", by: [40, -150] } }, { on: "That gives", readouts: true }] },
    { say: "The program goes round in a loop. It measures the distance. It compares that with the hundred and twenty we want. Then it corrects: the further off it is, the faster the wheels turn. And again, about fifty times a second.", hold: 0.5,
      acts: [
        { readouts: false }, { look: { zoom: 0.46, hole: [17, 1, 0], az: 22, el: -4 } }, { code: { file: "keep_the_distance.py", text: KEEP } },
        { on: "The program goes", mark: [9, 10, 11, 12, 13, 14, 15] }, { on: "It measures", mark: [10] }, { on: "It compares", mark: [11] }, { on: "Then it corrects", mark: [14] }, { on: "And again", mark: [15, 9] },
      ] },
    { say: "Run it. Far away the difference is big, and the rover is quick. Near the mark there is less to correct, so it slows down. At a hundred and twenty it stands still.", hold: 1.2,
      acts: [
        { code: null }, { readouts: true }, { look: { zoom: 0.62, hole: [18, 1, 0], az: 22, el: -4, over: 1 } },
        { on: "Far away", program: KEEP }, { on: "Far away", wait: 0.1, look: { zoom: 0.62, hole: [-1.5, 1, 0], az: 22, el: -4, over: 3.6 } },
      ] },
    { say: "Now we push it too close. The difference drops below zero, so the wheels turn backwards until it is right again.", hold: 2.4,
      acts: [
        { on: "push it", look: { zoom: 0.72, hole: [-8, 1, 0], az: 22, el: -4, over: 1.6 } },
        { on: "push it", turn: { port: "A", to: -421, over: 1.6 } }, { on: "push it", turn: { port: "B", to: 421, over: 1.6 } },
        { on: "so the wheels", program: KEEP }, { on: "so the wheels", look: { zoom: 0.72, hole: [-2, 1, 0], az: 22, el: -4, over: 4 } },
      ] },
    { say: "Measure, compare, correct, and again. This is called feedback. An oven keeps its heat in the same way.", hold: 0.6,
      acts: [{ big: <>Measure → compare → correct → again <small>Feedback: what you measure decides what you do next</small></> }] },
    { say: "Try it: the rover's first program drives up to the box and stops. Change its hundred and twenty to two hundred. Where does it stop, and does it slow down first?", hold: 0.9,
      acts: [{ readouts: false }, { tryit: <>In “Stop at the box”, change <code>120</code> to <code>200</code>. Where does it stop? Does it slow down first?</> }] },
  ],
};
export default video;
