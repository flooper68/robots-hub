import { r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/** The floor's middle, the axles' height, where the axles are, and where the door hangs on its motor. */
const Q = Math.PI / 2, F = 5.5, R = 3.5, BACK = -8, FRONT = 7, HINGE = 1;
const SIDES = [-1, 1], UP: V3 = [-Q, 0, 0];
/** Where the door is along the bus, how far from the middle of the road the first passenger stands, and how high the pavement is. */
const LANE = -3.2, WAIT = 14.5, KERB = 1;
/** Where people wait along the road, how far ahead of them the middle of the tile lies, and how long the road is. */
const STOPS = [8, 30, 52, 74], TILE_AT = 8.8, LENGTH = 110, LAST = STOPS.length - 1;
const PEOPLE = [
  { name: "Red", color: C.red, trip: { from: 0, to: 2 } },
  { name: "Green", color: "#2f9e57", trip: { from: 0, to: 3 } },
  { name: "Violet", color: "#7d5ba6", trip: { from: null, to: 3 } },
];

const name = (who: number) => `The ${PEOPLE[who].name.toLowerCase()} passenger`;
const travelling = (w: World) => PEOPLE.map((_, who) => ({ who, ...w.riders!.trip(who) })).filter((t): t is { who: number; from: number; to: number } => t.from !== null);
const AT_HOME = "Everybody stays at home. Choose a stop for at least one passenger.";
/** Has everybody got on, and off where they wanted to? */
export const delivered = (w: World) => {
  const all = travelling(w), { was } = w.riders!;
  if (!all.length) return AT_HOME;
  for (const { who, from, to } of all) {
    const off = was.find(x => x.who === who && x.what === "off");
    if (!was.some(x => x.who === who && x.what === "on")) return `${name(who)} still waits at stop ${from + 1}.`;
    if (!off) return `${name(who)} is still on the bus.`;
    if (off.stop !== to) return `${name(who)} wanted to get off at stop ${to + 1}, and got off at stop ${off.stop + 1}.`;
  }
};
/** Has the bus opened its door at the stops `at`, and driven past all others? It may stand at the last one. `why`: what is wrong with one too many. */
const halted = (w: World, at: number[], why: string) => {
  const { halts, stood } = w.riders!, missed = at.find(s => !halts.includes(s)), extra = stood.find(s => s !== LAST && !at.includes(s));
  if (missed !== undefined) return `The bus hasn't stood at stop ${missed + 1} with its door open.`;
  if (extra !== undefined) return `The bus stopped at stop ${extra + 1}, where ${why}.`;
};
export const every = (w: World) => halted(w, STOPS.map((_, i) => i), "") ?? delivered(w);
/** Has it stopped where somebody waited, and driven past the other stops? */
export const whereWaiting = (w: World) => {
  const all = travelling(w);
  return all.length ? halted(w, [...new Set([...all.map(t => t.from), LAST])], "nobody waited") : AT_HOME;
};
/** Has everybody got where they wanted to, without a stop that nobody needed? */
export const onRequest = (w: World) => delivered(w) ?? halted(w, [...new Set(travelling(w).flatMap(t => [t.from, t.to]))], "nobody wanted to get on or off");

const pre = (...sensors: string[]) => `from hub import light_matrix, port${sensors.includes("force_sensor") ? ", sound" : ""}
import color, color_sensor, ${sensors.map(s => `${s}, `).join("")}motor, runloop

SPEED = 400

`;
const DOOR = `async def open_door():
    motor.stop(port.A)
    await motor.run_to_absolute_position(port.B, 70, 300)
    await runloop.sleep_ms(3000)      # time to get off and on
    await motor.run_to_absolute_position(port.B, 0, 300)

`;
const NEXT = `async def next_tile():
    motor.run(port.A, SPEED)
    while color_sensor.color(port.D) in (color.BLUE, color.RED):
        await runloop.sleep_ms(10)    # still on the last tile
    while color_sensor.color(port.D) not in (color.BLUE, color.RED):
        await runloop.sleep_ms(10)
    return color_sensor.color(port.D)

`;
const WAITS = `def somebody_waits():
    return 0 < distance_sensor.distance(port.E) < 120

`;
const ASKED = `async def next_tile():
    wanted, left = False, False
    motor.run(port.A, SPEED)
    while True:
        if force_sensor.pressed(port.F) and not wanted:
            wanted = True
            sound.beep(880, 150)
        tile = color_sensor.color(port.D)
        if tile not in (color.BLUE, color.RED):
            left = True               # off the last tile
        elif left:
            return tile, wanted
        await runloop.sleep_ms(10)

`;

export const bus = robot({
  id: "bus", name: "Little bus", time: "about 60 min", level: "Intermediate",
  blurb: "It stops where a passenger waits, or where one on board has pressed the button, and drives past the other stops.",
  build: b => {
    b.step("Floor", "A yellow plate, with the motor that drives the bus under it.",
      ["Hold the yellow base plate flat, a short side to the front. In all steps, count its rows from the back. The outermost row, which has a hole only at every second place, is row 1. Left and right are as the bus drives.", "From below, push 4 black pins into rows 3 and 9: in each row one into the middle hole and one into the second hole to the left of it.", "Press a medium motor onto them from below. Its rotor is at the back and points to the right, its cable leaves to the front."],
      { check: "The motor doesn't move when you pull at it." });
    b.add("frame", [0, F, 0], { rot: UP, args: { l: 19, w: 11 } }, "floor");
    for (const x of [-7, -1]) for (const z of [-2, 0]) b.pin([x, F - 0.5, z], "y");
    b.add("motorM", [BACK, R, 0.5], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { port: "A" } }, "engine");

    b.step("Bearings", "Four magenta blocks hold the axles.",
      ["For the back axle, push 4 black pins into the plate from below. Two go into row 3, three holes to the left and three to the right of the middle. The other two go into row 1, straight behind them.", "For the front axle, push 4 more into rows 16 and 18, four holes to the left and four to the right of the middle.", "Press a connector block 3×3 onto each pair of pins. Hold it upright, so that its middle hole goes from left to right."],
      { check: "Look through the middle holes from the side: at the back you see the cross hole of the motor's rotor." });
    for (const s of SIDES) for (const [x, z] of [[BACK, 3], [FRONT, 4]]) { for (const k of [-1, 1]) b.pin([x + k, F - 0.5, z * s], "y"); b.add("block3", [x, R, z * s]); }

    b.step("Eye for the road", "A colour sensor looks straight down at the road.",
      ["Push 2 black pins into row 15 from below: two and four holes to the left of the middle.", "Press a connector block onto them. Its middle hole goes from the front to the back.", "Push 2 black pins into the back of the block, to the left and to the right of its middle hole.", "Hold the colour sensor with its eye down and its cable up. Press it onto the two pins, and bend its cable to the left, under the plate."],
      { check: "The sensor's eye points down, and is one hole lower than the magenta blocks." });
    for (const k of [-1, 1]) b.pin([5, F - 0.5, -3 + k], "y").pin([4.5, R, -3 + k], "x");
    b.add("block3", [5, R, -3], { rot: [0, Q, 0] }, "eyeBlock");
    b.add("colour", [3, R, -3], { rot: orient([0, -1, 0], [0, 0, 1]), args: { port: "D" } }, "eye");

    b.step("Eyes for the stop", "A distance sensor looks to the right, to where people wait.",
      ["Push 4 black pins from below into the first hole to the right of the middle: in rows 5, 7, 11 and 13.", "Press a connector block onto the pins in rows 5 and 7, and one onto the pins in rows 11 and 13. Their middle holes go from left to right.", "Push a black pin into the middle hole of each block from the right.", "Press the distance sensor onto these two pins, with its eyes to the right. Its cable comes out to the left between the blocks. Bend it down, under the motor."],
      { check: "The eyes are below the edge of the plate and look out between the places for the wheels." });
    for (const x of [-4, 2]) { for (const k of [-1, 1]) b.pin([x + k, F - 0.5, 1], "y"); b.add("block3", [x, R, 1]).pin([x, R, 1.5]); }
    b.add("distance", [-1, R, 4.65], { rot: [0, -Q, 0], args: { port: "E" } }, "eyes");

    const wheel = (x: number, s: number) => b.add("halfBush", [x, R, 5.75 * s]).add("wheel", [x, R, 6.5 * s], { args: { d: 56, w: 14 } }, `wheel${x < 0 ? "B" : "F"}${s < 0 ? "L" : "R"}`);
    b.step("Back wheels", "The motor turns both of them.",
      ["Slide a 56 mm wheel onto one end of an Axle 7, until the end of the axle is level with the outside of the wheel's black middle.", "Slide on a half bush and two bushes from the other end, up to the wheel.", "Push the axle from the right through the block at the back into the motor's rotor, until the last bush touches the block.", "Make a second axle like this and push it in from the left. The two axles meet inside the motor."],
      { check: "Turn one back wheel by hand: the other one turns with it.", tip: "<b>One motor is enough.</b> Both back wheels sit on one line and turn together, so the bus can only drive straight." });
    for (const s of SIDES) { b.axle(7, [BACK, R, 3.5 * s]).bush([BACK, R, 4 * s]).bush([BACK, R, 5 * s]); wheel(BACK, s); }

    b.step("Front wheels", "They turn freely.",
      ["Slide a 56 mm wheel onto one end of an Axle 7 in the same way, then a half bush and one bush from the other end.", "Push the axle from the right through the block at the front. Hold a white axle joiner in the middle under the plate and push the axle into it, up to its middle.", "Make a second axle like this and push it in from the left, into the other end of the joiner."],
      { check: "The front wheels turn easily. Now that the bus stands on its wheels, there is a gap of about 8 mm under the colour sensor.", tip: "If a wheel works its way out, push it back in until the bush touches the block." });
    b.add("joiner", [FRONT, R, 0]);
    for (const s of SIDES) { b.axle(7, [FRONT, R, 3.5 * s]).bush([FRONT, R, 5 * s]); wheel(FRONT, s); }

    b.step("Hub", "It stands upright at the back.",
      ["Push 3 black pins into the plate from above: two into row 2, two holes to the left and two to the right of the middle, and one into row 3, two holes to the right.", "Hold the hub upright, its lights to the front and the end with the large round button down. Press it onto the pins."],
      { check: "The hub stands straight and doesn't rock.", tip: "<b>Where the cables go.</b> When you plug in the cables at the end, lead those of the drive motor and the distance sensor back under the back axle and up behind the hub, to its right side. Those of the door motor and the stop button go up and along under the roof, so that they aren't in the passengers' way." });
    for (const [x, z] of [[-8, -2], [-8, 2], [-7, 2]]) b.pin([x, F + 0.5, z], "y");
    b.add("hub", [-7.5, F + 6, 0], { rot: orient([0, 1, 0], [1, 0, 0]) }, "hub");

    b.step("Door motor", "A second medium motor lies on the plate.",
      ["Push 4 black pins into rows 10 and 12 from above: two and four holes to the right of the middle.", "Press the motor onto them. Its rotor points to the right, its cable leaves to the front."],
      { check: "There is an empty place between the motor and the hub. The passengers get on there." });
    for (const x of [HINGE - 1, HINGE + 1]) for (const z of [2, 4]) b.pin([x, F + 0.5, z], "y");
    b.add("motorM", [HINGE, F + 2, 4.5], { rot: orient([-1, 0, 0], [0, -1, 0]), args: { port: "B" } }, "opener");

    b.step("Door", "It swings up at the back.",
      ["Turn the rotor until the mark on it is in line with the one on the motor. This is its zero.", "Four round holes go round the middle of the rotor. Push a black pin into the one towards the front and the one towards the back.", "Hold a black frame 5×7 with a long side down. Press the two front holes of this side onto the pins.", "Push 4 black pins into the frame from the right: into the two back holes of its lower long side, and into both corner holes of the upper one.", "Press an azure Beam 7 across the lower pins and another across the upper ones. Their ends are level with the ends of the frame."],
      { check: "Lift the back end of the door slowly: it goes up past the wheel without touching it. Then turn it back until the two marks are in line.", tip: "<b>Shut the door before you press Run.</b> The bus drives off first, and moves its door only at a stop. The door is shut when the two marks are in line." });
    for (const x of [-1, 1]) b.pin([HINGE + x, F + 2, 5.5]);
    b.add("frame", [HINGE - 2, F + 4, 6], { args: { l: 7, w: 5 } }, "door");
    for (const [y, xs] of [[2, [-5, -3]], [6, [-5, 1]]] as const) { for (const x of xs) b.pin([HINGE + x, F + y, 6.5]); b.beam(7, [HINGE - 5, F + y, 7], [0, 0, 0], C.azure, y === 2 ? "doorLow" : "doorHigh"); }

    b.step("Stop button", "Passengers press it when they want to get off.",
      ["Push 4 black pins into rows 14 and 16 from above: one and three holes to the left of the middle.", "The foot of the force sensor is the side with four holes in a square. Press it onto the pins, with the button to the back."],
      { check: "Press the button with a finger from the back. It comes out again by itself." });
    for (const x of [4, 6]) for (const z of [-3, -1]) b.pin([x, F + 0.5, z], "y");
    b.add("force", [5, F + 2, -2], { rot: orient([-1, 0, 0], [0, 1, 0]), args: { port: "F" } }, "button");

    b.step("Window", "A magenta frame on the left side.",
      ["Push 4 black pins into the holes along the left edge of the plate, from above: in rows 7, 9, 13 and 15. These are the 4th, 5th, 7th and 8th hole from the back.", "Hold a magenta frame 7×11 upright, a long side down, and press it onto them."],
      { check: "The frame stands on the edge of the plate, and its front end is level with row 16." });
    for (const x of [-3, -1, 3, 5]) b.pin([x, F + 0.5, -5], "y");
    b.add("frame", [1, F + 4, -5], { args: { l: 11, w: 7 } }, "side");

    b.step("Bumper", "Two upright beams, a bumper and two lamps.",
      ["Push the short end of a long pin into the outermost hole on the left of the plate's front edge, and another into the outermost hole on the right.", "Hold an azure L-beam 3×5 with its corner at the bottom outside, the long arm up and the short arm towards the middle. Slide the middle hole of the short arm onto the long pin. Do the same on the other side.", "Push a black pin into the corner hole of each L-beam from the front.", "Press a magenta Beam 11 onto the 2 black and the 2 long pins.", "Push a blue axle pin, pin end first, into the fourth hole from each end of the beam. Slide a half bush onto each."],
      { check: "The blue ends of the lamps stick out of the half bushes by 4 mm." });
    for (const s of SIDES) {
      b.add("longPin", [10, F, 4 * s], { rot: [0, Q, 0] });
      b.add("lbeam", [10, F, 5 * s], { rot: orient([0, 0, -s], [0, 1, 0]), args: { a: 3, b: 5, color: C.azure } }, s < 0 ? "postL" : "postR");
      b.pin([10.5, F, 5 * s], "x").add("axlePin", [11.5, F, 2 * s], { rot: [0, Q, 0] }).add("halfBush", [11.75, F, 2 * s], { rot: [0, Q, 0] });
    }
    b.beam(11, [11, F, -5], [0, -Q, 0], C.magenta, "bumper");

    b.step("Windscreen and roof", "Put these together on the table first, then onto the bus.",
      ["Stand a magenta frame 7×11 on a long side. Push 2 black pins into its upper long side from behind, each into the hole next to the corner hole.", "Press a magenta Beam 11 onto them. Its ends are level with the ends of the frame.", "Push 3 black pins into the back of this beam: into the second hole from each end and the middle one.", "Hold an azure frame 11×15 flat behind it and press one of its short sides onto the 3 pins. This is the roof.", "On the bus, push 2 black pins into the long arm of each L-beam from the front: into its third hole, the corner one included, and its top hole.", "Hold the roof over the bus and press the windscreen onto these 4 pins from the front."],
      { check: "The roof is level, and its back end just touches the hub or stops right in front of it." });
    for (const s of SIDES) { for (const y of [2, 4]) b.pin([10.5, F + y, 5 * s], "x"); b.pin([10.5, F + 8, 3 * s], "x"); }
    b.add("frame", [11, F + 5, 0], { rot: orient([0, 0, -1], [0, 1, 0]), args: { l: 11, w: 7 } }, "screen");
    b.beam(11, [10, F + 8, -5], [0, -Q, 0], C.magenta, "header");
    for (const z of [-4, 0, 4]) b.pin([9.5, F + 8, z], "x");
    b.add("frame", [2, F + 8, 0], { rot: UP, args: { l: 15, w: 11 } }, "roof");

    b.step("Straps", "Two yellow beams join the roof to the window.",
      ["Push a black pin from the left into the back corner hole at the top of the window, and another into the second hole from the front in the same row.", "The roof has a row of holes in its left side. Push a black pin into the hole right above each of the other two.", "Press a yellow Beam 3 upright onto each pair of pins, its top end level with the roof."],
      { check: "Push the roof gently forwards, back and to each side: it doesn't lean." });
    for (const x of [-4, 4]) { for (const y of [7, 8]) b.pin([x, F + y, -5.5]); b.beam(3, [x, F + 6, -6], [0, 0, Q], C.yellow, x < 0 ? "strapB" : "strapF"); }
    b.cable("A", [[1, 2.5, -1], [1, 1.5, 0.8], [-10.5, 1.5, 0.8], [-10.6, 8, 3]]).cable("E", [[0, 2.6, 0.9], [-3, 1.2, 1.2], [-10.5, 1.2, 1.6], [-10.6, 8, 4]]);
    // these two go up under the roof, over the passengers' heads
    b.cable("B", [[8.8, 11, 1.5], [3, 11.7, -3], [-4, 11.6, -4]], true).cable("F", [[8.7, 11, -2.5], [3, 11.4, -4], [-4, 11, -4]], true);

    // the road, its pavement and the stops
    b.add("tape", [LENGTH / 2 - 14, 0, 0], { args: { x: LENGTH, z: 17, color: "#33373a" }, prop: true });
    b.add("block", [LENGTH / 2 - 14, KERB / 2, 20], { args: { x: LENGTH, y: KERB, z: 22, color: "#d9d6cc" }, prop: true });
    STOPS.forEach((x, i) => {
      const color = i === LAST ? C.red : C.blue;
      b.add("tape", [x + TILE_AT, 0.03, -3], { args: { x: 6, z: 6, color }, prop: true }).add("block", [x + 5, KERB + 4.5, 29], { rot: [0, -0.6, 0], args: { x: 0.4, y: 9, z: 4, shape: "stop", no: i + 1, color }, prop: true });
    });
    PEOPLE.forEach((p, i) => b.add("block", [STOPS[p.trip.from ?? 0], KERB + 2.3, WAIT + 2.7 * i], { args: { x: 2.2, y: 4.6, z: 2.2, shape: "person", color: p.color }, prop: true }, p.name));
  },
  riders: {
    ask: "On and off at stop", stops: STOPS.map(x => [x, KERB, WAIT]), row: 2.7, away: [-5, 11],
    door: { at: [LANE, 0, WAIT], port: "B", open: 60, step: 9.8 }, aisle: [LANE, F + 0.5, -0.3],
    seats: [
      { at: [-1.6, F + 0.5, -3], toButton: [[0.75, F + 0.5, -2]] },
      { at: [-4.3, F + 0.5, -3], toButton: [[LANE, F + 0.5, -0.5], [-0.8, F + 0.5, -0.5], [0.75, F + 0.5, -2]] },
      { at: [1.2, F + 0.5, 0.3], toButton: [[0.75, F + 0.5, -2]] },
    ],
    list: PEOPLE.map(p => ({ ...p, tag: p.name })),
  },
  camera: { pos: [30, 23, 36], target: [0.5, 7, 0] },
  programCamera: { pos: [150, 92, 50], target: [54, 0, 4], middle: [40, 0, 4] },
  done: "Every part is in. Tuck the spare cable away, clear of the wheels, of the door and of the place behind it. For the road, take a pale or a dark floor without blue or red in it. Cut 4 squares of 5 cm from paper, 3 blue and 1 red, and lay them in a straight line, 18 cm from middle to middle, the red one last. Put the bus in front of the first blue square, so that the colour sensor rolls over all of them. Toy figures at least 4 cm tall can be the passengers. Each waits about 5 cm to the right of the wheels, level with its door. You help them on and off, and press the button for them.",
  controls: [{ port: "A", label: "Back wheels, motor A", min: -360, max: 360, from: "Front wheels" }, { port: "B", label: "Door, motor B", min: 0, max: 70, from: "Door" }],
  demos: [
    { from: "Front wheels", caption: "One motor turns both back wheels: the bus drives straight ahead and back.", code: "await motor.run_for_degrees(port.A, 180, 360)\nawait motor.run_for_degrees(port.A, -180, 360)" },
    { from: "Door", caption: "The door swings up, waits, and shuts again.", code: "await motor.run_to_absolute_position(port.B, 70, 300)\nawait runloop.sleep_ms(700)\nawait motor.run_to_absolute_position(port.B, 0, 300)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. Its lights show the number of the stop.", tags: ["hub"] },
    { name: "Floor", group: "Body", job: "Everything stands on it or hangs under it. The passengers stand on it too.", tags: ["floor"], steps: ["Bearings"] },
    { name: "Drive motor", group: "Drive", port: "A", job: "Turns both back wheels at once." },
    { name: "Back wheels", group: "Drive", job: "56 mm across, so one turn rolls 176 mm.", steps: ["Back wheels"] },
    { name: "Front wheels", group: "Drive", job: "They carry the front and turn freely.", steps: ["Front wheels"] },
    { name: "Colour sensor", group: "Sensors", port: "D", job: "Looks at the road. Blue is a stop, red is the last one.", tags: ["eyeBlock"] },
    { name: "Distance sensor", group: "Sensors", port: "E", job: "Looks to the right and tells the program whether somebody waits there." },
    { name: "Stop button", group: "Sensors", port: "F", job: "A force sensor. A passenger who wants to get off leans on it." },
    { name: "Door motor", group: "Door", port: "B", job: "Swings the door up by 70° and down again." },
    { name: "Door", group: "Door", job: "The way in and out, on the right.", steps: ["Door"] },
    { name: "Window and roof", group: "Body", job: "They hold each other, so that neither can lean over.", steps: ["Window", "Bumper", "Windscreen and roof", "Straps"] },
  ],
  readouts: w => {
    const r = w.riders!, on = r.aboard.map(i => PEOPLE[i].name.toLowerCase());
    return [{ label: "On board", value: on.length ? on.join(", ") : "nobody" }, { label: "Stopped at", value: r.halts.length ? r.halts.map(s => s + 1).join(", ") : "no stop yet" }, { label: "Driven", value: `${r0(((w.hub.angles().A ?? 0) / 360) * 17.6)} cm` }];
  },
  programs: [
    {
      title: "Every stop", goal: "The bus stops at all four stops, and everybody gets off where they want to.",
      desc: "Blue tiles on the road are stops, and the red one is the last. The bus drives until its colour sensor sees the next tile, opens the door for three seconds, and drives on. Under the bus you can choose where each passenger gets on and off.",
      ideas: ["while", "function that returns something", "in and not in"],
      uses: [{ sig: "color_sensor.color(port.D)", desc: "the colour under the sensor, for example color.BLUE" }, { sig: "tile not in (color.BLUE, color.RED)", desc: "True when the colour is neither of the two" }],
      code: `${pre()}${NEXT}${DOOR}async def main():
    stop, tile = 0, None
    while tile != color.RED:          # red is the last stop
        tile = await next_tile()
        stop += 1
        light_matrix.write(str(stop))
        await open_door()

runloop.run(main())
`,
      check: every,
    },
    {
      title: "Is anybody there?", goal: "The bus stops where somebody waits and at the last stop, and drives past the others.",
      desc: "At each tile the distance sensor looks to the right. When something is less than 12 cm away, somebody waits. But watch the red passenger, who wants to get off at stop 3: nobody waits there, so the bus drives past. The next program puts that right.",
      ideas: ["or", "a number between two others"],
      uses: [{ sig: "0 < mm < 120", desc: "True when mm is between the two. The sensor gives -1 when it sees nothing" }, { sig: "a or b", desc: "True when at least one of the two is True" }],
      code: `${pre("distance_sensor")}${NEXT}${WAITS}${DOOR}async def main():
    stop, tile = 0, None
    while tile != color.RED:
        tile = await next_tile()
        stop += 1
        light_matrix.write(str(stop))
        if somebody_waits() or tile == color.RED:
            await open_door()

runloop.run(main())
`,
      check: whereWaiting,
    },
    {
      title: "Stop, please", type: "Challenge", goal: "Everybody gets off where they want to, and the bus drives past every stop that nobody needs.",
      desc: "On the way to their stop, passengers lean on the button. The bus can't stop at once, so it has to remember: wanted becomes True and stays True until the next tile. The function gives back two things, the tile and wanted.",
      ideas: ["remembering with a variable", "returning two values", "checking two sensors in one loop"],
      uses: [{ sig: "force_sensor.pressed(port.F)", desc: "True while somebody presses the button" }, { sig: "tile, wanted = await next_tile()", desc: "takes both things the function gives back" }],
      code: `${pre("distance_sensor", "force_sensor")}${ASKED}${WAITS}${DOOR}async def main():
    stop, tile = 0, None
    while tile != color.RED:
        tile, wanted = await next_tile()
        stop += 1
        light_matrix.write(str(stop))
        if wanted or somebody_waits() or tile == color.RED:
            await open_door()

runloop.run(main())
`,
      check: onRequest,
    },
    {
      title: "Your own timetable", type: "Sandbox", goal: "No goal. Choose who goes where with the buttons under the bus, and change how it drives.",
      desc: "This bus doesn't count to three at each stop. It shuts its door when nobody has been in front of the distance sensor for two seconds. Send all three passengers from one stop to the same place: does everybody get on? What happens when you make QUIET shorter?",
      ideas: ["waiting for something not to happen", "counting"],
      uses: [{ sig: "quiet = 0 if somebody_waits() else quiet + 100", desc: "starts again from 0 while somebody is there, and counts on while nobody is" }],
      code: `${pre("distance_sensor", "force_sensor").replace("SPEED = 400\n", "SPEED = 400\nQUIET = 2000    # milliseconds without anybody at the door\n")}${ASKED}${WAITS}async def open_door():
    motor.stop(port.A)
    await motor.run_to_absolute_position(port.B, 70, 300)
    quiet = 0
    while quiet < QUIET:
        await runloop.sleep_ms(100)
        quiet = 0 if somebody_waits() else quiet + 100
    await motor.run_to_absolute_position(port.B, 0, 300)

async def main():
    stop, tile = 0, None
    while tile != color.RED:
        tile, wanted = await next_tile()
        stop += 1
        light_matrix.write(str(stop))
        if wanted or somebody_waits() or tile == color.RED:
            await open_door()

runloop.run(main())
`,
    },
  ],
});
export default bus;
