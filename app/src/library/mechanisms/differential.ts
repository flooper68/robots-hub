import type { World } from "../../sim/World";
import { PLASTIC as C } from "../../parts/materials";
import { orient } from "../orient";
import { Build, Q, type Model } from "../build";
import { deg, handA, MOTOR, r0, run, turnOf, type Mechanism } from "../mech/kit";

// Both side axles, the cage and the big ring turn about one line along x, H above the table. The cage's middle is at x = 0.
// Motor A's 36-tooth gear is 6 holes straight below the ring: 36 + 60 teeth.
const H = 9.5, LOW = H - 6;
/** A part's own z points right, its x up. */
const RIGHT = orient([0, 1, 0], [0, 0, 1]);
/** A corner block standing against the left of the wall. */
const CORNER = orient([0, 0, -1], [0, 1, 0]);

/** How far a part has turned about the long line, seen from the table and not from what it sits in: added up over the joints that carry it. */
const turned = (w: World, m: Model, tag: string) => {
  let a = 0;
  for (let j = w.mech.jointOfChild.get(w.mech.bodyOf.get(`${m.tags[tag]}:main`)!); j; j = w.mech.jointOfChild.get(j.parent)) a -= deg(w.solver.value.get(j.child) ?? 0) * j.dir.x;
  return a;
};
/** Says so when the three didn't end where the page promises. */
const ends = (left: number, cage: number, right: number) => (w: World, m: Model) => {
  const got = ["left", "cage", "right"].map(t => turned(w, m, t));
  return got.every((a, i) => Math.abs(a - [left, cage, right][i]) < 1.5) ? undefined : `left, cage and right turned ${got.map(r0).join("°, ")}°, not ${left}°, ${cage}°, ${right}°`;
};

const mechanism: Mechanism = {
  id: "differential", name: "Differential", cat: "Gears",
  oneLiner: "One turning cage drives two axles, and lets them turn at different speeds.",
  how: [
    "The cage carries a small gear between two side gears. As the cage turns, the small gear is carried round and pushes both side gears along.",
    "When both sides turn alike, the small gear doesn't turn on its own axle, and the short beam on top of the cage keeps its place. Cage and gears go round as one piece.",
    "When one side is slower, the small gear rolls on it and turns the other side faster, by the same amount. The average of the two sides is always the cage.",
  ],
  formula: "cage = (left + right) ÷ 2",
  tryThis: "Leave motor B at 0 and turn motor A to 300°. The cage makes half a turn, and the right pointer a whole one. Now turn motor B to 180°: the right pointer goes back half a turn, and both pointers and the cage are half a turn round.",
  note: "In a car the engine turns only the cage, and the road decides how the two sides share its turn. Here motor B sets the left side, so that you can choose what it does, and the right side has to take the rest.",
  combines: ["bevel", "turntable", "diff"],
  hand: handA(-720, 720, "Motor A, the cage"),
  programs: [
    { title: "Straight on", desc: "The cage and the left side make one turn at the same speed. The right side does the same, and the short beam on the cage doesn't turn on its axle. This is a car on a straight road.", code: run(`# no await: motor B turns at the same time as motor A\nmotor.run_for_degrees(port.B, 360, 120, acceleration=600, deceleration=600)\nawait motor.run_for_degrees(port.A, 600, 200, acceleration=1000, deceleration=1000)\nawait runloop.sleep_ms(500)`), check: ends(360, 360, 360) },
    { title: "One side held", desc: "Motor B stands still, and the left side with it. The cage makes one turn, and the right side makes two. Watch the short beam on the cage: now the small gear rolls round the left side gear.", code: run(`await motor.run_for_degrees(port.A, 600, 200)`), check: ends(0, 360, 720) },
    { title: "Cage held", desc: "Now motor A stands still, and the cage with it. Motor B turns the left side once. The right side makes one turn the other way: 0 is halfway between them.", code: run(`await motor.run_for_degrees(port.B, 360, 120)`), check: ends(360, 0, -360) },
  ],
  readouts: (w, m) => { const l = turned(w, m, "left"), c = turned(w, m, "cage"), r = turned(w, m, "right"); return [
    { k: "Cage", v: `${r0(c)}°`, c: "in" }, { k: "Left side", v: `${r0(l)}°`, c: "in" }, { k: "Right side", v: `${r0(r)}°`, c: "out" },
    { k: "(Left + right) ÷ 2", v: `${r0((l + r) / 2)}°`, c: "ink" }, { k: "Small gear, on its axle", v: `${r0(Math.abs(turnOf(w, m, "planet")))}°`, c: "ink" }]; },
  anatomy: [
    { ...MOTOR, job: "Turns the cage, through the 36-tooth gear and the big ring. It lies on its side on the base plate." },
    { tag: "motorB", name: "Medium motor", job: "Turns the left side, or holds it still.", port: "B", device: "Medium motor" },
    { tag: "cage", name: "Cage", job: "An open frame. The side axles turn freely in the holes in its ends, and the small gear's axle goes across it.", whole: true },
    { tag: "planet", name: "Small gear", job: "12 teeth. It is carried round by the cage, and can turn with its own axle as well. It pushes both side gears equally hard.", whole: true },
    { tag: "mark", name: "Short beam on the cage", job: "Locked to the small gear's axle. It shows when the small gear turns, which is hard to see inside the cage.", whole: true },
    { tag: "left", name: "Left side gear", job: "20 teeth, locked to motor B's axle.", whole: true },
    { tag: "right", name: "Right side gear", job: "20 teeth, on an axle of its own that comes out through the open middle of the ring.", whole: true },
    { tag: "ring", name: "Ring", job: "A turntable. Its half with the 60 teeth is locked to the cage, the other half to the wall. It carries the cage and turns it." },
    { tag: "in", name: "36-tooth gear", job: "Drives the ring. 600° of motor A are 360° of the cage.", whole: true },
    { tag: "wall", name: "Wall", job: "Holds the ring up. Motor A's rotor reaches through its opening." },
  ],
  uses: {
    examples: [["Cars", "In a bend the outer wheels have further to go than the inner ones. A differential between the two driven wheels turns both and lets each go at its own speed."], ["Mars rovers", "On Spirit and Opportunity a differential joined the legs on the left to the legs on the right. The body tilted by the average of the two, so when the legs on one side climbed a rock, the body tilted only half as far as they did."], ["Mechanical computers", "Turn the two sides by two numbers, and the cage shows half their sum. Before electronic computers, machines that aimed guns added with gears like these."]],
    history: "In the late 1820s the French clockmaker Onésiphore Pecqueur patented a design for a steam carriage with a differential between its driven wheels. A century earlier, in 1720, Joseph Williamson in England had used one in a clock: it added two motions together, to show the time by the sun.",
  },
  build: () => {
    const b = new Build();
    /** A pointer on one of the side axles: a Beam 2 whose cross hole locks it to the axle, and a Beam 3 pinned to it. */
    const pointer = (x: number, out: number, tag: string) => b.add("beam2", [x, H, 0], { rot: RIGHT }, tag + "Lock").beam(3, [out, H, 0], RIGHT, C.yellow, tag).pin([(x + out) / 2, H + 1, 0], "x");
    b.step("Base and wall", "Lay the plate with a long side towards you. Pin the two corner blocks to the bottom of the open frame, one at each side, then press the blocks into the plate: four pins down, four pins across. The frame stands upright over the fourth row of holes from the right, with the blocks on its left. This is the wall.");
    b.add("frame", [0, 0.5, 0], { rot: [-Q, 0, 0], args: { l: 19, w: 11 } }, "plate");
    b.add("frame", [6, 6.5, 0], { rot: RIGHT, args: { l: 11, w: 7 } }, "wall");
    for (const z of [-3, 3]) b.add("cornerPins", [5, 1.5, z], { rot: CORNER });

    b.step("Motor A", "Push four black pins into the side of the large motor. Lead its rotor into the wall's opening from the right, and press the motor down onto the plate. Hold the 36-tooth gear in front of the rotor and push the axle through both. Later, plug this motor into port A of the hub.");
    b.add("motorL", [6.5, LOW, 0], { rot: orient([0, 0, 1], [0, 1, 0]), args: { port: "A" } }, "motor");
    for (const x of [7, 9]) for (const z of [-1, 1]) b.pin([x, 1, z], "y");
    b.axle(4, [6.5, LOW, 0], "x").add("gear", [5, LOW, 0], { rot: RIGHT, args: { teeth: 36 } }, "in");

    b.step("Ring", "Hold the turntable with its teeth to the left, and fit the half without teeth between the two sides of the wall. The ring's teeth go into those of the gear below. Push two long pins from outside through each side of the wall into it. They stick out one hole. Turn the big gear by hand: the ring turns slower, the other way round.");
    b.add("turntable", [5, H, 0], { rot: orient([0, -1, 0], [0, 0, 1]), args: { teeth: 60 } }, "ring");
    for (const z of [-3, 3]) for (const y of [-1, 1]) b.longPin([6, H + y, z]);

    b.step("Cage", "Push the square block into the open middle of the ring, between the two bars, and lock it there with four long pins from outside. Pin the small open frame to the block with two black pins, either side of the middle hole in its end. This is the cage: it can only turn together with the ring.");
    b.add("block3", [4, H, 0], { rot: RIGHT }, "block");
    for (const z of [-2, 2]) for (const y of [-1, 1]) b.longPin([4, H + y, z]);
    b.add("frame", [0, H, 0], { args: { l: 7, w: 5 } }, "cage");
    for (const y of [-1, 1]) b.pin([3.5, H + y, 0], "x");

    b.step("Right side", "Put one bush on the long axle, three holes from its right end, and push the axle in from the right, through the ring, the block and the end of the cage. Inside the cage, slide the second bush and a 20-tooth gear onto it, until the gear is level with the axle's end. Pin the two short beams together and press them on outside: that is the pointer. It turns freely, whatever the cage does.");
    b.add("axle", [4.5, H, 0], { args: { length: 8 }, rot: [0, Q, 0] }, "rightAxle").add("gear", [1, H, 0], { rot: RIGHT, args: { teeth: 20 } }, "right");
    for (const x of [2, 5]) b.add("bush", [x, H, 0], { rot: RIGHT });
    pointer(7, 8, "rightPtr");

    b.step("Small gear", "Push the short beam onto the end of the axle. Then push the axle down through the middle hole of the cage's long side, through the 12-tooth gear, past the end of the right axle and into the opposite long side. The beam ends up close to the cage outside, the gear inside, so the axle can't slide out. The gear's teeth meet the right side gear at a corner, as in the right-angle drive. Hold the pointer still and turn the cage: the small gear rolls round the side gear, and the beam on top turns with it.");
    b.add("axle", [0, H + 0.5, 0], { args: { length: 6 }, rot: [Q, 0, 0] }, "planetAxle").add("gear", [0, H + 1, 0], { rot: [Q, 0, 0], args: { teeth: 12 } }, "planet").add("beam2", [0, H + 3, 0], { rot: orient([1, 0, 0], [0, 0, -1]) }, "mark");

    b.step("Left side and motor B", "Push two long pins through the square block, into the end of the medium motor. Stand it on the plate with its rotor facing the cage: the pins go into the second row of holes from the left. Hold the pointer, the bush and the second 20-tooth gear in their places, and push the axle in from behind, right through the motor, until it is level with the motor's back. Both pointers stand up. The side gears now face each other with the small gear between them. Later, plug this motor into port B.");
    b.add("axle", [-5, H, 0], { args: { length: 9 }, rot: [0, Q, 0] }, "leftAxle").add("gear", [-1, H, 0], { rot: RIGHT, args: { teeth: 20 } }, "left").add("bush", [-2, H, 0], { rot: RIGHT });
    pointer(-4, -5, "leftPtr");
    b.add("motorM", [-6.5, H, 0], { rot: orient([0, 1, 0], [0, 0, 1]), args: { port: "B" } }, "motorB");
    // three holes square, as wide as the motor: a beam would let it rock
    b.add("block3", [-8, 1.5, 0], { rot: [-Q, 0, 0] }, "sole");
    for (const z of [-1, 1]) b.add("longPin", [-8, 1.5, z], { rot: [Q, 0, 0] });

    return b.done("differential", "Differential", { pos: [10, 20, 32], target: [0.2, 6, 0] }, { controls: [
      { port: "A", label: "Motor A, the cage", min: -720, max: 720, fromStep: 2 }, { port: "B", label: "Motor B, the left side", min: -720, max: 720, fromStep: 7 }] });
  },
};
export default mechanism;
