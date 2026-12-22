import { MORE } from "../parts/more";
import type { PartRef } from "../projects/types";

/** What the parts library says about each kind of part. */
export type PartCat = "Electronics" | "Beams" | "Frames" | "Connectors" | "Axles" | "Gears" | "Wheels" | "Panels" | "Bricks & plates" | "Other";
export const PART_CATS: PartCat[] = ["Electronics", "Beams", "Frames", "Connectors", "Axles", "Gears", "Wheels", "Panels", "Bricks & plates", "Other"];

interface Info {
  cat: PartCat;
  desc: string;
  tip: string;
  size?: (a: Record<string, string | number>) => string;
  connects: string;
  mechanisms?: string[];
}

const INFO: Record<string, Info> = {
  hub: {
    cat: "Electronics", connects: "Pins in the holes on all sides; 6 ports A–F",
    size: () => "7 × 11 × 4 holes",
    desc: "The computer and battery. Runs your program, powers the motors and reads the sensors.",
    tip: "In the forklift it is also the body: the side beams, motors and mast all pin onto it.",
  },
  motorM: {
    cat: "Electronics", connects: "Axle in the round rotor; pins in the body's holes", mechanisms: ["wheel", "diff"],
    desc: "A compact motor with a built-in rotation sensor. It knows its angle to the degree.",
    tip: "Two of them drive the forklift. Mount them mirror-image so both rotors face outwards: left on A, right on B.",
  },
  motorL: {
    cat: "Electronics", connects: "Axle in the round rotor; pins in the body's holes", mechanisms: ["rack"],
    desc: "The strongest motor in the set. It drives the lift.",
    tip: "Use it where you need force more than speed. Plug it into port C.",
  },
  distance: {
    cat: "Electronics", connects: "Pins in the holes at its ends",
    desc: "Measures how far away an object is with ultrasound, from 5 cm to 2 m. The two eyes also light up.",
    tip: "Point it straight ahead at the height of the thing you want to find. Plug it into port D.",
  },
  beam: {
    cat: "Beams", connects: "Pins and axles through any hole", mechanisms: ["guide", "fourbar"],
    size: a => `${a.n} holes`,
    desc: "A straight beam. The backbone of frames, side rails and the mast.",
    tip: "Count holes, not studs. Two pins between two beams lock them; one pin lets them swivel.",
  },
  lbeam: {
    cat: "Beams", connects: "Pins and axles through any hole",
    size: a => `${a.a} × ${a.b} holes, bent 90°`,
    desc: "A beam bent at a right angle. Turns a corner without extra connectors.",
    tip: "The forklift uses them as front legs, mast feet and forks.",
  },
  pin: {
    cat: "Connectors", connects: "Two beam holes",
    size: () => "2 holes long",
    desc: "A friction pin. Holds two beams together and grips so they don't swing.",
    tip: "Push until the collar sits flush. Pull it out with the end of an axle if it's stuck.",
  },
  longPin: {
    cat: "Connectors", connects: "Three beam holes", size: () => "3 holes long",
    desc: "A longer friction pin that goes through three layers.",
    tip: "Use it to join a beam to two others at once.",
  },
  axlePin: {
    cat: "Connectors", connects: "A beam hole on one side, a cross hole on the other",
    desc: "Half pin, half axle. Fixes a part so it cannot spin.",
    tip: "Use it to fix a wheel or gear to a beam without a long axle.",
  },
  bush: {
    cat: "Connectors", connects: "Slides onto an axle", size: () => "1 hole",
    desc: "A small collar that stops an axle from sliding out, or spaces parts apart.",
    tip: "Put one outside each free wheel so it stays on its axle.",
  },
  axle: {
    cat: "Axles", connects: "Cross holes lock it; round holes let it spin", mechanisms: ["wheel"],
    size: a => `${a.length} holes long`,
    desc: "A cross-shaped rod that carries turning parts: wheels, gears, rotors.",
    tip: "Hold one next to a beam to read its length in holes. Yellow ones are 3, black ones 4.",
  },
  gear: {
    cat: "Gears", connects: "Axle through the cross hole", mechanisms: ["rack", "gear"],
    size: a => `${a.teeth} teeth`,
    desc: "A gear that turns with its axle and meshes with other gears or a rack.",
    tip: "A small gear driving something big turns slower but pushes harder.",
  },
  rack: {
    cat: "Gears", connects: "Axles through its cross holes, pins at the ends", mechanisms: ["rack"],
    size: a => `${a.n} holes long`,
    desc: "A straight strip of gear teeth. A turning gear pushes it along.",
    tip: "Fix it to the carriage with its teeth facing the motor's gear, and check the teeth mesh along its whole length.",
  },
  wheel: {
    cat: "Wheels", connects: "Axle through the cross hole", mechanisms: ["wheel", "diff"],
    size: a => `${a.d} mm across`,
    desc: "A wheel with a rubber tyre for grip.",
    tip: "One turn moves the robot forward by the tyre's circumference: π × diameter.",
  },
  beam2: {
    cat: "Beams", connects: "An axle in one hole, a pin in the other", size: () => "2 holes long",
    desc: "A short arm. On an axle it is a crank: the pin in its round hole goes round the axle.",
    tip: "The pin is one hole from the axle, so it moves a rod by two holes.",
  },
  link: {
    cat: "Beams", connects: "Pins in the holes at its ends", size: () => "5 holes between its ends",
    desc: "A thin link, free to swing on the pins at both ends.",
    tip: "It reaches as far as a beam with 6 holes, and has none in between.",
  },
  hframe: {
    cat: "Frames", connects: "Pins in its holes", size: () => "3×5 holes",
    desc: "A stiff frame in the shape of an H.",
    tip: "Two beams pinned to it stay parallel.",
  },
  qrack: {
    cat: "Gears", connects: "Pins and axles in its holes; its teeth mesh with a gear", size: () => "a quarter of a circle, 10 holes from its middle",
    desc: "A curved rack. Four of them make a ring that a gear turns.",
    tip: "Its position is the middle of the circle, not the part itself.",
  },
  pulley: {
    cat: "Wheels", connects: "Axle through the cross hole; a belt round it",
    desc: "A wheel with a groove. A belt round two of them turns both the same way.",
    tip: "A belt can slip, so use gears where the position matters.",
  },
};

Object.assign(INFO, {
  smoothPin: { cat: "Connectors", connects: "Two beam holes", size: () => "2 holes long", desc: "A pin without friction ridges. What it joins swings freely.", tip: "Use it wherever something has to turn. Black pins drag." },
  smoothLongPin: { cat: "Connectors", connects: "Three beam holes", size: () => "3 holes long", desc: "The long pin without friction ridges.", tip: "A hinge through three layers." },
  smoothAxlePin: { cat: "Connectors", connects: "A beam hole on one side, a cross hole on the other", desc: "Half axle, half free pin.", tip: "Carries a gear or wheel that turns on a beam." },
  axlePin3: { cat: "Connectors", connects: "A beam hole on one side, two cross holes on the other", size: () => "3 holes long", desc: "One hole of friction pin, two of axle.", tip: "Fixes a thick part, or a gear and a bush." },
  halfBush: { cat: "Connectors", connects: "Slides onto an axle", size: () => "½ hole", desc: "A collar half as long as a bush.", tip: "Fills half a hole, next to a pulley or a narrow wheel." },
} satisfies Record<string, Info>);
for (const [part, m] of Object.entries(MORE)) INFO[part] = { cat: m.cat, desc: m.desc, tip: m.tip, connects: m.connects, size: m.size };

/** Parts that only appear in the library: what their kind of part is for. */
const BY_CAT: Record<PartCat, Omit<Info, "cat">> = {
  Electronics: { connects: "Pins in its holes; a cable to a hub port", desc: "A motor, sensor or the hub itself: the parts that make a robot move and sense.", tip: "Plug motors and sensors into any port A–F, then use that letter in your program." },
  Beams: { connects: "Pins and axles through its holes", desc: "A beam with round and cross holes. The beams make a robot's frame.", tip: "Count holes, not studs. Two pins between two beams lock them; one pin lets them swivel." },
  Frames: { connects: "Pins in the holes round its edge", desc: "A rigid frame: stiffer than beams pinned together.", tip: "Use frames where things must not bend, like a chassis or a sliding carriage." },
  Connectors: { connects: "Beam holes, cross holes and axles", desc: "Joins beams, axles and other parts together, at an angle or in line.", tip: "Friction pins (black, blue) grip; smooth pins (grey, tan) let parts turn." },
  Axles: { connects: "Cross holes lock it; round holes let it spin", desc: "A cross-shaped rod that carries turning parts: wheels, gears, rotors.", tip: "Hold one next to a beam to read its length in holes." },
  Gears: { connects: "Axle through the cross hole", desc: "Gears pass turning from one axle to another, faster or slower.", tip: "Small driving big: slower and stronger. Big driving small: faster and weaker." },
  Wheels: { connects: "Axle through the cross hole", desc: "A wheel, tyre or roller.", tip: "One turn moves the robot forward by the circumference: π × diameter." },
  Panels: { connects: "Pins and axles in its holes", desc: "A flat or curved panel to close in a robot and give it a shape.", tip: "Add panels last, once the mechanism works: they are for looks and protection." },
  "Bricks & plates": { connects: "Studs on top, tubes or holes underneath", desc: "A brick, plate or tile with studs.", tip: "Bricks with holes let you mix studs with pins and axles." },
  Other: { connects: "", desc: "A special piece in the set.", tip: "" },
};

export const partInfo = (p: PartRef): Info => {
  if (p.part === "ld") { const cat = (p.args?.cat as PartCat) ?? "Other"; return { cat, ...(BY_CAT[cat] ?? BY_CAT.Other) }; }
  return INFO[p.part] ?? { cat: "Connectors", desc: "", tip: "", connects: "" };
};
export const partSize = (p: PartRef) => INFO[p.part]?.size?.(p.args ?? {}) ?? null;
