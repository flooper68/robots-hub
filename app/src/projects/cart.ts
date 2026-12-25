import * as THREE from "three";
import { orient } from "../library/orient";
import { r0, r1 } from "../library/mech/kit";
import { PLASTIC } from "../parts/materials";
import type { World } from "../sim/World";
import { robot } from "./build";
import type { V3 } from "./types";

/**
 * A cart that is pulled by its front wheels and steered by its back ones. Front on the right, heights in layers:
 * 1.5 the small back wheels, 3.5 the drive motors, the front wheels and the top of the fork, 5.5 two frames in a row,
 * 6 and up the hub, 8 and up the tray. The steering motor lies inside the back frame, which is exactly as big inside
 * as the motor is outside.
 *
 * With the fork straight it drives ahead. With the fork across, the small wheels roll on a circle round the middle
 * between the front wheels, so the cart turns on the spot there when the front wheels turn opposite ways. The parcel
 * is right above the fork, so the cart backs up to a door.
 */
const BACK = -10, FRONT = 6, TRACK = 11, SIDES = [-1, 1];
const UPR = orient([1, 0, 0], [0, 0, -1]);
/** Turned so that its z axis points to the right (1) or to the left (−1). */
const out = (s: number): V3 => (s > 0 ? [0, 0, 0] : [Math.PI, 0, 0]);
const cm = (holes: number) => holes * 0.8, holes = (cm: number) => cm / 0.8;

/** The two doors: how far down the road, and on which side (1 right, −1 left). At a door the parcel is over the middle of its mat. */
const REVERSE = 10, MAT = REVERSE + cm(FRONT - BACK);
export const DOORS = { red: { name: "red", along: 30, side: 1 }, blue: { name: "blue", along: 50, side: -1 } };
type Door = typeof DOORS.red;

/** Where a point on the middle line of the cart is now, in cm from where the middle between the front wheels started: along the road and to the right of it. */
const place = (w: World, x: number) => { const p = new THREE.Vector3(x, 0, 0).applyMatrix4(w.bodyMatrix(w.mech.root)); return { along: cm(p.x - FRONT), right: cm(p.z) }; };
/** How far the cart has turned to the right, −180 to 180. */
const turned = (w: World) => { const e = w.bodyMatrix(w.mech.root).elements; return (Math.atan2(e[2], e[0]) * 180) / Math.PI; };
const fork = (w: World) => w.hub.angles().C ?? 0;

/** Is the parcel over the middle of a door's mat? Said in the order in which a trip goes wrong. */
export function delivered(w: World, door: Door) {
  const { along } = place(w, FRONT), parcel = place(w, BACK), now = turned(w);
  if (Math.abs(now) < 45) return `The cart stands ${Math.round(along)} cm down the road and hasn't turned. The ${door.name} door is at ${door.along} cm.`;
  if (Math.abs(along - door.along) > 2) return `The cart turned ${Math.round(along)} cm down the road, and the ${door.name} door is at ${door.along} cm.`;
  if (now * door.side > 0) return `The cart backed up to the other side of the road, away from the ${door.name} door.`;
  const off = Math.hypot(parcel.along - door.along, parcel.right - MAT * door.side);
  return off > 1.5 ? `The parcel is ${r1(off)} cm from the middle of the ${door.name} mat.` : undefined;
}

const START = `from hub import light_matrix, port, sound
import motor, motor_pair, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

`;
const DRIVE = `async def drive(cm):
    degrees = round(cm / 17.6 * 360)    # one turn of the wheels is 17.6 cm
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, degrees, 0, velocity=400)

`;
const STEER = `async def steer(angle):
    await motor.run_to_absolute_position(port.C, angle, 400)

`;
const TURN = `async def turn(angle):                  # above 0: to the right
    await steer(90)                     # the back wheels point across
    degrees = round(angle * 1.57)       # the wheels turn 1.57 times as far
    await motor_pair.move_for_degrees(motor_pair.PAIR_1, degrees, 100, velocity=250)
    await steer(0)                      # and straight again

`;
const RING = `async def ring():
    light_matrix.show_image(light_matrix.IMAGE_HAPPY)
    await sound.beep(660, 200)
    await sound.beep(520, 400)

`;

export const cart = robot({
  id: "cart", name: "Delivery cart", time: "about 45 min", level: "Intermediate",
  blurb: "The front wheels pull and the back wheels steer, so it can turn on the spot and back up to a door with a parcel. One of its programs has three mistakes for you to find.",
  build: b => {
    b.step("Steering motor", "The large motor fits exactly inside a frame.",
      ["Hold the large motor so that the turning part, the rotor, faces down.",
        "Put a magenta frame 7×11 round it from below. The edge of the frame is level with the underside of the motor, and only the rotor looks out.",
        "The outside of each long side of the frame has five holes. Push a long pin through the first and the last one, long end first, up to the ring. The pins go into the motor."],
      { check: "Four pins stick out by one hole each. The frame doesn't move on the motor.", tip: "<b>From below.</b> In the next steps many parts go on from below. Turn the model over for that, whenever you like." });
    b.add("motorL", [BACK, 5, 0], { rot: orient([-1, 0, 0], [0, 0, -1]), args: { port: "C" } }, "steering");
    b.add("frame", [BACK + 3, 5.5, 0], { rot: UPR, args: { l: 11, w: 7 } }, "backFrame");
    for (const s of SIDES) for (const x of [-1, 7]) b.add("longPin", [BACK + x, 5.5, 3 * s], { rot: out(-s) });

    b.step("Front frame", "Two frames in a row make the chassis.",
      ["Push 3 black pins into the short side of the frame where the motor's cable comes out.",
        "Press a second frame 7×11 onto them, in line with the first. This is the front of the cart.",
        "Push a black pin into each long side of the second frame, into the hole nearest to the first frame.",
        "Press an azure Beam 13 onto the three pins on each side. Its back end hole goes onto the pin next to the rotor."],
      { check: "Lift it at one end: both frames come up together and don't bend." });
    for (const z of [-2, 0, 2]) b.pin([BACK + 8.5, 5.5, z], "x");
    b.add("frame", [BACK + 14, 5.5, 0], { rot: UPR, args: { l: 11, w: 7 } }, "frontFrame");
    for (const s of SIDES) b.pin([BACK + 10, 5.5, 3.5 * s]).beam(13, [BACK - 1, 5.5, 4 * s], [0, 0, 0], PLASTIC.azure);

    b.step("Drive motors", "Two medium motors hang side by side under the front frame.",
      ["Look at the front frame from below. Each long side has six holes, both corners included. Count from the back frame, and push black pins into the first, the fourth and the fifth.",
        "Press a medium motor onto the three pins on each side, from below. The rotors face out, and the cables come out towards the large motor."],
      { check: "The two motors are mirror images, with a narrow gap between them." });
    for (const s of SIDES) {
      for (const x of [-7, -1, 1]) b.pin([FRONT + x, 5, 3 * s], "y");
      b.add("motorM", [FRONT, 3.5, 3.5 * s], { rot: out(s), args: { port: s < 0 ? "A" : "B" } }, s < 0 ? "motorA" : "motorB");
    }

    b.step("Fork", "Two legs under the large motor, which turn with its rotor.",
      ["Turn the large motor's rotor until the mark on it is in line with the one on the motor. This is its zero.",
        "Four round holes go round the middle of the rotor. Push a black pin into the two that lie to the sides of the cart.",
        "Press a magenta connector block 3×3 flat onto them, from below. The two sides with holes face the sides of the cart.",
        "Push 2 black pins into each of these two sides.",
        "Press a black T-beam onto each pair, with the two outer holes of its row of three. Its stem points down: these are the two legs."],
      { check: "Turn the fork once all the way round. It touches nothing." });
    for (const z of [-1, 1]) b.pin([BACK, 4, z], "y");
    b.add("block3", [BACK, 3.5, 0], { rot: UPR }, "fork");
    for (const s of SIDES) { for (const x of [-1, 1]) b.pin([BACK + x, 3.5, 1.5 * s]); b.add("tbeam", [BACK, 3.5, 2 * s], { rot: orient([0, -1, 0], [1, 0, 0]) }); }

    b.step("Back wheels", "Two small wheels that turn freely.",
      ["Push the round end of a smooth axle-pin into the lowest hole of each leg, from outside.", "Press a small wheel onto each."],
      { check: "Give each small wheel a push: it turns freely and doesn't rub on its leg.", tip: "<b>No motor turns them.</b> The large motor only decides which way they point." });
    for (const s of SIDES) b.add("smoothAxlePin", [BACK, 1.5, 2.5 * s], { rot: out(s) }).add("wheel", [BACK, 1.5, 3 * s], { args: { d: 24, w: 7 } }, s < 0 ? "smallL" : "smallR");

    b.step("Hub", "It sits right above the drive motors, so its weight will press the front wheels onto the road.",
      ["Turn the cart the right way up.",
        "Set the hub on the front frame, lights up and the Bluetooth button to the front. Its front end sticks out 2 holes past the frame.",
        "Push a black pin into the second and the fourth hole on each long side of this frame, counted from the back.",
        "Push 2 black pins into each long side of the hub: the two lowest holes of the corner column at the back. They are right above the pin in the second hole of the frame.",
        "Press an azure L-beam 3×5 onto the four pins on each side, long leg on the frame, short leg up."],
      { check: "Lift the cart by the hub: the frame comes along." });
    b.add("hub", [FRONT, 8, 0], {}, "hub");
    for (const s of SIDES) {
      for (const [x, y] of [[2, 5.5], [6, 5.5], [2, 6.5], [2, 7.5]]) b.pin([x, y, 3.5 * s]);
      b.add("lbeam", [2, 5.5, 4 * s], { rot: orient([0, 1, 0], [1, 0, 0]), args: { a: 3, b: 5, color: PLASTIC.azure } });
    }

    b.step("Front wheels", "These two pull the cart.",
      ["Push a grey Axle 5 into the cross hole in the middle of each medium motor's rotor, until one and a half holes of it stick out.",
        "Slide a yellow half bush onto each axle, up to the rotor, and then a 56 mm wheel."],
      { mechanism: "wheel", check: "The tyres don't touch the L-beams: there is a gap of about 1 mm. The end of each axle is level with the outside of the wheel's cross hole." });
    for (const s of SIDES) b.axle(5, [FRONT, 3.5, 3.5 * s]).add("halfBush", [FRONT, 3.5, 4.75 * s]).add("wheel", [FRONT, 3.5, TRACK / 2 * s], { args: { d: 56, w: 14 } }, s < 0 ? "wheelA" : "wheelB");

    b.step("Tray", "It stands on the steering motor, right above the fork.",
      ["Put a magenta block 3×3 flat into a black frame 5×7, at one end. The two sides with holes face the long sides of the frame.",
        "Push 2 long pins, long end first, through one long side of the frame into the block, up to the ring: through the two holes next to the block. They stick out by one hole.",
        "Near the back of the cart, the top of the large motor has a hole on the left and one on the right. Push a black pin into each. The hole in the middle stays empty.",
        "Press the tray onto them, with the second hole from the block's end on each long side. The block is at the back."],
      { check: "The tray is level and the block doesn't move in it." });
    b.add("frame", [BACK + 1, 8.5, 0], { rot: UPR, args: { l: 7, w: 5 } }, "tray").add("block3", [BACK, 8.5, 0], { rot: UPR });
    for (const x of [-1, 1]) b.add("longPin", [BACK + x, 8.5, 2], { rot: out(-1) });
    for (const s of SIDES) b.pin([BACK, 8, 2 * s], "y");

    b.step("Parcel", "Three blocks make a box.",
      ["Stack two magenta blocks 3×3. Push a long pin, long end first, down into each of two opposite holes, up to the ring. Press a third block onto the short ends.",
        "Push 2 black pins into the block in the tray, into the hole nearest to the hub and the one opposite.",
        "Turn the parcel so that its two empty outer holes are at the front and at the back, and press it onto them."],
      { check: "The parcel stands firm, and you can pull it off." });
    for (const y of [9.5, 10.5, 11.5]) b.add("block3", [BACK, y, 0], { rot: UPR }, y === 9.5 ? "parcel" : undefined);
    for (const s of SIDES) b.add("longPin", [BACK, 10.5, s], { rot: [Math.PI / 2, 0, 0] });
    for (const x of [-1, 1]) b.pin([BACK + x, 9, 0], "y");

    // a road with a house on each side, and a mat at each door
    b.add("tape", [33, 0, 0], { args: { x: 112, z: 24, color: "#d3d6dc" }, prop: true });
    for (const [{ along, side }, color] of [[DOORS.red, "#e5484d"], [DOORS.blue, "#3e63dd"]] as const) {
      const x = FRONT + holes(along), z = holes(MAT);
      b.add("tape", [x, 0, z * side], { args: { x: 12, z: 8, color }, prop: true });
      b.add("block", [x, 5, (z + 8) * side], { args: { x: 18, y: 10, z: 6, color: "#e9e2d3" }, prop: true });
      b.add("block", [x, 4, (z + 4.8) * side], { args: { x: 8, y: 8, z: 0.4, color }, prop: true });
    }
  },
  camera: { pos: [22, 22, 32], target: [-1, 5, 0] },
  programCamera: { pos: [-80, 66, 24], target: [33, 0, 3] },
  done: "Every part is in. Tuck the spare cable away, clear of the tyres and the fork. Turn the fork across by hand, hold the parcel and push it sideways: the cart turns round the middle between its front wheels. Turn the fork straight again before you press Run. The red door is 30 cm ahead of the front wheels, on the right.",
  controls: [
    { port: "A", label: "Left front wheel, motor A", min: -360, max: 360, from: "Front wheels" },
    { port: "B", label: "Right front wheel, motor B", min: -360, max: 360, from: "Front wheels" },
    { port: "C", label: "Fork, motor C", min: -180, max: 180, from: "Back wheels" },
  ],
  demos: [
    { from: "Back wheels", caption: "The large motor turns the fork: across the cart, and straight again.", code: "await motor.run_to_absolute_position(port.C, 90, 300)\nawait motor.run_to_absolute_position(port.C, 0, 300)" },
    { from: "Front wheels", caption: "With the fork across, the front wheels turn opposite ways and the cart turns on the spot.", code: "await motor.run_to_absolute_position(port.C, 90, 300)\nawait motor_pair.move_for_degrees(motor_pair.PAIR_1, 565, 100, velocity=300)\nawait motor.run_to_absolute_position(port.C, 0, 300)" },
  ],
  components: [
    { name: "Hub", group: "Body", job: "Runs the program. Its weight presses the front wheels onto the road.", tags: ["hub"] },
    { name: "Two frames", group: "Body", job: "The chassis: one frame round the steering motor, one under the hub.", steps: ["Front frame"], tags: ["backFrame"] },
    { name: "Left motor", group: "Drive", port: "A", job: "Turns the left front wheel." },
    { name: "Right motor", group: "Drive", port: "B", job: "Turns the right front wheel." },
    { name: "Front wheels", group: "Drive", job: "56 mm across, so one turn rolls 17.6 cm.", steps: ["Front wheels"] },
    { name: "Steering motor", group: "Steering", port: "C", job: "Turns the fork." },
    { name: "Fork", group: "Steering", job: "Holds the two back wheels and points them straight or across.", steps: ["Fork", "Back wheels"] },
    { name: "Tray and parcel", group: "Cargo", job: "The parcel sits at the back, so the cart backs up to a door.", steps: ["Tray", "Parcel"] },
  ],
  readouts: w => {
    const { along, right } = place(w, FRONT);
    return [{ label: "Along the road", value: `${r1(along)} cm` }, { label: "To the right", value: `${r1(right)} cm` }, { label: "Turned right", value: `${r0(turned(w))}°` }, { label: "Fork", value: `${r0(fork(w))}°` }];
  },
  programs: [
    {
      title: "To the red door", goal: "The parcel is over the middle of the red mat.",
      desc: "The cart drives down the road, turns on the spot and backs up to the red door. The parcel is at the back, so it gets there first.",
      ideas: ["function", "negative numbers"],
      uses: [{ sig: "async def turn(angle):", desc: "Your own command, made of three others: fork across, wheels opposite ways, fork straight" }, { sig: "drive(-10)", desc: "A number below 0 drives backwards" }, { sig: "motor.run_to_absolute_position(port.C, 90, 400)", desc: "Turns the fork to 90 degrees, wherever it was before" }],
      code: START + DRIVE + STEER + TURN + RING + `async def main():
    await drive(30)                     # the red door is on the right
    await turn(-90)                     # the back faces the door
    await drive(-10)                    # back up
    await ring()

runloop.run(main())
`,
      check: w => delivered(w, DOORS.red),
    },
    {
      title: "Three mistakes", type: "Challenge", goal: "The parcel is over the middle of the blue mat.",
      desc: "This program should bring the parcel to the blue door, 50 cm down the road on the left. Three mistakes are hidden in it. Run it, watch where it goes wrong first, change one thing, and run it again.",
      ideas: ["debugging", "await"],
      uses: [{ sig: "await steer(90)", desc: "A command of your own only starts with await. The program then waits until it has finished" }, { sig: "Hints", desc: "The panel below the code says what to look at, one mistake at a time" }],
      code: START + DRIVE.replace("* 360) ", "* 180) ") + STEER + TURN.replace("await steer(90)      ", "steer(90)            ") + RING + `async def main():
    await drive(50)                     # the blue door is on the left
    await turn(-90)                     # the back faces the door
    await drive(-10)                    # back up
    await ring()

runloop.run(main())
`,
      mistakes: [
        { see: "The cart stops too early. It should come 50 cm down the road.", look: "Look at drive(). How many degrees does it take for 17.6 cm?", why: "One whole turn of the wheels is 360 degrees. With 180 the cart comes only half as far.", wrong: "17.6 * 180", right: "17.6 * 360" },
        { see: "The front wheels turn opposite ways, but the fork stays straight and the cart doesn't turn. Then it backs up along the road, from 50 cm to 40 cm.", look: "Look at turn(). Compare the line that puts the fork across with the line that puts it straight again.", why: "steer() is a command of your own. Without await it never starts.", wrong: "    steer(90)", right: "    await steer(90)" },
        { see: "The cart backs away from the blue door, to the other side of the road.", look: "Look at main(). Which way must the front point, so that the back faces the left side?", why: "The back faces left when the front points right. Above 0 the cart turns to the right.", wrong: "turn(-90)", right: "turn(90)" },
      ],
      check: w => delivered(w, DOORS.blue),
    },
    {
      title: "Both doors", goal: "The cart has been to both doors, its lights show 2, and it stands at the start, pointing the other way.",
      desc: "One function does a whole visit: drive, turn, back up, ring, and return to the road. The cart goes to the red door, to the blue door, and home.",
      ideas: ["function", "variable"],
      uses: [{ sig: "async def visit(cm, angle):", desc: "A function with two values: how far to the next door, and which way to turn" }, { sig: "global visits", desc: "The function may change a variable that was made outside it" }],
      code: START + `visits = 0

` + DRIVE + STEER + TURN + `async def visit(cm, angle):
    global visits
    await drive(cm)
    await turn(angle)
    await drive(-10)                    # back up to the door
    visits = visits + 1
    light_matrix.write(str(visits))
    await sound.beep(660, 400)
    await drive(10)                     # and return to the road
    await turn(-angle)

async def main():
    await visit(30, -90)                # the red door, on the right
    await visit(20, 90)                 # the blue door, 20 cm further
    await turn(180)
    await drive(50)                     # home

runloop.run(main())
`,
      check: w => {
        const { along, right } = place(w, FRONT);
        if (w.hub.matrix !== "2") return `The lights show ${w.hub.matrix || "nothing"}, not 2.`;
        if (Math.hypot(along, right) > 1.5) return `The cart is ${r1(Math.hypot(along, right))} cm from where it started.`;
        return Math.abs(turned(w)) < 175 ? "The cart is at the start, but it doesn't point the other way." : undefined;
      },
    },
  ],
});
export default cart;
