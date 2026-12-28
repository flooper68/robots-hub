import { Q } from "../library/build";
import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * A lift with three floors. A large motor hangs upside down between two walls and turns a crank, 6 holes long. A rod of 12
 * pushes the cabin up and down two long axles. With the crank straight down the cabin is at the bottom, straight up at the
 * top. In the middle the rod leans, so the cabin is half way up at 104.5° and not at 90°.
 *
 * Layers from the back: side beams -5, motor -5.5 to -2.5, crank -1, rod 0, the cabin's back 1, guides 2, cabin 1.5 to 6.5.
 */
const AXLE = 8.5, CRANK = 6, ROD = 12, HIGH = 6, HANG = 5;
const Z = { motor: -2.5, side: -5, crank: -1, rod: 0, back: 1, guide: 2, cabin: 4, front: 5 };
/** Where the cabin's floor is when it is down. */
const LOW = AXLE - CRANK + ROD - HANG;

/** How many millimetres the cabin is above the lowest floor with the crank at this angle. */
export const height = (deg: number) => { const a = (deg * Math.PI) / 180; return 8 * (Math.sqrt(ROD * ROD - (CRANK * Math.sin(a)) ** 2) - CRANK * Math.cos(a) - (ROD - CRANK)); };
const BETWEEN = 8 * HIGH, NEAR = 3;
/** The floor the cabin is level with, 0 to 2, or null in between. */
const floorAt = (deg: number) => { const h = height(deg), f = Math.round(h / BETWEEN); return Math.abs(h - f * BETWEEN) <= NEAR ? f : null; };
interface Stop { floor: number | null; from: number; to: number; high: number }
/** Where the cabin has stood for a quarter of a second or longer, in order. */
function stops(w: World): Stop[] {
  const s = w.trail!.stands, out: Stop[] = [];
  let k = 0;
  while (k < s.length) {
    let j = k; while (j + 1 < s.length && Math.abs(s[j + 1].at[0] - s[k].at[0]) < 1) j++; // the crank, for near the top and the bottom the height hardly changes
    const from = s[k].t, to = s[j + 1]?.t ?? w.hub.time, last = out[out.length - 1];
    if (to - from >= 0.25) { const f = floorAt(s[j].at[0]), high = height(s[j].at[0]); if (last && last.floor === f && Math.abs(last.high - high) < 1) last.to = to; else out.push({ floor: f, from, to, high }); }
    k = j + 1;
  }
  return out;
}
const NAME = ["floor 1", "floor 2", "floor 3"];
const between = (w: World) => { const bad = stops(w).find(s => s.floor === null); return bad ? `At ${bad.from.toFixed(1)} s the cabin stopped ${Math.round(bad.high)} mm up. The floors are at 0, ${BETWEEN} and ${2 * BETWEEN} mm.` : undefined; };
/** Every call, and when the cabin first stood at its floor after that. */
const calls = (w: World) => { const all = stops(w); return w.calls!.was(w.hub.time).map(c => ({ ...c, there: all.find(s => s.floor === c.who && s.to >= c.from) })); };
/** The floors where somebody waits, in the order of their calls. */
const waiting = (w: World) => (w.trail && w.calls ? [...new Set(calls(w).filter(c => !c.there).map(c => c.who + 1))].join(", ") : "") || "none";
function answered(w: World, least: number) {
  const all = calls(w); if (all.filter(c => c.seen !== null && c.there).length >= least) return between(w);
  const list = all.slice(0, least), missed = list.find(c => c.seen === null), left = list.find(c => !c.there);
  if (missed) return `Nobody saw the call from ${NAME[missed.who]} at ${missed.from.toFixed(1)} s. The program wasn't looking at that button.`;
  if (left) return `Somebody called from ${NAME[left.who]} at ${left.from.toFixed(1)} s, and the cabin hasn't stood there for a quarter of a second since then.`;
  return `There were only ${list.length} calls. It takes ${least}.`;
}

const FLOOR_CODE = `FLOORS = [0, 104, 180]      # the angle of the crank at each floor
SPEED = 150
`;
const BUTTONS = `def called(floor):
    if floor == 0:
        return button.pressed(button.LEFT) > 0
    if floor == 1:
        return force_sensor.pressed(port.B)
    return button.pressed(button.RIGHT) > 0
`;

export const lift = robot({
  id: "lift", name: "Lift", time: "about 55 min", level: "Intermediate",
  blurb: "A cabin goes up and down between three floors. Somebody presses the call buttons, and the program decides where to stop first.",
  still: ["floor", "ceiling", "back-2", "back0", "back2", "mark0", "mark1", "mark2"],
  build: b => {
    const flat: V3 = [Q, 0, 0], wall = orient([0, 1, 0], [0, 0, 1]), up: V3 = [0, 0, Q], side = orient([0, 1, 0], [0, 0, 1]);

    b.step("Motor", "The motor will hang upside down between two walls. Four beams beside it make it just as wide as the gap.",
      ["Stand the large motor on its rotor end, with the rotor towards you and the cable end up. Near its back, each side has three holes in a column. Push the short end of a blue long pin into each of them, up to the ring.",
        "On each side, press two black Beams 9 onto the three pins, one after the other, with the 1st, 3rd and 9th hole counted from below.",
        "Push a black pin into the 5th and the 7th hole of each outer beam, from outside."],
      { check: "Both pairs of beams end at the same height, and four black pins stick out, two on each side." });
    b.add("motorL", [0, AXLE, Z.motor], { rot: orient([0, -1, 0], [1, 0, 0]), args: { port: "A" } }, "motor");
    for (const s of [1, -1]) {
      for (const x of [3, 4]) b.beam(9, [s * x, AXLE - 1, Z.side], side, C.black);
      for (const y of [AXLE - 1, AXLE + 1, AXLE + 7]) b.add("longPin", [s * 3, y, Z.side], { rot: [0, -s * Q, 0] });
      for (const y of [AXLE + 3, AXLE + 5]) b.pin([s * 4.5, y, Z.side], "x");
    }

    b.step("Lower walls", "Two big frames on a base plate carry the motor.",
      ["Stand an azure frame 11×15 upright on each side of the motor and press it onto the two black pins. They go into the back edge, into the 6th and the 7th of the holes that look sideways, counted from below.",
        "Lay the yellow base plate down, a short side towards you. The row along each long side has ten holes that look up. Push a black pin from above into the 2nd, 4th and 6th of them, counted from the back.",
        "Set the walls with the motor onto the six pins. The five holes under each wall are for them: the 1st, 3rd and 5th."],
      { check: "The rotor looks at you. In front of the walls there is a lot of free plate for the hub." });
    b.add("frame", [0, 0.5, 3], { rot: orient([0, 0, 1], [1, 0, 0]), args: { l: 19, w: 11 } }, "plate");
    for (const s of [1, -1]) { b.add("frame", [s * 5, 8.5, 0], { rot: wall, args: { l: 15, w: 11 } }, "wall"); for (const z of [-4, 0, 4]) b.pin([s * 5, 1, z], "y"); }

    b.step("Crank and rod", "The crank goes round, and the rod turns that into up and down.",
      ["Turn the rotor until the small mark on it is in line with the one on the motor. That is the motor's zero.",
        "Push a black pin into the hole above the middle of the rotor and into the one below it. Press a black Beam 9 onto them with its 2nd and 4th hole, so that its long part points down.",
        "Push a smooth pin into the lowest hole of the beam, from the front. Press an azure Beam 13 onto it by its end hole. This rod can't stand by itself yet: let it lean against a wall."],
      { mechanism: "crank", check: "Hold the rod upright: the crank and the rod lie on each other in one line. Turn the crank once round by hand and hold the upper end of the rod in the middle. Nothing touches the walls." });
    b.beam(9, [0, AXLE + 2, Z.crank], [0, 0, -Q], C.black, "crank"); for (const d of [-1, 1]) b.pin([0, AXLE + d, Z.crank - 0.5]);
    b.beam(13, [0, AXLE - CRANK, Z.rod], up, C.azure, "rod"); b.add("smoothPin", [0, AXLE - CRANK, Z.rod - 0.5]);

    b.step("Upper walls", "Two more frames make the tower twice as high. Beams outside hold them in line.",
      ["Push a black pin into the 1st, 3rd and 5th hole on top of each wall, and press another azure frame 11×15 onto them.",
        "Push four black pins into each of four black Beams 15. For the two beams at the front use the 3rd, 5th, 10th and 14th hole, for the two at the back the 1st, 7th, 10th and 14th.",
        "Press them onto the walls from outside, along the front and the back edges. Their lower ends are at the 5th sideways hole of the lower wall, counted from below."],
      { check: "Push against the top of the tower. The upper walls don't tip." });
    for (const s of [1, -1]) {
      b.add("frame", [s * 5, 23.5, 0], { rot: wall, args: { l: 15, w: 11 } }, "wall"); for (const z of [-4, 0, 4]) b.pin([s * 5, 16, z], "y");
      for (const z of [5, -5]) { b.beam(15, [s * 6, LOW, z], side, C.black); for (const y of z > 0 ? [11.5, 13.5, 18.5, 22.5] : [9.5, 15.5, 18.5, 22.5]) b.pin([s * 5.5, y, z], "x"); }
    }

    b.step("Cabin", "Two frames are its floor and its ceiling, and three beams its back wall.",
      ["Push a black pin into each of the three holes in one long edge of two black frames 5×7.", "Press three azure Beams 7 onto the pins of one frame with their lowest holes, and the second frame onto their highest ones.",
        "Push a smooth pin into the 6th hole of the middle beam, counted from below, from the side where there is no frame.",
        "Hold the cabin between the walls from the front. Reach in through the side of a wall, hold the rod from behind with a finger, and press the pin into its top hole."],
      { check: "The cabin hangs on the rod. It can still tip and lean sideways. The guides in the next step hold it straight." });
    for (const y of [0, HIGH]) b.add("frame", [0, LOW + y, Z.cabin], { rot: flat, args: { l: 7, w: 5 } }, y ? "ceiling" : "floor");
    for (const x of [-2, 0, 2]) { b.beam(7, [x, LOW, Z.back], up, C.azure, `back${x}`); for (const y of [0, HIGH]) b.pin([x, LOW + y, Z.back + 0.5]); }
    b.add("smoothPin", [0, LOW + HANG, Z.rod + 0.5]);

    b.step("Guides and roof", "The cabin slides on two long axles, like a real one on its rails.",
      ["From above, push an Axle 32 through a back corner hole of the cabin's ceiling and on through the one below it in the floor. Push a grey bush onto its lower end, so that 1 hole of the axle sticks out below it.",
        "Put the axle into the base plate: the 3rd hole from the side and the 9th from the back. Do the same on the other side.",
        "Push a bush onto the upper end of each axle, about 2 holes down. Push three black pins into the top of each wall, into the 1st, 3rd and 4th hole counted from the back.",
        "Lay a magenta frame 7×11 on top, so that the axles go into the 2nd hole from each end of its front edge, and press it on. Push the two upper bushes up to the frame."],
      { check: "Turn the crank once round by hand. The cabin goes all the way up and down again and doesn't tip.", tip: "<b>Slow at both ends.</b> Near the top and the bottom the crank moves mostly sideways, so the cabin starts and stops gently by itself." });
    for (const x of [-3, 3]) { b.add("axle", [x, 16, Z.guide], { rot: orient([1, 0, 0], [0, 0, 1]), args: { length: 32, rail: 1 } }, "guide"); for (const y of [1.5, 30.5]) b.add("bush", [x, y, Z.guide], { rot: [Q, 0, 0] }); }
    b.add("frame", [0, 31.5, -1], { rot: flat, args: { l: 11, w: 7 } }, "roof");
    for (const s of [1, -1]) for (const z of [-4, 0, 2]) b.pin([s * 5, 31, z], "y");

    b.step("Hub", "The hub lies in front of the lift. Its left and right button call the cabin to floor 1 and floor 3.",
      ["Push a black pin into the 1st and the 11th hole of a magenta Beam 11, from the back, and into the 4th and the 8th, from the front.",
        "Press the beam onto the front edges of the two walls: into the lowest hole that looks to the front.",
        "Lay the hub in front of it with its lights up and its three buttons towards you, and press the middle holes of its back end onto the two pins."],
      { check: "The hub lies flat on the plate, and its front half reaches over the edge." });
    b.beam(11, [-5, 2.5, 6], [0, 0, 0], C.magenta, "front"); for (const x of [-5, 5]) b.pin([x, 2.5, 5.5]); for (const x of [-2, 2]) b.pin([x, 2.5, 6.5]);
    b.add("hub", [0, 3, 12], { rot: orient([0, 0, -1], [0, 1, 0]) }, "hub");

    b.step("Button and marks", "The force sensor is the call button of floor 2. Yellow marks show where the floors are.",
      ["On the outer side of the right wall, push a black pin into the 2nd and the 4th sideways hole of the front edge, counted from below. Press the force sensor onto them with the two holes nearer its back, its button up.",
        "Push a black pin into the 1st, 7th and 13th hole of the front beam on the left, from outside. Press a yellow Beam 3 onto each with its end hole, pointing to the front."],
      { check: "Turn the crank by hand. Straight down, the cabin's floor is level with the lowest mark, and straight up with the highest." });
    b.add("force", [7, 5.5, 6], { rot: orient([0, 1, 0], [0, 0, 1]), args: { port: "B" } }, "button"); for (const y of [3.5, 7.5]) b.pin([5.5, y, 5], "x");
    [0, 1, 2].forEach(k => { const y = LOW + k * HIGH; b.beam(3, [-7, y, Z.front], orient([0, 0, 1], [0, 1, 0]), C.yellow, `mark${k}`); b.pin([-6.5, y, Z.front], "x"); });
    b.cable("A", [[-1, 17.6, -4], [-5, 18.2, -3], [-6.8, 16, -1], [-6.8, 12, 3.4], [-6.8, 7, 5], [-5.8, 5, 8.5]]); // in front of the crank, which reaches out of the wall

    b.add("block", [0, LOW + 0.5 + 2.3, 4], { args: { x: 2.2, y: 4.6, z: 1.4, shape: "person" }, prop: true }, "rider");
    for (const [tag, x, y, z] of [["fingerL", -2.2, 5, 15.9], ["fingerR", 2.2, 5, 15.9], ["fingerF", 7, 8.9 - 0.3, 6]] as const) b.add("block", [x, y + 2, z], { args: { x: 1.9, y: 4, z: 1.7, shape: "finger" }, prop: true }, tag);
  },
  stuck: { rider: "floor" },
  calls: {
    ask: "Call the lift from", list: [{ name: "Floor 1", by: "left", finger: "fingerL" }, { name: "Floor 2", by: "force", finger: "fingerF" }, { name: "Floor 3", by: "right", finger: "fingerR" }],
    visitors: [[0.8, 2], [4, 0], [7, 2], [7.15, 0], [7.35, 1]],
  },
  camera: { pos: [25, 25, 52], target: [0, 14, 3] },
  programCamera: { pos: [30, 31, 66], target: [0, 12.5, 4] },
  trail: ["A"],
  done: "Every part is in. Lead the motor's cable out over the bar where the lower and the upper left frame meet, and then down beside the front beam. Don't lead it a longer way round, or it won't reach port A. Fold up the spare cable of the button and lay it beside the hub, away from the crank. The crank reaches out of the wall a little, and must not catch the cable: turn it once round by hand to see that. Before every start, turn the crank straight down, so that the cabin is at floor 1. The cabin's floor is an open frame. For a small figure, up to 3.5 cm high, lay a piece of card on it, about 5.5 cm wide and 3 cm deep, in front of the two axles. The hub's USB socket is behind its back end, above the magenta beam: move the cabin up to reach it.",
  controls: [{ port: "A", label: "Crank, motor A", min: -180, max: 180, from: "Guides and roof" }],
  demos: [{ from: "Guides and roof", caption: "Half a turn of the crank takes the cabin 96 mm up.", code: "await motor.run_for_degrees(port.A, 180, 150)\nawait motor.run_for_degrees(port.A, -180, 150)" }],
  components: [
    { name: "Hub", group: "Tower", job: "The computer and battery. Its left button calls the cabin to floor 1 and its right one to floor 3. The lights show the floor.", tags: ["hub"] },
    { name: "Tower", group: "Tower", job: "Four frames, two on each side, on a wide base plate. The roof keeps them apart.", tags: ["wall", "roof", "plate"] },
    { name: "Motor", group: "Machine", port: "A", job: "Turns the crank. It hangs upside down, so that its cable leaves at the top." },
    { name: "Crank and rod", group: "Machine", job: "The crank goes round, and the rod pushes the cabin up and down.", tags: ["crank", "rod"] },
    { name: "Cabin", group: "Cabin", job: "A floor, a ceiling and a back wall. The front is open.", tags: ["floor", "ceiling", "back-2", "back0", "back2"] },
    { name: "Guides", group: "Cabin", job: "Two axles, 32 holes long. The cabin slides along them and can't tip.", tags: ["guide"] },
    { name: "Button", group: "Cabin", port: "B", job: "The force sensor calls the cabin to floor 2.", tags: ["button"] },
    { name: "Marks", group: "Cabin", job: "They show how high the three floors are.", tags: ["mark0", "mark1", "mark2"] },
  ],
  readouts: w => { const a = w.hub.angles().A ?? 0, f = floorAt(a); return [{ label: "Cabin", value: `${Math.round(height(a))} mm up` }, { label: "Floor", value: f === null ? "between" : `${f + 1}` }, { label: "Waiting at", value: waiting(w) }]; },
  programs: [
    {
      title: "Three floors", goal: "The cabin stops at floor 2, at floor 3 and at floor 1 again, half a second or longer each time.",
      desc: "Floor 1 is where the crank points straight down, and floor 3 where it points straight up. Floor 2 is half way, so you might expect 90°. Try it: change 104 to 90. The cabin stops 13 mm too low. The rod is the reason: when the crank points sideways the rod leans, and a leaning rod doesn't reach as high. At 104° it is right.",
      ideas: ["list", "for", "crank"],
      uses: [{ sig: "motor.run_to_relative_position(port.A, 104, 150)", desc: "turns the motor to 104°, counted from the zero that the program has set" }],
      code: `from hub import light_matrix, port
import motor, runloop

${FLOOR_CODE}
async def go_to(floor):
    await motor.run_to_relative_position(port.A, FLOORS[floor], SPEED)
    light_matrix.write(str(floor + 1))
    await runloop.sleep_ms(1000)

async def main():
    motor.reset_relative_position(port.A, 0)
    for floor in [1, 2, 0]:
        await go_to(floor)

runloop.run(main())
`,
      check: w => {
        const long = stops(w).filter(s => s.to - s.from >= 0.45).map(s => s.floor), wanted = [1, 2, 0];
        let k = 0; for (const f of long) if (f === wanted[k]) k++;
        return between(w) ?? (k < 3 ? `The cabin hasn't stood at ${NAME[wanted[k]]} for half a second${k ? ` after ${NAME[wanted[k - 1]]}` : ""}.` : floorAt(w.hub.angles().A ?? 0) !== 0 ? "At the end the cabin isn't at floor 1." : undefined);
      },
    },
    {
      title: "Come when I call", goal: "Two people call, one after the other, and the cabin comes to both.",
      desc: "The hub has two buttons that a program can read, left and right of the big one. They call the cabin to floor 1 and floor 3, and the force sensor calls it to floor 2. You can press them under the picture too. While the cabin moves, this program doesn't look at the buttons. Change calls < 2 to calls < 5: at the end three people press shortly after each other, and the program sees only one of them. Then it waits for two more calls: press the buttons yourself, or press Stop.",
      ideas: ["function", "while", "hub buttons"],
      uses: [{ sig: "button.pressed(button.LEFT)", desc: "for how many milliseconds the hub's left button has been pressed, 0 when it isn't" }],
      code: `from hub import button, light_matrix, port
import force_sensor, motor, runloop

${FLOOR_CODE}
${BUTTONS}
async def main():
    motor.reset_relative_position(port.A, 0)
    calls = 0
    while calls < 2:
        for floor in range(3):
            if called(floor):
                await motor.run_to_relative_position(port.A, FLOORS[floor], SPEED)
                light_matrix.write(str(floor + 1))
                await runloop.sleep_ms(500)
                calls += 1
        await runloop.sleep_ms(20)

runloop.run(main())
`,
      check: w => {
        const list = calls(w), seen = list.filter(c => c.seen !== null), left = seen.find(c => !c.there), missed = list.find(c => c.seen === null);
        if (left) return `Somebody called from ${NAME[left.who]} at ${left.from.toFixed(1)} s, and the cabin hasn't stood there for a quarter of a second since then.`;
        if (seen.length < 2) return missed ? `Nobody saw the call from ${NAME[missed.who]} at ${missed.from.toFixed(1)} s. The program wasn't looking at that button.` : `The program saw only ${seen.length} of the calls. It takes 2.`;
        return between(w);
      },
    },
    {
      title: "Nobody is forgotten", goal: "Five people call, some of them while the cabin moves, and it comes to all of them.",
      desc: "Two functions run at the same time here. One watches the buttons and writes every call at the end of a list. The other one takes the calls from the list, one after the other. Watch the last three calls, from floor 3, floor 1 and floor 2: the cabin goes up, all the way down, and up again. On its way it passes floor 2, where somebody is waiting. Could it be cleverer?",
      ideas: ["two tasks at once", "list", "queue"],
      uses: [{ sig: "runloop.run(watch(), drive())", desc: "runs both functions at the same time, until both have ended" }],
      code: `from hub import button, light_matrix, port
import force_sensor, motor, runloop

${FLOOR_CODE}CALLS = 5
calls = []                  # every call so far, in order

${BUTTONS}
async def watch():
    before = [False, False, False]
    while len(calls) < CALLS:
        for floor in range(3):
            now = called(floor)
            if now and not before[floor]:
                calls.append(floor)
            before[floor] = now
        await runloop.sleep_ms(20)

async def drive():
    motor.reset_relative_position(port.A, 0)
    for n in range(CALLS):
        while len(calls) <= n:
            await runloop.sleep_ms(20)
        await motor.run_to_relative_position(port.A, FLOORS[calls[n]], SPEED)
        light_matrix.write(str(calls[n] + 1))
        await runloop.sleep_ms(1000)

runloop.run(watch(), drive())
`,
      check: w => answered(w, 5),
    },
    {
      title: "Stop on the way", type: "Challenge", goal: "The cabin comes to all five people, and never goes past a floor where somebody is waiting.",
      desc: "Real lifts don't take the calls in the order in which they came. A lift that goes up goes on up as long as somebody waits above, and stops at every floor on its way where it is needed. Only then does it turn round. This program remembers for each floor whether somebody waits there. For the last three calls the cabin now travels 4 floors instead of 5. Is this order fair for everybody?",
      ideas: ["two tasks at once", "direction", "planning"],
      uses: [{ sig: "True in waiting[here + 1:]", desc: "does anybody wait on a floor above this one?" }],
      code: `from hub import button, light_matrix, port
import force_sensor, motor, runloop

${FLOOR_CODE}CALLS = 5
seen = 0
waiting = [False, False, False]

${BUTTONS}
async def watch():
    global seen
    before = [False, False, False]
    while seen < CALLS:
        for floor in range(3):
            now = called(floor)
            if now and not before[floor]:
                waiting[floor] = True
                seen += 1
            before[floor] = now
        await runloop.sleep_ms(20)

async def drive():
    motor.reset_relative_position(port.A, 0)
    here = 0
    way = 1                 # 1 is up, -1 is down
    while seen < CALLS or True in waiting:
        ahead = waiting[here + 1:] if way == 1 else waiting[:here]
        if waiting[here]:
            light_matrix.write(str(here + 1))
            await runloop.sleep_ms(1000)
            waiting[here] = False
        elif True in ahead:
            here += way
            await motor.run_to_relative_position(port.A, FLOORS[here], SPEED)
        elif True in waiting:
            way = -way
        else:
            await runloop.sleep_ms(20)

runloop.run(watch(), drive())
`,
      check: w => {
        const bad = answered(w, 5); if (bad) return bad;
        const s = w.trail!.stands, h = s.map(x => height(x.at[0]) - BETWEEN);
        for (const c of calls(w)) {
          if (c.who !== 1 || c.seen === null || !c.there) continue; // a call that came too late for this program
          let was = 0;
          for (let i = 0; i < s.length && s[i].t < c.there.from; i++) {
            const now = Math.abs(h[i]) > NEAR ? Math.sign(h[i]) : 0;
            if (now && was && now !== was && s[i].t > c.seen + 0.5) return `At ${s[i].t.toFixed(1)} s the cabin went past floor 2, although somebody was waiting there.`;
            if (now) was = now;
          }
        }
      },
    },
  ],
});
export default lift;
