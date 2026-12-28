---
title: Write and run a program
description: The editor, the hub modules that work here, and what each call really does.
---

Programs are written in Python and run in the browser, on a simulated hub. The hub is the box with the computer in it. Its six ports, A to F, are the sockets for motors and sensors. The names are the same as on the real hub, so you can [deploy a program directly to a SPIKE Prime 3 hub](#deploy-to-a-real-hub) over Bluetooth or USB with one button, or copy it into the hub's own coding app, LEGO® Education SPIKE™.

## A first program

Open the rover's [Stop at the box](/app/#/code/R01), or paste this into it:

```python
from hub import port
import motor_pair, distance_sensor, runloop

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)

async def main():
    motor_pair.move(motor_pair.PAIR_1, 0, velocity=400)
    while True:
        d = distance_sensor.distance(port.D)   # mm, -1 = nothing seen
        if 0 < d < 120:
            break
        await runloop.sleep_ms(20)
    motor_pair.stop(motor_pair.PAIR_1)
    print("stopped", distance_sensor.distance(port.D), "mm from the box")

runloop.run(main())
```

Press **Run**, or ⌘↵ (Ctrl+Enter). **Stop** or Esc ends it. **Reset world** puts the robot back at its start.

## What the lines do

- The `import` lines fetch the names the program uses: the ports, the motors, the sensor.
- `motor_pair.pair` says which two motors are the wheels, the left one first.
- `async def main()` holds the program itself, and `runloop.run(main())` at the end starts it.
- `motor_pair.move` starts both wheels. The `0` is the steering, straight ahead, and `400` is the speed in degrees per second. The program goes on at once, while the wheels turn.
- `while True:` repeats what is under it: measure, stop repeating when the box is closer than 120 mm, wait 20 thousandths of a second. The sensor gives −1 when it sees nothing, and `0 < d` keeps that from counting as close.
- `motor_pair.stop` runs once the loop has ended.
- `print` writes a line in the console, below the robot.

`await` means: wait here until this is done. After a motor call, that is when the simulated motor has got there. After `sleep_ms`, it is when the time is up. A loop that waits for something needs an `await` inside, as above. Without one, Python never gives control back and the page freezes.

## The editor

- Python itself is CPython, compiled to run in a browser ([Pyodide](https://pyodide.org/)).
- While you type, the editor suggests names, shows what a call needs, and underlines mistakes in the grammar, such as a missing bracket. A misspelt name shows only when the program runs.
- Click an orange number to change it with a slider. The Tune panel says what it means, for example how many centimetres a wheel angle is.
- The console says what the hub did, with simulation times. **Hub ports** shows live motor angles and what the sensors see.
- The barrier and turnstile has a card reader. Its visitors come by themselves, once the program looks at the reader. The buttons under the robot hold up a card of your own, and then the visitors stay away until the next run. The hungry frog's flies work the same way, and so do the cards for rock, paper, scissors and for the puppy. At the toaster, a finger presses the button by itself, and the button under the robot presses it for you. At the purring cat a hand comes to stroke it or to poke it, and the buttons under the robot choose which. The stacking game's button works the same way, and a hand you don't see puts in the next block. At the scale somebody puts three blocks on the tray, one after the other, once the program reads how the hub leans. The buttons under the robot put on the one you choose, or take it off. At the curling stone somebody gives three pushes, one after the other, once the program reads the motor. The first comes after about 2 seconds, unless you choose a push of your own with the buttons under the robot. At the safe somebody turns the dial, once the program reads its motor, and the buttons from 0 to 9 dial numbers of your own. At the fruit machine somebody pulls the lever, once the program reads its motor, and the button under the robot pulls it for you. A cat and a hand come past the burglar alarm, once the program looks at the distance sensor. Two cats walk through the sliding door in the same way, and the drummer gets a hand to play for. Buttons under the robot send them past too, and hold up the cards. After you have sent somebody, the others stay away until the next run.
- At the ball seesaw the buttons under the robot choose whether one ball goes round or two. You can press them while a program runs: somebody lays the second ball on the tray or takes it off. Your choice stays when you run the program again. The goal of a program is only about balls that were on the tray from its start.
- At the sled dog the buttons under the robot choose how many parcels lie on the sled. You can press them while a program runs. Your choice stays when you run the program again.
- At the dice roller somebody puts the cube into the cage at every start, any side down. So the same program rolls something else each time.
- At the helping hand somebody puts the next thing on the table when the hand is up and the finger is open. The buttons under the robot choose which one, or let them come in turn. Your choice stays when you run the program again. While a program runs, a thing that the finger has touched stays until it has been lifted and put down again.
- At the slide trombone somebody plays a song, once the program looks at the mouthpiece. Under the robot there is a slider that moves the slide, and a button that blows until you press it again, so you can pull while it blows. Once you have used either of them, both are yours until the next run.
- At the rodeo bull, somebody presses the button when the rider has fallen off. The button under the robot presses it too, and after that you are the only one who does until the next run. Each run starts with the rider back in the saddle.
- Under the robot, the treasure hunter has a small map of its coloured tiles. Each press lays another colour at that place, or none. Your tiles stay when you run the program again, and **Put back** lays them as they were.
- Under the brick record player there is a round map of its bricks, as they lie at the start, seen from above. Each press lays another brick at that place, or none, and they stay like the tiles. A strip in the picture shows the last six seconds of notes: the higher the note, the higher its row. On a phone, hide the console to see the strip.
- Under the hopper you choose its legs. Each kind keeps the time it last took for the track, until you leave the page. You can change the legs when no program is running.
- Under the lift there is a call button for each floor. People in the simulation press them too, and a press of yours takes the place of the next one of theirs. If the program misses yours, theirs comes after all.
- Under the little bus there are two buttons for each passenger: the stop where they get on, and the one where they get off. A passenger can also stay at home. Choose before you press Run: once the bus has moved, a new choice counts from the next run. It stays when you run the program again, and **Put back** makes it as it was.
- The drummer's knocks make a sound, and a strip in the picture shows the last four seconds of them. Dots one above the other were knocks at the same time. The xylophone player has one strip for its strikes and its notes, six seconds long: a white dot is a strike, and the coloured stripe next to it is the hub's beep.
- When a program draws with the line graph, the graph appears in the picture.
- The delivery cart has a program that is broken on purpose. The **Hints** panel below its code says for each mistake what goes wrong, then where to look, then the answer, one press at a time.
- **2×** runs the simulation twice as fast.
- Your edits are saved in this browser. **Reset code** brings the original back.

## Modules

A module is a group of commands that a program fetches with `import`. This is the whole list. Anything else from the real hub is not here.

### hub

| Call | In the simulator |
|---|---|
| `port.A` … `port.F` | The six ports. |
| `light_matrix.write(text)` | Shows the whole text at once. With `await`, the program waits as long as the text would take on the hub. Brightness is ignored. |
| `light_matrix.clear()` | Clears it. |
| `light_matrix.show_image(image)` | Shows a built-in picture. Only `IMAGE_HEART`, `HAPPY`, `SMILE`, `SAD`, `ANGRY`, `ASLEEP`, `YES`, `NO` and `ARROW_N` are known. They are drawn close to the hub's own, not light for light. |
| `light_matrix.set_pixel(x, y, intensity)` | Sets one light. `x` counts from the left and `y` from the top, both 0 to 4. `intensity` is the brightness, 0 to 100, drawn in ten steps. It takes the place of a text. |
| `light_matrix.show(pixels)` | Sets all 25 lights at once, from a list of 25 brightnesses, row by row from the top left. The app draws the lights orange so that they stand out. On the real hub they are warm white. |
| `light_matrix.set_orientation(top)` | Turns what the lights show. `top` is the side of the hub that becomes the top: `orientation.UP`, `RIGHT`, `DOWN` or `LEFT`, after `import orientation`. `UP` is the end with the USB socket, and a program starts with it. Here `LEFT` is the side with ports A, C and E. |
| `light_matrix.get_orientation()` | The side that is the top now, from 0 to 3 in the order above. |
| `sound.beep(freq, duration, volume)` | Plays a beep. With `await`, the program waits until it ends; without, it goes on while the beep sounds. The hub plays one tone at a time, so a new beep ends the one before. |
| `sound.stop()` | Ends the beep that sounds now. |
| `motion_sensor.tilt_angles()` | Three angles of the hub, in tenths of a degree. Yaw is which way it faces, and is larger after a turn to the left. Pitch is larger when its front goes up, and roll when its left side goes up. |
| `motion_sensor.reset_yaw(angle)` | Makes the way it faces now count as `angle`, also in tenths of a degree. |
| `motion_sensor.stable()` | Always `True`. |
| `button.pressed(button.LEFT)` | For how many milliseconds the left button of the hub has been pressed, and 0 while it isn't. `button.RIGHT` is the right one. The program page of the [lift](/app/#/robot/lift) has buttons that press them. On the other robots nobody does. |
| `hub.config["module_tunnel"]` | Bidirectional byte tunnel (`callback(fn)` and `send(bytes)`) used to receive live [PS5 controller relay](#ps5-controller-relay) packets in both the simulator and on a real SPIKE Prime 3 hub. |

### motor

| Call | In the simulator |
|---|---|
| `run(port, velocity)` | Turns until stopped. Degrees per second. Above 0 is clockwise, looking at the front of the motor. |
| `stop(port)` | Stops, and holds its place. With `stop=motor.COAST` it lets go instead, on a robot whose motor can be turned by its wheels: the curling stone. |
| `run_for_degrees(port, degrees, velocity)` | Turns by this many degrees. Use with `await`. |
| `run_for_time(port, ms, velocity)` | Turns for this long, in thousandths of a second. Use with `await`. |
| `run_to_relative_position(port, position, velocity)` | Turns until the counted angle is `position`. Use with `await`. |
| `run_to_absolute_position(port, position, velocity, direction=…)` | Turns until the disc on the front of the motor is at the angle `position`, from −180 to 179. Use with `await`. Takes `CLOCKWISE`, `COUNTERCLOCKWISE` or `SHORTEST_PATH`. |
| `relative_position(port)`, `reset_relative_position(port, position)` | The first gives the counted angle: how far the motor has turned, where turning back counts down. It goes on past 360°. The second sets the count to `position`, for example 0. |
| `absolute_position(port)` | The angle of the disc on the front of the motor, −180 to 179. Here it is 0 at the start. After a full turn it is the same again. |
| `velocity(port)` | The speed the motor has got up to by now. It is worked out, not measured. Only at the curling stone, while the wheels turn the motor, is it measured. |

### motor_pair

| Call | In the simulator |
|---|---|
| `pair(pair, left, right)` | Call it first. `PAIR_1` to `PAIR_3`. |
| `unpair(pair)` | Accepted, does nothing. |
| `move(pair, steering, velocity=360)` | Drives until stopped. Steering 0 is straight. Above 0 it goes to the right, below 0 to the left, and 100 or −100 spins on the spot. |
| `move_tank(pair, left_velocity, right_velocity)` | A speed for each wheel. |
| `move_for_degrees(pair, degrees, steering, velocity=360)` | Drives until the faster wheel has turned this far. Use with `await`. |
| `move_tank_for_degrees(pair, degrees, left_velocity, right_velocity)` | The same, with a speed for each wheel. Use with `await`. |
| `move_for_time(pair, ms, steering, velocity=360)` | Drives for this long, in thousandths of a second. Use with `await`. |
| `stop(pair)` | Stops both. |

### distance_sensor

| Call | In the simulator |
|---|---|
| `distance(port)` | Millimetres to the nearest thing in front of it, or −1 if nothing is between 50 mm and 2 m. |
| `show(port, pixels)`, `clear(port)` | Accepted, do nothing. |

### color_sensor

| Call | In the simulator |
|---|---|
| `color(port)` | The colour in front of it, as one of the names in `color`, or −1 for none. |
| `reflection(port)` | How light it is, 0 to 100. |
| `rgbi(port)` | Red, green, blue and brightness, 0 to 1024. |

### force_sensor

| Call | In the simulator |
|---|---|
| `force(port)` | Tenths of a newton on the button, 0 to 100. |
| `pressed(port)` | `True` while something presses it. |
| `raw(port)` | A finer number than `force`, on a scale of its own. |

### runloop

| Call | In the simulator |
|---|---|
| `run(main())` | Starts the program. Give it several `async` functions and they run side by side. |
| `sleep_ms(ms)` | Waits in simulation time. Use with `await`. |
| `until(function, timeout=0)` | Waits until `function` gives `True`, and checks every 10 thousandths of a second. After `timeout` thousandths of a second it stops waiting and gives `False`. 0 means no limit. Use with `await`. |

### time

| Call | In the simulator |
|---|---|
| `ticks_ms()` | A stopwatch: thousandths of a second, by the simulator's clock. |
| `ticks_diff(end, start)` | The thousandths of a second from `start` to `end`. On the real hub the stopwatch starts again from 0 after a while, and this still gives the right answer. |

### color

The colours that `color_sensor.color` can give, such as `color.RED` and `color.WHITE`. Each is a number.

### app

After `from app import linegraph` or `from app import bargraph`. The graph appears in the picture of the robot, where the hub's own app would show it.

| Call | In the simulator |
|---|---|
| `linegraph.show(fullscreen)`, `linegraph.hide()` | Show the graph or hide it. `fullscreen` makes no difference here. |
| `linegraph.plot(color, x, y)` | Puts a point on the line of this colour and joins it to the last one. |
| `linegraph.clear(color)`, `linegraph.clear_all()` | Rub out one line, or all of them. |
| `linegraph.get_max(color)`, `get_min`, `get_last`, `get_average` | A number from the heights of a line's points. Use with `await`. Without any points it is 0. |
| `bargraph.show(fullscreen)`, `bargraph.hide()` | Show the bars or hide them. `fullscreen` makes no difference here. |
| `bargraph.change(color, value)` | Makes the bar of this colour higher by this number, or lower by a negative one. |
| `bargraph.set_value(color, value)` | Makes the bar as high as this number. The bars stand in the order in which the program first names their colours. |
| `bargraph.get_value(color)` | How high the bar is. Use with `await`. Without a bar it is 0. |
| `bargraph.clear_all()` | Takes every bar away. |

## How motors speed up and stop

Calls that end by themselves, such as `run_for_degrees`, also take `acceleration`, `deceleration` and `stop` by name, for example `acceleration=500`. `run`, `move` and `move_tank` take only `acceleration`. Acceleration and deceleration work as on the hub: 1000 degrees per second, each second, unless you say otherwise, and 10000 at most. `run_for_time` and `move_for_time` ignore `deceleration`: they stop at once when the time is up. The large motor turns 1050 degrees per second at most, the medium one 1110. Apart from `motor.stop`, the calls ignore the argument `stop=`: a simulated motor holds its place at the end. When a program ends, the curling stone's motor is let go.

## When something is wrong

An error marks the line it came from. Using a motor or a sensor on an empty port gives `OSError: [Errno 19] ENODEV`, as on the hub: no device there. On the real robot, that usually means a cable is in the wrong port or not pushed in until it clicks.

## Deploy to a real hub

You can deploy any program straight to a physical **LEGO® Education SPIKE™ Prime** hub running stock SPIKE 3 firmware (no firmware flashing needed), using Chrome or Edge over HTTPS or `localhost`:

1. Turn on the hub and press its Bluetooth button so the blue ring blinks (or plug it in with a USB cable).
2. Open any program in the **Code** editor and pick the target hub slot (`Slot 0` to `Slot 19`) in the inline slot selector beside the deploy button.
3. Press **Deploy · Slot N**.

Robots Hub connects over the official SPIKE Prime 3 BLE service (`0000fd02-0000-1000-8000-00805f9b34fb`) or USB serial (115200 baud), clears the chosen slot, uploads `program.py` with a 4-byte aligned CRC-32 check, and starts it immediately. Hub `print()` output streams into the console, and **Hub ports** can switch to **Real hub** to read live motor positions, sensors and battery level. Press **Stop** at any time to stop the running program.

## PS5 controller relay

Open [Controller & hub](/app/#/controller) from the sidebar (or click **Connect PS5** in the header of the Program or Code screen) to drive robots with a **PS5 DualSense** (or standard) game controller:

1. **Pair with your computer:** hold the small pill button top-left of the touchpad (**Create / Share**, above the D-pad) + the **PS logo** button in the center for 3 seconds until the lightbar flashes double-blue, then select *DualSense Wireless Controller* in your OS Bluetooth settings—or plug it in with a USB-C cable.
2. **Connect to Robots Hub:** click **Connect PS5 controller** (opens Chrome/Edge's WebHID device chooser for DualSense over USB-C or Bluetooth), or simply press any button on the controller so the browser wakes it via the Web Gamepad API.
3. Without a physical controller, turn on **Virtual / keyboard test** to drag the sticks with a mouse or drive with `WASD`, arrow keys, `Q`/`E`, and `Space`.
4. Open one of the RC starter projects (**Drive base RC**, **Steering car RC**, or **Minimal tunnel starter**) in the Code editor, pick your target hub slot (`Slot 0`–`19`), and press **Deploy · Slot N** to run it on your hub—or press **Run** to drive the 3D robot in the simulator first.

While a program is running on the hub and **Relay controller to hub** is enabled, the browser sends a compact 10-byte binary frame via SPIKE 3's **`TunnelMessage` (`0x32`)** at up to 20 Hz (plus a 250 ms heartbeat so hub programs can stop safely if the link drops). Frames are never sent while no program is running.

Unpack the 10-byte packet in MicroPython with `struct.unpack("<BBbbbbBBH", data[:10])`:

| Byte | Format | Field | Range |
|---|---|---|---|
| `0` | `B` | Magic byte | `0x47` (`'G'`) |
| `1` | `B` | Version | `1` |
| `2` | `b` | Left stick X (`lx`) | `−100` (left) to `+100` (right) |
| `3` | `b` | Left stick Y (`ly`) | `−100` (down) to `+100` (up) |
| `4` | `b` | Right stick X (`rx`) | `−100` (left) to `+100` (right) |
| `5` | `b` | Right stick Y (`ry`) | `−100` (down) to `+100` (up) |
| `6` | `B` | Left trigger (`l2`) | `0` to `100` |
| `7` | `B` | Right trigger (`r2`) | `0` to `100` |
| `8–9` | `H` | Button bitmask (`btns`) | Bits 0–15: ✕, ○, □, △, L1, R1, L2, R2, Create, Options, L3, R3, ↑, ↓, ←, → |

The same `hub.config["module_tunnel"]` callback runs unchanged in both the browser 3D simulator and on a real SPIKE Prime 3 hub.
