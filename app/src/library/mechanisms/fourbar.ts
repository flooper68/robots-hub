import { PLASTIC as C } from "../../parts/materials";
import { Build, meet, view, Y0, type XY } from "../build";
import { deg, FRAME, handA, MOTOR, motor, mod360, pointOf, r0, run, turnBy, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "fourbar", name: "Four-bar linkage", cat: "Linkages",
  oneLiner: "A turning crank makes a rocker swing.",
  how: ["Four bars in a loop, measured between their pins: crank 2, link 6, rocker 4, and 6 holes of the frame.", "The crank is the shortest and goes all the way round. The rocker can only swing.", "Each turn of the crank swings the rocker once there and back."],
  formula: "the shortest bar can go round when shortest + longest ≤ the other two: 2 + 6 ≤ 6 + 4",
  tryThis: "On the real one, move the link one hole down the rocker. A shorter rocker swings further: 86° instead of 63°.",
  combines: ["crank", "drocker", "dcrank"],
  hand: handA(),
  programs: [
    turnBy(1080, 300, "Wave", "Three crank turns: three swings there and back."),
    { title: "End to end", desc: "Stops at both ends of the swing. There the crank and the link lie in one line.", code: run(`await motor.run_for_degrees(port.A, -29, 90)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, -192, 90)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, -139, 90)`) },
  ],
  readouts: (w, m) => {
    // the rocker's angle from the frame, between its own two pins
    const [x0, y0] = pointOf(w, m, "rocker", [0, 0, 0]), [x, y] = pointOf(w, m, "rocker", [4, 0, 0]);
    return [{ k: "Crank", v: `${r0(mod360(motor(w)))}°`, c: "in" }, { k: "Rocker", v: `${r0(deg(Math.atan2(y - y0, x0 - x)))}°`, c: "out" }, { k: "Swing", v: "41° to 104°", c: "ink" }];
  },
  anatomy: [MOTOR, { tag: "crank", name: "Crank", job: "2 holes from pin to pin. Locked to the motor's axle, it goes all the way round.", whole: true }, { tag: "link", name: "Link", job: "6 holes from pin to pin. Carries the crank's push and pull to the rocker.", whole: true }, { tag: "rocker", name: "Rocker", job: "4 holes from pin to pin. Swings back and forth on its lower pin.", whole: true }, FRAME("The fourth bar, the one that stays still. It keeps the motor's axle and the rocker's pin 6 holes apart.")],
  trace: [{ tag: "link", hole: [0, 0, 0.6] }, { tag: "link", hole: [6, 0, 0.6] }],
  uses: {
    examples: [["Windscreen wipers", "A motor turns a crank, and linkages swing the wiper arms back and forth."], ["Oil pumps ('nodding donkeys')", "A turning crank rocks the big beam that pumps oil up from underground."], ["Your bike and legs", "Thigh, lower leg, pedal crank and bike frame make a four-bar loop. Here the rocker, your thigh, drives the crank."]],
    history: "The rule about the shortest and longest bar is named after Franz Grashof, a German engineer who published it in 1883.",
  },
  build: () => {
    const b = new Build().step("Frame and motor", "Pin the motor behind the black Beam 9 with the long pins, in the beam's first and fifth holes. Stand the motor on the back edge of the open frame with two black pins, in the third and fifth of the holes that face up, counted from the left.").frame(2, 9, 3);
    b.step("Crank", "Push the axle through the third hole of the black beam into the motor. Beam 2 locks onto it by its cross hole. The first hole of the yellow Beam 3 goes on the end of the axle, and a black pin joins the two beams so that they turn as one.").driveAxle(2, 2);
    const A = b.crank(2, 2, 0, 1, "crank", Y0, C.yellow), O: XY = [8, Y0], B = meet(A, 6, O, 4, 1);
    b.step("Rocker", "Put the long smooth pin through the last hole of the black beam, with Beam 1 as a spacer, and put the end of the magenta Beam 5 on it. Let go: it should flop down by itself, because nothing holds it up yet.")
      .beam(1, [8, Y0, 1]).bar(5, O, B, 2, C.magenta, "rocker").longPin([8, Y0, 1]);
    b.step("Link", "Lift the rocker and join its free end to the end of the crank with the blue Beam 7 and two smooth pins. Turn the crank by hand: it goes right round, and the rocker only swings.")
      .bar(7, A, B, 3, C.azure, "link").join(A, 2, 3).join(B, 2, 3);
    return b.done("fourbar", "Four-bar linkage", view(5, 8, 27));
  },
};
export default mechanism;
