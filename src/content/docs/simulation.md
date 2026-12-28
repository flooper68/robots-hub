---
title: How the simulation works
description: How the app gets from holes and pins to a robot that moves.
---

No motion is animated by hand. The app looks at which holes the pins and axles go through, works out what can turn or slide, and lets the motors drive the rest.

## An example

The [windmill](/app/#/robot/windmill)'s gear train, the way the app sees it:

1. A cross-shaped axle goes through the cross hole of the motor. They can only turn together.
2. The 36-tooth gear is on the same axle, so it turns with the motor.
3. A 12-tooth gear sits three holes further up. The two gears' teeth meet there, so one drives the other: three turns for one, the other way round.
4. Its axle goes through round holes in the tower, so it can turn there. The sails are locked to it.

Nobody wrote down that the sails turn three times as fast. Move the small gear one hole away and they stand still.

## Connectors

Every part declares where it can connect: round holes, cross holes, pins, axles, gear teeth, racks, wheels, pulleys, and the point a sensor looks from. Positions are on the hole grid, where 1 is 8 mm.

## Joints

When two connectors line up, they make a joint:

| Connection | Result |
|---|---|
| Axle in a cross hole | Locked together |
| Pin in a round hole | A hinge |
| Axle in a round hole | Turns and slides. A bush, gear or wheel beside the hole stops the sliding |
| Two hinges on different lines | Locked |
| Two beams side by side, not held otherwise | They slide along each other |
| Motor rotor | A driven hinge, the only input |
| Gear on a gear or a rack | One drives the other |
| Wheel on the floor | Rolls |

Parts locked together become one rigid body. The [model check](/app/#/audit) shows the bodies and joints found for every model. It also lists pins that aren't in a hole and parts that overlap.

## Exact kinematics

Kinematics means working out movement without asking about forces. Most of the models move this way. It answers one question: given the motor angles, where is everything?

- Gears, belts and racks follow their ratio exactly.
- In a linkage the bars form a closed loop. For every picture, the app tries small changes of the angles until every pin is back in its hole.
- Driven wheels move the robot by how far they turn. They never slip.
- The delivery cart is an exception: with its fork straight, its front wheels can turn against the small ones at the back. The app then takes the movement that fits all the wheels best, and the front wheels slip.
- A slide stops where its rack runs out of teeth, or where a part would go through the floor. The motor then stalls.
- On a mechanism's own page, a move that would push one part through another is refused, like a jam. The robots don't have this check while they drive.

The forklift's pallet is a special case. When the forks rise into it from below, it rides with them, and it stays where it is put down. It can't tip or slide off.

The robot arm's block is another. One finger pushes it along the table. Two fingers from opposite sides hold it, and then it goes where the hand goes. The motor can't close the fingers any further. When they open, the block drops straight down. It doesn't slip, tip or bump into anything, and its weight doesn't pull on the arm.

There is no weight, no friction and no force in any of this. The numbers on some pages, such as the force at the end of a lever, are worked out beside it.

## Rigid-body physics

Some things only work because of gravity and contact: a catapult, a ratchet, a slipping clutch, a robot that pushes or walks. Those run on [Rapier](https://rapier.rs/), a physics engine. A mechanism that does says **Gravity + contact** at the top of its page. The robots that do are the big wheel, the pirate ship, the useless box, the gate, the scale, the curling stone, the motorbike, the stacking game, the woodpecker, the rabbit, the hopper, the grabber, the colour sorter, the walker, the sea turtle, the rodeo bull, the earthquake table, the ball seesaw, the dice roller, the sled dog, the skier, the ball thrower and the dart launcher.

- The hinges and slides come from the same connections.
- Every part is solid, made of simple boxes, cylinders and balls. Parts collide with each other and the floor.
- Parts have about their real weight: the hub 160 g, a large motor 64 g, a beam a quarter of a gram for each hole.
- Motors turn with a limited torque, 18 N·cm for the large one and 8 for the medium one, and less the faster they already turn. A heavy load slows them, and a jam holds them.
- Pins and axles turn almost without friction in their holes. The scale's pivot is the exception, see [below](#the-hub).
- Wheels grip by friction, so a robot skids a little when it turns on the spot.
- The 56 and 88 mm tyres are round from side to side, like the real ones. Something that stands on two of them, one behind the other, falls over.
- Gears and belts are still pushed to their ratio, not driven tooth by tooth. In the slipping clutch, the belt slips above a set torque.
- The engine takes 600 steps per simulated second.

## The hub

The simulated hub keeps the angle of each motor and a clock. Each frame it moves the motors, gives the angles to the mechanism, and reads back how far they got. A move is done when the motor is there. When a motor is blocked for about a third of a second, a move such as `run_for_degrees` gives up and the program continues. Between two frames a motor turns evenly, so a robot rides equally far on a slow screen and on a fast one.

The distance sensor sends a ray from each eye into the scene and reports the nearer hit. The colour sensor looks at the first surface in front of it. The force sensor reports how far something has pushed its button in, or the bumper on it: beams locked to an axle in the button count in their whole width, so the tips of the beetle's feelers feel a wall too. A real button feels a push far out at a tip less than one in the middle. The motion sensor reads which way the hub faces and how it leans.

A motor that no program has turned yet holds its place, as if a brake were on. There are three exceptions. A hand can pull the lever of the fruit machine, and it stays where the hand leaves it until the motor turns it back. A hand or the arm can turn the motor under the lever of the useless box, and the friction in the motor keeps the lever where it was put. The wheels of the curling stone turn its motor, and the same friction slows the stone down. How strong that friction is in a real motor is our guess: 1 N·cm.

The rain on the windscreen of the car wipers is only for looking at. Drops land while a program is at work, the same ones each time, and a wiper clears the ones it passes over. No sensor sees them.

The [turtle](/app/#/robot/turtle)'s pen draws a line wherever its tip goes. Every run starts on a clean sheet. A program's goal is checked against that line. Sensors don't see it. The turtle's simulated wheels never slip, so its square closes to within 3 mm. Real wheels slip a little on paper. The text beside the program says which number to change then.

The card of the [pattern spinner](/app/#/robot/spinner) turns with its wheel, and the line turns with the card. The simulated pen has no play in its holder and doesn't rub, so a line that should close does. A real pen leans a little when the arm changes direction, so the two ends may not meet exactly.

The cat and the hand at the [burglar alarm](/app/#/robot/alarm) follow a fixed path. The hand pulls back when a moving part of the robot touches it, and takes a biscuit when nothing does. The cats at the [sliding door](/app/#/robot/door) follow a fixed path too, and one that a door touches runs back. For the sensor they are all plain boxes. A real cat is soft, and its fur may send back too little sound for the sensor to notice it.

The hand at the [purring cat](/app/#/robot/cat) presses the button on its head equally hard each time: 3 newtons for a gentle stroke and 8.4 for a hard poke. Your own hand is less regular, so print what the sensor measures and choose the limit from that. In the simulation the cat never falls over. A real one can, when the poke comes at a slant.

The bricks of the [brick record player](/app/#/robot/recordplayer) are plain colours without shine, and the sensor names each of them correctly. On the table a glossy stud or the light in the room can change what it sees, and two blues can look alike. Let the program print the colour of each brick first, and choose bricks that it can tell apart.

At the [drummer](/app/#/robot/drummer) a knock counts when a stick comes down on its drum, or to within about a millimetre of it, after it was lifted, while a program is at work. A slow touch counts as much as a hard one. The two sounds are made by the browser: a low one for the tyre and a high one for the beam. Your drummer will sound different.

The [xylophone player](/app/#/robot/xylophone) works the same way. A strike counts when the head comes down onto a bar within about half a hole of its middle, so the hammer may be 2 degrees off. Further off it counts as a miss, where a real hammer would still click on the edge of the bar. Sliding sideways onto a bar is no strike. Before each strike the hammer has to be lifted to at least 2 degrees above the bars. The bars only click, here and on the table, and the notes are beeps of the hub.

The bread in the [toaster](/app/#/robot/toaster) browns while a program is at work and the slice is down. It is golden after 3 seconds, dark after 7 and burnt after 10. Real bread takes a few minutes. We made those numbers up, and there is no heat in the simulator. A visitor's finger presses the button, unless you press it yourself on the page.

At the [stacking game](/app/#/robot/stacker) a hand has to put in the next block, so somebody in the simulation does that. They come when a program has opened both fingers, and let go when the fingers have closed. Until then the block passes through everything. After that it falls, slides and tips over like any loose thing. The blocks are plain boxes with the weight of the real part, so they have no holes that could catch on each other.

The three towers of the [earthquake table](/app/#/robot/quake) stand loose on it too. A tower counts as fallen when it leans by more than 45 degrees, or when it has gone over the edge. Here the parts have no play and the plates are flat, with no studs or holes that could catch a foot. So the tall tower falls at the same speed each time, a little above 500 degrees a second. Yours will fall at another speed, and not always at the same one. What should stay the same is that it falls first. Shaken much harder, the other two slide across the table before they tip, and then it is partly chance which one falls.

The ball of the [ball thrower](/app/#/robot/thrower) is held by nothing but the two tyres. They are as hard as the ball here, and the wheels keep turning evenly while they throw it. So a throw at the same speed lands within one or two centimetres of the last one. Yours will scatter more, because tyres are soft and motors slow down a little under load. That is why its program starts from two throws that you measure yourself. While a program is at work, a hand brings the ball back after each throw, as soon as the arm is at 0 again. On your table you do that, so give yourself a longer pause.

The paper dart of the [dart launcher](/app/#/robot/dart) flies through empty space. It weighs 4 grams, and nothing carries it or slows it down, so it moves like a thrown stone. One thing is added: above about 24 cm a second its fin turns the nose into the way it flies, as the air would do. A paper plane with wings would glide, and that doesn't exist here. The dart is stiff and exactly round. So most launches at the same angle land within a centimetre or two of each other, a little more when they are steep, and several centimetres when the wheels turn as fast as they can. A real dart is softer and the air slows it down, so yours will fall shorter and scatter more. The best angle should still be somewhere between level and steep.

The finger at the [strong arm](/app/#/robot/strongarm) pushes the button of the force sensor and nothing else. However hard it pushes, only the motor lifts the arm. Your own finger lifts a little too, so with a real arm the motor has less to do. The finger is soft: in the last two and a half degrees before the place where it wants the arm, a light push of 1 newton fades to nothing. It goes along with the arm by itself and never slips off the button. The motor holds and turns the arm evenly, however heavy the dumbbell is. A real large motor can hold about one and a half times this weight, so don't make it much heavier.

On the [ball seesaw](/app/#/robot/seesaw) the balls lie loose. They roll because the tray tips, and the walls lead them round. The simulator treats the tray as a smooth board. A real plate has holes that a slow ball stays in, so a sheet of paper has to lie on yours, and it must be flat. A crease or a table that isn't level changes how long a ball needs, and then the waiting times in your programs need to change too. The sensors take care of that by themselves.

The [sled dog](/app/#/robot/sleddog) walks and slips by friction alone. All its feet and the runners are as slippery as each other here, and the floor is a rather rough one. So the dog can pull a sled about as heavy as itself, and not much more. On a smooth table both the feet and the runners slip more easily, and on a carpet the runners may catch. Try with fewer or more parcels to find where yours begins to slip. The parcels lie firmly on the sled and can't fall off.

The hill of the [skier](/app/#/robot/skier) is as slippery as snow: its skis begin to slide on a slope of about 8.5°, and the hill has 15°. A board or a table rubs more, so make yours as steep as the skier needs. A low ridge between the skis keeps it straight, and yours needs one too.

In the [dice roller](/app/#/robot/dice) the cube is loose. How it falls, bounces and tips over follows from its weight, its edges and friction, and nobody has told the simulator which side should come up. In our tests of 384 single rolls it leaned on an edge or stood on a corner 7 times. Real dice do that now and then too. In a run of 100 rolls it once got stuck between the walls and stayed there for 31 rolls. The simulated sensor looks at one point. The real one sees a small round spot and, at its edge, a little of the floor. If yours mixes up two colours, print what it sees and choose other colours for the sides. Whether your own cube is fair depends on the cube: the wood is seldom equally heavy all over.

The bottle, the paper cup and the juice carton at the [helping hand](/app/#/robot/helpinghand) are held by friction alone. The finger pushes from one side and the button from the other, and both sides rub. We made the friction so strong that a thing hangs still when the finger pushes with at least its own weight: 1 newton for the bottle's 100 grams. With less it slips, and the closer the push is to the weight, the slower. A thing that gets more than it can bear gives way and stays dented. Its weight and how much it can bear are our numbers, not measured ones. A smooth or wet bottle needs a firmer grip than here. The things never tip over or turn in the hand, and nothing spills. The arm moves evenly, however heavy the thing is. Real sensors also show a few tenths of a newton more or less, so try small steps with yours.

The [hopper](/app/#/robot/hopper) has a track with a clock. It starts when the nose is over the red line and stops when it is at the wall. How far the legs slip and how high the back goes depend on the grip of the floor, so on your own floor other legs may be the fastest.

The fingers at the [lift](/app/#/robot/lift) press for 0.3 seconds and don't wait for the program. If it isn't looking at that button just then, it misses the call, as on a real hub.

The rider of the [rodeo bull](/app/#/robot/bull) sits loose on its back, with the weight of the real parts. It counts as fallen when it is more than 3 holes from its place. Somebody in the simulation sees that and presses the button half a second later, but only while a program looks at the button. If the rider doesn't fall, they press after 30 seconds. All plastic is equally slippery here, and the parts have no play. Your rider may stay on longer or fall off sooner, so find your own numbers.

The [scale](/app/#/robot/scale) hangs on two smooth pins that rub a little, 0.2 N·cm together, so it comes to rest after one or two swings. That number is our estimate for a smooth pin that carries 300 g. When the hub hardly moves, the simulated pins let go, and the scale always settles at the right angle. Real pins hold it a little to one side, so a real scale can be up to about 3 grams out. Tap the table and it settles better. Somebody in the simulation puts the blocks on the tray, exactly in the middle. They wait until the hub and the arm have been at rest for a second and a half. A thing that lies nearer to the hub counts as lighter, and one further out as heavier.

The [curling stone](/app/#/robot/curling) is pushed by somebody in the simulation. Their hand comes when the stone has stood still for a moment while a program reads the motor. It carries the stone back to the line and pushes it 5 cm along, faster and faster, up to the speed of that push: 25, 40, 50 or 60 cm a second. After that only friction counts. The drag of the motor, a third of it behind the gears, takes away about 36 cm per second in each second, whether the stone is fast or slow. The wheels themselves roll without friction. So the distances on your floor will be different, and on a carpet much shorter. No two pushes of a real hand are the same.

At the [safe](/app/#/robot/safe) somebody in the simulation turns the dial by hand, at most three quarters of a turn a second, and stops exactly at each number. A real hand stops a little beside it, and the program rounds to the nearest number. They wait at a number until the program has read the motor for about a second and a half, and while the program looks away they wait too. The bolt and the door can't pass through each other, so a door motor that pushes against the bolt stalls. How hard it could push before a real beam bends is not simulated.

The [break dancer](/app/#/robot/dancer) turns at once when the program says so, and it never falls over. On a table its legs swing past the pose a little, and a fast start can make the plate rock. If yours does, make the speed and the acceleration smaller. When one leg runs into the other, its motor stops there, here and on the table. Here every run starts with the dancer facing you. On the table it starts wherever you left it, so turn it to the front first, with its cables hanging loose.

The slide of the [trombone](/app/#/robot/trombone) goes along its rails without rubbing, and somebody in the simulation stops it exactly on each note. Your hand stops a few millimetres beside it, and the program rounds to the nearest note. The real distance sensor can be a few millimetres out as well. If your notes change too early or too late, let the hub show what it reads with the slide in, and put that number in place of the 56. The hub plays one tone at a time, and here a new one takes over at once.

The reels of the [fruit machine](/app/#/robot/fruits) stop exactly where the program sends them. A real reel can stop a degree or two beside that, so before each play the program measures how far off it is and makes up for it. Which pictures come is decided by `random`, in the simulation and on a real hub. Somebody in the simulation pulls the lever a second after it is back up, but only while the program looks at its motor.

## The parts on screen

Shapes come from the LDraw library and are only for looking at and for measuring sizes. Movement uses the connectors. A shape that looks slightly off does not change how the robot moves. Whose shapes they are is on the [credits page](/credits/).
