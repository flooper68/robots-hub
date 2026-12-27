import { at, meet, type Model } from "../library/build";
import { deg, pointOf, r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A windscreen with two wipers. The motor lies on the hub's roof at the right end, so the hub's button stays free, and
 * its axle comes out through the windscreen's frame. In front of the frame, layer by layer:
 *   5 the wipers and the first half of the crank, 6 the crank's arm and the rod, 7 the link.
 *
 * Crank 2, link 6, the wipers' pins 4 above their pivots. The crank goes all the way round, the wipers swing by 60°,
 * from just past upright to 52° over. The frame has holes through its face in every second place only. With the motor at its zero the crank points left, where the wipers lie low.
 */
const M = { x: 6, y: 6.5 }, LOW = 0.5, PIVOTS = [2, -2], ARM = 4, LINK = 6, LONG = 9;
const PIN: [number, number] = [M.x - 2, M.y];
const J = meet(PIN, LINK, [PIVOTS[0], LOW], ARM, -1); // where the link takes hold of the first wiper
const LEAN = Math.atan2(J[1] - LOW, J[0] - PIVOTS[0]);

/** How far a wiper leans from upright, to the left. */
const lean = (w: World, m: Model, tag: string) => { const a = pointOf(w, m, tag, [0, 0, 0]), b = pointOf(w, m, tag, [LONG - 1, 0, 0]); return deg(Math.atan2(a[0] - b[0], b[1] - a[1])); };
const turns = (w: World) => (w.hub.angles().A ?? 0) / 360;
const parked = (w: World) => { const t = turns(w); return Math.abs(t - Math.round(t)) > 0.012 ? `The crank stopped ${r0((t - Math.floor(t)) * 360)}° past its zero, so the wipers are not in their resting place.` : undefined; };
const wiped = (w: World, n: number) => (Math.round(turns(w)) !== n ? `The crank went round ${turns(w).toFixed(1)} times, not ${n}.` : undefined);

const PRE = "from hub import port\nimport motor, runloop\n\n";

export const wipers = robot({
  id: "wipers", name: "Car wipers", time: "about 20 min", level: "Beginner",
  blurb: "The motor turns one way all the time, and two wipers swing there and back over a wet windscreen.",
  build: b => {
    b.step("Windscreen", "An open frame is the windscreen. The hub behind it keeps it upright.",
      ["Lay the hub flat, light matrix up. Turn it so that ports B, D and F face you.", "Each long side of the hub has a column of three holes near each end. Push a black pin into the bottom hole of the two columns that face you.", "Stand the frame 11×15 on the table on its long side. Along the bottom it has eight holes that go through from front to back. Press the third and the seventh, counted from the left, onto the two pins."],
      { check: "The frame stands straight. It sticks out further on the left than on the right." });
    b.add("hub", [0, 2, 0], {}, "hub");
    for (const x of [-4, 4]) b.pin([x, LOW, 3.5]);
    b.add("frame", [-1, LOW + 5, 4], { args: { l: 15, w: 11 } }, "screen");

    b.step("Motor", "The motor lies on the hub's roof, behind the right side of the frame.",
      ["Push a black pin into each of the two holes in the right-hand corners of the hub's top.", "Press an azure Beam 7 onto them, across the hub.", "Push 2 black pins into the top of that beam: in the middle hole, and in the second hole on from there towards the frame.", "Hold a medium motor with its rotor facing you and its long end to the left. Press the two holes in its lower side, one hole left of the rotor's middle, onto the pins."],
      { check: "You can see the middle of the rotor through the right side of the frame, in the fourth of the holes that go through, counted from the bottom. The hub's button is still free." });
    for (const z of [-3, 3]) b.pin([5, 4, z], "y");
    b.beam(7, [5, 4.5, -3], orient([0, 0, 1], [1, 0, 0]), PLASTIC.azure, "roof");
    for (const z of [0, 2]) b.pin([5, 5, z], "y");
    b.add("motorM", [M.x, M.y, 2.5], { args: { port: "A" } }, "motor");

    b.step("Crank", "The part that goes round. Its free end is 2 holes away from the axle.",
      ["Turn the rotor until the mark on it is in line with the one on the motor. That is the motor's zero.", "Push an Axle 7 through the frame and into the motor. Stop when a piece as long as 2 holes sticks out at the front.", "Slide an azure Beam 2 onto it by its cross hole, up to the frame, pointing left.", "Push a black pin into its other hole. Press a yellow Beam 3 on: its end hole onto the axle, its middle hole onto the pin."],
      { mechanism: "fourbar", check: "The crank points left, and the last hole of the yellow beam is free. The end of the axle is level with the front of the yellow beam.", tip: "<b>A crank</b> is an arm on an axle. Its end goes round in a circle, 2 holes away from the middle." });
    b.axle(7, [M.x, M.y, 3]).crank(M.x, 2, Math.PI, 5, "crank", M.y, PLASTIC.yellow);

    b.step("Wipers", "Two long beams, each on one pin, so that they can swing.",
      ["Push a smooth pin into the fourth and the sixth hole that go through the frame's bottom row, counted from the left.", "Press the end hole of a black Beam 9 onto each."],
      { check: "Both wipers flop over to one side by themselves. Lean them to the left.", tip: "<b>One pin</b> is a hinge. That is what a wiper needs at its lower end." });
    PIVOTS.forEach((x, k) => b.pin([x, LOW, 4.5]).bar(LONG, [x, LOW], at([x, LOW], LONG - 1, LEAN), 5, PLASTIC.black, k ? "left" : "right"));

    b.step("Rod and link", "The rod ties the wipers together, and the link ties them to the crank.",
      ["Push a smooth pin into the fifth hole of the left wiper and a smooth long pin into the fifth hole of the right one, from the front.", "Press a magenta Beam 5 onto both, by its end holes.", "Push a smooth pin into the free end of the crank, from the front.", "Press an azure Beam 7 onto that pin and onto the end of the long pin, by its end holes."],
      { mechanism: "pcrank", check: "Turn the crank all the way round by hand. It never stops or turns back, but the wipers do, once at each side. Then turn it back until it points left.", tip: "<b>Four bars.</b> The crank, the link, the right wiper and the frame make a loop. The crank is the shortest from hole to hole, so it can go all the way round. The wiper can only swing." });
    const L: [number, number] = [J[0] + PIVOTS[1] - PIVOTS[0], J[1]];
    b.pin([...L, 5.5]).longPin([...J, 6]).bar(5, J, L, 6, PLASTIC.magenta, "rod").pin([...PIN, 6.5]).bar(7, PIN, J, 7, PLASTIC.azure, "link");

    b.add("glass", [-1, LOW + 5, 4.2], { args: { x: 13, y: 9 }, prop: true }, "glass");
  },
  camera: { pos: [-5, 14, 33], target: [-0.5, 4.8, 2] },
  done: "Every part is in. Turn the crank slowly by hand and watch where the wipers stand still for a moment. Stop when it points left again. Then plug in the motor and let it rain.",
  controls: [{ port: "A", label: "Crank, motor A", min: 0, max: 360, from: "Rod and link" }],
  demos: [{ caption: "One turn of the crank: the wipers go up and come back.", code: "await motor.run_for_degrees(port.A, 360, 150)", from: "Rod and link" }],
  rain: { tag: "glass", blades: ["left", "right"], perSecond: 14, first: 90 },
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery. It also keeps the windscreen upright.", tags: ["hub"] },
    { name: "Windscreen", group: "Body", job: "An open frame. The wipers and the motor's axle turn in its holes.", tags: ["screen"] },
    { name: "Motor", group: "Drive", port: "A", job: "Turns the crank, always the same way round." },
    { name: "Crank", group: "Drive", job: "Its end is 2 holes away from the axle. It goes round in a circle and pushes and pulls the link.", steps: ["Crank"] },
    { name: "Link", group: "Drive", job: "Carries the push and pull from the crank to the right wiper.", tags: ["link"] },
    { name: "Rod", group: "Wipers", job: "4 holes from pin to pin, the same as from wiper to wiper. So the wipers stay side by side.", tags: ["rod"] },
    { name: "Wipers", group: "Wipers", job: "They swing on a pin at the bottom. The link and the rod take hold 4 holes above it.", tags: ["left", "right"] },
  ],
  readouts: (w: World, m: Model) => [{ label: "Crank", value: `${turns(w).toFixed(1)} turns` }, { label: "Wipers lean", value: `${r0(lean(w, m, "right"))}°` }, { label: "Drops on the glass", value: String(w.rain?.drops.length ?? 0) }],
  programs: [
    {
      title: "One wipe", goal: "The crank turns once. The wipers go up and come back, and stop where they began.", desc: "The motor doesn't have to turn back. The crank turns its round movement into a swing: one turn is one wipe.",
      ideas: ["motor", "angle"],
      uses: [{ sig: "motor.run_for_degrees(port, degrees, velocity)", desc: "turn this far, at this many degrees a second" }],
      code: `${PRE}async def main():
    # one turn, one wipe
    await motor.run_for_degrees(port.A, 360, 180)

runloop.run(main())
`,
      check: w => wiped(w, 1) ?? parked(w),
    },
    {
      title: "Drizzle and downpour", goal: "Two wipes with a pause, two without, and four fast ones.", desc: "A car has one lever for all kinds of rain. Here it is one function with two numbers: how fast to wipe, and how long to wait afterwards.",
      ideas: ["function", "for", "waiting"],
      uses: [{ sig: "async def wipe(speed, pause):", desc: "your own command, with two numbers you choose each time" }, { sig: "runloop.sleep_ms(ms)", desc: "wait this many thousandths of a second" }],
      code: `${PRE}async def wipe(speed, pause):
    await motor.run_for_degrees(port.A, 360, speed)
    await runloop.sleep_ms(pause)

async def main():
    for drizzle in range(2):
        await wipe(200, 1500)
    for rain in range(2):
        await wipe(200, 0)
    for downpour in range(4):
        await wipe(500, 0)

runloop.run(main())
`,
      check: w => wiped(w, 8) ?? parked(w),
    },
    {
      title: "Switched off halfway", type: "Challenge", goal: "The wipers are switched off somewhere on their way, and still go to their resting place.", desc: "Nobody waits for the right moment to switch off the wipers. A car lets them finish the wipe. The motor knows its own angle, so it can go on to 0, the way it was turning.",
      ideas: ["angle", "random"],
      uses: [{ sig: "motor.run_to_absolute_position(port.A, 0, 180, direction=motor.CLOCKWISE)", desc: "go on to 0, always clockwise. Without the direction it takes the shorter way, and that can be back" }, { sig: "random.randint(3000, 6000)", desc: "a whole number between these two, a different one each time" }],
      code: `from hub import port
import motor, random, runloop

async def main():
    motor.run(port.A, 180)
    await runloop.sleep_ms(random.randint(3000, 6000))
    print("switched off")
    await motor.run_to_absolute_position(
        port.A, 0, 180, direction=motor.CLOCKWISE)

runloop.run(main())
`,
      check: w => (turns(w) < 1 ? "The wipers haven't wiped once." : parked(w)),
    },
    {
      title: "Your own rain", type: "Sandbox", goal: "No goal. Try how slowly you can wipe and still see through the glass, or change the pause after every wipe.", desc: "The rain keeps falling as long as your program runs.",
      ideas: ["anything"], uses: [{ sig: "runloop.sleep_ms(ms)", desc: "wait this many thousandths of a second" }],
      code: `${PRE}async def main():
    for wipe in range(6):
        await motor.run_for_degrees(port.A, 360, 300)
        await runloop.sleep_ms(800)

runloop.run(main())
`,
    },
    {
      title: "Controller wipers", type: "Sandbox", goal: "Control the wipers live with a PS5 DualSense controller, in the simulator or on a real hub.",
      desc: "Squeeze R2 (or push the left stick) for proportional speed, press ✕ for one wipe, □ for slow, △ for fast, and ○ to stop and park cleanly at zero.",
      ideas: ["controller", "tunnel", "state"],
      uses: [
        { sig: "hub.config[\"module_tunnel\"].callback(fn)", desc: "receives live 10-byte PS5 controller packets" },
        { sig: "struct.unpack(\"<BBbbbbBBH\", data[:10])", desc: "reads sticks (−100..100), triggers (0..100) and button bits" },
      ],
      code: `from hub import port, light_matrix
import hub, motor, runloop, struct, time

tunnel = hub.config["module_tunnel"]
state = [0, 0, 0, 0, 0, 0, 0]   # lx, ly, rx, ry, l2, r2, btns
last_rx = time.ticks_ms()

def on_tunnel(data):
    global last_rx
    if len(data) >= 10 and data[0] == 0x47 and data[1] == 1:
        _, _, lx, ly, rx, ry, l2, r2, btns = struct.unpack("<BBbbbbBBH", data[:10])
        state[0], state[1], state[2], state[3] = lx, ly, rx, ry
        state[4], state[5], state[6] = l2, r2, btns
        last_rx = time.ticks_ms()

tunnel.callback(on_tunnel)

async def park():
    await motor.run_to_absolute_position(port.A, 0, 220, direction=motor.CLOCKWISE)
    motor.stop(port.A)
    light_matrix.write("0")

async def main():
    print("PS5 Wipers ready: R2/L-stick=speed, X=1 wipe, Square=slow, Triangle=fast, Circle=park")
    light_matrix.write("0")
    mode = 0          # 0=off, 1=slow, 2=fast
    prev_btns = 0
    moving = False

    while True:
        # Stop safely if controller signal drops for > 600 ms
        if time.ticks_diff(time.ticks_ms(), last_rx) > 600:
            if moving:
                motor.stop(port.A)
                moving = False
            await runloop.sleep_ms(50)
            continue

        lx, ly, rx, ry, l2, r2, btns = state
        pressed = btns & ~prev_btns
        prev_btns = btns

        if pressed & (1 << 1):          # Circle: stop & park
            mode = 0
            moving = False
            await park()
            continue
        if pressed & (1 << 2):          # Square: toggle slow mode
            mode = 0 if mode == 1 else 1
            light_matrix.write(str(mode))
            if mode == 0 and moving:
                moving = False
                await park()
                continue
        if pressed & (1 << 3):          # Triangle: toggle fast mode
            mode = 0 if mode == 2 else 2
            light_matrix.write(str(mode))
            if mode == 0 and moving:
                moving = False
                await park()
                continue
        if pressed & (1 << 0):          # Cross: single wipe and park
            mode = 0
            moving = False
            light_matrix.write("1")
            await motor.run_for_degrees(port.A, 360, 260)
            await park()
            continue

        # Analog override: R2 trigger (0..100) or left stick up/down
        analog = r2 if r2 > 8 else (abs(ly) if abs(ly) > 10 else 0)
        if analog > 0:
            speed = int(120 + (analog / 100) * 530)
            motor.run(port.A, speed)
            moving = True
        elif mode == 1:
            motor.run(port.A, 200)
            moving = True
        elif mode == 2:
            motor.run(port.A, 480)
            moving = True
        elif moving:
            moving = False
            await park()

        await runloop.sleep_ms(30)

runloop.run(main())
`,
    },
  ],
});
export default wipers;
