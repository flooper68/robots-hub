import { at, meet, Q, turn, type XY } from "../library/build";
import { orient } from "../library/orient";
import { PLASTIC as C } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * A dog on four legs that pulls a sled. One large motor turns one axle with a crank at each end, half a turn apart. Each
 * crank moves the front and the back leg of its side, as on the four-legged walker: crank 1, crank axle to rocker pivot 6,
 * rocker 5, crank pin to knee 5, crank pin to foot 10. So a front foot always stands together with the back foot across from it.
 *
 * The two poles turn on pins at the dog's back end. Each goes 6 holes back and 8 down to its runner, so it is 10 long.
 *
 * The motor sits in the middle. One hole further to the right its weight made the dog turn right with a load on the sled.
 *
 * Layers, from the middle outwards: motor -1.5 … 1.5, its beams 2, uprights and poles 3, side beams and runners 4, cranks and back
 * rockers 5, back legs and front rockers 6, front legs 7.
 */
const PIVOT = 6, ARM = 5, FOOT = 10, Y = 8.47, G = Y - 8, SIDES = [1, -1];
/** How heavy one parcel is, how many there are, where the hut stands, and how far in front of it the dog's eyes are at the start (mm). */
const GRAMS = 200, PARCELS = 3, HUT = 100, NEAR = 200;
const pose = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements; return { x: e[12] * 8, z: e[14] * 8, up: e[5] }; };
/** Turns of the cranks since the start, forwards. */
const turns = (w: World) => -(w.hub.angles().A ?? 0) / 360;
/** How far the eyes are from the hut, in mm. */
const left = (w: World) => HUT * 8 - 100 - pose(w).x;
const fell = (w: World) => (pose(w).up < 0.9 ? "The dog has fallen over." : undefined);

const HEAD = `from hub import port, light_matrix
import motor, distance_sensor, runloop

`;

export const sleddog = robot({
  id: "sleddog", name: "Sled dog", time: "about 75 min", level: "Advanced", engine: "dynamic",
  blurb: "A dog walks on four legs and pulls a sled. One motor moves all the legs. Load parcels onto the sled and find out when its feet begin to slip.",
  build: b => {
    const long = (pos: V3, s: number, part = "smoothLongPin") => b.add(part, pos, s < 0 ? { rot: [0, Math.PI, 0] } : {});
    b.step("Hub and upper beams", "The hub is the body. A black beam along each side will carry everything else.",
      ["Lay the hub flat, its lights up. The end with the USB socket is the front.",
        "Push four black pins into each long side: into the lowest hole of both columns, and into the two single holes between them.",
        "Press a black Beam 15 onto the four pins of each side, with its 4th, 6th, 10th and 12th hole."],
      { check: "Both beams stick out equally far at the front and at the back." });
    b.add("hub", [0, Y + 4.5, 0], {}, "hub");
    for (const s of SIDES) { for (const x of [-4, -2, 2, 4]) b.pin([x, Y + 3, s * 3.5]); b.beam(15, [-7, Y + 3, s * 4], [0, 0, 0], C.black, s > 0 ? "topR" : "topL"); }

    b.step("Motor", "A large motor hangs under the hub, held by two upright beams.",
      ["Lay the large motor down with the turning part, the rotor, facing up and its cable to the left. Its face has two rows of three holes. Push a black pin into the two holes at the left end of each row, next to the cable.",
        "Press two magenta Beams 5 across onto these pins, with their end holes. Push a black pin into the 2nd and the 4th hole of each.",
        "Press an azure Beam 7 onto the beam nearest the cable, with its 2nd and its 4th hole. Its longer end points away from you. Press a third magenta Beam 5 onto the other one, also with its 2nd and its 4th hole.",
        "Push a black pin into the 6th hole of the azure beam and one into the middle hole of the magenta beam on top. Both stick out upwards, away from the motor.",
        "Turn the hub so that its front points to the right. Hold the motor under it, the rotor facing you and the longer end of the azure beam up, behind the hub. Press the pin at the top into the 2nd hole from the back of the black beam that is nearer to you, from its inner side. One pin isn't enough yet, so hold the motor up against the hub until the next step is done."],
      { check: "The motor touches the hub from below, and its rotor is under the middle of the hub.", tip: "The motor is the heaviest part after the hub. It hangs <b>in the middle</b>, so both sides of the dog press on the floor equally hard. One hole further to the right, and the dog would turn to the right with a load on the sled." });
    b.beam(7, [-6, Y - 2, 3], [0, 0, Q], C.azure, "postR").pin([-6, Y + 3, 3.5]);
    b.add("motorL", [0, Y, 1.5], { args: { port: "A" } }, "motor");
    b.beam(5, [-4, Y - 2, 3], [0, 0, Q], C.magenta).pin([-4, Y, 3.5]);
    for (const x of [-4, -6]) { b.beam(5, [x, Y - 2, 2], [0, 0, Q], C.magenta); for (const y of [-2, 2]) b.pin([x, Y + y, 1.5]); for (const y of [-1, 1]) b.pin([x, Y + y, 2.5]); }

    const side = (s: number) => {
      b.add("lbeam", [7, Y, s * 3], { rot: [0, Math.PI, 0], args: { a: 3, b: 5 } }, s > 0 ? "cornerR" : "cornerL");
      long([7, Y + 3, s * 4], s, "longPin"); b.pin([5, Y, s * 3.5]);
      b.beam(15, [-7, Y, s * 4], [0, 0, 0], C.black, s > 0 ? "lowR" : "lowL");
      long([-6, Y, s * 4], s);
    };
    b.step("Right side", "A second black beam below the first one. An L-beam holds it at the front, and the motor's beams hold it at the back.",
      ["Hold an L-beam 3×5 on the inner side of the front end of the upper black beam. Its long leg points up and its short leg points to the back. Push the long end of a blue long pin through the hole at the front end of the black beam and into the 4th hole of the long leg, counted from the corner, up to the ring.",
        "Push a black pin into the end hole of the short leg, from the outside.",
        "Press a black Beam 15 onto this pin and onto the pin in the magenta beam, with its 13th and its 4th hole, counted from the back.",
        "Push the long end of a smooth long pin through its 2nd hole and into the azure beam behind it, up to the ring."],
      { check: "The two black beams are level, one above the other. You see the cross hole of the rotor through the middle hole of the lower one.", tip: "<b>Two pins hold a corner.</b> On one pin a beam can turn. The lower black beam has a pin in the magenta beam and one in the azure beam, and both are fixed to the motor. So it can't lean over." });
    side(1);
    b.step("Left side", "The same for the left side, but without a motor.",
      ["Push a black pin into the 2nd hole from the top of an azure Beam 7. Stand the beam behind the hub, the pin at the top and pointing outwards, and press it into the 2nd hole from the back of the upper black beam, from the inner side.",
        "Put an L-beam at the front, as on the right side: a blue long pin through the hole at the front end of the black beam into its 4th hole, and a black pin in the end hole of the short leg.",
        "Press a black Beam 15 onto the pin in the L-beam, with its 13th hole from the back.",
        "Push the long end of a smooth long pin through its 2nd hole and into the 3rd hole from below of the azure beam, up to the ring."],
      { check: "Seen from the front, the two sides look alike. The left side can still lean a little. The axle in the next step stops that." });
    b.beam(7, [-6, Y - 2, -3], [0, 0, Q], C.azure, "postL").pin([-6, Y + 3, -3.5]);
    side(-1);

    b.step("Axle and cranks", "One axle goes through the motor to both sides. A Beam 2 at each end is a crank.",
      ["Push an Axle 11 through the middle hole of a lower black beam, through the rotor and through the middle hole of the other lower beam, until one hole of it sticks out on each side.",
        "Turn the axle until the mark on the rotor is in line with the one on the motor. That is the motor's zero.",
        "Push a Beam 2 onto each end by its cross hole. Let the right one point straight up and the left one straight down."],
      { mechanism: "crank", check: "Turn one crank by hand. The other one turns with it and always points the opposite way." });
    b.axle(11, [0, Y, 0]);
    for (const s of SIDES) b.add("beam2", [0, Y, s * 5], { rot: turn(s * Q) }, s > 0 ? "crankR" : "crankL");

    /** Side s, end e (1 front, −1 back): the crank pin, the rocker's pivot, and the knee, where rocker and leg meet. */
    const pins = (s: number, e: number) => { const a: XY = [0, Y + s], o: XY = [PIVOT * e, Y]; return { a, o, k: meet(a, ARM, o, ARM, e > 0 ? -1 : 1) }; };
    const heading = (p: XY, q: XY) => Math.atan2(q[1] - p[1], q[0] - p[0]);
    b.step("Rockers", "Four azure beams swing from the lower black beams. They will guide the legs.",
      ["At the back, a smooth long pin sticks out on each side. Press an azure Beam 7 onto each with its 2nd hole.",
        "For the front, push the short end of a smooth long pin into the 2nd hole of another azure Beam 7, up to the ring. Slide a black Beam 1 onto the long end. Make two of these.",
        "Press the long end of each into the 2nd hole from the front of a lower black beam."],
      { mechanism: "fourbar", check: "All four swing by their own weight. The front ones stand one hole further out than the back ones." });
    for (const s of SIDES) for (const e of [-1, 1]) {
      const { o, k } = pins(s, e);
      if (e > 0) { b.beam(1, [...o, s * 5]); long([...o, s * 5], s); }
      b.bar(7, at(o, -1, heading(o, k)), k, s * (e > 0 ? 6 : 5), C.azure, (e > 0 ? "frontRocker" : "backRocker") + (s > 0 ? "R" : "L"));
    }
    const legs = (e: number) => {
      for (const s of SIDES) {
        const { a, k } = pins(s, e), z = e > 0 ? 7 : 6, dir = heading(a, k), end = at(a, FOOT - 1, dir), up: V3 = [-Math.cos(dir), -Math.sin(dir), 0], tag = (e > 0 ? "front" : "back") + (s > 0 ? "R" : "L");
        if (e < 0) long([...a, s * 6], s);
        b.bar(11, at(a, -1, dir), end, s * z, C.magenta, tag).add("smoothPin", [...k, s * (z - 0.5)]);
        b.add("cornerPins", [...end, s * (z - 1)], { rot: orient([up[1] * s, -up[0] * s, 0], up) });
        b.beam(5, [...at(a, FOOT, dir), s * (z - 4)], orient([0, 0, s], [up[1] * s, -up[0] * s, 0]), C.magenta, tag + "Foot");
      }
    };
    b.step("Back legs", "Two long legs, each with a wide foot that reaches in under the dog.",
      ["A grey corner with 4 pins has two pins on each of its two outer sides. Press two of them into the last hole of a magenta Beam 11 and the third hole from that end, with the bend of the corner at the last hole. Press the other two into the 2nd and the 4th hole of a magenta Beam 5. That is the foot: it lies across, just past the end of the leg. Build a second leg like it.",
        "Push a smooth pin into the lower end of each back rocker, from the outside.",
        "Hold a leg at each side, the foot pointing inwards, and press its 7th hole from the top onto this pin.",
        "Push the long end of a smooth long pin through the 2nd hole from the top of each leg and into the end of the crank, up to the ring."],
      { mechanism: "lambda", check: "Turn the axle by hand, so that the right crank goes from the top towards the back. Each foot goes back near the floor, and then up and forwards." });
    legs(-1);
    b.step("Front legs", "Two more legs, on the same cranks. Now the dog can stand.",
      ["Build two more legs just like the back ones. Push a smooth pin into the lower end of each front rocker, from the outside.",
        "Hold a leg at each side, the foot pointing inwards. Press its 2nd hole from the top onto the free end of the long pin in the crank, and its 7th hole onto the smooth pin.",
        "Set the dog down on its feet."],
      { check: "With the right crank up and the left one down, all four feet touch the table.", tip: "The front and the back leg of a side share a crank, but they are mirror images: while one pushes, the other one swings. The left side is <b>half a turn behind</b>. So a front foot always stands together with the back foot across from it." });
    legs(1);

    b.step("Head", "The distance sensor looks ahead with two eyes.",
      ["Push two black pins into each side of the distance sensor. Press a magenta Beam 5 upright onto each side, with its 2nd and its 4th hole from below. Its top hole is an ear.",
        "Push a black pin into the 1st and the 3rd hole from below of each magenta beam, from the outside. Push another one into the 13th hole from the back of each upper black beam, also from the outside.",
        "Hold the head in front of the hub. Lay the long leg of an L-beam 3×5 along the black beam on each side, its short leg at the front and pointing up. Press it onto the two pins of the head, onto the free end of the blue long pin and onto the black pin."],
      { check: "The dog looks straight ahead, and its head doesn't wobble." });
    for (const s of SIDES) {
      b.pin([5, Y + 3, s * 4.5]);
      b.add("lbeam", [9, Y + 3, s * 5], { rot: orient([0, 1, 0], [-1, 0, 0]), args: { a: 3, b: 5 } });
      for (const y of [3, 5]) b.pin([9, Y + y, s * 4.5]);
      b.beam(5, [9, Y + 3, s * 4], [0, 0, Q], C.magenta, s > 0 ? "earR" : "earL");
      for (const y of [4, 6]) b.pin([9, Y + y, s * 3.5]);
    }
    b.add("distance", [11.65, Y + 5, 0], { args: { port: "B" } }, "eyes");

    b.step("Tail", "It does nothing for the walking, but a dog needs one.",
      ["The back end of the hub has two columns of three holes. Push a black pin into the top hole of each.",
        "Press a magenta Beam 5 across onto them, with its end holes.",
        "Push a black pin into its 3rd and its 4th hole. Press the short leg of a yellow L-beam 2×4 onto them, its corner on the middle hole, so that the long leg points up."],
      { check: "The tail stands up behind the hub." });
    for (const z of [-2, 2]) b.pin([-5.5, Y + 5, z], "x");
    b.beam(5, [-6, Y + 5, -2], orient([0, 0, 1], [0, 1, 0]), C.magenta);
    for (const z of [0, 1]) b.pin([-6.5, Y + 5, z], "x");
    b.add("lbeam", [-7, Y + 5, 0], { rot: orient([0, 0, 1], [0, 1, 0]), args: { a: 2, b: 4 } }, "tail");

    b.step("Sled", "A black frame on two runners. Two long poles join it to the dog.",
      ["Push a smooth pin into the hole at the back end of each lower black beam, from the inner side. Press the end hole of a magenta Beam 11 onto each. These are the poles.",
        "Lay a black frame 5×7 flat between the poles, its long sides next to them. On each side, push the long end of a blue long pin through the middle hole of the pole and into the front hole in the side of the frame, up to the ring.",
        "Push a black pin into the back hole in each side of the frame, from the outside. Press the end hole of the long leg of a white L-beam 3×5 onto each. The long leg points down and the short leg backwards.",
        "Lay an azure Beam 13 on the outside of each pole as a runner. Join it with three black pins, counted from the front: its 5th hole to the lower end of the pole, its 6th hole to the corner of the L-beam and its 8th hole to the end of the short leg."],
      { check: "Lift the back of the dog a little. The poles turn on their two pins, and the back ends of the runners stay on the table.", tip: "The poles are <b>joined to the dog with a hinge</b>. The dog bobs up and down while it walks. The sled only tips a little and slides on. The runners reach far to the front, and the load lies at the back. Otherwise the sled would tip onto its nose, because the dog pulls high up and the floor holds it back down below." });
    b.add("frame", [-12, G + 4, 0], { rot: [-Q, 0, 0], args: { l: 7, w: 5 } }, "deck");
    for (const s of SIDES) {
      long([-10, G + 4, s * 3], s, "longPin"); b.pin([-14, G + 4, s * 2.5]);
      b.bar(11, [-7, Y], [-13, G], s * 3, C.magenta, s > 0 ? "poleR" : "poleL");
      b.add("lbeam", [-14, G, s * 3], { rot: [0, Math.PI, 0], args: { a: 3, b: 5, color: C.white } }, s > 0 ? "propR" : "propL");
      for (const x of [-13, -14, -16]) b.pin([x, G, s * 3.5]);
      b.beam(13, [-21, G, s * 4], [0, 0, 0], C.azure, s > 0 ? "runnerR" : "runnerL");
      b.add("smoothPin", [-7, Y, s * 3.5]);
    }
    for (let k = 0; k < PARCELS; k++) b.add("block", [-13.5, G + 5.7 + 2.4 * k, 0], { args: { x: 6, y: 2.4, z: 4.6, color: C.wood, shape: "parcel" }, prop: true }, `parcel${k}`);
    b.add("block", [HUT + 3, 10, 0], { args: { x: 6, y: 20, z: 40, color: C.wood }, prop: true }).add("block", [HUT + 3, 20.75, 0], { args: { x: 10, y: 1.5, z: 44, color: C.red }, prop: true });
  },
  still: ["postR", "postL", "cornerR", "cornerL", "propR", "propL", "poleR", "poleL"],
  freight: { on: "deck", parcels: Array.from({ length: PARCELS }, (_, k) => ({ tag: `parcel${k}`, grams: GRAMS })), ask: "Parcels on the sled", names: ["0", "1", "2", "3"] },
  camera: { pos: [23, 21, 44], target: [-4, 7, 0] },
  programCamera: { pos: [16, 46, 100], target: [34, 4, 0] },
  done: "Every part is in. Before each start, turn the right crank straight up and the left one straight down. Then all four feet touch the table. For the parcels, take small boxes or bags with coins or nuts and bolts in them, 200 g each, and tie them on with a rubber band.",
  controls: [{ port: "A", label: "Legs, motor A", min: -720, max: 720, from: "Axle and cranks" }],
  demos: [{ caption: "Three turns of the cranks: six steps forwards.", code: "await motor.run_for_degrees(port.A, -1080, 250)" }],
  components: [
    { name: "Hub", group: "Dog", job: "The computer and battery, and half of the dog's weight. The weight presses the feet onto the floor.", tags: ["hub"] },
    { name: "Motor", group: "Dog", port: "A", job: "Turns the axle with both cranks.", tags: ["motor"] },
    { name: "Distance sensor", group: "Dog", port: "B", job: "The eyes. They measure how far away the hut is.", tags: ["eyes"] },
    { name: "Cranks", group: "Legs", job: "1 hole long. Each moves the front and the back leg of its side.", tags: ["crankR", "crankL"] },
    { name: "Rockers", group: "Legs", job: "5 holes from pin to pin. Each guides the knee of its leg along an arc.", tags: ["frontRockerR", "frontRockerL", "backRockerR", "backRockerL"] },
    { name: "Legs", group: "Legs", job: "From the crank past the rocker to the foot. The wide feet keep the dog from tipping over.", tags: ["frontR", "frontL", "backR", "backL"] },
    { name: "Poles", group: "Sled", job: "Pull the sled. They turn on pins at the dog's back end.", tags: ["poleR", "poleL"] },
    { name: "Runners", group: "Sled", job: "Slide over the floor.", tags: ["runnerR", "runnerL"] },
  ],
  readouts: w => { const n = turns(w); return [{ label: "Walked", value: `${Math.round(pose(w).x / 10)} cm` }, { label: "For each turn", value: n > 0.9 ? `${Math.round(pose(w).x / n)} mm` : "–" }]; },
  programs: [
    {
      title: "Off we go", goal: "The dog pulls the sled 35 cm forwards or more.",
      desc: "One motor moves all four legs. One turn of the cranks makes two steps, and ten turns take the dog a bit more than 40 cm. Put parcels on the sled with the buttons and run it again. Each weighs 200 g. How far does it come with two, and with three?",
      ideas: ["motor", "crank"],
      uses: [{ sig: "await motor.run_for_degrees(port.A, -360 * TURNS, 250)", desc: "ten whole turns of the cranks, at 250 degrees a second. With these legs, minus is forwards" }],
      code: `from hub import port, light_matrix
import motor, runloop

# Start with the right crank up and the left crank down.
TURNS = 10

async def main():
    light_matrix.write("GO")
    await motor.run_for_degrees(port.A, -360 * TURNS, 250)

runloop.run(main())
`,
      check: w => fell(w) ?? (pose(w).x >= 350 ? undefined : turns(w) < 8.2 ? `The cranks have made ${Math.max(0, Math.round(turns(w)))} turns forwards. That isn't enough for 35 cm.` : `It came only ${Math.round(pose(w).x / 10)} cm. The feet slipped. ${w.loaded ? "Take a parcel off the sled." : "Run it again with the empty sled."}`),
    },
    {
      title: "How strong is it?", goal: "The hub measures how many millimetres the dog walks for each turn of the cranks. It may be 5 mm out.",
      desc: "The dog looks at the hut before and after four turns. The hub works out how far one turn takes it. Measure with no parcel, with one, two and three, and write the numbers down. One parcel hardly changes anything. With two the feet begin to slip, and with three they slip nearly all the time. The feet can only push as hard as they grip the floor, and that depends on how heavy the dog is. The sled needs a stronger pull with every parcel.",
      ideas: ["distance sensor", "measuring", "friction"],
      uses: [{ sig: "distance_sensor.distance(port.B)", desc: "how far away the hut is, in millimetres" }, { sig: "(before - after) / TURNS", desc: "how far it came, shared out over the turns" }],
      code: `${HEAD}TURNS = 4

async def main():
    before = distance_sensor.distance(port.B)
    await motor.run_for_degrees(port.A, -360 * TURNS, 250)
    after = distance_sensor.distance(port.B)
    step = round((before - after) / TURNS)
    print(step, "mm for each turn")
    light_matrix.write(str(step))

runloop.run(main())
`,
      check: w => {
        const n = turns(w), real = pose(w).x / n, shown = w.hub.matrix;
        return fell(w) ?? (n < 0.9 ? "The cranks haven't turned forwards." : shown === "" || isNaN(+shown) ? `The lights show ${shown || "nothing"}, not a number.` : Math.abs(+shown - real) <= 5 ? undefined : `It walked ${Math.round(real)} mm for each turn, but the hub shows ${shown}.`);
      },
    },
    {
      title: "To the hut", goal: "The dog stops when its eyes are 10 to 20 cm from the hut.",
      desc: "How many turns does it take to the hut? That depends on the load, so the dog doesn't count on it. After each turn it looks how far away the hut is, and walks on until it is near. The lights show how many turns it took. Try it with two parcels: it takes longer, but it gets there. With three parcels it hardly moves, and the program never ends. Press Stop. The next program notices this by itself.",
      ideas: ["while", "distance sensor", "feedback"],
      uses: [{ sig: "while not 0 < distance_sensor.distance(port.B) < NEAR:", desc: "goes on until the hut is nearer than 20 cm. The sensor says −1 when it sees nothing, and that doesn't count as near" }],
      code: `${HEAD}NEAR = ${NEAR}         # millimetres

async def main():
    turns = 0
    while not 0 < distance_sensor.distance(port.B) < NEAR:
        await motor.run_for_degrees(port.A, -360, 250)
        turns = turns + 1
        light_matrix.write(str(turns))

runloop.run(main())
`,
      check: w => fell(w) ?? (left(w) > 205 ? `The hut is still ${Math.round(left(w) / 10)} cm away.` : left(w) < 95 ? `It went too close: the hut is only ${Math.max(0, Math.round(left(w) / 10))} cm away.` : undefined),
    },
    {
      title: "Too heavy", type: "Challenge", goal: "The dog walks to the hut and shows OK. If its feet slip on the way, it stops and shows X.",
      desc: "A dog that can't pull its load shouldn't go on for ever. So this one checks itself: after every two turns it looks how far it has come. With two parcels it gets to the hut. Load three and run it again. Then set LEAST to 40: now it also gives up with two parcels.",
      ideas: ["if", "while", "distance sensor", "friction"],
      uses: [{ sig: "if came < 2 * LEAST:", desc: "it came less far than two good turns should take it, so its feet have slipped" }, { sig: "return", desc: "ends the program" }],
      code: `${HEAD}NEAR = ${NEAR}         # millimetres
LEAST = 30         # so many millimetres it should walk for each turn

async def main():
    far = distance_sensor.distance(port.B)
    while not 0 < far < NEAR:
        await motor.run_for_degrees(port.A, -720, 250)
        now = distance_sensor.distance(port.B)
        came = far - now
        print("came", came, "mm in two turns")
        if came < 2 * LEAST:
            light_matrix.write("X")
            return
        far = now
    light_matrix.write("OK")

runloop.run(main())
`,
      check: w => {
        const shown = w.hub.matrix, near = left(w) < 205, n = turns(w), step = pose(w).x / Math.max(n, 0.1);
        if (fell(w)) return fell(w);
        if (shown === "OK") return near ? undefined : `It shows OK, but the hut is still ${Math.round(left(w) / 10)} cm away.`;
        if (shown === "X") return n < 0.9 ? "The cranks haven't turned forwards." : step < 42 ? undefined : `It shows X, but its feet grip: it walked ${Math.round(step)} mm for each turn.`;
        return `The lights show ${shown || "nothing"}. They should show OK at the hut, or X when the feet slip.`;
      },
    },
  ],
});
export default sleddog;
