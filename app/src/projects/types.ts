import type { World } from "../sim/World";

export type V3 = [number, number, number];

/** A part from the catalog, with the arguments that make it a specific element (length, colour, port…). */
export interface PartRef {
  part: string;
  args?: Record<string, string | number>;
}

/**
 * One physical element of the model, where it sits when the robot is built.
 * How it moves is not written here: it follows from what it's connected to.
 */
export interface Placement extends PartRef {
  /** Build step that adds it (index into Project.steps). */
  step: number;
  pos: V3;
  rot?: V3;
  /** Scenery that is not part of the build (a pallet, a box…). Not counted in part lists. */
  prop?: boolean;
}

/** A slider that turns one motor by hand. */
export interface MotorControl {
  port: string;
  label: string;
  min: number;
  max: number;
  /** First step where this control appears. */
  fromStep: number;
}

/** A "Play" demo: a few lines of hub Python with a caption. */
export interface MechanicDemo {
  fromStep: number;
  caption: string;
  /** Body of an async function; motor, motor_pair, port… are already imported. */
  code: string;
}

export interface Step {
  title: string;
  goal: string;
  do: string[];
  /** "Why it works": the idea behind this step. */
  tip?: string;
  /** "Check before moving on". */
  check?: string;
  /** Mechanism (library id) this step builds. */
  mechanism?: string;
  /** Show every part laid out instead of the model. */
  tray?: boolean;
  ports?: Record<string, string>;
  /** The programming step: code editor + Run. */
  program?: boolean;
}

/** A group of build steps, e.g. "L02 Lifting mast". */
export interface Lesson {
  id: string;
  title: string;
  /** One line for lists. */
  desc: string;
  /** Lead paragraph on the lesson page. */
  lead: string;
  /** Step indices (into Project.steps), in order. */
  steps: number[];
  ports: string[];
  /** Mechanism library ids, with why each matters here. */
  mechanisms: { id: string; why: string }[];
  /** What the finished-lesson screen celebrates. */
  done: { text: string; points: string[] };
}

/** A program for the Program stage. */
export interface ProgramDef {
  id: string;
  title: string;
  type: "Program" | "Challenge" | "Sandbox";
  desc: string;
  goal: string;
  ideas: string[];
  uses: { sig: string; desc: string }[];
  code: string;
  /** Lesson that must be built before it can run on the real robot. */
  needs: string;
  /** Check the world after a run: return a message if the goal is reached, else why not. */
  goalCheck?: "deliver" | "lift";
  /** The same for any robot: look at the world after a run. Nothing when the goal is reached, else what is missing. */
  check?: (w: World) => string | undefined;
  /** The code is broken on purpose, and these are its mistakes, in the order in which somebody who runs it meets them (mistakes.ts). */
  mistakes?: Mistake[];
}

/** One mistake in a program that is there to be mended. The program page shows it in three parts, one press at a time. */
export interface Mistake {
  /** What goes wrong when it runs, for somebody who has mended the ones before. */
  see: string;
  /** Where in the code to look, without the answer. */
  look: string;
  /** Why it is wrong. */
  why: string;
  /** The wrong piece of the code, which is in it exactly once, and what belongs there. */
  wrong: string;
  right: string;
}

/** A named piece of the robot for the Anatomy view. */
export interface Component {
  ref: string;
  name: string;
  group: string;
  job: string;
  port?: string;
  device?: string;
  /** Which placements belong to it. */
  match: (p: Placement, index: number) => boolean;
}

/** Coloured tiles on the floor in rows and columns, or bricks that lie on a part of the robot. On the program page somebody can press each place to lay another colour there. */
export interface TilesDef {
  /** The words before the buttons. */
  ask: string;
  /** The colours to choose from. */
  kinds: { name: string; color: string }[];
  /** How many places are in one row. Without it, the buttons lie as the places do, seen from above. */
  across?: number;
  /** What to call each place, for a screen reader. Without it: its row and its place in the row. */
  names?: string[];
  /** The point of the robot, as it was built, that has to come to the middle of a tile to stand on it. */
  point?: V3;
  /** The `tape` or the `block` at each place (its placement). In rows: row by row, the farthest row first. */
  at: number[];
  /** Which kind lies at each place at first, or null for none. */
  lie: (number | null)[];
}

/**
 * Passengers for a vehicle that drives along x: they wait at stops, get on when it stands there with its door open, press a
 * button on board on the way to their own stop, and get off there. On the program page somebody can choose who goes where.
 */
export interface RidersDef {
  /** The words before the buttons. */
  ask: string;
  /** The stops in the order the vehicle comes to them: where the first passenger waits, on the ground. */
  stops: V3[];
  /** How far apart they stand, and how far from the stop (along x, along z) they go when they have got off. */
  row: number;
  away: [x: number, z: number];
  /** The door: where the first passenger stands beside the vehicle as it was built, when the vehicle is in the right place, the motor that opens it, the angle from which it is open, and how far from the middle of the road (z) they step in. */
  door: { at: V3; port: string; open: number; step: number };
  /** Inside, as it was built: the place behind the door. */
  aisle: V3;
  /** The places on board, and the way from each to the button. There are as many as passengers. */
  seats: { at: V3; toButton: V3[] }[];
  /** `at`: the placement that is the passenger, a `block` of scenery with `shape: "person"`. `trip`: from which stop to which, counted from 0. Null: they stay at home. */
  list: { at: number; name: string; color: string; trip: { from: number | null; to: number } }[];
}

/**
 * Coloured cards that somebody holds in front of a sensor, or a finger that presses one. Visitors come by themselves, with
 * the seconds counted from when the program first looks at a colour sensor or a force sensor. Whoever uses the page can hold up a card instead.
 */
export interface Cards {
  /** The words before the buttons, when it isn't a card: "Hold up a fly". */
  ask?: string;
  /** The placement that is the card: a `block` of scenery, there only while a card is held. */
  at: number;
  /** `kept`: it is gone when its time is up, and doesn't go back the way it came. */
  list: { name: string; color: string; kept?: boolean; /** The picture on the side that faces the player, when the `block` has `shape: "card"`. */ sign?: "rock" | "paper" | "scissors" }[];
  /** A button on the page doesn't hold the card until the next click, but only for so many seconds: a press. Visitors who press come only when the program has looked at the button within the last second. */
  tap?: number;
  /** Visitors' cards slide in from this far away, and back out. Without it they are there at once. */
  from?: [x: number, y: number, z: number];
  /** From this second to that one, the card with this place in the list is held. */
  visitors: [from: number, to: number, card: number][];
  /** So many seconds after the rider has fallen out of the saddle, a visitor presses with the first card, if none has pressed before. */
  afterFall?: number;
}

/**
 * Buttons for somebody to press, with a finger for each: a `block` of scenery with `shape: "finger"`, placed as it is when
 * the button is down, for the force sensor's with its end 0.3 holes below the top of the button.
 */
export interface CallsDef {
  /** The words before the buttons on the program page. */
  ask: string;
  /** `by`: the hub's own left or right button, or the button of the force sensor. `finger`: its placement. */
  list: { name: string; by: "left" | "right" | "force"; finger: number }[];
  /** So many seconds after the program has first looked at one of the buttons, a visitor presses the button with this place in the list. */
  visitors: [at: number, who: number][];
}

/** Two lines on the floor, across the way of a robot that goes along +x, and a clock between them. Everything in holes. */
export interface TrackDef {
  /** Where the lines are, along x. */
  from: number; to: number;
  /** How wide the end of the track is. Somebody who goes past beside it hasn't arrived. */
  width: number;
  /** The place on the robot that the clock looks at, as it was built. */
  nose: V3;
}

/**
 * One robot with a choice of shapes, such as four kinds of legs. Each of them is a whole robot, with the same steps
 * and programs. Only the parts and the words of one step differ.
 */
export interface ShapesDef {
  /** The words before the buttons on the program page and in the building step. */
  ask: string;
  /** The step in which they differ. */
  step: number;
  list: { name: string; project: Project }[];
}

/** A figure that sits loose on a part, and can fall off. Both are placements; at rest the part it sits on looks along +x. Needs `engine: "dynamic"`. */
export interface SaddleDef { rider: number; on: number }

/**
 * A lever on a motor, for somebody to flip. The program reads it from the motor's angle: 0 is off.
 * Visitors flip it by themselves, and so can whoever uses the page. With `engine: "dynamic"` another part can push it back; without it the program turns it back with its motor.
 */
export interface LeverDef {
  port: string;
  /** What the button says. */
  label: string;
  /** The angle a hand turns it to. */
  on: number;
  /** When a visitor flips it: first so many seconds after the program first looks at it, then so many after each time it went off. A visitor waits until the program is looking. */
  visitors: number[];
}

/** Rain on a pane of glass, for wipers to clear. It falls while a program runs. */
export interface RainDef {
  /** The placement that is the pane: `glass`, scenery. */
  at: number;
  /** The beams that wipe it, by placement: each clears what it passes over, from its first hole to its last. */
  blades: number[];
  /** Drops that land in a second, and those that are there from the start. */
  perSecond: number; first: number;
}

/** Somebody who comes past the robot by themselves, for a distance sensor to notice: scenery that follows a path. */
export interface PasserDef {
  /** The placement that is drawn: a `block` of scenery, there only while somebody passes. */
  at: number;
  name: string;
  color: string;
  /** Where they are after so many seconds, from the place they were built at. */
  path: [seconds: number, x: number, y: number, z: number][];
  /** Seconds they stay at the end of the path. */
  stay?: number;
  /** They go back the way they came. Otherwise they are gone at the end of the path. */
  back?: boolean;
  /** A placement they take away with them from the end of the path, unless the robot gets in their way first. */
  takes?: number;
}
export interface PassersDef {
  /** The words before the buttons. */
  ask?: string;
  list: PasserDef[];
  /** So many seconds after the program first looks at the distance sensor, this one of the list comes. */
  visits: [after: number, who: number][];
  /** They come to touch the force sensor on this port, and the visits start when the program first looks at that one. */
  touch?: string;
}

/** Somebody who gives the machine the next block, once a program has opened the fingers that hold it. */
export interface LoaderDef {
  /** The placements that are the blocks, loose scenery, in the order in which they are given. */
  blocks: number[];
  /** How many of them are in their place at the start. */
  first: number;
  /** Where the middle of a block goes, and how far from there the hand comes in. */
  place: V3; from: V3;
  /** The motors of the fingers, and between which angles each is closed. */
  closed: Record<string, [number, number]>;
}

/** Somebody who puts things on the pan of a scale, one at a time, and takes them off again. Needs `engine: "dynamic"`. */
export interface PanDef {
  /** The words before the buttons. */
  ask: string;
  /** The part that is the pan, by placement, and where the middle of a thing goes, as built. */
  on: number; place: V3;
  /** The things: loose blocks of scenery. */
  things: { at: number; name: string; color: string }[];
  /** What visitors bring, one after the other, by its place in the list. Each time they wait until the scale has been at rest for `wait` seconds. */
  visitors: number[]; wait: number;
}

/** Somebody who gives the robot a push along the floor and lets go of it. Needs `engine: "dynamic"`, and a motor that `coasts`. */
export interface PushDef {
  /** The words before the buttons. */
  ask: string;
  /** The hand, by placement: a `block` of scenery, built where it touches the robot from behind. It pushes towards +x. */
  hand: number;
  /** The motor that turns with the wheels. A visitor waits until a program reads it. */
  port: string;
  /** The pushes: how fast the robot goes when the hand lets go, in cm a second. */
  by: { name: string; color: string; speed: number }[];
  /** What visitors do, one push after the other, by its place in the list. Each time they wait until the robot has stood still for `wait` seconds while a program reads the motor. */
  visitors: number[]; wait: number;
  /** Before the first of them they wait this long, so that whoever uses the page can choose a push instead. */
  first: number;
}

/** A robot that throws a ball or a paper dart towards +x, a box to throw it into, and somebody who brings the ball back. Needs `engine: "dynamic"`. */
export interface ThrowsDef {
  /** The words before the buttons. */
  ask: string;
  /** The `ball` or the `dart`, loose scenery, by placement. The hand puts it back where it was built. */
  ball: number;
  /** The `box`, or a flat `mat` on the floor, by placement, built at the first of the places. A box goes to the next place after each hit, a mat stays. */
  box: number;
  /** The line (x) from which all distances are measured. */
  zero: number;
  /** Where the box can stand: its front, in mm from that line. After each hit it goes to the next one. */
  places: { name: string; mm: number }[];
  /** Which of the places it is built at, if it isn't the first in the list. */
  first?: number;
  /** The motors that have to be out of the way before the hand comes, and between which angles they are. */
  back: Record<string, [number, number]>;
  /** The motor that pushes the ball, if `back` has others too: only its pushes are counted. */
  push?: string;
}

/** Balls that go round on a tray that tips, and somebody who puts more of them on it. Needs `engine: "dynamic"`. */
export interface RoundsDef {
  /** The words before the buttons. */
  ask: string;
  /** A part of the tray, by placement. Rounds are counted about its middle. */
  tray: number;
  /** The balls, by placement. The first is built on the tray, the others beside the robot. */
  balls: number[];
  /** The words on the buttons: for one ball, for two, and so on. */
  names: string[];
}

/** A cube with a colour on each side that a robot throws about. Needs `engine: "dynamic"`. */
export interface DieDef {
  /** The cube, by placement: a loose `block` with `sides`. */
  at: number;
  /** What each side counts: +x, -x, +y, -y, +z, -z. */
  points: number[];
  /** The floors of its cage, by placement: the one it is built on, and the one that is the floor when the cage stands on its head. */
  ends: [number, number];
  /** How far to each side, in holes, somebody may put it down at the start. */
  room: number;
}

/** Freight on a part of the robot: parcels that whoever uses the page puts on and takes off. Needs `engine: "dynamic"`. */
export interface FreightDef {
  /** The part they lie on, by placement. */
  on: number;
  /** The parcels in the order they go on, by placement: scenery stuck to that part. Each weighs so many grams. */
  parcels: { at: number; grams: number }[];
  /** What the buttons ask, and what each says: nothing on it, the first parcel, the first two. */
  ask: string; names: string[];
}

/** Reels with pictures round them, each on its own motor. */
export interface ReelsDef {
  /** The motors, from left to right. */
  ports: string[];
  /** The names of the pictures round a reel, evenly spread. The first is in front at the motor's zero, and the next ones follow as the motor turns forwards. */
  pictures: string[];
}

/** A dial on a motor that somebody turns: the lock of a safe. Needs a robot without the physics engine. */
export interface DialDef {
  /** The words before the buttons. */
  ask: string;
  /** The motor under the dial. A program reads it, and may turn it too. */
  port: string;
  /** How many numbers are on the dial, from 0 up, clockwise, evenly spread. 0 is at the motor's zero. */
  numbers: number;
  /** What visitors dial, one number after the other. They come while a program reads the motor, and wait at each number until it has read it for `wait` seconds. */
  visitors: number[]; wait: number;
  /** Before the first one they wait this long, so that whoever uses the page can turn the dial instead. */
  first: number;
  /** The motor of the door, and the angle where it is open. */
  door: { port: string; open: number };
}

/**
 * A slide that no motor drives, for somebody to pull: a part that goes along two axles with `rail` (see `axle` in MODELS.md).
 * Visitors move it by themselves, and so can whoever uses the page. Not with `engine: "dynamic"`. With `cards`, its button is what the player blows into.
 */
export interface SlideDef {
  /** A part of the slide, by placement. */
  on: number;
  /** The hand that holds it, by placement: a `block` of scenery, built where it holds the slide when that is in. */
  hand?: number;
  /** The words beside the slider on the page: "Slide". */
  ask: string;
  /** Which way is out, as built. */
  way: V3;
  /** How far it can come out, in mm. */
  most: number;
  /** From this second on, so many mm out, and gently from one place to the next. The seconds count from when the program first looks at a sensor, with `cards` at theirs, so that both hands keep together. */
  visitors: [at: number, mm: number][];
}

/** Somebody's finger under a force sensor that rides on an arm. It pushes, and goes along with the arm. Not with `engine: "dynamic"`. */
export interface FingerDef {
  /** The finger, by placement: a `block` of scenery, built where it just touches the button. */
  at: number;
  /** The port of the force sensor, and the port of the motor that turns the arm. A larger angle of it is higher. */
  port: string; arm: string;
  /** The lowest and the highest angle of that motor: there the arm lies on the table, on one side or the other. It starts at the lowest. */
  table: [number, number];
  /** The words before the buttons. */
  ask: string;
  /** What it may want: the arm at this angle of the motor, and it pushes with at most so many newtons to get it there. */
  list: { name: string; color: string; to: number; newtons: number }[];
  /** From this second on it wants that one of the list. Null: it lets go. The seconds count from when the program first looks at the sensor. */
  visits: [at: number, who: number | null][];
  /** After so many seconds the visits begin again. Without it they come once. */
  again?: number;
}

/** Things on the table that a hand picks up between one finger and the button of a force sensor. Not with `engine: "dynamic"`. */
export interface HoldDef {
  /** The port of the force sensor whose button is one side of the grip. It has to lie level. */
  port: string;
  /** The placement at the tip of the finger, with its middle on its origin, and from there to its surface, in holes. */
  tip: number; radius: number;
  /** The port of the motor that turns the finger, a larger angle opens it. It can't close further than `shut` degrees. */
  finger: string; shut: number;
  /** The port of the motor that lifts the hand, and its angles where the hand lies on the table and where the arm can't go any higher. It starts at the lower one. */
  arm: string; table: [number, number];
  /** The words before the buttons. */
  ask: string;
  /**
   * The things. `at`: the placement, scenery with a `shape`, built where somebody puts it. `width` and `tall`: of the piece the hand can grip, from the table up, in holes.
   * `stiff`: how many newtons it takes to press it in by one hole. `breaks`: with more newtons than that it is squeezed flat.
   */
  list: { at: number; name: string; color: string; width: number; tall: number; grams: number; stiff: number; breaks: number }[];
}

/** A slice of bread in a toaster. It browns while a program runs and it is down, less than a hole above where it was built. */
export interface ToastDef {
  /** The placement that is the slice: `toast`, scenery, the middle of its bottom edge on its origin. */
  at: number;
  /** The part that carries it, by placement. */
  on: number;
}

/** Something that a stick knocks on. */
export interface DrumDef {
  name: string;
  /** Its colour in the strip that shows the knocks. */
  color: string;
  /** What is knocked on, by placement. */
  on: number;
  /** The stick, by placement, and its tip, from the stick's own origin. */
  by: number;
  tip: V3;
  /** How thick the stick is round `tip`, in holes from its middle. Nothing when `tip` is its very end. */
  radius?: number;
  /** Where the stick meets it, as built. */
  at: V3;
  /** How high it sounds, in hertz. */
  tone: number;
}

/** A note the hub can beep, for the strip that shows what it plays. */
export interface NoteDef {
  name: string;
  color: string;
  /** How high it sounds, in hertz. */
  tone: number;
}

/** A pen that leaves a line wherever its tip goes: on the floor, or on a sheet of paper that moves. */
export interface PenDef {
  /** The placement that is the pen: `pen`, scenery, its tip on the floor or on the paper. */
  at: number;
  /** The part that carries it, by placement. */
  on: number;
  /** How wide its line is, in holes. */
  width: number;
  /** Paper that moves: `at` is the placement that is the paper, flat scenery, and `on` the part that carries it. The line stays on it. */
  paper?: { at: number; on: number };
}

export interface Project {
  id: string;
  name: string;
  blurb: string;
  time: string;
  level: string;
  steps: Step[];
  placements: Placement[];
  /** Where the robot starts for the program, relative to where it was built (studs). With `y` it starts on top of something: only with `engine: "dynamic"`. */
  start?: { x?: number; y?: number; z?: number; yaw?: number };
  rain?: RainDef;
  /** A pen the robot draws with. */
  pen?: PenDef;
  /** A slice of bread that browns. */
  toast?: ToastDef;
  loader?: LoaderDef;
  calls?: CallsDef;
  /** Two lines with a clock: `w.track`. */
  track?: TrackDef;
  /** The shapes to choose from. This project is the first of them. */
  shapes?: ShapesDef;
  /** Things to weigh. */
  pan?: PanDef;
  /** Pins that rub as they turn, by placement, and how hard in N·cm. All other hinges turn without friction. */
  rubs?: [pin: number, by: number][];
  /** Motors that turn freely, with their own drag, while no program drives them. */
  coasts?: string[];
  /** Somebody who pushes the robot. */
  push?: PushDef;
  /** A finger that pushes a force sensor on an arm. */
  finger?: FingerDef;
  /** Things on the table that a hand picks up. */
  hold?: HoldDef;
  /** Placements that stop each other: a motor that turns one of them into another stalls. For a robot without the physics engine. */
  solid?: number[];
  /** Scenery that is stuck to a part and goes where it goes: [scenery, part], by placement. */
  stuck?: [prop: number, part: number][];
  /** Reels with pictures round them. */
  reels?: ReelsDef;
  /** Ports of motors: the world remembers where each of them was while a program was at work. */
  trail?: string[];
  /** A dial for somebody to turn. */
  dial?: DialDef;
  /** What the sticks knock on. With `notes` as well, there is one for each note, in the same order, and one strip shows both. */
  drums?: DrumDef[];
  /** The notes this robot plays, from low to high: a strip shows every beep of the hub, each in its row. */
  notes?: NoteDef[];
  /** A slide for somebody to pull. */
  slide?: SlideDef;
  /** A lever for somebody to flip. */
  lever?: LeverDef;
  /** Cards to hold in front of a sensor. */
  cards?: Cards;
  /** Coloured tiles on the floor that visitors can change. */
  tiles?: TilesDef;
  /** Passengers who get on and off. */
  riders?: RidersDef;
  /** A figure in a saddle that can be thrown off. */
  saddle?: SaddleDef;
  /** Things that stand loose on the robot, one part of each: the world remembers when they fall. */
  towers?: number[];
  /** A ball that the robot throws, and a box to throw it into: the world remembers where each throw came down. */
  throws?: ThrowsDef;
  /** Balls that go round on a tray: the world counts the rounds of each. */
  rounds?: RoundsDef;
  /** A cube that is thrown about: the world notes how it lands. */
  die?: DieDef;
  /** Parcels to load. */
  freight?: FreightDef;
  /** Somebody who comes past. */
  passers?: PassersDef;
  /** "dynamic": the robot runs on the physics engine (gravity, contact, friction), so it can push and carry loose things. */
  engine?: "dynamic";
  /** Starter program for the programming step. */
  code?: string;
  controls: MotorControl[];
  mechanics?: MechanicDemo[];
  /** Labels shown on the model on a given step, e.g. port letters. */
  labels?: { step: number; text: string; pos: V3; kind?: "port" }[];
  camera: { pos: V3; target: V3 };
  /** The camera of the program page, when a robot goes far: all of the place it drives in. */
  programCamera?: { pos: V3; target: V3; /** The middle of the place it drives over, where things cast a shadow. Without it, that is the target. */ middle?: V3 };
  /** What the finished-build screen says. */
  done?: string;
  programs: ProgramDef[];
  components: Component[];
  /** Live numbers of this robot, instead of the general ones for slides. */
  readouts?: (w: World) => { label: string; value: string }[];
  /** Parts that are meant to swing or roll freely (a caster, a pendulum), by placement. */
  free?: number[];
  /** Light parts that a friction pin holds where they are put, by placement. */
  still?: number[];
  /** One part of everything that is built of parts, but lies or sits loose on the rest. Needs `engine: "dynamic"`. */
  loose?: number[];
}
