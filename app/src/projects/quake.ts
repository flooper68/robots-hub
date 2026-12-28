import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import type { Robot } from "./build";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * A table on four legs that swing side by side, so it goes to and fro and stays level. A crank on the motor pushes one
 * leg 1 hole to each side, 3 holes above its joint. The table is 6 holes above the joints and goes twice as far.
 *
 * Three towers stand loose on it, each in its own lane, so none falls on another: the tall one in front (z 4), the low
 * one in the middle, the broad one at the back. They differ in one thing each. The sensor looks along the front lane,
 * over the low tower's top.
 */
const UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], RIGHT: V3 = [1, 0, 0], LEFT: V3 = [-1, 0, 0], BACK: V3 = [0, 0, -1], FRONT: V3 = [0, 0, 1];
const LEG = 7, TABLE = LEG - 0.5, TOP = TABLE + 0.5, CRANK = 4, AXIS = 2.5, EYES = 15.5;
/** A long pin along z with its ring, and the shorter end, towards you. */
const FROM_FRONT: V3 = [Math.PI, 0, 0];
const STAND = orient(UP, LEFT);
const TOWERS = ["tall", "low", "broad"], NAMES = ["tall tower", "low tower", "broad tower"];

/** Three uprights side by side and the lower T-beam that joins them, on a foot of two beams. */
const lower = (b: Robot, x: number, z: number, high: number, foot: number, tag: string) => {
  for (const d of [-1, 0, 1]) b.beam(high, [x + d, TOP + 0.5, z], STAND, C.black, d ? undefined : tag);
  for (const [dx, dy] of [[-1, 0], [0, 0], [1, 0], [0, 1]]) b.pin([x + dx, TOP + 1.5 + dy, z + 0.5]);
  b.add("tbeam", [x, TOP + 1.5, z + 1], { rot: orient(UP, LEFT), args: { color: C.yellow } });
  for (const d of [-1, 0, 1]) b.add("longPin", [x + d, TOP + 0.5, z], { rot: FROM_FRONT });
  for (const s of [1, -1]) b.beam(foot, [x - (foot - 1) / 2, TOP + 0.5, z + s], [0, 0, 0], C.black, s > 0 ? `${tag}Foot` : undefined);
};
/** The upper T-beam. */
const upper = (b: Robot, x: number, z: number, high: number) => {
  const y = TOP + high - 0.5;
  for (const [dx, dy] of [[-1, 0], [0, 0], [1, 0], [0, -1]]) b.pin([x + dx, y + dy, z + 0.5]);
  b.add("tbeam", [x, y, z + 1], { rot: orient(DOWN, RIGHT), args: { color: C.yellow } });
};

const deg = (v: number) => `${Math.round(v)} degrees a second`;
/** A shorter stretch of time says little about how fast the motor turned. */
const SPAN = 0.25;
/** How fast the motor turned just before this moment. */
const speed = (w: World, x: { t: number; at: number[] }) => Math.abs(x.at[0] - w.trail!.when(x.t - SPAN)[0]) / SPAN;
/** The turns of the motor, one after the other: when each was over, and the fastest the motor went in it. Not the average: a program may rest between two levels. */
const turns = (w: World) => {
  const out: { t: number; speed: number }[] = [];
  let from = w.trail!.stands[0]?.at[0] ?? 0, top = 0;
  for (const x of w.trail!.stands) {
    top = Math.max(top, speed(w, x));
    const by = x.at[0] - from;
    // the next turn begins where this one was full, not at the first place written down after that: five turns exactly are five.
    // One degree less, because the last places of a run may be missing
    if (Math.abs(by) >= 359) { out.push({ t: x.t, speed: top }); from += 360 * Math.sign(by); top = 0; }
  }
  return out;
};
/** The quakes of a run, with a rest of at least half a second between them. `strong`: for how many seconds the motor turned at 400 degrees a second or more. */
const quakes = (w: World) => {
  const out: { from: number; to: number; strong: number }[] = [], s = w.trail!.stands;
  let now: (typeof out)[number] | undefined;
  for (let i = 1; i < s.length; i++) {
    const gap = s[i].t - s[i - 1].t;
    if (!now || gap >= 0.5) { out.push(now = { from: s[i].t, to: s[i].t, strong: 0 }); continue; }
    now.to = s[i].t;
    if (speed(w, s[i]) >= 390) now.strong += gap;
  }
  return out.filter(q => q.to - q.from > 0.2);
};
const FULL = "The program ran for so long that the check can't look back at all of it. Let it end sooner, and run it again.";
/** The first of these towers that has fallen, in words. */
const down = (w: World, which = [0, 1, 2]) => { const k = which.find(k => w.towers!.fell[k] !== null); return k === undefined ? undefined : `The ${NAMES[k]} fell after ${w.towers!.fell[k]!.toFixed(1)} s.`; };

const GONE = `def gone():     # nothing stands in front of the sensor
    mm = distance_sensor.distance(port.A)
    return mm == -1 or mm > 200
`;
const SHAKE = `async def shake(speed, seconds):     # True if the tower falls
    motor.run(port.B, speed)
    for n in range(seconds * 10):
        await runloop.sleep_ms(100)
        if gone():
            return True
    return False
`;

export const quake = robot({
  id: "quake", name: "Earthquake table", time: "about 50 min", level: "Beginner+", engine: "dynamic",
  blurb: "A motor shakes a table with three towers, harder and harder. Which one falls first, and why?",
  build: b => {
    b.step("Plate and hub", "The hub lies at the left end of a wide plate, its lights up.",
      ["Lay a base plate 11×19 down, a long side towards you.",
        "Its left edge has five holes. Push a black pin into each of them except the middle one.",
        "Lay the hub flat, its lights up and its USB socket away from you. Its long side on the right has four holes in the bottom row. Press them onto the pins."],
      { check: "Hub and plate both lie flat." });
    b.plate(0, 0);
    for (const z of [-4, -2, 2, 4]) b.pin([-9.5, 0.5, z], "x");
    b.add("hub", [-13, 2, 0], { rot: orient(BACK, UP) }, "hub");

    b.step("Motor and rod", "The motor lies on the plate, its rotor towards you. A pin beside the middle of the rotor is the crank.",
      ["Count the rows of holes in the plate from the front, the row along the edge first. You need the third and the fifth row. In each of them push a black pin into the 5th and the 7th hole from the right, and into the 7th hole from the left.",
        "Lay a medium motor on its side, its rotor facing you and its cable end pointing left. Its underside has six holes. Press them onto the pins.",
        "Turn the rotor until the mark on it is in line with the one on the motor. Both marks are on the right. That is the motor's zero.",
        "Push a smooth pin into the top hole of the rotor. Press the first hole of a magenta Beam 5 onto it: this is the rod. Let it point to the right. Its other end may lie on the plate.",
        "Push another smooth pin into the last hole of the rod, from the front."],
      { check: "Turn the rotor by hand. The left end of the rod goes round. At its lowest it passes close above the plate, without touching it.", mechanism: "crank" });
    for (const [x, z] of [[-1, 1], [-1, 3], [1, 1], [1, 3], [-7, 1], [-7, 3]]) b.pin([CRANK + x, 1, z], "y");
    b.add("motorM", [CRANK, AXIS, 3.5], { rot: orient(RIGHT, UP), args: { port: "B" } }, "motor");
    b.pin([CRANK, AXIS + 1, 4.5]).beam(5, [CRANK, AXIS + 1, 5], [0, 0, 0], C.magenta, "rod").pin([8, AXIS + 1, 5.5]);

    b.step("Four legs", "Each leg swings on one smooth pin.",
      ["The front edge of the plate has nine holes, and so has the back edge. Push a smooth pin into the first and the last hole of both edges.",
        "Press the lowest hole of an azure Beam 7 onto each pin. The one at the front on the right goes onto the pin of the rod too, with its 4th hole from the bottom."],
      { check: "Three legs fall over when you let go of them. The rod holds the fourth one upright." });
    for (const s of [1, -1]) for (const x of [-8, 8]) { b.pin([x, 0.5, 5.5 * s]); b.beam(LEG, [x, 0.5, 6 * s], STAND, C.azure, `leg${s > 0 ? "Front" : "Back"}${x > 0 ? "Right" : "Left"}`); }

    b.step("Table", "The second plate hangs between the upper ends of the legs. This is the ground that will shake.",
      ["Push a smooth pin into the first and the last hole of both long edges of the other base plate 11×19.",
        "Hold the plate level between the legs and press the top hole of each leg onto its pin."],
      { check: "Turn the rotor by hand. The table goes to and fro, about 2 holes to each side, and stays level.", tip: "<b>Twice as far.</b> The rod holds its leg 3 holes above the pin that the leg swings on, and pushes it 1 hole to each side. The table is 6 holes above these pins, so it moves about 2." });
    b.add("frame", [0, TABLE, 0], { rot: [-Math.PI / 2, 0, 0], args: { l: 19, w: 11 } }, "table");
    for (const s of [1, -1]) for (const x of [-8, 8]) b.pin([x, TABLE, 5.5 * s]);

    b.step("Sensor", "Two posts at the left end carry the distance sensor. It looks along the front half of the table.",
      ["The hub's long side on the left has a column of three holes near each end. Push a black pin into the upper two of each column.",
        "Hold a black Beam 15 upright and press its two lowest holes onto the pins at the front. Do the same at the back. These are the posts.",
        "Push a black pin into the 1st and the 3rd hole from the top of each post, from the right.",
        "Press a yellow L-beam 2×4 onto the pins of the front post, its corner at the top and its short side pointing towards you.",
        "Press an azure L-beam 3×5 onto the pins of the back post, its corner at the top and its long side pointing towards you.",
        "From the right, push a black pin into the last hole of the short yellow side and one into the 4th hole of the long azure side, counted from the corner.",
        "The back of the distance sensor has two holes. Press them onto these two pins, so that its eyes look to the right. Its cable comes out between the two L-beams."],
      { check: "The cable of the sensor hangs free. Turn the rotor by hand: the table doesn't touch the posts or the hub." });
    for (const z of [-4, 4]) { for (const y of [1.5, 2.5]) b.pin([-16.5, y, z], "x"); b.beam(15, [-17, 1.5, z], orient(UP, BACK), C.black, z < 0 ? "postBack" : "post"); for (const y of [EYES, EYES - 2]) b.pin([-16.5, y, z], "x"); }
    b.add("lbeam", [-16, EYES, 4], { rot: orient(FRONT, DOWN), args: { a: 2, b: 4, color: C.yellow } });
    b.add("lbeam", [-16, EYES, -4], { rot: orient(DOWN, FRONT), args: { a: 3, b: 5, color: C.azure } });
    for (const z of [-1, 5]) b.pin([-15.5, EYES, z], "x");
    b.add("distance", [-12.35, EYES, 2], { args: { port: "A" } }, "eyes");

    b.step("Tall tower: foot", "Three beams side by side, on a foot that is 3 holes wide.",
      ["Lay three black Beams 15 side by side, their holes facing up and one end towards you. This end will be the bottom of the tower, and the side that faces up will be its front.",
        "Push a black pin into the 2nd hole from the bottom of each beam, and one into the 3rd hole of the middle beam.",
        "Press a yellow T-beam 3×3 onto the four pins, its stem pointing up the tower.",
        "Pick the tower up. Push the long end of a long pin through the lowest hole of each beam, from the front, up to its ring.",
        "Press a yellow Beam 3 onto the three short ends in front, and another one onto the long ends behind."],
      { check: "At the bottom the two yellow beams and the ends of the black ones are level. The foot is 3 holes wide and 3 deep." });
    lower(b, 7, 4, 15, 3, "tall");
    b.step("Tall tower: top", "A second T-beam keeps the three beams together at the top.",
      ["Push a black pin into the top hole of each beam, from the front, and one into the hole below in the middle beam.",
        "Press a yellow T-beam onto them, its stem pointing down.",
        "Stand the tower on the table with its T-beams towards you, in the front half: the front of its foot is level with the front edge, and 1 hole stays free on its right. The sensor looks at it."],
      { check: "The tower stands by itself. Nothing holds it but its weight.", tip: "<b>All three towers are built the same way.</b> The next one is lower, and the last one has a broader foot. Change one thing at a time, and you know what made the difference." });
    upper(b, 7, 4, 15);

    b.step("Low tower: foot", "The same again, but with Beams 7.",
      ["Lay three azure Beams 7 side by side and join them like the tall tower: four black pins, a yellow T-beam, three long pins and two yellow Beams 3."],
      { check: "The foot is as wide as the tall tower's." });
    lower(b, 0, 0, 7, 3, "low");
    b.step("Low tower: top", "Its two T-beams meet in the middle.",
      ["Push a black pin into the top hole of each beam and one into the hole below in the middle beam. Press a yellow T-beam onto them, its stem pointing down.",
        "Stand the tower in the middle of the table, its T-beams towards you."],
      { check: "It is a little less than half as high as the tall one. Its top stays below the eyes of the sensor." });
    upper(b, 0, 0, 7);

    b.step("Broad tower: foot", "As high as the tall one, but its foot is 7 holes wide.",
      ["Join three black Beams 15 as before, with four black pins, a black T-beam and three long pins.",
        "This time the foot is made of two azure Beams 7. Press their three middle holes onto the long pins, one beam in front and one behind."],
      { check: "The foot sticks out 2 holes on the left and on the right." });
    lower(b, -4, -4, 15, 7, "broad");
    b.step("Broad tower: top", "The last T-beam.",
      ["Finish it like the tall tower, with four black pins and a black T-beam.",
        "Stand it at the back of the table, its T-beams towards you: the back of its foot is level with the back edge, and 2 holes stay free on its left."],
      { check: "Each tower has its own strip of the table. The strips run from left to right, the way the table shakes, so a tower that falls to the left or right misses the others." });
    upper(b, -4, -4, 15);
  },
  loose: TOWERS, towers: TOWERS, trail: ["B"],
  camera: { pos: [14, 30, 56], target: [-3, 10, 0] },
  done: "Every part is in. Turn the rotor slowly by hand: the table goes to and fro, and the three towers go with it. Hold on to the plate at the bottom when you run a program, because the real model may slide about.",
  controls: [{ port: "B", label: "Table, motor B", min: 0, max: 360, from: "Table" }],
  demos: [
    { caption: "One turn of the crank moves the table to the right, to the left and back.", code: "await motor.run_for_degrees(port.B, 720, 180)", from: "Table" },
  ],
  components: [
    { name: "Hub", group: "Stand", job: "The computer and battery. Its lights show how strong the quake is, and its weight holds the posts.", tags: ["hub"] },
    { name: "Motor", group: "Table", port: "B", job: "Turns the crank. The faster it turns, the harder the table pushes.", tags: ["motor"] },
    { name: "Rod", group: "Table", job: "Joins the crank to one leg and pushes it to and fro.", tags: ["rod"] },
    { name: "Table", group: "Table", job: "Four legs of the same length carry it, so it stays level. It moves about 16 mm to each side.", tags: ["table", "legFrontLeft", "legFrontRight", "legBackLeft", "legBackRight"] },
    { name: "Distance sensor", group: "Stand", port: "A", job: "Looks along the front half of the table, over the low tower. It notices when the tall tower has gone.", tags: ["eyes"] },
    { name: "Tall tower", group: "Towers", job: "15 holes high, on a foot 3 holes wide.", steps: ["Tall tower: foot", "Tall tower: top"] },
    { name: "Low tower", group: "Towers", job: "The same foot, but only 7 holes high.", steps: ["Low tower: foot", "Low tower: top"] },
    { name: "Broad tower", group: "Towers", job: "As high as the tall one, on a foot 7 holes wide.", steps: ["Broad tower: foot", "Broad tower: top"] },
  ],
  readouts: w => ["Tall", "Low", "Broad"].map((n, k) => {
    const t = w.towers, at = t?.fell[k] ?? null, lean = Math.round(t?.leans[k] ?? 0);
    return { label: `${n} tower`, value: at !== null ? `fell after ${at.toFixed(1)} s` : lean ? `leans by ${lean}°` : "stands" };
  }),
  programs: [
    {
      title: "Small quake", goal: "The table shakes for at least 5 turns of the motor. All three towers stay up, and at the end the table is back in the middle.",
      desc: "The motor turns, and the crank and the rod turn that into a movement to and fro. The motor's speed decides how hard the table shakes. When it turns twice as fast, the table has to change its direction twice as often and is also twice as fast each time, so it pushes the towers four times as hard. Try SPEED = 700 and see what happens.",
      ideas: ["motor speed", "crank", "waiting"],
      uses: [{ sig: "motor.run(port.B, SPEED)", desc: "turn until the program says something else. SPEED is in degrees a second: 360 is one turn a second" }, { sig: "motor.run_to_absolute_position(port.B, 0, 200)", desc: "go to the motor's zero. There the legs stand straight up" }],
      code: `from hub import port
import motor, runloop

SPEED = 400
SECONDS = 6

async def main():
    motor.run(port.B, SPEED)
    await runloop.sleep_ms(SECONDS * 1000)
    await motor.run_to_absolute_position(port.B, 0, 200)

runloop.run(main())
`,
      check: w => {
        const n = turns(w).length, a = w.hub.angles().B ?? 0, off = Math.abs(a - 360 * Math.round(a / 360));
        return down(w) ?? (n < 5 ? `The motor made ${n === 0 ? "no whole turn" : `only ${n} whole turn${n === 1 ? "" : "s"}`}. It should make at least 5.` : off > 10 ? `At the end the motor is ${off.toFixed(0)}° from its zero, so the table isn't in the middle.` : undefined);
      },
    },
    {
      title: "Harder and harder", goal: "The table shakes harder and harder until the tall tower falls, at 700 degrees a second or less. No more than 3 turns later it stands still, and the other two towers are still up.",
      desc: "Every two seconds the motor turns 100 degrees a second faster, and the lights show the level. The distance sensor watches the tall tower. When there is nothing in front of it any more, the tower has fallen and the table stops. The console shows roughly how hard the table pushes at each level, compared with the weight of a tower. At the right end of its way it pushes harder than that. The tall tower is 15 holes high and its foot is 3 wide, a fifth of that. It tips when the strongest push is about a fifth of its weight. The low tower has the same foot and the broad one the same height, but both would need a much harder push. If your real table doesn't stop, the sensor may hear another tower. Take the tall one away and print the distance: it should be -1 or more than 200.",
      ideas: ["for", "function", "sensor"],
      uses: [{ sig: "distance_sensor.distance(port.A)", desc: "millimetres to the nearest thing in front of the sensor, or -1 when it sees nothing" }, { sig: "if await shake(speed, 2):", desc: "shake for two seconds. The function returns True as soon as the tower has gone, and then break ends the loop" }, { sig: "0.016 * math.radians(speed) ** 2", desc: "roughly how quickly the table changes its speed where it turns round, in metres a second, each second. It moves about 0.016 m to each side" }, { sig: "push / 9.81", desc: "compared with gravity: 1 would be a push as strong as the tower's own weight" }],
      code: `from hub import light_matrix, port
import distance_sensor, math, motor, runloop

${GONE}
${SHAKE}
async def main():
    for level in range(1, 10):
        speed = level * 100
        push = 0.016 * math.radians(speed) ** 2
        light_matrix.write(str(level))
        print("level", level, "pushes with", round(100 * push / 9.81), "% of the weight")
        if await shake(speed, 2):
            print("The tall tower fell.")
            break
    await motor.run_to_absolute_position(port.B, 0, 200)

runloop.run(main())
`,
      check: w => {
        if (w.trail!.full) return FULL;
        const fell = w.towers!.fell[0], all = turns(w);
        if (!all.length) return "The table hasn't shaken for a whole turn of the motor.";
        const others = down(w, [1, 2]), top = Math.max(...w.trail!.stands.filter(x => fell === null || x.t <= fell).map(x => speed(w, x)));
        if (fell === null) return `${others ? `${others} ` : ""}The tall tower is still standing. The motor never turned faster than ${deg(top)}.`;
        const before = all.filter(t => t.t <= fell), slower = before.findIndex((t, i) => i > 0 && t.speed < 0.9 * Math.max(...before.slice(0, i).map(b => b.speed)));
        if (before.length < 3) return `The tall tower fell in turn ${before.length + 1} of the motor. Start more gently, and shake harder step by step.`;
        if (slower > 0) return `The table shook less hard in turn ${slower + 1} than before. It should shake harder and harder until the tower falls.`;
        // a little less than a fifth, so that 500 and then 600 is enough
        if (top < before[0].speed * 1.19) return "The table shook almost as hard at the start as at the end. Start more gently: the motor should end at least a fifth faster than in its first turn.";
        if (top > 730) return `The tall tower fell at ${deg(top)}. Make smaller steps, or wait longer at each: it should fall at 700 or less.`;
        const later = w.trail!.stands.filter(x => x.t >= fell).map(x => x.at[0]), on = later.reduce((sum, x, i) => sum + Math.abs(x - (later[i - 1] ?? x)), 0) / 360;
        return on > 3 ? `The table went on for ${on.toFixed(1)} turns after the tall tower had fallen. It should be 3 at most.` : others;
      },
    },
    {
      title: "Long or hard", goal: "First a long quake: at least 8 seconds at 400 degrees a second or more, and no tower falls. Then a short one that is harder: the tall tower falls within 3 seconds, and the other two stay up.",
      desc: "Which one is worse for a tower: a long quake or a hard one? The first quake here goes on for 10 seconds, but it stays below the push that tips the tall tower. So it could go on for a minute. The second one is over that limit, and it takes about a second. Change the numbers in QUAKES and look for the gentlest quake that still makes the tower fall.",
      ideas: ["list", "comparing", "function"],
      uses: [{ sig: "for speed, seconds in QUAKES:", desc: "each entry of the list has two numbers: how fast, and for how long" }, { sig: "fell = await shake(speed, seconds)", desc: "True if the tower fell in this quake, False if it still stands" }],
      code: `from hub import light_matrix, port
import distance_sensor, motor, runloop

QUAKES = [(450, 10), (700, 3)]     # speed in degrees a second, time in seconds

${GONE}
${SHAKE}
async def main():
    for speed, seconds in QUAKES:
        light_matrix.write(str(speed // 100))
        fell = await shake(speed, seconds)
        await motor.run_to_absolute_position(port.B, 0, 200)
        print("speed", speed, "- the tower", "fell" if fell else "stands")
        if fell:
            break
        await runloop.sleep_ms(1000)

runloop.run(main())
`,
      check: w => {
        if (w.trail!.full) return FULL;
        const [a, ...rest] = quakes(w), fell = w.towers!.fell[0];
        if (!a) return "The table hasn't shaken yet.";
        if (fell !== null && fell <= a.to) return `The tall tower fell after ${(fell - a.from).toFixed(1)} s of the first quake. That one should be too gentle to make it fall.`;
        if (a.strong < 8) return `The first quake was at 400 degrees a second or more for ${a.strong.toFixed(1)} s. It should be at least 8.`;
        const b = fell === null ? undefined : rest.find(q => q.from <= fell && fell <= q.to + 1);
        if (fell !== null && !b) return `The tall tower fell after ${fell.toFixed(1)} s, while the table stood still. It should fall in the second quake.`;
        if (!rest.length) return "There was only one quake. Let the table stand still for a second, and then shake it again.";
        if (fell === null || !b) return "The tall tower is still standing. The second quake should be harder.";
        if (fell - b.from > 3) return `The second quake needed ${(fell - b.from).toFixed(1)} s to make the tall tower fall. It should be 3 at most.`;
        return down(w, [1, 2]);
      },
    },
    {
      title: "Your own quake", type: "Sandbox", goal: "No goal. Write your own earthquake, and change the towers.",
      desc: "A real earthquake starts weakly, gets stronger and fades away again. Each number in the list is one second of the quake. Then change a tower: give the tall one a heavy top or a broader foot, guess when it will fall, and try it. On screen the towers stay as they are, so do this with the real ones.",
      ideas: ["list", "for", "trying out"],
      uses: [{ sig: "for speed in QUAKE:", desc: "take the numbers of the list one after the other" }],
      code: `from hub import port
import motor, runloop

QUAKE = [200, 300, 500, 400, 700, 600, 400, 300, 200]

async def main():
    for speed in QUAKE:
        motor.run(port.B, speed)
        await runloop.sleep_ms(1000)
    await motor.run_to_absolute_position(port.B, 0, 200)

runloop.run(main())
`,
    },
  ],
});
export default quake;
