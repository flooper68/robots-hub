import { PLASTIC as C } from "../../parts/materials";
import type { World } from "../../sim/World";
import { Build, turn, Y0, type Model, type XY } from "../build";
import { deg, MOTOR, pointOf, r0, type Mechanism } from "../mech/kit";
import { orient } from "../orient";

/** The shoulder, from joint to joint in both beams, and from the shoulder and the elbow back to the pull rod. In holes. */
const S: XY = [5, Y0], L = 8, BACK = 4;
/** Which way a beam points, in degrees up from level: it starts at one of its holes and goes to a later one. */
const angle = (w: World, m: Model, tag: string, a: number, b: number) => { const p = pointOf(w, m, tag, [a, 0, 0]), q = pointOf(w, m, tag, [b, 0, 0]); return deg(Math.atan2(q[1] - p[1], q[0] - p[0])); };
/** Where the tip is, in mm from the shoulder. */
const tip = (w: World, m: Model): XY => { const s = pointOf(w, m, "upper", [2, 0, 0]), t = pointOf(w, m, "fore", [BACK + L, 0, 0]); return [(t[0] - s[0]) * 8, (t[1] - s[1]) * 8]; };
/** A program's goal: the tip ends at this point, as near as whole degrees allow. */
const ends = (x: number, y: number) => (w: World, m: Model) => { const [a, b] = tip(w, m), off = Math.hypot(a - x, b - y); return off > 2 ? `the tip is at ${r0(a)}, ${r0(b)}, ${off.toFixed(1)} mm from ${x}, ${y}` : undefined; };

const TRIG = `from hub import port
import math, motor, runloop

L = 64    # mm from joint to joint, in both beams

def angles(x, y):
    d = math.sqrt(x * x + y * y)                  # shoulder to tip
    middle = math.degrees(math.atan2(y, x))       # which way the tip is
    half = math.degrees(math.acos(d / (2 * L)))   # each beam's angle to that line
    return round(middle + half), round(middle - half)

`;

const mechanism: Mechanism = {
  id: "arm2", name: "Two-joint arm", cat: "Robot tools",
  oneLiner: "Two motors set two angles, and the two angles decide where the tip is.",
  how: [
    "Motor A turns the upper arm. Motor B turns a crank, and a rod passes that turn on to the forearm.",
    "Crank, rod, upper arm and forearm make a parallelogram, so the forearm always stays parallel to the crank. Motor A alone moves it, but doesn't tilt it.",
    "Now the other way round: which angles bring the tip to a point? Draw a line from the shoulder to it. From the shoulder to the elbow and from the elbow to the tip it is 64 mm each, so both beams stand at the same angle to that line, the upper arm above it and the forearm below. acos works out this angle from the distance.",
  ],
  formula: "each beam's angle to the line = acos(distance ÷ 128 mm)",
  tryThis: "Open the code of “Go to three points” and change (50, 80) to (70, 80): the tip stops 20 mm further to the right. Then ask for (130, 0) instead. The arm is only 128 mm long when it is straight, so acos has no answer and the program stops with an error.",
  note: "Angles are counted up from level, and x and y from the shoulder. The motors are sent to whole degrees, so the tip can be about 1 mm off: that is why the square's sides wobble a little. A real motor is only true to about 3°, which is 3 mm at the end of a beam this long, so a real square comes out more crooked. The programs keep the elbow at least 20° away from straight and from folded flat: in both positions the parallelogram lies in one line, and the forearm could go over the wrong way.",
  combines: ["parallel", "pcrank", "pantograph"],
  hand: { port: "A", label: "Motor A, the shoulder", min: -65, max: 65 },
  programs: [
    {
      title: "One joint at a time", desc: "First the shoulder: the tip goes along a circle and the forearm stays level. Then motor B: the tip goes along another circle, round the elbow.",
      code: `from hub import port
import motor, runloop

async def main():
    # start with the upper arm upright and the forearm level
    await motor.run_to_absolute_position(port.A, 0, 60)
    await motor.run_to_absolute_position(port.B, 0, 60)
    # the shoulder: forwards, back past the middle, and home
    await motor.run_for_degrees(port.A, 50, 60)
    await motor.run_for_degrees(port.A, -90, 60)
    await motor.run_for_degrees(port.A, 40, 60)
    await runloop.sleep_ms(800)
    # the forearm: up, down, and home
    await motor.run_for_degrees(port.B, 50, 60)
    await motor.run_for_degrees(port.B, -100, 60)
    await motor.run_for_degrees(port.B, 50, 60)

runloop.run(main())
`, check: ends(64, 64),
    },
    {
      title: "Go to three points", desc: "Works out both angles for each point, prints them, and turns first one motor, then the other. Watch x and y.",
      code: `${TRIG}async def main():
    for x, y in [(100, -20), (50, 80), (110, 30)]:
        upper, fore = angles(x, y)
        print("to", (x, y), "upper arm", upper, "forearm", fore)
        # motor A is at 0 with the upper arm upright, motor B with the forearm level
        await motor.run_to_absolute_position(port.A, (90 - upper) % 360, 90)
        await motor.run_to_absolute_position(port.B, fore % 360, 90)
        await runloop.sleep_ms(1500)

runloop.run(main())
`, check: ends(110, 30),
    },
    {
      title: "Draw a square", desc: "Both joints only make circles. To go straight they have to turn together, each at its own changing speed: the program works out both angles again for every millimetre.",
      code: `${TRIG}async def main():
    # start with the upper arm upright and the forearm level: the tip is at (64, 64)
    await motor.run_to_absolute_position(port.A, 0, 60)
    await motor.run_to_absolute_position(port.B, 0, 60)
    x, y = 64, 64
    for to_x, to_y in [(64, 24), (104, 24), (104, 64), (64, 64)]:
        for k in range(1, 41):
            upper, fore = angles(x + (to_x - x) * k / 40, y + (to_y - y) * k / 40)
            # no await: both motors turn at once
            motor.run_to_absolute_position(port.A, (90 - upper) % 360, 100)
            motor.run_to_absolute_position(port.B, fore % 360, 100)
            await runloop.sleep_ms(50)
        await runloop.sleep_ms(300)
        x, y = to_x, to_y

runloop.run(main())
`, check: ends(64, 64),
    },
  ],
  readouts: (w, m) => {
    const [x, y] = tip(w, m);
    return [
      { k: "Upper arm", v: `${r0(angle(w, m, "upper", 0, 10))}°`, c: "in" }, { k: "Forearm", v: `${r0(angle(w, m, "fore", 0, 12))}°`, c: "in" },
      { k: "Tip across, x", v: `${r0(x)} mm`, c: "out" }, { k: "Tip up, y", v: `${r0(y)} mm`, c: "out" },
    ];
  },
  anatomy: [
    { ...MOTOR, name: "Shoulder motor", job: "Turns the upper arm, which is pinned straight onto its rotor." },
    { tag: "motorB", name: "Forearm motor", job: "Turns the crank. It stands on the plate, so the arm doesn't have to carry it.", port: "B", device: "Medium motor" },
    { tag: "upper", name: "Upper arm", job: "64 mm from the shoulder to the elbow.", whole: true },
    { tag: "fore", name: "Forearm", job: "64 mm from the elbow to the tip. Behind the elbow it goes on for 4 more holes, where the rod holds it.", whole: true },
    { tag: "crank", name: "Crank", job: "4 holes from the motor's middle to the rod, the same as the forearm's back end, and always parallel to it.", whole: true },
    { tag: "rod", name: "Rod", job: "64 mm from pin to pin, like the upper arm, and always parallel to it. It carries motor B's turn up to the forearm.", whole: true },
    { tag: "tip", name: "Tip", job: "The bush at the forearm's end: the point the programs move.", whole: true },
    { tag: "plate", name: "Base plate", job: "Both motors stand on it, their rotors facing each other on one line.", whole: true },
  ],
  trace: [{ tag: "fore", hole: [BACK + L, 0, 1.6] }],
  uses: {
    examples: [["Diggers", "The boom and the stick are an upper arm and a forearm. To scrape level ground the driver moves both together, like the program that draws the square."], ["Heavy factory robots", "Some have a second bar beside the upper arm, like the rod here. It lets the forearm's motor sit low down at the shoulder, so the arm has less to lift."], ["Your own arm", "The biceps, which helps to bend your elbow, lies along the upper arm and pulls on a bone just past the elbow. The forearm doesn't have to carry it."]],
    history: "Victor Scheinman designed an electric robot arm with six joints at Stanford University in 1969. He chose its shape so that a computer could work out the joint angles quickly.",
  },
  build: () => {
    // from the back: motor A, upper arm (layer 0), forearm (1), rod (2), crank (3), motor B
    const [x, y] = S, E: XY = [x, y + L], up = turn(Math.PI / 2), b = new Build();
    b.step("Shoulder motor", "Lay the base plate with a long side towards you. Push two black pins into the back end of the large motor and lead its cable out between them, to the back. Stand the motor on the plate, its rotor facing you: the pins go into the second row from the back, holes 6 and 10 from the left. Turn the rotor until the marks on it and on the motor meet: that is 0.")
      .plate(x + 2, 1).add("motorL", [x, y, -1.5], { rot: [0, 0, Math.PI / 2], args: { port: "A" } }, "motor").pin([x - 2, 1, -3], "y").pin([x + 2, 1, -3], "y");
    b.step("Upper arm", "Stand a Beam 11 upright in front of the rotor, its third hole from the bottom over the middle. Pin it to the rotor through the second and the fourth hole. Two pins lock it: it can only turn with the motor.")
      .beam(11, [x, y - 2, 0], up, C.magenta, "upper").pin([x, y - 1, -0.5]).pin([x, y + 1, -0.5]);
    b.step("Forearm", "Pin the Beam 13 to the top hole of the upper arm with a smooth pin, through its fifth hole from the left. This is the elbow, and it should swing easily. Push the axle pin into the forearm's right end from the front and the bush onto it: that is the tip.")
      .beam(13, [x - BACK, E[1], 1], [0, 0, 0], C.azure, "fore").join(E, 0, 1).add("axlePin", [x + L, E[1], 1.5]).add("bush", [x + L, E[1], 2], {}, "tip");
    b.step("Rod and crank", "Pin a Beam 9 to the front of the forearm's left end with a smooth pin and let it hang down: that is the rod. Pin the left end of a Beam 7, the crank, to the front of the rod's lower end with another smooth pin. Do it now, while there is room for your fingers.")
      .beam(9, [x - BACK, y, 2], up, C.black, "rod").join([x - BACK, E[1]], 1, 2)
      .beam(7, [x - BACK, y, 3], [0, 0, 0], C.azure, "crank").join([x - BACK, y], 2, 3);
    b.step("Forearm motor", "Turn the medium motor's rotor until its marks meet. Hold the motor upright, its rotor facing the large motor, and pin the crank across the rotor: the crank's fifth hole from the left over the middle, black pins through the fourth and the sixth. Push two black pins into the motor's back end and lead its cable out between them. Lift the motor a little, the arm gives way, and set it down in the front row of the plate, holes 7 and 9 from the left. Now lead the arm by hand: whatever the upper arm does, the forearm stays parallel to the crank.")
      .pin([x - 1, y, 3.5]).pin([x + 1, y, 3.5])
      .add("motorM", [x, y, 4.5], { rot: orient([0, 1, 0], [1, 0, 0]), args: { port: "B" } }, "motorB").pin([x - 1, 1, 6], "y").pin([x + 1, 1, 6], "y");
    // together the two sliders can't bring the elbow straight or fold it flat
    const controls = [{ port: "A", label: "Motor A, the shoulder", min: -40, max: 40, fromStep: 2 }, { port: "B", label: "Motor B, the forearm", min: -40, max: 40, fromStep: 5 }];
    return b.done("arm2", "Two-joint arm", { pos: [16, 24, 40], target: [7, 9, 1.5] }, { controls });
  },
};
export default mechanism;
