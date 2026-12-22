/**
 * The course: every mechanism and robot, in the order to learn them. A lesson has one idea; its mechanisms show
 * the idea by itself, and its robots use it for something. Each lesson only needs what came before it.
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
      { id: "pins", title: "One pin or two", goal: "One pin is a hinge, two pins are a lock, and a triangle can't fold.", mechanisms: ["joint"], robots: [] },
      { id: "axles", title: "Axles and bearings", goal: "An axle turns in round holes, locks in cross holes, and needs a stop at both ends.", mechanisms: ["bearing"], robots: [] },
    ],
  },
  {
    id: "levers", title: "Levers", about: "A bar and a pivot: the oldest way to swap distance for force.",
    lessons: [
      { id: "lever-kinds", title: "Force or distance", goal: "Where the pivot is decides whether you gain force or distance.", mechanisms: ["lever"], robots: [] },
      { id: "balance", title: "Balance", goal: "Weight times distance on one side has to equal weight times distance on the other.", mechanisms: ["balance"], robots: ["gate"] },
      { id: "throwing", title: "Through the air", goal: "A long lever makes a slow motor fast at its tip.", mechanisms: ["catapult"], robots: [] },
    ],
  },
  {
    id: "wheels", title: "Wheels and belts", about: "Turning becomes travelling, and travels from one axle to another.",
    lessons: [
      { id: "rolling", title: "Rolling", goal: "One turn of a wheel moves you one circumference along.", mechanisms: ["wheel", "wheels"], robots: [] },
      { id: "two-motors", title: "Steering with two motors", goal: "The difference between two wheels is the steering.", mechanisms: ["diff"], robots: ["buggy"] },
      { id: "belts", title: "Belts", goal: "Friction can carry a turn across a gap, and it slips when it's asked for too much.", mechanisms: ["belt", "xbelt"], robots: [] },
    ],
  },
  {
    id: "gears", title: "Gears", about: "Wheels that can't slip. Counting teeth tells you everything they do.",
    lessons: [
      { id: "ratio", title: "Slower and stronger, faster and weaker", goal: "The ratio of the teeth is the ratio of the speeds, and the other way round for the force.", mechanisms: ["gear", "gearup"], robots: ["windmill"] },
      { id: "direction", title: "Which way round", goal: "Two gears turn opposite ways; one more in between turns it back and changes nothing else.", mechanisms: ["idler", "ladder"], robots: [] },
      { id: "trains", title: "Gears on top of gears", goal: "Stages multiply: three times slower, twice, is nine times slower.", mechanisms: ["gear2", "odometer", "clock"], robots: [] },
      { id: "letting-go", title: "Letting go", goal: "A clutch slips before something breaks.", mechanisms: ["clutch"], robots: [] },
    ],
  },
  {
    id: "corners", title: "Round the corner, and round each other", about: "Gears that turn a corner, carry a whole machine, or travel while they turn.",
    lessons: [
      { id: "right-angles", title: "Right angles", goal: "Bevel teeth pass a turn through a corner.", mechanisms: ["bevel", "drill"], robots: [] },
      { id: "turntables", title: "Turntables", goal: "A wide bearing carries a load while it turns, and its ring of teeth slows the motor down.", mechanisms: ["turntable"], robots: [] },
      { id: "differential", title: "The differential", goal: "Three axles tied together so that two of them share the turn of the third.", mechanisms: ["differential"], robots: [] },
    ],
  },
  {
    id: "straight", title: "Straight lines", about: "From round and round to along and back, and up.",
    lessons: [
      { id: "racks", title: "Rack and pinion", goal: "A gear unrolled into a bar: one turn is always the same distance.", mechanisms: ["guide", "rack", "slowrack"], robots: ["forklift"] },
      { id: "two-racks", title: "Two racks", goal: "One gear between two racks moves them apart, each by the same distance.", mechanisms: ["twinrack"], robots: [] },
      { id: "lifting", title: "Lifting without tilting", goal: "Opposite sides of a parallelogram stay parallel, so what stands on it stays level.", mechanisms: ["parallel", "scissor"], robots: [] },
    ],
  },
  {
    id: "cranks", title: "Cranks", about: "The other way to get back and forth: a pin going round.",
    lessons: [
      { id: "slider-crank", title: "Crank and slider", goal: "The stroke is twice the crank, and the slider is fastest in the middle.", mechanisms: ["crank"], robots: [] },
      { id: "slots", title: "A pin in a slot", goal: "A pin going round in a straight slot gives a smooth swing, with no wobble from a slanting rod.", mechanisms: ["scotch"], robots: [] },
      { id: "toggles", title: "Nearly straight, very strong", goal: "When crank and link line up, a small motion becomes a very big force.", mechanisms: ["toggle"], robots: [] },
    ],
  },
  {
    id: "fourbars", title: "Four bars", about: "Four bars and four pins. The lengths decide what it does.",
    lessons: [
      { id: "grashof", title: "Which bar goes round", goal: "Add the shortest and the longest: if that's less than the other two, something can go all the way round.", mechanisms: ["fourbar", "drocker", "dcrank"], robots: [] },
      { id: "parallel-bars", title: "Equal bars", goal: "Equal opposite bars turn alike.", mechanisms: ["pcrank"], robots: [] },
    ],
  },
  {
    id: "curves", title: "Straight lines from circles, and copies", about: "Before anybody could make a long flat guide, people drew straight lines with bars. The same tricks copy and enlarge.",
    lessons: [
      { id: "nearly-straight", title: "Nearly straight", goal: "A few bars draw a line that is straight to within a hair, for part of the way.", mechanisms: ["watt", "cheby"], robots: [] },
      { id: "exactly-straight", title: "Exactly straight", goal: "With a few more bars the line is straight without any almost.", mechanisms: ["peaucellier"], robots: [] },
      { id: "copies", title: "Copies", goal: "Bars that keep a shape can also make it bigger.", mechanisms: ["pantograph"], robots: [] },
    ],
  },
  {
    id: "timing", title: "Timing", about: "Now, wait, now: mechanisms that do something at the right moment.",
    lessons: [
      { id: "cams", title: "Cams", goal: "The shape of the cam is the timetable of the motion.", mechanisms: ["cam"], robots: [] },
      { id: "steps", title: "One step at a time", goal: "A turn that never stops can move something on by one, and hold it there.", mechanisms: ["ratchet", "geneva"], robots: [] },
    ],
  },
  {
    id: "senses", title: "Senses", about: "A machine that looks before it moves is a robot.",
    lessons: [
      { id: "distance", title: "Distance", goal: "Measure, compare with what you want, correct, again.", mechanisms: [], robots: ["rover"] },
      { id: "light", title: "Colour and light", goal: "Light and dark can be counted, followed, or kept away from.", mechanisms: [], robots: ["linefollower"] },
    ],
  },
  {
    id: "hands", title: "Hands and tools", about: "Picking up, holding, sorting.",
    lessons: [
      { id: "grippers", title: "Grippers", goal: "Jaws that swing pinch; jaws that stay parallel hold a box.", mechanisms: ["claw", "linkgrip"], robots: ["grabber"] },
      { id: "sorting", title: "Sorting", goal: "Look, decide, and send it the right way.", mechanisms: ["flap", "sorter"], robots: ["sorterbot"] },
    ],
  },
  {
    id: "ground", title: "Steering and legs", about: "Getting about when two motors and flat ground aren't enough.",
    lessons: [
      { id: "steering", title: "Steering", goal: "In a bend every wheel follows its own circle, so each needs its own angle.", mechanisms: ["ackermann"], robots: [] },
      { id: "rough", title: "Rough ground", goal: "A frame that bends keeps every wheel on the ground.", mechanisms: ["bogie"], robots: [] },
      { id: "legs", title: "Legs", goal: "A foot has to go along the ground, up, and back: a linkage draws that from a plain turn.", mechanisms: ["lambda"], robots: ["walker"] },
    ],
  },
  {
    id: "arms", title: "Arms", about: "Joints on joints. Everything so far, in one machine.",
    lessons: [
      { id: "two-joints", title: "Two joints", goal: "Two angles decide where the tip is, and a little trigonometry finds them.", mechanisms: ["arm2"], robots: [] },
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
