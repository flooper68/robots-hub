/**
 * Where each mechanism turns up in real machines, and a little of its history:
 * shown as "Where it's used" on the mechanism's page.
 */
export interface Uses { examples: [string, string][]; history?: string }

export const USES: Record<string, Uses> = {
  gear: {
    examples: [["Electric screwdriver", "A fast little motor drives a gear train, so the bit turns slowly but with lots of force."], ["Car gearbox", "First gear is a small gear driving a big one, for pulling away from a stop."], ["Wind-up clocks", "Rows of gears share out the spring's force to the hands."]],
    history: "The oldest gear train we know is the Antikythera mechanism, a Greek astronomical calculator from about 2,100 years ago, found in a shipwreck. It has over 30 bronze gears.",
  },
  gearup: {
    examples: [["Egg beater", "Turning the big handle wheel once spins the small beater gears several times."], ["Wind turbine", "The blades turn slowly; a gearbox speeds that up for the generator."], ["Hand drill", "A big crank wheel drives a small gear on the drill bit, for speed."]],
  },
  idler: {
    examples: [["Reverse gear in a car", "An extra gear slides in between two others, and the wheels turn the other way."], ["Printers", "Idler gears carry the turn from one motor to rollers spread across the machine."]],
  },
  gear2: {
    examples: [["Winches and cranes", "Several stages multiply the force enough to lift a car with a small motor."], ["Robot arm joints", "Servo motors hide three or four gear stages inside a small box."], ["Kitchen mixers", "Two stages slow the motor down for kneading dough."]],
  },
  ladder: {
    examples: [["Mechanical clocks and watches", "A chain of gears, each with its own ratio, runs from the spring to the seconds, minutes and hours."], ["Music boxes", "A gear chain slows the spring so the tune plays at the right speed."]],
  },
  odometer: {
    examples: [["Car odometers", "Before digital dashboards, each number wheel turned the next one a tenth of a turn when it rolled over."], ["Water and gas meters", "Rows of dials, each ten times slower than the one before."]],
    history: "The Roman engineer Vitruvius described an odometer for carts about 2,000 years ago: gears dropped a pebble into a box for every mile travelled.",
  },
  clock: {
    examples: [["Every analogue clock", "The 'motion work' behind the dial slows the minute hand 12 times to drive the hour hand."], ["Car speedometers (old ones)", "A gear train turned the needle and the mileage counter from the gearbox."]],
    history: "Mechanical clocks with gear trains appeared in European church towers in the 1300s. Many only had an hour hand at first.",
  },
  rack: {
    examples: [["Car steering", "Turning the steering wheel turns a pinion, which pushes a rack left or right to steer the front wheels."], ["Mountain railways", "Cog railways climb slopes too steep for normal trains by gripping a toothed rack between the rails."], ["Sliding gates and camera lenses", "A small motor or knob turns a pinion along a straight rack."]],
    history: "The Pilatus Railway in Switzerland, opened in 1889, is still the steepest rack railway in the world: up to 48% slope.",
  },
  guide: {
    examples: [["Drawers", "Metal runners let a drawer slide in and out but not tip."], ["3D printers and CNC machines", "Smooth rails guide the print head precisely in one direction each."], ["Lifts", "Guide rails in the shaft keep the car moving straight up and down."]],
  },
  slowrack: {
    examples: [["Microscope focus", "A fine-focus knob drives the stage through extra gearing, so a full turn moves it a fraction of a millimetre."], ["Machine tools", "Hand wheels on lathes move the cutter slowly and precisely."]],
  },
  scissor: {
    examples: [["Scissor lifts", "Platforms that lift workers to ceilings fold flat for driving and open up to many metres high."], ["Car jacks", "A screw pulls the bottom of a diamond together, and the top rises."], ["Lazy tongs", "The grabbing toy and extending mirror arms use the same crossed bars."]],
  },
  parallel: {
    examples: [["Desk lamps", "Balanced-arm lamps keep the lamp head at the same angle wherever you move it."], ["Toolboxes", "Cantilever trays swing out and stay level, so nothing falls out."], ["Robot arms", "A parallel link keeps a gripper level as the arm lifts."]],
    history: "The Anglepoise lamp, designed by George Carwardine in 1932, made the parallelogram arm famous in homes and offices.",
  },
  toggle: {
    examples: [["Workshop toggle clamps", "Pushing the handle past the straight-line point locks the clamp shut with huge force."], ["Locking pliers", "A toggle linkage in the handles locks the jaws on a bolt."], ["Stone crushers", "Jaw crushers use a toggle to squeeze rock with enormous force."]],
  },
  crank: {
    examples: [["Car engines", "The same linkage run backwards: pistons push connecting rods, which turn the crankshaft."], ["Sewing machines", "A crank turns the motor's rotation into the needle's up-and-down."], ["Jigsaws and pumps", "Back-and-forth cutting and pumping, all from a spinning motor."]],
    history: "A Roman sawmill at Hierapolis, in what is now Turkey, used a crank and connecting rod to saw stone with a water wheel about 1,700 years ago.",
  },
  fourbar: {
    examples: [["Windscreen wipers", "A motor turns a crank, and linkages swing the wiper arms back and forth."], ["Oil pumps ('nodding donkeys')", "A turning crank rocks the big beam that pumps oil up from underground."], ["Your bike and legs", "Thigh, shin, crank and frame make a four-bar loop when you pedal."]],
  },
  drocker: {
    examples: [["Car steering", "The steering linkage between the front wheels is a double rocker, so the inner wheel turns more in a bend."], ["Folding mechanisms", "Pushchairs and folding tables lock open where a double rocker reaches its end."]],
  },
  pcrank: {
    examples: [["Steam locomotives", "Coupling rods link the driving wheels so they all turn together. The rods on each side are set a quarter turn apart so the engine never sticks."], ["Drafting machines", "Parallel links keep the ruler at the same angle as it moves across a drawing board."]],
  },
  watt: {
    examples: [["Car rear suspension", "A Watt's linkage keeps the rear axle centred under the car while it moves up and down over bumps."], ["Steam engines", "It guided the top of the piston rod straight up and down."]],
    history: "James Watt patented it in 1784 and wrote that he was prouder of it than of any of his other inventions.",
  },
  cheby: {
    examples: [["Walking machines", "Chebyshev used his linkages in a 'plantigrade machine' that walked on four legs."], ["Robot legs", "A Chebyshev linkage gives a foot a flat bottom to its step."]],
    history: "The Russian mathematician Pafnuty Chebyshev worked out these linkages in the 1850s, and showed his walking machine at the 1878 Paris World Fair.",
  },
  peaucellier: {
    examples: [["Early engines and pumps", "It guided piston rods along a perfectly straight line."], ["Ventilation of the Houses of Parliament", "In the 1870s a blowing engine there used a Peaucellier linkage."], ["Geometry teaching", "It's still the classic example of 'inversion' in maths."]],
    history: "Charles-Nicolas Peaucellier, a French army engineer, found it in 1864; Yom Tov Lipman Lipkin found it again on his own in 1871. Before that, people thought a perfect straight line from pins and bars alone might be impossible.",
  },
  pantograph: {
    examples: [["Copying and enlarging drawings", "Trace a picture with one point and a pen at another draws it bigger."], ["Engraving machines", "Keys, trophies and nameplates are engraved by tracing a big template."], ["Electric trains", "The diamond-shaped arm on the roof that touches the wire is called a pantograph after this linkage."]],
    history: "Christoph Scheiner, a German astronomer, described the pantograph for copying drawings in 1603.",
  },
  wheel: {
    examples: [["Robots and cars", "Counting wheel turns is how a robot knows how far it has driven."], ["Bicycle computers", "A magnet on the wheel counts turns, and the circumference turns them into distance."]],
    history: "The first wheels, in Mesopotamia about 5,500 years ago, were potter's wheels. Wheels on carts came a few hundred years later.",
  },
  diff: {
    examples: [["Robot vacuum cleaners", "Two driven wheels steer by speed difference, with a caster wheel to balance."], ["Wheelchairs", "Push one wheel harder and you turn."], ["Tanks and diggers", "Skid steering is the same idea with tracks."]],
  },
  belt: {
    examples: [["Car engines", "A belt drives the alternator, water pump and air conditioning from the crankshaft."], ["3D printers", "Toothed belts move the print head quickly and precisely."], ["Washing machines and treadmills", "A belt carries the motor's turn to the drum or the running belt."]],
  },
  claw: {
    examples: [["Robot grippers", "Factory robots pick parts up with geared jaws."], ["Grabber machines", "The claw in an arcade machine closes when its motor pulls the jaws in."]],
  },
  flap: {
    examples: [["Airport baggage halls", "Flaps and pushers send each suitcase down the right belt to its plane."], ["Recycling plants", "Sensors spot materials and flaps or air jets sort them."], ["Railway points", "A moving rail section sends a train onto one track or another."]],
  },
  catapult: {
    examples: [["Clay target throwers", "A spring-loaded arm flings clay discs for shooting practice."], ["Ball throwers for dogs", "Arm launchers and spinning-wheel launchers."], ["Aircraft carriers", "Catapults launch planes along the deck to flying speed in about two seconds."]],
    history: "The first catapults were built about 2,400 years ago for Dionysius the Elder of Syracuse, in Sicily.",
  },
  ratchet: {
    examples: [["Socket wrenches", "Turn one way and the bolt turns; swing back and it clicks freely."], ["Roller coasters", "The 'clack-clack' on the way up is a safety ratchet stopping the train from rolling back."], ["Cable ties and winches", "Teeth let the tie or rope go one way only."]],
  },
  cam: {
    examples: [["Car engines", "The camshaft's bumps open each valve at exactly the right moment."], ["Music boxes", "Pins on a turning drum lift the comb's teeth one by one."], ["Automata and toys", "Shaped cams make figures nod, wave and walk."]],
    history: "The engineer Ismail al-Jazari described camshafts in water-raising machines and automata in his book of 1206.",
  },
  clutch: {
    examples: [["Cordless drills", "The numbered ring sets a slipping clutch, so screws stop at the right tightness instead of breaking."], ["Robot joints and servos", "A slip clutch saves the gears if someone bends the arm by hand."], ["Toy construction gears", "Some gears have a clutch built in, to protect motors and fingers."]],
  },
};
