import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, view } from "../build";
import { handA, r0, run, turnOf, type Mechanism } from "../mech/kit";

/** The wheel turns about x = X, y = Y: the motor lies on a one-hole foot and a one-hole layer of beams. */
const X = 8, Y = 4.5;
/** Clockwise is the free way, and positive for the motor. Built with an arm straight up, the wheel locks 30° back from there, and every 90° from that. */
const LOCK = 30, STEP = 90;

const mechanism: Mechanism = {
  id: "ratchet", name: "Ratchet and pawl", cat: "Turn & time", engine: "dynamic",
  oneLiner: "A wheel that turns one way only.",
  how: [
    "Clockwise, an arm slides under the pawl, lifts it and goes past. The pawl drops behind it by its own weight: click.",
    "Anticlockwise, the side of the arm meets the end of the pawl. It pushes the pawl towards its pivot and down onto the stop, never up, so the wheel is locked.",
    "The stop under the pawl decides how deep it drops between the arms.",
  ],
  formula: "4 arms: it can lock every 360° ÷ 4 = 90°",
  tryThis: "Turn the wheel a little way clockwise, then back. Right after a click it locks almost at once. A little before the next click it goes back about a quarter turn first. With more arms it would never go back so far.",
  combines: ["crank", "rack"],
  hand: handA(-90, 720, "Motor A (wheel)"),
  free: ["pawl"],
  programs: [
    { title: "The free way", desc: "Two turns clockwise. The pawl clicks eight times, once for each arm.", code: run(`await motor.run_for_degrees(port.A, 720, 180)`) },
    { title: "Try backwards", desc: "Ask for half a turn the other way. The wheel stops after about a tenth of a turn.", code: run(`motor.reset_relative_position(port.A, 0)\nawait motor.run_for_degrees(port.A, -180, 120)\nprint("asked for -180, got", motor.relative_position(port.A))`) },
    { title: "Forwards, then back", desc: "300° forwards, then ask for a whole turn back. The wheel goes back only about 60°, to the last arm that passed the pawl.", code: run(`motor.reset_relative_position(port.A, 0)\nawait motor.run_for_degrees(port.A, 300, 180)\nprint("forwards to", motor.relative_position(port.A))\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.A, -360, 120)\nprint("back to", motor.relative_position(port.A))`) },
  ],
  readouts: (w, m) => {
    const wheel = -turnOf(w, m, "armA"), lift = turnOf(w, m, "pawl"), past = (((wheel + LOCK) % STEP) + STEP) % STEP;
    // an arm that is still under the pawl hasn't passed: the one before it is what would lock. Pressed into the lock, it is there
    const up = lift > 2, back = up ? (past < STEP / 2 ? past + STEP : past) : past > STEP - 10 ? 0 : past;
    return [{ k: "Wheel", v: `${r0(wheel)}°`, c: "in" }, { k: "Pawl", v: up ? `lifted ${r0(lift)}°` : "down", c: "out" }, { k: "Back to the lock", v: back ? `${r0(back)}°` : "locked", c: "ink" }];
  },
  anatomy: [
    { tag: "motor", name: "Large motor", job: "The input. The wheel is pinned straight to its turning face.", port: "A", device: "Large motor" },
    { tag: "armA", name: "Ratchet wheel", job: "Two Beam 7s, one across the other: four arms.", whole: true },
    { tag: "pawl", name: "Pawl", job: "Two Beam 5s side by side, because the arms are in two layers. It swings on a smooth pin, and only its weight keeps it down.", whole: true },
    { tag: "stop", name: "Stop", job: "A Beam 1 on a pin. The pawl lies on it between clicks." },
    { tag: "bracket", name: "Bracket", job: "Holds the pawl's pivot and the stop in the right places beside the wheel." },
    { tag: "foot", name: "Foot", job: "The frame everything stands on. It lies behind the wheel, out of the arms' way." },
  ],
  uses: {
    examples: [
      ["Socket wrenches", "Swing the handle one way and the bolt turns. Swing it back and it clicks freely, so you never have to take it off."],
      ["Roller coasters", "The clack-clack on the way up is a pawl under the train dropping behind each tooth of the track. If the chain fails, the train can't roll back."],
      ["Hand winches", "A pawl drops behind each tooth of the drum's wheel, so the rope stays wound in when you let go of the handle."],
    ],
    history: "J. J. Richardson of Vermont patented a ratchet wrench with sockets that can be changed in 1863.",
  },
  build: () => {
    const b = new Build();
    b.step("Foot and motor", "Lay the frame on the table with a short side towards you. Lay a Beam 3 along each long side, at the front, its holes pointing up. Push two long pins up from below through the frame and each beam, then press the motor down onto all four pins, with its turning face towards you and at the right. It sticks out over the frame there: the arms need the room.")
      .add("frame", [X - 4, 0.5, -7], { rot: [-Q, 0, Q], args: { l: 11, w: 7 } }, "foot");
    for (const x of [X - 7, X - 1]) b.beam(3, [x, 1.5, -2], [Q, 0, -Q], C.yellow);
    for (const x of [X - 7, X - 1]) for (const z of [-2, -4]) b.add("longPin", [x, 1.5, z], { rot: [Q, 0, 0] });
    b.add("motorL", [X, Y, -1.5], { args: { port: "A" } }, "motor")
      .step("Bracket and stop", "Pin the L-beam flat to the front of the motor: its corner at the top, its short leg pointing left. One pin goes into the corner hole, one into the lowest hole. Push a third pin into the hole below the corner, from the front, and a Beam 1 onto it. That is the stop.")
      .add("lbeam", [X - 4, Y + 2, -1], { rot: [0, 0, Math.PI], args: { a: 3, b: 5, color: C.white } }, "bracket").pin([X - 4, Y + 2, -1.5]).pin([X - 4, Y - 2, -1.5])
      .pin([X - 4, Y + 1, -0.5]).beam(1, [X - 4, Y + 1, 0], [0, 0, 0], C.black, "stop")
      .step("Two arms", "Turn the motor's face until its two marks meet. Pin a Beam 7 straight across it with two black pins, one each side of the middle.")
      .beam(7, [X - 3, Y, 0], [0, 0, 0], C.azure, "armA").pin([X - 1, Y, -0.5]).pin([X + 1, Y, -0.5])
      .step("Two more arms", "Push two long pins into the holes above and below the middle, and put a Beam 1 on each. The second Beam 7 goes on top, upright. The wheel now has four arms. Turn it by hand: they pass the stop with a millimetre to spare.")
      .longPin([X, Y - 1, 0]).longPin([X, Y + 1, 0]).beam(1, [X, Y - 1, 0], [0, 0, 0], C.black).beam(1, [X, Y + 1, 0], [0, 0, 0], C.black)
      .beam(7, [X, Y - 3, 1], [0, 0, Q], C.azure)
      .step("Pawl", "Pin two Beam 5s together with a black pin in their second hole. Push the smooth long pin through their first hole into the end of the bracket's short leg. The pawl must fall onto the stop by itself. If it doesn't, pull the beams a hair apart. Now turn the wheel by hand, both ways.")
      .beam(5, [X - 6, Y + 2, 0], [0, 0, 0], C.magenta, "pawl").beam(5, [X - 6, Y + 2, 1], [0, 0, 0], C.magenta).pin([X - 5, Y + 2, 0.5]).longPin([X - 6, Y + 2, 0]);
    return b.done("ratchet", "Ratchet and pawl", view(6, 5, 22));
  },
};
export default mechanism;
