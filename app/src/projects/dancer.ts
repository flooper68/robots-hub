import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import { audible } from "../sim/hub";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

// Seen from the front: x to the right, z towards you, the turning motor's rotor at x = 0, z = 0.
const UP: V3 = [0, 1, 0], ALONG = orient([0, 0, 1], [1, 0, 0]);
/** How high the rotors of the two leg motors are, and how far they are from the middle. */
const HIP = 16.5, SIDE = 2;

/** How the dancer stands, in degrees: the whole of it, and each leg outwards from straight up. */
interface Pose { turn: number; left: number; right: number }
const pose = ([a, c, e]: number[]): Pose => ({ turn: a, left: -c, right: e });
const poses = (w: World) => w.trail!.stands.map(s => pose(s.at)), now = (w: World) => pose([w.hub.angles().A ?? 0, w.hub.angles().C ?? 0, w.hub.angles().E ?? 0]);
const apart = (a: Pose, b: Pose) => Math.max(Math.abs(a.turn - b.turn), Math.abs(a.left - b.left), Math.abs(a.right - b.right));
/** The same, for somebody who looks at the dancer: half a turn one way or the other is all the same. */
const unlike = (a: Pose, b: Pose) => { const way = Math.abs(a.turn - b.turn) % 360; return apart({ ...a, turn: 0 }, { ...b, turn: Math.min(way, 360 - way) }); };
/** The trail is right to half a degree, so whoever turns a leg by exactly as much as a goal says gets this much for nothing. */
const SLACK = 1;
const deg = (x: number) => `${Math.abs(x).toFixed(0)}°`;

/** A check that needs the whole run. */
const whole = (check: (w: World) => string | undefined) => (w: World) => (w.trail!.full ? "The program ran for so long that the check can't look back at all of it. Let it end sooner, and run it again." : check(w));
/** Whether it ends as it began, and has never wound up its cables. */
const home = (w: World) => {
  const far = poses(w).reduce((most, p) => Math.max(most, Math.abs(p.turn)), 0), { turn, left, right } = now(w);
  if (far > 185) return `The dancer turned ${deg(far)} away from the front. More than half a turn winds up the cables of the legs.`;
  if (Math.abs(turn) > 5) return `At the end the dancer is turned ${deg(turn)} away from the front.`;
  const leg = Math.abs(left) > 5 ? { name: "left", by: left } : Math.abs(right) > 5 ? { name: "right", by: right } : undefined;
  return leg && `At the end the ${leg.name} leg leans ${deg(leg.by)} to the ${(leg.by > 0) === (leg.name === "left") ? "left" : "right"}. It should point straight up.`;
};
/** The first three moves, in any order. */
const threeMoves = (w: World) => {
  const all = poses(w), out = 60 - SLACK, up = 10;
  if (!all.some(p => p.left >= out && Math.abs(p.right) <= up)) return "The left leg hasn't swung out by 60° while the right one pointed up.";
  if (!all.some(p => p.right >= out && Math.abs(p.left) <= up)) return "The right leg hasn't swung out by 60° while the left one pointed up.";
  if (!all.some(p => p.left >= out && p.right >= out)) return "The legs haven't both been 60° out at the same moment.";
  return home(w);
};
/** How the dancer stands at each beep, or what is wrong with the rhythm. */
const counts = (w: World, least: number): string | Pose[] => {
  const beeps = w.hub.played.filter(audible).map(b => b.t), trail = w.trail!;
  if (beeps.length < least) return `The hub beeped ${beeps.length} time${beeps.length === 1 ? "" : "s"}. The dance needs ${least} beeps or more.`;
  const gaps = beeps.slice(1).map((t, i) => t - beeps[i]), usual = [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
  const odd = gaps.findIndex(g => Math.abs(g - usual) > Math.max(0.03, usual * 0.15)), between = (i: number) => `etween beeps ${i + 1} and ${i + 2} there were ${gaps[i].toFixed(2)} s`;
  if (odd >= 0) return `B${between(odd)}, but b${between(gaps.indexOf(usual))}. It should always be the same time.`;
  // a leg that never stands still has to go 20° or more in each gap, so it goes about 2° in a tenth of one
  const at = beeps.map(t => pose(trail.when(t))), look = Math.max(0.05, usual / 10);
  for (const [i, t] of beeps.entries()) {
    // it goes through the beep when it moved just before and moves on just after: one that arrives and waits stands still
    const before = pose(trail.when(t - look)), after = [0.25, 0.5, 0.75, 1].map(k => pose(trail.when(t + k * look)));
    const leg = (["left", "right"] as const).find(l => Math.abs(before[l] - at[i][l]) > 1 && after.some(p => Math.abs(p[l] - at[i][l]) >= 0.5)); // it may brake and be back where it was a moment later
    if (leg) return `At beep ${i + 1} the ${leg} leg was still on its way, or had only just arrived. Give it more time, or a shorter way.`;
    if (i && apart(at[i - 1], at[i]) < 20 - SLACK) return `At beep ${i + 1} the dancer stood almost as it did at beep ${i}. A leg or the whole dancer should have turned by 20° or more.`;
  }
  return at;
};
const onTheBeat = (w: World) => { const at = counts(w, 8); return typeof at === "string" ? at : home(w); };
/** Each way it turned in one go, without a stop or a turn back, and how far each leg moved meanwhile. The longest first. */
const turns = (w: World) => {
  const all = w.trail!.stands.map(s => ({ t: s.t, ...pose(s.at) })), goes: { from: number; to: number; way: number }[] = [];
  for (let i = 1; i < all.length; i++) {
    const way = Math.sign(all[i].turn - all[i - 1].turn), last = goes[goes.length - 1];
    if (!way) continue; // only a leg has moved
    if (last?.way === way && all[i].t - all[last.to].t < 0.3) last.to = i; else goes.push({ from: i - 1, to: i, way });
  }
  return goes.map(go => {
    const part = all.slice(go.from, go.to + 1), range = (leg: "left" | "right") => part.reduce((m, p) => Math.max(m, p[leg]), -999) - part.reduce((m, p) => Math.min(m, p[leg]), 999);
    return { turn: Math.abs(all[go.to].turn - all[go.from].turn), left: range("left"), right: range("right") };
  }).sort((a, b) => b.turn - a.turn);
};
const headspin = (w: World) => {
  const all = turns(w), big = all.filter(t => t.turn >= 350);
  if (!big.length) return `The dancer turned ${deg(all[0]?.turn ?? 0)} in one go. A whole turn is 360°.`;
  // of several whole turns, the one with the liveliest legs counts
  const { left, right } = big.reduce((best, t) => (Math.min(t.left, t.right) > Math.min(best.left, best.right) ? t : best));
  const lazy = left < 40 - SLACK ? { name: "left", by: left } : right < 40 - SLACK ? { name: "right", by: right } : undefined;
  if (lazy) return `During the whole turn the ${lazy.name} leg moved only ${deg(lazy.by)}. Both legs should move by 40° or more.`;
  return home(w);
};
/** How many of these poses can be picked so that no two look alike, up to `want`. */
const kinds = (list: Pose[], want = 4): number => {
  let most = 0;
  for (let i = 0; i < list.length && most < want; i++) most = Math.max(most, 1 + (want > 1 ? kinds(list.slice(i + 1).filter(p => unlike(p, list[i]) >= 20 - SLACK), want - 1) : 0));
  return most;
};
const ownDance = (w: World) => {
  const at = counts(w, 16);
  if (typeof at === "string") return at;
  const n = kinds(at.filter((p, i) => at.findIndex(q => unlike(p, q) < SLACK) === i));
  return n < 4 ? `At the beeps the dancer stood in ${n} different poses. It needs 4 or more.` : home(w);
};

/** What every goal says about the end, and what some say about the rhythm. */
const HOME = "The dancer never turns more than half a turn away from the front. At the end it faces the front, and both legs point straight up.";
const BEAT_RULES = (n: number) => `The hub beeps ${n} times or more, always the same time apart. At each beep the legs stand still, and the dancer is in another pose than at the beep before: a leg or the whole dancer has turned by 20 degrees or more.`;

const LEGS = `def go(leg, angle):
    motor.run_to_absolute_position(leg, angle, 500,
        acceleration=5000, deceleration=5000)

def legs(left, right):           # degrees outwards from straight up
    go(LEFT, -left)
    go(RIGHT, right)
`;
const BEATS = `count = 0

${LEGS}
async def beat():                # one count of the music
    global count
    light_matrix.write(str(count % 8 + 1))
    sound.beep(880 if count % 8 == 0 else 440, 100)
    count = count + 1
    await runloop.sleep_ms(BEAT)

async def kick_left():
    legs(85, 0)
    await beat()
    legs(0, 0)
    await beat()

async def kick_right():
    legs(0, 85)
    await beat()
    legs(0, 0)
    await beat()

async def sway():
    legs(-45, 45)
    await beat()
    legs(45, -45)
    await beat()

async def split():
    legs(85, 85)
    await beat()
    legs(0, 0)
    await beat()
`;

export const dancer = robot({
  id: "dancer", name: "Break dancer", time: "about 35 min", level: "Beginner+",
  blurb: "It stands on its head and dances with its legs. Every move is a small function, and a dance is a list of them.",
  build: b => {
    b.step("Turning motor", "It lies on the base plate with its rotor up, and will turn the whole dancer.",
      ["Lay the base plate 11×19 on the table with a short side towards you. This side is the front. Left and right in these steps are yours, as you look at it from there. Find the middle hole of its whole face, and from there go 2 holes away from you. This is the place for the rotor.",
        "Push 3 black pins into the plate: one 2 holes to the left of this place, one 2 holes to the right, and one 1 hole nearer to you.",
        "Turn the rotor of a large motor until its two small marks are in line: one on the edge of the rotor, the other on the end of the motor next to it. This is the zero of the motor.",
        "Hold the motor with its rotor up and its cable end pointing away from you, and press it onto the three pins."],
      { check: "The cable end of the motor is level with the back edge of the plate. In front of the motor most of the plate is free.", tip: "<b>A wide foot</b> keeps the dancer from falling over when it swings its legs." });
    b.add("frame", [0, 0.5, 2], { rot: ALONG, args: { l: 19, w: 11 } }, "plate");
    for (const [x, z] of [[-2, 0], [2, 0], [0, 1]]) b.pin([x, 1, z], "y");
    b.add("motorL", [0, 4, 0], { rot: ALONG, args: { port: "A" } }, "turner");

    b.step("Hub", "The hub lies beside the plate, on the right.",
      ["The long right side of the plate has 9 holes. Push a black pin into the 3rd, the 4th and the 6th from the back.",
        "Lay the hub flat on the table, light matrix up, the end with the USB socket pointing away from you. Its left side has four holes in the bottom row. Press the 1st, the 2nd and the 3rd of them, counted from the back, onto the pins."],
      { check: "Ports A, C and E are on the left, on the side of the motor. You can read the lights from the front.", tip: "<b>The hub is the band.</b> It will beep and count the beats on its lights." });
    for (const z of [-2, 0, 4]) b.pin([5.5, 0.5, z], "x");
    b.add("hub", [9, 2, 2], { rot: orient([0, 0, -1], UP) }, "hub");

    b.step("Body", "A frame stands upright on the rotor.",
      ["Push 2 black pins into one face of a magenta Beam 5, into the holes next to the middle one. Turn it over, and push 2 more into the two end holes of the other face.",
        "The outer edge of a short side of a magenta frame 7×11 has three holes. Press the two end pins into the left and the right one. The beam lies along the middle of this side.",
        "Stand the frame upright on the motor, beam down, its open face towards you. Press the last two pins into the left and the right hole of the rotor."],
      { check: "Turn the frame a little to each side by hand: the rotor goes with it. Then turn it back until it faces you and the marks are in line.", tip: "<b>The dancer is upside down.</b> The end at the motor is its head." });
    for (const x of [-1, 1]) b.pin([x, 5, 0], "y");
    b.beam(5, [-2, 5.5, 0], orient([1, 0, 0], [0, 0, -1]), C.magenta, "neck");
    for (const x of [-2, 2]) b.pin([x, 6, 0], "y");
    b.add("frame", [0, 11.5, 0], { rot: orient(UP, [-1, 0, 0]), args: { l: 11, w: 7 } }, "body");

    b.step("Head", "A gear is the face, upside down just above the motor.",
      ["Hold the frame from behind with your other hand in this step. Push 2 black pins into the front of its bottom side, into the holes left and right of the middle.",
        "Press a yellow Beam 3 onto them.",
        "Push the pin end of a blue axle pin into the middle hole of the beam, and a tan 20-tooth gear onto its cross end."],
      { check: "You can turn the gear by hand, a little stiffly, and its axle pin turns with it. It has nothing to drive: it is only a face." });
    for (const x of [-1, 1]) b.pin([x, 6.5, 0.5]);
    b.beam(3, [-1, 6.5, 1], [0, 0, 0], C.yellow, "chin").add("axlePin", [0, 6.5, 1.5]).gear(20, [0, 6.5, 2], "head");

    b.step("Arms", "They reach down to both sides, as if the dancer held itself up.",
      ["Turn the frame round by hand so that its back faces you.",
        "Count the holes in the back of each long side from the bottom, the corner hole as the first. Push a black pin into the 2nd and into the 3rd, on the left and on the right. Hold the frame from the other side as you press.",
        "Hold a white bent beam so that its short arm points straight up and its long arm slants outwards and down. Press the hole at the bend onto the lower pin, and the last round hole of the short arm onto the upper one. Do the same on the other side, as a mirror image.",
        "Turn the frame back until it faces you."],
      { check: "Turn the dancer slowly half a turn to each side, no further. The hands pass above the hub and don't touch it." });
    for (const s of [-1, 1]) {
      for (const y of [8.5, 10.5]) b.pin([3 * s, y, -0.5]);
      b.add("bent", [7 * s, 5.5, -1], { rot: orient([-0.8 * s, 0.6, 0], [0.6 * s, 0.8, 0]), args: { kind: "6-4" } }, s < 0 ? "armL" : "armR");
    }

    b.step("Leg motors", "Two medium motors are the body. Each will swing one leg.",
      ["Hold the frame from behind, and push a black pin into each of the four holes in the front of its top side.",
        "Turn the rotor of a medium motor until its two marks are in line, and hold it upright, rotor towards you and cable end down. The back of the motor, opposite the rotor, has a hole on each side of the place where the rotor is. Press these two onto the two pins on the left. Hold the frame from behind as you press.",
        "Press the other medium motor onto the two pins on the right in the same way."],
      { check: "The motors hang side by side with a gap one hole wide between them, and their cables come out just above the face.", tip: "<b>The hips are at the top</b>, because the dancer stands on its head." });
    for (const s of [-1, 1]) {
      for (const d of [-1, 1]) b.pin([SIDE * s + d, HIP, 0.5]);
      b.add("motorM", [SIDE * s, HIP, 3.5], { rot: orient(UP, [-1, 0, 0]), args: { port: s < 0 ? "C" : "E" } }, s < 0 ? "hipL" : "hipR");
    }

    b.step("Legs", "Two beams with a shoe at the end point straight up.",
      ["Make the legs on the table first. Lay two black Beams 9 side by side, and push 2 black pins into each: into the 1st and the 3rd hole from the top end.",
        "Press an azure L-beam 3×5 onto each pair, with the 2nd and the 4th hole of its long leg, counted from the corner with the corner hole as the first. The corner sticks out past the end of the beam. The short legs are the shoes: one points left and the other right.",
        "Push a black pin into the top and the bottom hole of each upper rotor.",
        "Hold a leg up, its shoe pointing outwards and the L-beam on the side towards you. Press the 1st and the 3rd hole from the bottom onto the pins of the rotor. Hold the motor from behind as you press. Do the same with the other leg."],
      { mechanism: "lever", check: "With the marks of all three motors in line, the dancer faces you and both legs point straight up. Look for the marks of the upper motors from above, behind the legs. Swing each leg outwards by hand until it is level: it touches nothing.", tip: "<b>One turning point each.</b> The legs turn at the hips, so a small turn there moves the shoes a long way." });
    for (const s of [-1, 1]) {
      for (const d of [-1, 1]) b.pin([SIDE * s, HIP + d, 4.5]);
      b.beam(9, [SIDE * s, HIP - 1, 5], orient(UP, [-1, 0, 0]), C.black, s < 0 ? "legL" : "legR");
      for (const y of [HIP + 5, HIP + 7]) b.pin([SIDE * s, y, 5.5]);
      b.add("lbeam", [SIDE * s, HIP + 8, 6], { rot: orient([s, 0, 0], [0, -1, 0]), args: { a: 3, b: 5, color: C.azure } }, s < 0 ? "shoeL" : "shoeR");
    }
    // Both come down on the right in front of the frame, and wind round between the frame and the lower motor when the dancer turns.
    const under = (r: number, a: number, y: number): V3 => [r * Math.cos(a), y, r * Math.sin(a)];
    b.cable("C", [[-1.4, 8.3, 1.4], [0.6, 8.3, 1.3], [2.1, 7, 1.4], under(2.9, 0.6, 5.2), under(3, 0.45, 4.5), [3.7, 4.2, 1.9]], true, [under(2.9, 0.6, 5.2), under(3, 0.45, 4.5)]);
    b.cable("E", [[2.8, 7, 1.5], under(3.4, 0.5, 5.2), under(3.5, 0.6, 4.5), [4, 4.2, 3.6]], true, [under(3.4, 0.5, 5.2), under(3.5, 0.6, 4.5)]);
  },
  free: ["head"],
  solid: ["legL", "legR", "shoeL", "shoeR"],
  trail: ["A", "C", "E"],
  camera: { pos: [14.5, 26, 53], target: [2.5, 11.2, 1] },
  done: "Every part is in. Leave the two cables of the leg motors loose enough for half a turn to each side, and tuck the rest down beside the hub. Turn the dancer slowly by hand, half a turn each way and back, and see that no loop of cable hangs on a hand. Before every run turn it back until it faces you and the cables aren't wound round it: the motor knows which way it points, but not how often it has gone round. Then run the first program and watch each leg.",
  demos: [
    { from: "Leg motors", caption: "The motor at the bottom turns the whole dancer.", code: "for angle in (90, 0, -90, 0):\n    await motor.run_to_absolute_position(port.A, angle, 200)" },
    { from: "Legs", caption: "Each leg swings out, and then both together.", code: "await motor.run_to_absolute_position(port.C, -85, 300)\nawait motor.run_to_absolute_position(port.C, 0, 300)\nawait motor.run_to_absolute_position(port.E, 85, 300)\nmotor.run_to_absolute_position(port.C, -85, 300)\nawait runloop.sleep_ms(700)\nmotor.run_to_absolute_position(port.C, 0, 300)\nawait motor.run_to_absolute_position(port.E, 0, 300)" },
  ],
  controls: [{ port: "A", label: "Spin, motor A", min: -180, max: 180, from: "Body" }, { port: "C", label: "Left leg, motor C", min: -90, max: 8, from: "Legs" }, { port: "E", label: "Right leg, motor E", min: -8, max: 90, from: "Legs" }],
  components: [
    { name: "Hub", group: "Stage", job: "The computer, the battery and the loudspeaker. It beeps the beat and counts it on its lights.", tags: ["hub"] },
    { name: "Plate", group: "Stage", job: "A wide foot, so that the dancer doesn't fall over.", tags: ["plate"] },
    { name: "Turning motor", group: "Stage", port: "A", job: "Turns the whole dancer. It goes no further than half a turn to each side, because of the cables.", tags: ["turner"] },
    { name: "Body", group: "Dancer", job: "A frame that carries the head, the arms and both leg motors.", tags: ["neck", "body"] },
    { name: "Head and arms", group: "Dancer", job: "They only show that the dancer is upside down.", steps: ["Head", "Arms"] },
    { name: "Left leg motor", group: "Dancer", port: "C", job: "Swings the leg on your left when the dancer faces you. Angles below 0 swing it outwards.", tags: ["hipL", "legL", "shoeL"] },
    { name: "Right leg motor", group: "Dancer", port: "E", job: "Swings the leg on your right. Angles above 0 swing it outwards.", tags: ["hipR", "legR", "shoeR"] },
  ],
  readouts: w => {
    const { turn, left, right } = now(w), side = (x: number, out: string, into: string) => (Math.abs(x) < 1 ? "up" : `${deg(x)} ${x > 0 ? out : into}`);
    return [{ label: "Left leg", value: side(left, "out", "in") }, { label: "Right leg", value: side(right, "out", "in") }, { label: "Turned", value: `${turn.toFixed(0)}°` }, { label: "Beeps", value: `${w.hub.played.filter(audible).length}` }];
  },
  programs: [
    {
      title: "Three moves", goal: `In any order: the left leg swings out by 60 degrees or more while the right one points up, the right one does the same while the left one points up, and both are out at once. ${HOME} Left and right are as you see them from the front.`,
      desc: "Each move has a name and a few lines of its own: a function. The main program only calls them, so it reads like a list of steps. The two motors face the same way, so outwards is below 0 for the left leg and above 0 for the right one. The function legs takes care of that. Can you add a move of your own?",
      ideas: ["function", "angles", "waiting"],
      uses: [{ sig: "def legs(left, right):", desc: "a function that is told two numbers: how far each leg goes outwards" }, { sig: "async def kick_left():", desc: "a function that may wait. Call it with await" }, { sig: "motor.run_to_absolute_position(port, angle, speed)", desc: "starts the motor. Without await the program goes on at once, so both legs move together" }],
      code: `from hub import port
import motor, runloop

LEFT, RIGHT = port.C, port.E     # the legs, as you see them

${LEGS}
async def kick_left():
    legs(85, 0)
    await runloop.sleep_ms(600)
    legs(0, 0)
    await runloop.sleep_ms(600)

async def kick_right():
    legs(0, 85)
    await runloop.sleep_ms(600)
    legs(0, 0)
    await runloop.sleep_ms(600)

async def split():
    legs(85, 85)
    await runloop.sleep_ms(600)
    legs(0, 0)
    await runloop.sleep_ms(600)

async def main():
    await kick_left()
    await kick_right()
    await split()

runloop.run(main())
`,
      check: whole(threeMoves),
    },
    {
      title: "On the beat", goal: `${BEAT_RULES(8)} ${HOME}`,
      desc: "The function beat does one count: it shows the number, beeps, and waits until the next one is due. Every move takes two counts, so the moves always fit together, whatever their order. The first of eight beeps is higher, so you can hear where a new round begins. Make BEAT smaller for a faster dance. When do the legs get too slow for it?",
      ideas: ["rhythm", "function", "remainder"],
      uses: [{ sig: "count % 8", desc: "what is left after dividing by 8: it goes from 0 to 7 and then begins again" }, { sig: "global count", desc: "the function may change the number count, which lives outside it" }, { sig: "sound.beep(hertz, ms)", desc: "a tone from the hub: how high, and how many milliseconds long" }],
      code: `from hub import light_matrix, port, sound
import motor, runloop

LEFT, RIGHT = port.C, port.E     # the legs, as you see them
BEAT = 500                       # ms from one beep to the next
${BEATS}
async def main():
    for round in range(2):
        await kick_left()
        await kick_right()
        await sway()
        await split()

runloop.run(main())
`,
      check: whole(onTheBeat),
    },
    {
      title: "Headspin", goal: `The dancer makes a whole turn, 360 degrees, in one go, and meanwhile both legs move by 40 degrees or more. ${HOME}`,
      desc: "The cables of the leg motors turn with the dancer, so it can't spin round and round. It winds up half a turn one way first. From there it can make a whole turn, and half a turn takes it back to the front. Before you press Run, see that it faces you and its cables hang loose. In the middle there is no await, so the program goes on to the legs while the dancer turns.",
      ideas: ["two things at once", "limits", "angles"],
      uses: [{ sig: "motor.reset_relative_position(SPIN, 0)", desc: "from now on, this place is called 0" }, { sig: "motor.run_to_relative_position(SPIN, 180, 300)", desc: "goes to 180, counted from that 0. Unlike the absolute position, it doesn't look for the shortest way round" }],
      code: `from hub import port
import motor, runloop

SPIN, LEFT, RIGHT = port.A, port.C, port.E

${LEGS}
def turn_to(angle):              # 0 is the front
    return motor.run_to_relative_position(SPIN, angle, 300)

async def main():
    legs(0, 0)
    await motor.run_to_absolute_position(SPIN, 0, 300)
    motor.reset_relative_position(SPIN, 0)
    await turn_to(-180)          # half a turn back
    turn_to(180)                 # a whole turn: no await here ...
    for number in range(3):      # ... so the legs move meanwhile
        legs(70, 70)
        await runloop.sleep_ms(300)
        legs(10, 10)
        await runloop.sleep_ms(300)
    legs(0, 0)
    await turn_to(0)             # and back to the front

runloop.run(main())
`,
      check: whole(headspin),
    },
    {
      title: "Make up a dance", type: "Challenge", goal: `${BEAT_RULES(16)} At the beeps there are 4 different poses or more. Half a turn one way and half a turn the other way look the same. ${HOME}`,
      desc: "DANCE is a list, and the things in it are functions. A name without brackets means the function itself, and brackets call it. So the loop takes one move after the other and calls it. Change the order, repeat a move, or write a new one and put its name into the list. Below a BEAT of about 450 the headspin has too little time. Before you press Run, see that the dancer faces you and its cables hang loose.",
      ideas: ["list", "function", "composing"],
      uses: [{ sig: "DANCE = [kick_left, sway]", desc: "a list of two functions. Neither of them has been called yet" }, { sig: "await move()", desc: "calls the function whose turn it is, and waits until it is done" }, { sig: "for angle in (-180, 180, 180, 0):", desc: "goes through four places. The second 180 gives the whole turn enough time" }],
      code: `from hub import light_matrix, port, sound
import motor, runloop

SPIN, LEFT, RIGHT = port.A, port.C, port.E
BEAT = 500                       # ms from one beep to the next
${BEATS}
async def headspin():            # takes 8 beats
    for angle in (-180, 180, 180, 0):
        motor.run_to_relative_position(SPIN, angle, 300)
        legs(70, 70)
        await beat()
        legs(10, 10)
        await beat()

DANCE = [kick_left, kick_right, sway, split, headspin, sway, split]

async def main():
    await motor.run_to_absolute_position(SPIN, 0, 300)
    motor.reset_relative_position(SPIN, 0)
    for move in DANCE:
        await move()
    legs(0, 0)                   # whatever came last, end like this
    await runloop.sleep_ms(500)

runloop.run(main())
`,
      check: whole(ownDance),
    },
  ],
});
export default dancer;
