import type { Model } from "../library/build";
import { deg, pointAt, r0 } from "../library/mech/kit";
import { orient } from "../library/orient";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";

/**
 * A needle on a motor, in front of a quarter circle. The scale is the curved rack: its holes are 10 holes from the
 * needle's axis and stand every 15°, so seven marks 5 °C apart make 3° of turn for each degree of temperature.
 *
 * The rack hangs on a Beam 15 behind the hub. Its hole at 53.13° is 6 holes to the left of the axis and 8 above it,
 * which puts it on the grid (6-8-10), at the beam's top hole. The Beam 5 ties the rack's lower end to the same beam:
 * three pinned joints, a triangle.
 */
const Q = Math.PI / 2, C = PLASTIC;
const X = 2, Y = 6.5, R = 10; // the needle's axis, and the scale's radius
const POST = -4, BACK = -5, RACK = -3, MARK = -2, NEEDLE = -1; // the post's x and layer, then the other layers along z
/** A place on the scale: this many degrees from its lower end, and `r` holes from the axis. */
const on = (a: number, r = R): [number, number] => [X - r * Math.cos((a * Math.PI) / 180), Y + r * Math.sin((a * Math.PI) / 180)];
/** Turns a part so that its own y points away from the axis there. */
const outwards = (a: number) => { const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return orient([s, c, 0], [-c, s, 0]); };
/** The same for a part that lies along its own x. */
const along = (a: number, way = 1) => { const t = (a * Math.PI) / 180, c = Math.cos(t) * way, s = Math.sin(t) * way; return orient([-c, s, 0], [-s, -c, 0]); };

/** Where the needle points, in degrees from the lowest mark, taken from the needle itself. */
const points = (w: World, m: Model) => { const a = pointAt(w, m, "needle", [0, 0, 0]), b = pointAt(w, m, "needle", [10, 0, 0]); return deg(Math.atan2(b.y - a.y, a.x - b.x)); };
const shows = (angle: number, what: string) => (w: World, m: Model) => (Math.abs(points(w, m) - angle) > 1.5 ? `The needle points ${Math.round(points(w, m))}° up the scale. ${what} is at ${angle}°.` : undefined);

const PRE = "from hub import port, light_matrix\nimport motor, orientation, runloop\n\nlight_matrix.set_orientation(orientation.LEFT)      # upright for you, not for the hub\n\n";

export const weatherdial = robot({
  id: "weatherdial", name: "Weather dial", time: "about 20 min", level: "Beginner",
  blurb: "A needle turns to the day's temperature on a scale of coloured marks, from 0 to 30 °C.",
  build: b => {
    b.step("Frame on the hub", "The hub is the foot. A frame on top of it will carry the motor.",
      ["Lay the hub flat, light matrix up. Turn it so that ports B, D and F face you.", "Push a black pin into each of the four holes in the corners of its top.", "Press the magenta frame 7×11 onto the four pins."],
      { check: "The frame lies flat on the hub, and you can see the light matrix through it." });
    b.add("hub", [0, 2, 0], {}, "hub");
    for (const x of [-5, 5]) for (const z of [-3, 3]) b.pin([x, 4, z], "y");
    b.add("frame", [0, 4.5, 0], { rot: [-Q, 0, 0], args: { l: 11, w: 7 } }, "deck");

    b.step("Motor", "The motor lies along the back of the frame, its rotor facing you.",
      ["Along the back edge of the frame there are six holes in its top. Push a black pin into the fourth and the fifth from the left.", "Hold the medium motor with its rotor facing you and its long end to the right.", "Press it down onto the two pins, with the holes on either side of the rotor, the ones nearest the front."],
      { check: "The rotor faces you, a little to the right of the hub's middle, and turns freely." });
    for (const x of [X - 1, X + 1]) b.pin([x, 5, -3], "y");
    b.add("motorM", [X, Y, -2.5], { rot: [0, 0, Math.PI], args: { port: "A" } }, "motor");

    b.step("Post", "A tall beam behind the hub will hold the scale.",
      ["In the back of the hub, find the column of three holes at the left-hand end. Push a black pin into the lowest hole and one into the highest.", "Press a black Beam 15 onto them with its first and third holes from the bottom, so that it stands up."],
      { check: "The foot of the post is level with the bottom of the hub, so the hub still lies flat.", tip: "<b>Two pins</b> lock the post. On one pin it would swing like a pendulum." });
    for (const y of [0.5, 2.5]) b.pin([POST, y, -3.5]);
    b.beam(15, [POST, 0.5, -4], [0, 0, Q], C.black, "post");

    b.step("Curved scale", "A quarter circle, with the needle's axis at its centre.",
      ["Hold the curved rack like a quarter of a clock face, from nine o'clock to twelve, its teeth on the inside. Count its 11 holes from the lower end and push a black pin into the seventh, from behind.", "Press that pin into the top hole of the post, from the front. The rack still swings: that is right for now.", "Pin a magenta Beam 5 to the back of the post, in its seventh hole from the bottom, so that it points to the left.", "Turn the rack until its lowest hole is in front of the last hole of the Beam 5. Push an Axle 4 through the rack from the front, put a bush on it behind the rack, and push it on into the Beam 5. 1 hole of it stays sticking out at the front."],
      { mechanism: "joint", check: "Try to turn the scale: it doesn't move.", tip: "<b>A triangle can't fold.</b> The post, the Beam 5 and the scale are joined at three corners with one pin or axle each. Every joint alone is a hinge, but together they are stiff." });
    b.pin([POST, Y + 8, -3.5]);
    b.add("qrack", [X, Y, RACK], { args: { color: C.black } }, "scale");
    b.beam(5, [on(0)[0], Y, BACK], [0, 0, 0], C.magenta, "tie").pin([POST, Y, -4.5]);
    b.axle(4, [on(0)[0], Y, -3.5]).bush([on(0)[0], Y, -4]);

    b.step("Marks for 0, 15 and 30", "The two ends of the scale and its middle.",
      ["All marks go on the front of the rack and point outwards, away from the middle of the circle.", "0 °C: press an azure Beam 2 by its cross hole onto the axle at the lower end.", "15 °C: push a blue axle pin into the sixth hole, the cross hole in the middle, and a yellow Beam 3 onto the pin by its end hole.", "30 °C: push a blue axle pin into the cross hole at the upper end, and a red cross block onto the pin by its last round hole."],
      { check: "One mark points left, one to the upper left and one straight up.", tip: "<b>Half axle, half pin.</b> The cross end of a blue axle pin goes into the cross hole, and its round end holds the mark." });
    const mark = (a: number) => { const [x, y] = on(a); if (a % 45) b.pin([x, y, -2.5]); else b.add("axlePin", [x, y, -2.5], { rot: orient([-Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180), 0], [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180), 0]) }); return b; };
    b.add("beam2", [...on(0), MARK], { rot: along(0) }, "mark0");
    const mild = (a: number) => mark(a).beam(3, [...on(a), MARK], along(a), C.yellow, `mark${a / 3}`);
    const warm = (a: number) => mark(a).add("crossBlockP", [...on(a, R + 1), MARK], { rot: outwards(a) }, `mark${a / 3}`);

    mild(45); warm(90);
    b.step("Marks in between", "Four more marks, one for every 5 degrees.",
      ["Push a black pin into holes 3, 4, 8 and 9 of the rack, counted from the lower end, from the front.", "5 °C: an azure Beam 2 onto the first of them, by its round hole.", "10 °C and 20 °C: a yellow Beam 3 onto each of the next two, by its end hole.", "25 °C: a red cross block onto the last, by its last round hole.", "Turn them all so that they point outwards."],
      { check: "Seven marks: 2 azure for cold, 3 yellow for mild, 2 red for warm. The steps between them are all the same.", tip: "<b>A scale turns a number into a place.</b> There are 15° between two marks and 5 °C, so each degree of temperature is worth 3° of turn." });
    mark(15).add("beam2", [...on(15, R + 1), MARK], { rot: along(15, -1) }, "mark5");
    mild(30); mild(60); warm(75);

    b.step("Needle", "The needle sits on the motor and starts at the lowest mark.",
      ["Turn the rotor until the small mark on it is in line with the one on the motor. That is the motor's zero.", "Two of the four round holes of the rotor are now level with its middle, one on the left and one on the right. Push a black pin into each.", "Press a magenta Beam 11 onto them with its first and third holes, its long side to the left."],
      { check: "The needle points straight at the lowest mark. Turn it up to the last one by hand: it passes in front of the scale and touches nothing.", tip: "<b>Two pins again.</b> They make the needle turn with the rotor. One pin alone would let it hang down." });
    for (const x of [X - 1, X + 1]) b.pin([x, Y, -1.5]);
    b.beam(11, [X + 1, Y, NEEDLE], [0, 0, Math.PI], C.magenta, "needle");
  },
  camera: { pos: [-6, 27, 38], target: [0, 8.5, -1] },
  done: "Every part is in. Turn the needle by hand from mark to mark and read the temperature: 0, 5, 10, 15, 20, 25, 30. Then look up today's temperature and let the motor show it.",
  controls: [{ port: "A", label: "Needle, motor A", min: 0, max: 90 }],
  demos: [{ caption: "The needle goes up to 20 °C, which is 60° of turn, and back.", code: "await motor.run_for_degrees(port.A, 60, 120)\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.A, -60, 120)" }],
  components: [
    { name: "Hub", group: "Body", job: "The computer and battery, and the foot everything stands on. Its lights show the number.", tags: ["hub"] },
    { name: "Frame", group: "Body", job: "Carries the motor and leaves the light matrix free.", tags: ["deck"] },
    { name: "Post", group: "Body", job: "Holds the scale. Two pins lock it to the hub.", tags: ["post"] },
    { name: "Motor", group: "Dial", port: "A", job: "Turns the needle to an angle and measures where it is." },
    { name: "Scale", group: "Dial", job: "A quarter circle with holes every 15°. The Beam 5 at the back keeps it from turning.", tags: ["scale", "tie"] },
    { name: "Marks", group: "Dial", job: "Every 5 °C, from 0 to 30: azure is cold, yellow is mild, red is warm.", steps: ["Marks for 0, 15 and 30", "Marks in between"] },
    { name: "Needle", group: "Dial", job: "Points at the temperature. It turns 3° for every degree.", tags: ["needle"] },
  ],
  still: ["mark5", "mark10", "mark15", "mark20", "mark25", "mark30", "scale", "tie"],
  readouts: (w, m) => [{ label: "Needle", value: `${r0(points(w, m))}°` }, { label: "Shows", value: `${r0(points(w, m) / 3)} °C` }],
  programs: [
    {
      title: "Today's temperature", goal: "The needle shows 18 °C.", desc: "Type in the temperature outside. The scale has 30 degrees of temperature on 90 degrees of turn, so each one is worth 3.",
      ideas: ["variable", "multiplying"],
      uses: [{ sig: "motor.run_to_absolute_position(port, position, velocity)", desc: "turn to an angle counted from the motor's zero, from 0 to 359" }, { sig: "light_matrix.set_orientation(orientation.LEFT)", desc: "which side of the hub is the top of the picture; if your letters lie on their side, try another one" }],
      code: `${PRE}TEMPERATURE = 18      # a whole number, from 0 to 30

async def main():
    light_matrix.write(str(TEMPERATURE))
    await motor.run_to_absolute_position(port.A, TEMPERATURE * 3, 120)
    print("The needle shows", TEMPERATURE, "degrees")

runloop.run(main())
`,
      check: shows(54, "18 °C"),
    },
    {
      title: "A week of weather", goal: "Show all seven days, then go back to the warmest one.", desc: "A list holds the temperature of every day. The needle goes from one to the next, and you can see at a glance when it got warmer.",
      ideas: ["list", "for", "max"],
      uses: [{ sig: "for day, temperature in zip(DAYS, WEEK)", desc: "goes through both lists side by side" }, { sig: "max(WEEK)", desc: "the largest number in the list" }],
      code: `${PRE}DAYS = "MTWTFSS"
WEEK = [9, 12, 16, 14, 21, 26, 19]      # degrees Celsius

async def show(temperature):
    await motor.run_to_absolute_position(port.A, temperature * 3, 120)

async def main():
    for day, temperature in zip(DAYS, WEEK):
        light_matrix.write(day)
        print(day, temperature)
        await show(temperature)
        await runloop.sleep_ms(700)

    print("The warmest day had", max(WEEK))
    await show(max(WEEK))

runloop.run(main())
`,
      check: shows(78, "26 °C"),
    },
    {
      title: "Wind on the same dial", goal: "Show four wind speeds. The last is too much for the scale, and the needle stops at the highest mark.", desc: "The dial can show any number, once you say what its two ends mean. Here they are 0 and 60 km/h. A value outside the scale stays at its end.",
      ideas: ["function", "proportion", "min and max"],
      uses: [{ sig: "(value - low) / (high - low)", desc: "how far along the scale: 0 at the start, 1 at the end" }, { sig: "max(0, min(1, part))", desc: "never less than 0, never more than 1" }],
      code: `${PRE}def angle(value, low, high):
    part = (value - low) / (high - low)
    part = max(0, min(1, part))      # stay on the scale
    return round(part * 90)

async def main():
    for wind in [10, 30, 45, 75]:    # km/h
        print(wind, "km/h is", angle(wind, 0, 60), "degrees of turn")
        light_matrix.write(str(wind))
        await motor.run_to_absolute_position(port.A, angle(wind, 0, 60), 120)
        await runloop.sleep_ms(900)

runloop.run(main())
`,
      check: shows(90, "The end of the scale"),
    },
    {
      title: "Your own dial", type: "Sandbox", goal: "No goal. Show the days until your birthday, the pages left in a book, or how hungry you are.", desc: "Choose what the two ends of the scale mean, and type in your number.",
      ideas: ["anything"], uses: [{ sig: "print(text)", desc: "write a number or a word below the program" }],
      code: `${PRE}LOW, HIGH = 0, 100      # what the ends of the scale mean
VALUE = 40

async def main():
    part = max(0, min(1, (VALUE - LOW) / (HIGH - LOW)))
    await motor.run_to_absolute_position(port.A, round(part * 90), 200)
    light_matrix.write(str(VALUE))

runloop.run(main())
`,
    },
  ],
});
export default weatherdial;
