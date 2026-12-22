import { PLASTIC as C } from "../../parts/materials";
import { Build } from "../build";
import { deg, DRIVE, handA, r0, run, turnOf, type Mechanism } from "../mech/kit";
import { orient } from "../orient";

/** The axles, 28 mm up, 3 holes behind the hub's middle; and the middle of each tyre: 135 mm from one to the other. */
const X = -3, R = 3.5, SIDE = 135 / 16;
/** How far a wheel has turned; positive is the way that drives forwards. */
const ahead = (a: number) => `${r0(Math.abs(a))}°${Math.abs(a) < 0.5 ? "" : a > 0 ? " forwards" : " back"}`;

const mechanism: Mechanism = {
  id: "diff", name: "Differential drive", cat: "Walk & drive",
  oneLiner: "Two driven wheels steer by turning at different speeds.",
  how: ["Each big wheel has its own motor. Both at the same speed: the base drives straight.", "One slower: it curves towards the slower wheel. One standing still: it swings round that wheel.", "Opposite ways at the same speed: it spins on the spot, round the middle between the wheels."],
  formula: "turn = difference between the wheels × 28 mm ÷ 135 mm",
  tryThis: "Open the code of “Drive a square” and change TRACK_MM from 135 to 150. Each corner turns too far, about 100°, and the square no longer closes.",
  note: "In the formula, 28 mm is the radius of a wheel and 135 mm the distance between the middles of the tyres. The tyres here never slip. Real ones do, a little, so a real square ends slightly off: change TRACK_MM until its corners are right.",
  inForklift: { title: "Drive motors A and B", note: "They turn the two big wheels and steer the same way", href: "#/play/3" },
  combines: ["wheel", "wheels", "ackermann"],
  hand: handA(-720, 720, "Motor A, the left wheel (minus is forwards)"),
  programs: [
    { title: "Straight, curve, spin", desc: "Steering 0, 25 and 100. The right wheel does the same as the left, then half as much, then the opposite.", code: run(`await motor_pair.move_for_degrees(motor_pair.PAIR_1, 180, 0, velocity=300)     # 9 cm straight
await runloop.sleep_ms(600)
await motor_pair.move_for_degrees(motor_pair.PAIR_1, 434, 25, velocity=300)    # an eighth of a circle
await runloop.sleep_ms(600)
await motor_pair.move_for_degrees(motor_pair.PAIR_1, 434, 100, velocity=300)   # half a turn on the spot`, DRIVE) },
    { title: "Drive a square", desc: "Works out how far the wheels turn for a corner, and ends where it began. The red line is the path of the middle between the wheels, the blue ones are the tyres'.", code: run(`WHEEL_MM = 56     # across the wheel
TRACK_MM = 135    # between the middles of the tyres
corner = round(90 * TRACK_MM / WHEEL_MM)
print("for a corner each wheel turns", corner, "degrees")
for side in range(4):
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, 300, 0, velocity=400)
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, corner, 100, velocity=300)`, DRIVE) },
    { title: "Round one wheel", desc: "Steering 50: the right wheel stands still and the left one drives a full circle round it.", code: run(`await motor_pair.move_for_degrees(motor_pair.PAIR_1, 1736, 50, velocity=500)`, DRIVE) },
  ],
  readouts: (w, m) => {
    const left = turnOf(w, m, "wheelA"), right = -turnOf(w, m, "wheelB"), turned = -deg(w.solver.chassis.yaw);
    return [
      { k: "Left wheel", v: ahead(left), c: "in" }, { k: "Right wheel", v: ahead(right), c: "in" },
      { k: "Difference", v: `${r0(Math.abs(left - right))}°`, c: "ink" },
      { k: "Base turned", v: `${r0(Math.abs(turned))}°${Math.abs(turned) < 0.5 ? "" : turned > 0 ? " right" : " left"}`, c: "out" },
    ];
  },
  anatomy: [
    { tag: "motorA", name: "Left motor", job: "Turns the left wheel and nothing else.", port: "A", device: "Medium motor" },
    { tag: "motorB", name: "Right motor", job: "Turns the right wheel. It is a mirror image of the left one, so to drive forwards the two turn opposite ways. motor_pair sees to that.", port: "B", device: "Medium motor" },
    { tag: "wheelA", name: "Left wheel", job: "Locked to the left rotor by an axle.", whole: true },
    { tag: "wheelB", name: "Right wheel", job: "Locked to the right rotor by an axle.", whole: true },
    { tag: "skidA", name: "Left skid", job: "Keeps the front up. It slides forwards and sideways alike, so it doesn't get in the way of a turn." },
    { tag: "skidB", name: "Right skid", job: "The same on the right." },
    { tag: "hub", name: "Hub", job: "The body, the battery and the computer that sets the two speeds.", whole: true },
  ],
  // on the table: the middle between the wheels, and where each tyre touches
  trace: [0, -SIDE, SIDE].map(z => ({ tag: "hub", hole: [X, -4.95, z] as [number, number, number] })),
  uses: {
    examples: [["Robot vacuum cleaners", "Many have two driven wheels, one each side, and a small castor. They can turn round in a corner without backing out."], ["Wheelchairs", "Push one wheel harder than the other and the chair turns. Pull one back and push the other, and it turns on the spot."], ["Tracked diggers", "The same idea with tracks: each has its own motor. Tracks have to scrape sideways to turn, so it is called skid steering."]],
    history: "The Soviet rover Lunokhod 1 drove on the Moon in 1970 and 1971. Its eight wheels couldn't be steered: it turned by running those on its two sides at different speeds.",
  },
  build: () => {
    const b = new Build(), sides = [-1, 1];
    b.step("Hub and motors", "Lay the hub flat, light matrix up, the end with the Bluetooth button to the front. Push a black pin into the lowest hole of the column at each end of both long sides. Press a medium motor onto each pair by the holes in its underside, rotor facing out and at the back. The two are mirror images.")
      .add("hub", [0, R + 1.5, 0], {}, "hub");
    for (const s of sides) {
      for (const x of [-4, 4]) b.pin([x, R, s * 3.5]);
      b.add("motorM", [X, R, s * 6.5], { rot: orient([-1, 0, 0], [0, -s, 0]), args: { port: s < 0 ? "A" : "B" } }, s < 0 ? "motorA" : "motorB");
    }
    b.step("Wheels", "Push an Axle 5 three holes deep into the middle of each rotor. Press a wheel onto each until it almost touches the rotor: the axle's end is then level with the outside of the wheel. Turn each wheel by hand. The other one doesn't move: nothing joins them.");
    for (const s of sides) b.axle(5, [X, R, s * 6.9]).add("wheel", [X, R, s * SIDE], { args: { d: 56, w: 14 } }, s < 0 ? "wheelA" : "wheelB");
    b.step("Skids", "Push two pins, one above the other, into the lowest two holes of both columns at the front end of the hub. Press a Beam 5 onto each pair by its top two holes, hanging down to the table. Most of the weight is on the wheels, so they grip and the skids slide. Use a smooth table or floor: the skids catch on carpet.");
    for (const s of sides) {
      for (const y of [R + 1, R]) b.pin([5.5, y, s * 2], "x");
      b.beam(5, [6, R + 1, s * 2], orient([0, -1, 0], [0, 0, 1]), C.magenta, s < 0 ? "skidA" : "skidB");
    }
    return b
      .step("Cables", "Plug the left motor into port A and the right one into port B. The cables leave the motors at the front. Tuck the slack on top of the hub, clear of the wheels and off the table.")
      .done("diff", "Differential drive", { pos: [-24, 34, 50], target: [6, 0, 5] }, { controls: [{ port: "A", label: "Motor A, the left wheel", min: -720, max: 720, fromStep: 2 }, { port: "B", label: "Motor B, the right wheel", min: -720, max: 720, fromStep: 2 }] });
  },
};
export default mechanism;
