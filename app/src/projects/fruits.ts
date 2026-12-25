import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { Play } from "../sim/reels";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * Three reels side by side, their fronts looking along z. Each has its own motor, which stands upright beside it with
 * its rotor towards +x. The motors stand between two rows of frames, and the hub lies in front of them like a desk.
 * A fourth motor on the right has the lever.
 *
 * The middles of the reels are at x −6, 0 and 6, y Y, z 0, and they are 11 across. The motors fill the gaps: x −10.5…−7.5,
 * −4.5…−1.5, 1.5…4.5 and, for the lever, 7.5…10.5.
 */
const C = PLASTIC, UP: V3 = [0, 1, 0], Y = 13.5, LOW = 0.5, HIGH = Y - 7, REELS = [-6, 0, 6], LEVER = 12;
const PICTURES = ["cherry", "lemon", "cherry", "blueberry", "cherry", "lemon"];

const PAYS: Record<string, number> = { cherry: 4, lemon: 9, blueberry: 20 };
const plays = (w: World) => w.reels?.plays ?? [], same = (p: Play) => p.shown[0] !== null && p.shown.every(x => x === p.shown[0]);
const times = (n: number) => `${n} play${n === 1 ? "" : "s"}`;
/** A reel stopped between two pictures. */
const between = (w: World) => { const k = plays(w).findIndex(p => p.shown.includes(null)); return k < 0 ? undefined : `In play ${k + 1} the ${["left", "middle", "right"][plays(w)[k].shown.indexOf(null)]} reel stopped between two pictures.`; };
/** A hand pulled the lever before each of at least `n` plays, and all reels stopped at a picture. */
const pulled = (w: World, n: number) => {
  const all = plays(w), k = all.findIndex((p, i) => p.pulls <= (all[i - 1]?.pulls ?? 0));
  if (k >= 0) return `Play ${k + 1} started without the lever.`;
  return all.length < n ? `The reels turned ${all.length} times. Pull the lever ${n} times.` : between(w);
};
/** The motor put the lever back after the last play. Whoever has pulled it again since then doesn't spoil that. */
const up = (w: World) => {
  const now = w.hub.angles().B ?? 0;
  if (w.pulling || w.pulls > (plays(w).at(-1)?.pulls ?? 0)) return undefined;
  return now < -5 ? "The lever is still down." : now > 5 ? "The motor pushed the lever past upright." : undefined;
};

const PRE = `from hub import light_matrix, port, sound
import motor, orientation, random, runloop

light_matrix.set_orientation(orientation.LEFT)      # upright for you, not for the hub
`, REEL = `
REELS = [port.A, port.C, port.E]
# the strip of paper, from the top down
FRUIT = ["cherry", "lemon", "cherry",
         "blueberry", "cherry", "lemon"]

def field(reel):           # which field is in front
    return round(motor.absolute_position(reel) / 60)

def picture(reel):
    return FRUIT[field(reel) % 6]
`, SPIN = (turns: string, fast: string, speed: number) => `
async def spin():
    moves = []
    for k in range(3):
        steps = ${turns ? `${turns} + ` : ""}random.randint(1, 6)
        # how far the reel is off its field now
        off = motor.absolute_position(REELS[k]) - 60 * field(REELS[k])
        moves.append(motor.run_for_degrees(REELS[k], 60 * steps - off, ${speed}${fast}))
    for move in moves:
        await move
`, SAME = `
def same():
    a, b, c = [picture(reel) for reel in REELS]
    return a == b == c
`, PULLED = `
async def pulled():        # wait until somebody pulls the lever
    while motor.absolute_position(LEVER) > -45:
        await runloop.sleep_ms(20)
`, BACK = "await motor.run_to_absolute_position(LEVER, 0, 400)";

export const fruits = robot({
  id: "fruits", name: "Fruit machine", time: "about 50 min", level: "Beginner+",
  blurb: "Pull the lever and three reels turn. The hub lets chance decide where they stop. Then work out how often all three pictures are the same, play a hundred times and compare.",
  build: b => {
    const frame = (x: number, z: number, tag?: string) => b.add("frame", [x, 3.5, z], { args: { l: 11, w: 7 } }, tag);
    const motor = (part: string, x: number, port: string, tag: string) => b.add(part, [x, Y, 0], { rot: orient(UP, [0, 0, 1]), args: { port } }, tag);
    const reel = (k: number) => {
      const x = REELS[k], tag = `reel${k + 1}`, rot = orient(UP, [0, 0, 1]);
      for (const y of [-1, 1]) b.pin([x - 0.5, Y + y, 0], "x");
      b.add("wheel", [x, Y, 0], { rot, args: { d: 88, w: 14 } }, tag);
      b.add("block", [x, Y, 0], { rot, args: { x: 11.1, y: 11.1, z: 2.5, shape: "reel", pictures: PICTURES.join(",") }, prop: true }, `strip${k + 1}`);
    };
    // the post in front of a large motor: its lowest long pin goes through the frame, the other two through a yellow beam. Their short ends are in the post
    const post = (x: number, tag: string) => {
      b.add("longPin", [x, HIGH, 3], { rot: [Math.PI, 0, 0] }).beam(3, [x, Y - 1, 3], orient(UP, [1, 0, 0]), C.yellow);
      for (const y of [-1, 1]) b.add("longPin", [x, Y + y, 3], { rot: [Math.PI, 0, 0] });
      b.beam(13, [x, HIGH - 1, 4], orient(UP, [1, 0, 0]), C.azure, tag);
    };
    // a medium motor is 2 holes thinner than a large one: a yellow beam fills the gap between it and the frame at z
    const gap = (x: number, z: number) => { b.beam(3, [x, HIGH, z], [0, 0, 0], C.yellow); for (const h of [x, x + 2]) b.add("longPin", [h, HIGH, z]); };

    b.step("Hub and left frame", "The hub lies in front of the machine, like a desk. Left and right in these steps are as you see them from the hub.",
      ["Lay the hub flat, its lights up and its USB socket pointing right. The side that faces away from you has four holes in its lowest row. Push a black pin into each.", "Stand a magenta frame 7×11 on a long side behind the hub. Its lower side has six holes facing you, the corners included. Press the 2nd, 3rd, 5th and 6th from the left onto the pins."],
      { check: "The frame stands upright and sticks out 1 hole past the left end of the hub." });
    b.add("hub", [-6, 2, 7], {}, "hub");
    for (const x of [-10, -8, -4, -2]) b.pin([x, LOW, 3.5]);
    frame(-7, 3, "frontL");

    b.step("Left reel", "A wheel with a strip of paper round it, on its own motor.",
      ["Hold a medium motor upright, its cable end at the bottom and its rotor facing right. Turn the rotor until the mark on it points up, in line with the mark at the top of the motor. That is the motor's zero.", "Push a black pin into the top hole and the bottom hole of the rotor. An 88 mm wheel has four long rows of holes, from its middle outwards. Press the wheel onto the pins with the innermost holes of two opposite rows.", "Cut a strip of paper 2 cm wide and 29 cm long. Draw a line every 46 mm, six times. That makes six fields and a flap. Draw a picture in each field, from the top down: cherries, a lemon, cherries, a blueberry, cherries, a lemon.", "Don't turn the wheel. Tape the strip tightly round the tyre, so that it sticks out equally far on both sides. The first cherries are upright in the middle of the front, the first lemon is below them, and the flap is under the other end.", "The motor has two holes in its front near the cable end. Push the short end of a long pin into each, up to the ring. Slide a yellow Beam 3 onto the two pins, with its end holes. Press the pins from behind into the 2nd and the 3rd hole from the left in the upper side of the frame."],
      { check: "The first cherries look at you. The wheel turns above the frame and touches nothing. Turn it back to the first cherries.", tip: "<b>Why 46 mm?</b> The wheel is 88 mm across, so it is 3.14 × 88 mm = 276 mm round. A sixth of that is 46 mm." });
    motor("motorM", -7.5, "A", "reelMotor1"); reel(0); gap(-10, 2);

    b.step("Middle reel", "The same again on a large motor. An azure post in front of it will carry the window.",
      ["Make a second reel the same way: a large motor turned to its zero, two black pins in its rotor, a wheel and a strip of paper.", "Push a black pin from behind into the last hole on the right in the upper side of the frame. The motor has two holes in its front near the cable end. Press the right one onto the pin.", "Push the short ends of three long pins into an azure Beam 13, up to the ring: into the 2nd, the 8th and the 10th hole from the bottom. Slide a yellow Beam 3 onto the upper two, with its end holes.",
        "Hold the azure beam upright in front of the frame, the pins pointing away from you. Press the lowest pin through the next hole of the frame to the left into the left hole of the motor, and the upper two into the motor beside its rotor."],
      { check: "The azure beam is upright. Both reels turn and touch nothing. Turn them back to the first cherries." });
    motor("motorL", -1.5, "C", "reelMotor2"); reel(1);
    b.pin([-2, HIGH, 2.5]); post(-4, "postL");

    b.step("Back of the left side", "The motors now stand between two frames.",
      ["Take a second magenta frame. Push the short ends of two long pins from the front into the 2nd and the 3rd hole from the left in its upper side, up to the ring. Slide a yellow Beam 3 onto them, with its end holes.", "Push a black pin from the front into the 5th and the 6th hole of the same side.", "Press the frame against the backs of both motors: the long pins go into the medium motor, the black ones into the large motor."],
      { check: "Both frames stand flat on the table, straight across from each other." });
    gap(-10, -2); for (const x of [-4, -2]) b.pin([x, HIGH, -2.5]);
    frame(-7, -3, "backL");

    b.step("Back of the right side", "A long beam joins the next frame to the machine.",
      ["Push a black pin from behind into the 3rd and the 5th hole from the left in the lower side of the back frame.", "Push a black pin from behind into the first two holes from the left in the lower side of a third magenta frame.", "Hold a black Beam 15 level behind the two frames. Press it onto the four pins with its 3rd, 7th, 13th and 15th hole from the left."],
      { check: "The two back frames are in one line, with a gap of 3 holes between them." });
    for (const x of [-8, -4, 2, 4]) b.pin([x, LOW, -3.5]);
    b.beam(15, [-10, LOW, -4], [0, 0, 0], C.black, "bar"); frame(7, -3, "backR");

    b.step("Right reel", "The third reel, on the second large motor.",
      ["Make the third reel, the same as the second.", "Push a black pin from the front into the first two holes from the left in the upper side of the right frame.", "Press the motor onto them with the two holes in its back near the cable end. Lean the right half against something, or hold it, until its front frame is on."],
      { check: "Three times the same cherries in one line. The reels touch neither each other nor the motors." });
    motor("motorL", 4.5, "E", "reelMotor3"); reel(2);
    for (const x of [2, 4]) b.pin([x, HIGH, -2.5]);

    b.step("Lever motor", "This motor feels the lever, and later it pushes the lever back up.",
      ["Push the short ends of two long pins from the front into the 4th and the 5th hole from the left in the upper side of the right frame, up to the ring. Slide a yellow Beam 3 onto them, with its end holes.",
        "Hold the second medium motor upright, its cable end at the bottom and its rotor facing right. Push the short end of a long pin into each of the two holes in its front near the cable end. Slide a yellow Beam 3 onto these two as well.",
        "Press the motor onto the pins of the frame, with the two holes in its back near the cable end."],
      { check: "The rotor of this motor is level with the middle of the reels.", tip: "<b>A medium motor is thinner</b> than a large one, by one hole on each side. The yellow beams fill the gaps." });
    gap(8, -2); motor("motorM", 10.5, "B", "leverMotor"); gap(8, 2);

    b.step("Right front frame", "The last frame, and the second post.",
      ["Push a black pin from behind into the first hole from the left in the upper side of the last magenta frame.",
        "Press the frame onto both motors from the front. The black pin goes into the left hole of the large motor. The long pins of the lever motor go into the 4th and the 5th hole of the frame.",
        "Make a second post like the one on the left: an azure Beam 13, three long pins and a yellow Beam 3. Press it on in front of the 2nd hole of the frame."],
      { check: "Now the machine stands by itself. The two azure beams are equally high." });
    b.pin([2, HIGH, 2.5]); frame(7, 3, "frontR"); post(4, "postR");

    b.step("Window", "Two bars show which picture counts.",
      ["Push a black pin from the front into the top hole and into the 5th hole from the bottom of each azure beam.", "Press a black Beam 15 level onto the two upper pins, with its 4th and its 12th hole. Press another one onto the two lower pins."],
      { check: "Between the bars you see one whole picture on each reel. Turn the reels all the way round: they don't touch the bars. If the paper catches on one, tape it down flatter." });
    for (const y of [Y - 4, Y + 4]) { for (const x of [-4, 4]) b.pin([x, y, 4.5]); b.beam(15, [-7, y, 5], [0, 0, 0], C.black); }

    b.step("Lever", "Upright is its zero. You pull it towards you.",
      ["Turn the rotor of the right motor until the two marks are in line. Push a black pin into its top hole and its bottom hole.", "Press a magenta Beam 11 onto them, upright, with its lowest hole and the 3rd from the bottom.", "Push a black pin from the right into the top hole and into the 3rd from the top. Press a yellow Beam 3 onto them with its end holes. That is the grip."],
      { check: "Pull the lever towards you and let go: it stays there. Push it upright again." });
    for (const y of [-1, 1]) b.pin([LEVER - 0.5, Y + y, 0], "x");
    b.beam(11, [LEVER, Y - 1, 0], orient(UP, [0, 0, 1]), C.magenta, "lever");
    for (const y of [7, 9]) b.pin([LEVER + 0.5, Y + y, 0], "x");
    b.beam(3, [LEVER + 1, Y + 7, 0], orient(UP, [0, 0, 1]), C.yellow, "grip");
    b.cable("B", [[8, 4, 1], [7.4, 3, 4], [3, 2.6, 7], [0.6, 2.8, 11.2], [-2.6, 3.2, 12.6]]);
  },
  stuck: { strip1: "reel1", strip2: "reel2", strip3: "reel3" },
  reels: { ports: ["A", "C", "E"], pictures: PICTURES },
  lever: { port: "B", label: "Pull the lever", on: -70, visitors: Array(40).fill(1) },
  camera: { pos: [15, 25, 47], target: [0, 10, 2] },
  done: "Every part is in. Tuck the cables in between the frames, away from the reels. Turn each reel by hand until a picture is between the bars, and put the lever upright. Then run the first program and pull the lever.",
  controls: [{ port: "A", label: "Left reel, motor A", min: 0, max: 360, from: "Left reel" }, { port: "C", label: "Middle reel, motor C", min: 0, max: 360, from: "Middle reel" }, { port: "E", label: "Right reel, motor E", min: 0, max: 360, from: "Right reel" }, { port: "B", label: "Lever, motor B", min: -70, max: 0, from: "Lever" }],
  demos: [
    { caption: "The three reels turn once and a bit more, and each stops at a different picture. A step from one picture to the next is 60°.", code: "motor.run_for_degrees(port.A, 420, 500)\nmotor.run_for_degrees(port.C, 540, 500)\nawait motor.run_for_degrees(port.E, 720, 500)", from: "Window" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "Decides by chance where the reels stop. Its lights count.", tags: ["hub"] },
    { name: "Frames", group: "Body", job: "Four frames hold the motors between them, high enough for the cables to come out below.", tags: ["frontL", "frontR", "backL", "backR", "bar"] },
    { name: "Left reel", group: "Reels", port: "A", job: "Three cherries, two lemons and a blueberry, in six fields.", tags: ["reel1"] },
    { name: "Middle reel", group: "Reels", port: "C", job: "Has the same strip of paper.", tags: ["reel2"] },
    { name: "Right reel", group: "Reels", port: "E", job: "Has the same strip of paper.", tags: ["reel3"] },
    { name: "Window", group: "Body", job: "The three pictures between the two bars count.", steps: ["Window"], tags: ["postL", "postR"] },
    { name: "Lever", group: "Lever", port: "B", job: "You pull it, and its motor feels that. Then the motor pushes it back up.", tags: ["lever", "grip"] },
  ],
  readouts: w => [
    { label: "Between the bars", value: ["A", "C", "E"].map(p => w.reels?.picture(w.hub.angles()[p] ?? 0) ?? "…").join(", ") },
    { label: "Plays", value: String(plays(w).length) }, { label: "Three the same", value: String(plays(w).filter(same).length) }, { label: "Lever pulled", value: `${w.pulls} times` },
  ],
  programs: [
    {
      title: "Pull the lever", goal: "The lever is pulled three times or more. Each time the reels turn at least once round and stop at a picture, and the motor pushes the lever back up.",
      desc: "Each reel turns one, two or three times round, and then by chance 1 to 6 pictures further. So any of the six fields can end up in front, and each is as likely as the others. In the simulation somebody pulls the lever for you. You can also do it yourself: press Run, and then the button under the picture.",
      ideas: ["random", "for", "while"],
      uses: [{ sig: "random.randint(1, 6)", desc: "a whole number from 1 to 6, like a dice" }, { sig: "motor.absolute_position(LEVER) > -45", desc: "true while the lever is up. Towards you is minus" }, { sig: "for move in moves: await move", desc: "wait until all three reels have stopped" }],
      code: `from hub import port
import motor, random, runloop

LEVER = port.B
${REEL}${SPIN("6 * (k + 1)", "", 900)}${PULLED}
async def main():
    for play in range(3):
        await pulled()
        await spin()
        print(picture(REELS[0]), picture(REELS[1]), picture(REELS[2]))
        ${BACK}

runloop.run(main())
`,
      check: w => pulled(w, 3) ?? (plays(w).some(p => p.turned.some(t => t < 360)) ? "A reel turned less than once round." : up(w)),
    },
    {
      title: "Until three are the same", goal: "The reels turn until all three show the same picture. Then the lights show how many plays that took.",
      desc: "How long does it take? Sometimes one play, sometimes twenty. Run the program a few times and write the numbers down. On average it takes six plays, and the next program shows why. Before the first play all three reels show cherries, but nobody has played yet, so that doesn't count.",
      ideas: ["while True", "break", "list"],
      uses: [{ sig: "[picture(reel) for reel in REELS]", desc: "a list with the three pictures" }, { sig: "a == b == c", desc: "true when all three are equal" }, { sig: "break", desc: "leave the loop" }, { sig: "light_matrix.set_orientation(orientation.LEFT)", desc: "which side of the hub is the top of the picture" }],
      code: `${PRE}${REEL}${SPIN("", "", 900)}${SAME}
async def main():
    plays = 0
    while True:
        await spin()
        plays += 1
        if same():
            break
    light_matrix.write(str(plays))
    await sound.beep(880, 500)

runloop.run(main())
`,
      check: w => {
        const all = plays(w), k = all.findIndex(same), shown = w.hub.matrix;
        if (!all.length) return "All three reels have to turn.";
        const bad = between(w); if (bad) return bad;
        if (k < 0) return `No play of ${all.length} ended with three the same.`;
        if (k < all.length - 1) return `Play ${k + 1} was three the same, but the reels turned on.`;
        return shown !== String(all.length) ? `The lights show ${shown || "nothing"}, but it took ${times(all.length)}.` : undefined;
      },
    },
    {
      title: "A hundred plays", goal: "The reels turn 100 times. At the end the lights show how often all three pictures were the same.",
      desc: "First the hub works it out. It goes through every way in which three reels can stop: 6 × 6 × 6 = 216. In 36 of them all three are the same: 27 times cherries, 8 times lemons and once blueberries. That is one in six, or about 17 in 100. Then it plays 100 times and counts. In 19 runs out of 20 it counts between 10 and 24. That takes less than a minute, and the speed buttons make it shorter.",
      ideas: ["loops in loops", "chance", "counting"],
      uses: [{ sig: "for a in FRUIT:", desc: "once for each field of the strip. Three such loops, one inside the other, go through every way to stop" }, { sig: "acceleration=10000", desc: "get up to speed in a tenth of a second. deceleration does the same for slowing down" }],
      code: `${PRE}${REEL}${SPIN("", ",\n                                          acceleration=10000, deceleration=10000", 1000)}${SAME}
def work_out():            # every way to stop, one by one
    ways = 0
    wins = 0
    for a in FRUIT:
        for b in FRUIT:
            for c in FRUIT:
                ways += 1
                if a == b == c:
                    wins += 1
    print(wins, "of", ways, "ways, so", round(100 * wins / ways), "in 100")

async def main():
    work_out()
    wins = 0
    light_matrix.write("0")
    for play in range(100):
        await spin()
        if same():
            wins += 1
            light_matrix.write(str(wins))
    print("Counted:", wins, "in 100")

runloop.run(main())
`,
      check: w => {
        const all = plays(w), n = all.filter(same).length, shown = w.hub.matrix;
        const bad = between(w); if (bad) return bad;
        if (all.length !== 100) return `That was ${times(all.length)}, not 100.`;
        return shown !== String(n) ? `The lights show ${shown || "nothing"}, but three were the same ${n} times in ${times(all.length)}.` : undefined;
      },
    },
    {
      title: "Ten coins", type: "Challenge", goal: "Start with 10 coins and pull the lever 10 times. Each play costs 1 coin. Three cherries pay 4 coins, three lemons 9 and three blueberries 20. After each play the lights show how many coins are left.",
      desc: "Is that a good game? Play each of the 216 ways once: that costs 216 coins. The cherries pay 27 × 4 = 108 coins, the lemons 8 × 9 = 72 and the blueberries 20, together 200. The machine keeps 16. You can be lucky for a while, but whoever plays on and on loses. How much would three blueberries have to pay to make the game fair?",
      ideas: ["dictionary", "chance", "+= and -="],
      uses: [{ sig: "PAYS[picture(REELS[0])]", desc: "look up in the dictionary how much this picture pays" }, { sig: "coins -= 1", desc: "take one coin away" }],
      code: `${PRE}
LEVER = port.B
PAYS = {"cherry": 4, "lemon": 9, "blueberry": 20}
${REEL}${SPIN("6", "", 900)}${SAME}${PULLED}
async def main():
    coins = 10
    light_matrix.write(str(coins))
    for play in range(10):
        await pulled()
        await spin()
        coins -= 1
        if same():
            coins += PAYS[picture(REELS[0])]
            await sound.beep(880, 200)
        light_matrix.write(str(coins))
        ${BACK}

runloop.run(main())
`,
      check: w => {
        const bad = pulled(w, 10); if (bad) return bad;
        if (plays(w).length > 10) return `That was ${times(plays(w).length)}, not 10.`;
        let coins = 10;
        for (const [k, p] of plays(w).entries()) {
          coins += (same(p) ? PAYS[p.shown[0]!] : 0) - 1;
          // a program may take the coin for the next play as soon as the lever is pulled, so any number after the play will do, and at the end it is the last
          const last = k === plays(w).length - 1, showed = (last ? w.hub.matrix : p.said.at(-1)) || "nothing", right = last ? showed === String(coins) : p.said.includes(String(coins));
          if (!right) return `After play ${k + 1} (${p.shown.join(", ")}) there are ${coins} coins left. The lights showed ${showed}.`;
        }
        return undefined;
      },
    },
  ],
});
export default fruits;
