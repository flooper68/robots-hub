---
title: Write and run a program
description: The editor, the hub modules that work here, and what each call really does.
---

Programs are Python, run by CPython compiled to WebAssembly ([Pyodide](https://pyodide.org/)). The hub's own modules are reproduced on top of a simulated hub. The names and arguments follow the real hub, so a program can be copied into a Python project in the hub's coding app.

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

An `await` finishes when the simulated motor gets there, not when a timer runs out. A loop that waits for something needs an `await` inside, as above. Without one, Python never gives control back and the page freezes.

## The editor

- Completions, signatures and inline errors come from a Python language server running in the page.
- Click an orange number to change it with a slider. The Tune panel says what it means, for example how many centimetres a wheel angle is.
- The console says what the hub did, with simulation times. **Hub ports** shows live motor angles and the sensor.
- **2×** runs the simulation twice as fast.
- Your edits are saved in this browser. **Reset code** brings the original back.

## Modules

This is the whole list. Anything else from the real hub is not here.

### hub

| Call | In the simulator |
|---|---|
| `port.A` … `port.F` | The six ports. |
| `light_matrix.write(text)` | Shows the text on the hub. Brightness and timing arguments are ignored. |
| `light_matrix.clear()` | Clears it. |
| `light_matrix.show_image(image)` | Accepted, but the picture isn't drawn: you see its name as text. |
| `light_matrix.set_pixel(x, y, intensity)` | Accepted, does nothing. |
| `sound.beep(freq, duration, volume)` | Plays a beep. Use with `await`. |
| `motion_sensor.tilt_angles()` | Yaw, pitch and roll of the hub, in tenths of a degree. Turning left makes yaw larger. |
| `motion_sensor.reset_yaw(angle)` | Makes the way it faces now count as `angle`. |
| `motion_sensor.stable()` | Always `True`. |

### motor

| Call | In the simulator |
|---|---|
| `run(port, velocity)` | Turns until stopped. Degrees per second. |
| `stop(port)` | Stops. |
| `run_for_degrees(port, degrees, velocity)` | Use with `await`. |
| `run_for_time(port, ms, velocity)` | Use with `await`. |
| `run_to_relative_position(port, position, velocity)` | Use with `await`. |
| `run_to_absolute_position(port, position, velocity, direction=…)` | Use with `await`. Takes `CLOCKWISE`, `COUNTERCLOCKWISE` or `SHORTEST_PATH`. |
| `relative_position(port)`, `reset_relative_position(port, position)` | The counted angle. |
| `absolute_position(port)` | The angle on the dial, −180 to 179. |
| `velocity(port)` | The speed the motor was told, not a measurement. |

### motor_pair

| Call | In the simulator |
|---|---|
| `pair(pair, left, right)` | Call it first. `PAIR_1` to `PAIR_3`. |
| `unpair(pair)` | Accepted, does nothing. |
| `move(pair, steering, velocity=360)` | Drives until stopped. Steering 0 is straight, ±100 spins on the spot. |
| `move_tank(pair, left_velocity, right_velocity)` | A speed for each wheel. |
| `move_for_degrees(pair, degrees, steering, velocity=360)` | Use with `await`. |
| `move_tank_for_degrees(pair, degrees, left_velocity, right_velocity)` | Use with `await`. |
| `move_for_time(pair, ms, steering, velocity=360)` | Use with `await`. |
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
| `run(main())` | Starts the program. Several coroutines run side by side. |
| `sleep_ms(ms)` | Waits in simulation time. Use with `await`. |
| `until(function, timeout=0)` | Checks every 10 ms. Returns `False` on timeout. |

### color

The names from `color.BLACK` to `color.WHITE`, so that programs importing them run.

## How motors speed up and stop

`acceleration` and `deceleration` work as on the hub: 1000 degrees per second, each second, unless you say otherwise, and 10000 at most. The large motor turns 1050 degrees per second at most, the medium one 1110. `stop` is accepted and ignored: a simulated motor always holds its place.

## When something is wrong

An error marks the line it came from. Using a motor or a sensor on an empty port gives `OSError: [Errno 19] ENODEV`, as on the hub: no device there. On the real robot, that usually means a cable is in the wrong port or not pushed in until it clicks.
