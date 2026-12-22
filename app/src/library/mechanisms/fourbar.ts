import { PLASTIC as C } from "../../parts/materials";
import { Build, turn, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, mod360, r0, run, turnBy, turnOf, type Mechanism } from "../mech/kit";


const mechanism: Mechanism = {
  id: "fourbar", name: "Four-bar linkage", cat: "Linkages",
  oneLiner: "A turning crank makes a rocker swing.",
  how: ["Four bars in a loop: frame 5, crank 1, link 5, rocker 3.", "The shortest bar can go all the way round; the rocker only swings.", "Like a windscreen wiper."],
  formula: "crank goes round when shortest + longest ≤ the other two",
  tryThis: "How far does the rocker swing for one crank turn?",
  combines: ["crank", "drocker", "dcrank"],
  hand: handA(),
  programs: [turnBy(1080, 300, "Wave", "Three crank turns: three swings."), { title: "Slow motion", desc: "A quarter turn at a time.", code: run(`for q in range(4):\n    await motor.run_for_degrees(port.A, 90, 60)\n    await runloop.sleep_ms(400)`) }],
  readouts: (w, m) => [{ k: "Crank", v: `${r0(mod360(motor(w)))}°`, c: "in" }, { k: "Rocker", v: `${r0(turnOf(w, m, "rocker"))}°`, c: "out" }, { k: "Bars", v: "1-5-3-5", c: "ink" }],
  anatomy: [MOTOR, { tag: "crank", name: "Crank", job: "1 hole: goes all the way round.", whole: true }, { tag: "link", name: "Link", job: "5 holes.", whole: true }, { tag: "rocker", name: "Rocker", job: "3 holes to the link: swings back and forth.", whole: true }, FRAME()],
  trace: [{ tag: "link", hole: [2.5, 0, 0.6] }],
  uses: {
    examples: [["Windscreen wipers", "A motor turns a crank, and linkages swing the wiper arms back and forth."], ["Oil pumps ('nodding donkeys')", "A turning crank rocks the big beam that pumps oil up from underground."], ["Your bike and legs", "Thigh, shin, crank and frame make a four-bar loop when you pedal."]],
  },
  build: () => new Build().frame(3, 9)
    .driveAxle(3, 1).add("beam2", [3, Y0, 1], {}, "crank").pin([4, Y0, 1.5])
    .add("link", [4, Y0, 2], { rot: turn(Math.atan2(3, 4)) }, "link")
    .beam(5, [8, Y0, 1], turn(Math.PI / 2), C.magenta, "rocker").pin([8, Y0, 0.5]).pin([8, Y0 + 3, 1.5])
    .done("fourbar", "Four-bar linkage", view(5.5, 8, 27)),
};
export default mechanism;
