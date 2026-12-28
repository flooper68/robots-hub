/**
 * The course: every mechanism and robot, in the order to learn them. A lesson has one idea; its mechanisms show
 * the idea by itself, and its robots use it for something. Each lesson's idea only needs the ones before it.
 *
 * The order follows what most first courses in mechanisms do (joints, levers, gears, linkages, cams, then whole
 * machines); the credits page names the courses and books it was compared with. The lessons and models are our own.
 */
export interface CourseLesson { id: string; title: string; /** What you know at the end. */ goal: string; mechanisms: string[]; robots: string[] }
export interface Unit { id: string; title: string; about: string; lessons: CourseLesson[] }

export const COURSE: Unit[] = [
  {
    id: "joints", title: "Holding things together", about: "Before anything can move the right way, the rest has to stay still.",
    lessons: [
      { id: "pins", title: "One pin or two", goal: "One pin is a hinge, two pins are a lock, and a triangle can't fold.", mechanisms: ["joint"], robots: ["weatherdial", "bigwheel", "pirateship"] },
      { id: "axles", title: "Axles and bearings", goal: "An axle turns in round holes, locks in cross holes, and needs a stop at both ends.", mechanisms: ["bearing"], robots: ["safe"] },
    ],
  },
  {
    id: "levers", title: "Levers", about: "A lever is a bar that turns on a fixed point, the pivot. It swaps distance for force, or force for distance.",
    lessons: [
      { id: "lever-kinds", title: "Force or distance", goal: "Push further from the pivot than the load is, and you gain force. Push closer to the pivot than the load is, and you gain distance.", mechanisms: ["lever"], robots: ["uselessbox", "drummer"] },
      { id: "balance", title: "Balance", goal: "A beam stays level when weight times distance from the pivot is the same on both sides. On a board that isn't level a ball rolls down, so tipping it can move a ball without touching it.", mechanisms: ["balance"], robots: ["gate", "scale", "seesaw"] },
      { id: "throwing", title: "Through the air", goal: "The longer the arm, the faster its end moves at the same motor speed. A small angle takes it a long way too: 10 degrees move a long hammer from one bar of a xylophone to the next.", mechanisms: ["catapult"], robots: ["xylophone"] },
    ],
  },
  {
    id: "wheels", title: "Wheels and belts", about: "A wheel makes distance out of turning. A belt takes the turning to another axle.",
    lessons: [
      { id: "rolling", title: "Rolling", goal: "In one turn a wheel rolls as far as the distance round it, its circumference. A strip of paper round a wheel has to be that long too.", mechanisms: ["wheel", "wheels"], robots: ["fruits", "motorbike"] },
      { id: "two-motors", title: "Steering with two motors", goal: "When one wheel turns faster than the other, the robot curves towards the slower one. When they turn opposite ways at the same speed, it turns on the spot.", mechanisms: ["diff"], robots: ["buggy", "turtle"] },
      { id: "belts", title: "Belts", goal: "A belt carries a turn across a gap by friction, and slips when the load is too big.", mechanisms: ["belt", "xbelt"], robots: ["rickshaw"] },
    ],
  },
  {
    id: "gears", title: "Gears", about: "Wheels with teeth, so they can't slip. Count the teeth to know how fast they turn.",
    lessons: [
      { id: "ratio", title: "Slower and stronger, faster and weaker", goal: "A gear with three times the teeth of the one that drives it turns three times slower, with three times the turning force.", mechanisms: ["gear", "gearup"], robots: ["windmill", "curling", "thrower"] },
      { id: "direction", title: "Which way round", goal: "Two gears that touch turn opposite ways. One more in between changes the direction again, but not the speed.", mechanisms: ["idler", "ladder"], robots: ["grill"] },
      { id: "trains", title: "Gears on top of gears", goal: "Two pairs of gears multiply: three times slower, and three times slower again, is nine times slower.", mechanisms: ["gear2", "odometer", "clock"], robots: ["deskclock"] },
      { id: "letting-go", title: "Letting go", goal: "A clutch joins two turning parts, and slips when the load is too big, before something breaks.", mechanisms: ["clutch"], robots: [] },
    ],
  },
  {
    id: "corners", title: "Gears round a corner", about: "Gears that turn a corner, carry a whole machine, or travel while they turn.",
    lessons: [
      { id: "right-angles", title: "Right angles", goal: "Bevel gears have slanted teeth, so two of them can meet at a corner and pass the turn round it.", mechanisms: ["bevel", "drill"], robots: ["dart"] },
      { id: "turntables", title: "Turntables", goal: "A wide bearing carries a load while it turns. The teeth round it make the load turn slower than the motor.", mechanisms: ["turntable"], robots: [] },
      { id: "differential", title: "The differential", goal: "A differential ties three axles together: one always turns by the average of the other two.", mechanisms: ["differential"], robots: [] },
    ],
  },
  {
    id: "straight", title: "Straight lines", about: "How to turn a motor's spin into a movement along a line, or up.",
    lessons: [
      { id: "racks", title: "Rack and pinion", goal: "A rack is a gear unrolled into a bar. Each turn of the pinion, the small gear, moves it the same distance.", mechanisms: ["guide", "rack", "slowrack"], robots: ["forklift"] },
      { id: "two-racks", title: "Two racks", goal: "One gear between two racks moves them apart, each by the same distance.", mechanisms: ["twinrack"], robots: ["door"] },
      { id: "lifting", title: "Lifting without tilting", goal: "When opposite bars are equally long they stay parallel, so what stands on them stays level.", mechanisms: ["parallel", "scissor"], robots: ["toaster"] },
    ],
  },
  {
    id: "cranks", title: "Cranks", about: "The other way to get back and forth: a pin going round.",
    lessons: [
      { id: "slider-crank", title: "Crank and slider", goal: "The slider's way from end to end, the stroke, is twice the length of the crank. It is fastest near the middle.", mechanisms: ["crank"], robots: ["fish", "lift"] },
      { id: "slots", title: "A pin in a slot", goal: "A pin going round in a straight slot pushes the slot smoothly from side to side, the same in both directions.", mechanisms: ["scotch"], robots: [] },
      { id: "toggles", title: "Nearly straight, very strong", goal: "In a clamp, when the crank and the bar that pushes the jaw are nearly in one line, the jaw hardly moves, so it presses very hard.", mechanisms: ["toggle"], robots: [] },
    ],
  },
  {
    id: "fourbars", title: "Four bars", about: "Four bars and four pins. The lengths decide what it does.",
    lessons: [
      { id: "grashof", title: "Which bar goes round", goal: "Add the shortest bar and the longest. If that is not more than the other two together, at least one bar can go all the way round.", mechanisms: ["fourbar", "drocker", "dcrank"], robots: ["wipers", "situp", "spinner"] },
      { id: "parallel-bars", title: "Equal bars", goal: "When opposite bars are equally long, both cranks point the same way all the time. A table on such legs stays level while it swings. Two long bars can also carry a turn to a place far away: a motor behind a puppy's nose wags its tail.", mechanisms: ["pcrank"], robots: ["puppy", "stacker", "quake"] },
    ],
  },
  {
    id: "curves", title: "Drawing with bars", about: "Long straight guides used to be hard to make, so engineers drew straight lines with bars. Similar bars can copy a drawing and enlarge it.",
    lessons: [
      { id: "nearly-straight", title: "Nearly straight", goal: "A few bars draw a line that is straight to within a hair, for part of the way.", mechanisms: ["watt", "cheby"], robots: [] },
      { id: "exactly-straight", title: "Exactly straight", goal: "With a few more bars the line is exactly straight.", mechanisms: ["peaucellier"], robots: [] },
      { id: "copies", title: "Copies", goal: "Four bars can copy a movement and make it twice as big.", mechanisms: ["pantograph"], robots: [] },
    ],
  },
  {
    id: "timing", title: "Timing", about: "Now, wait, now: mechanisms that do something at the right moment.",
    lessons: [
      { id: "cams", title: "Cams", goal: "A cam is a turning part that pushes a lever. Its shape decides when the lever rises, how far, and for how long. The uneven foot of a rabbit works like a cam too: it pushes on the floor.", mechanisms: ["cam"], robots: ["woodpecker", "rabbit"] },
      { id: "steps", title: "One step at a time", goal: "A Geneva drive makes steps out of a steady turn, and holds the wheel in between. A ratchet lets a wheel turn one way only.", mechanisms: ["geneva", "ratchet"], robots: [] },
    ],
  },
  {
    id: "senses", title: "Senses", about: "With a sensor, a robot can look before it moves.",
    lessons: [
      { id: "distance", title: "Distance", goal: "Measure the distance, compare it with the one you want, correct, and measure again. A distance can also pick something from a list, such as a note. A robot that can only feel has to back off after each touch and try another way. A force sensor also tells a gentle touch from a hard one, and the harder the push, the faster a motor can answer.", mechanisms: [], robots: ["alarm", "trombone", "strongarm", "cat", "rover", "beetle"] },
      { id: "light", title: "Colour and light", goal: "A colour sensor can tell a red card from a green one. With one, a robot can also follow the edge of a line: dark means steer one way, light means steer the other. Or it can read coloured tiles as orders, or as the stops of a bus, and coloured bricks as the notes of a song. If a cube has a colour on each side, the sensor can tell which side is down.", mechanisms: [], robots: ["rps", "linefollower", "treasure", "bus", "recordplayer", "dice"] },
    ],
  },
  {
    id: "hands", title: "Hands and tools", about: "Picking up, holding, sorting.",
    lessons: [
      { id: "grippers", title: "Grippers", goal: "Jaws that swing touch a box at an edge. Jaws that stay parallel lie flat against its sides. Friction holds the box: pressed too lightly it slips, and pressed too hard a soft thing is squashed.", mechanisms: ["claw", "linkgrip"], robots: ["frog", "grabber", "helpinghand"] },
      { id: "sorting", title: "Sorting", goal: "Look, decide, and send it the right way.", mechanisms: ["flap", "sorter"], robots: ["barrier", "sorterbot"] },
    ],
  },
  {
    id: "ground", title: "Steering and legs", about: "Getting about when two motors and flat ground aren't enough.",
    lessons: [
      { id: "steering", title: "Steering", goal: "In a bend every wheel follows its own circle, so the two front wheels need different angles. A cart that steers with its back wheels can even turn on the spot.", mechanisms: ["ackermann"], robots: ["cart", "car"] },
      { id: "rough", title: "Rough ground", goal: "A frame with a hinge in it keeps every wheel on the ground.", mechanisms: ["bogie"], robots: [] },
      { id: "legs", title: "Legs", goal: "A foot has to go along the ground, up, and back: a linkage draws that from a plain turn. How hard a foot can push depends on how much weight presses on it. With too heavy a sled behind it, the foot slips. A leg can also turn all the way round: how far it reaches decides how long a step is. A ski pole is such a leg too, and so is the flipper of a turtle, which lies down on its belly between two strokes.", mechanisms: ["lambda"], robots: ["hopper", "walker", "seaturtle", "sleddog", "skier"] },
    ],
  },
  {
    id: "arms", title: "Arms", about: "Joints on joints: gears, levers and a gripper in one machine.",
    lessons: [
      { id: "two-joints", title: "Two joints", goal: "Two angles decide where the tip is. Trigonometry, the maths of triangles, finds them. One motor can also carry another one: that is how a dancer spins while it kicks, and how a bull turns and tips at the same time.", mechanisms: ["arm2"], robots: ["dancer", "bull"] },
      { id: "arm", title: "A whole arm", goal: "Turn, lift, reach and grip, one motor each.", mechanisms: [], robots: ["arm"] },
    ],
  },
];

export const LESSONS = COURSE.flatMap(u => u.lessons.map(l => ({ ...l, unit: u })));
export const courseMechanisms = () => LESSONS.flatMap(l => l.mechanisms);
export const courseRobots = () => LESSONS.flatMap(l => l.robots);
/** "4.2": which lesson a mechanism or robot is in. */
export function lessonOf(kind: "mechanisms" | "robots", id: string) {
  for (const [u, unit] of COURSE.entries()) for (const [k, lesson] of unit.lessons.entries()) if (lesson[kind].includes(id)) return { unit, lesson, no: `${u + 1}.${k + 1}` };
  return undefined;
}
