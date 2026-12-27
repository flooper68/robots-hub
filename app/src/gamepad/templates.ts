/**
 * Ready-to-run SPIKE Prime 3 MicroPython programs for PS5 DualSense remote control.
 *
 * Every program uses the official SPIKE Prime 3 tunnel API (`hub.config["module_tunnel"]`)
 * and our 10-byte `<BBbbbbBBH` controller packet, so the exact same code runs in both
 * the browser 3D simulator and on a real physical SPIKE Prime 3 hub over Bluetooth.
 */

export interface ControllerTemplate {
  id: string;
  title: string;
  subtitle: string;
  robotId: string;
  programRoute: string;
  controls: [string, string][];
  code: string;
}

export const RC_TEMPLATES: ControllerTemplate[] = [
  {
    id: "drive-rc",
    title: "Drive base RC (tank / forklift)",
    subtitle: "For Rover, Buggy, or Forklift: motors A + B drive, optional motor C lifts or grabs.",
    robotId: "rover",
    programRoute: "#/code/rc-drive-rc",
    controls: [
      ["Left stick ↑ / ↓", "Forward and reverse speed"],
      ["Right stick ← / →", "Steer left / right (or spin on the spot)"],
      ["R2 trigger", "Boost speed up to 900 °/s"],
      ["L1 / R1", "Turn Port C motor (e.g. forklift forks)"],
      ["✕ Cross", "Honk the hub speaker"],
    ],
    code: `from hub import port, light_matrix, sound
import hub, motor, motor_pair, runloop, struct, time

motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)
tunnel = hub.config["module_tunnel"]

# Latest PS5 controller state: sticks -100..100, triggers 0..100, 16-bit button mask
state = [0, 0, 0, 0, 0, 0, 0]
last_rx = time.ticks_ms()

def on_tunnel(data):
    global last_rx
    if len(data) >= 10 and data[0] == 0x47 and data[1] == 1:
        _, _, lx, ly, rx, ry, l2, r2, btns = struct.unpack("<BBbbbbBBH", data[:10])
        state[0], state[1], state[2], state[3] = lx, ly, rx, ry
        state[4], state[5], state[6] = l2, r2, btns
        last_rx = time.ticks_ms()

tunnel.callback(on_tunnel)

async def main():
    light_matrix.show_image(light_matrix.IMAGE_HAPPY)
    print("PS5 Drive RC ready (ports A + B)")
    horn_on = False
    has_aux = True
    aux_running = False
    while True:
        # Deadman stop: halt motors if no controller packet arrived in 600 ms
        if time.ticks_diff(time.ticks_ms(), last_rx) > 600:
            motor_pair.stop(motor_pair.PAIR_1)
            if aux_running:
                try:
                    motor.stop(port.C)
                except OSError:
                    has_aux = False
                aux_running = False
            await runloop.sleep_ms(50)
            continue

        lx, ly, rx, ry, l2, r2, btns = state
        top_speed = 500 + r2 * 4   # 500..900 deg/s with R2 boost
        throttle = (ly / 100) * top_speed
        turn = (rx / 100) * (top_speed * 0.75)

        left_v = int(max(-1000, min(1000, throttle + turn)))
        right_v = int(max(-1000, min(1000, throttle - turn)))

        if abs(left_v) < 25 and abs(right_v) < 25:
            motor_pair.stop(motor_pair.PAIR_1)
        else:
            motor_pair.move_tank(motor_pair.PAIR_1, left_v, right_v)

        # Optional Port C auxiliary motor (L1 / R1)
        if has_aux:
            try:
                if btns & (1 << 4):      # L1
                    motor.run(port.C, -260)
                    aux_running = True
                elif btns & (1 << 5):    # R1
                    motor.run(port.C, 260)
                    aux_running = True
                elif aux_running:
                    motor.stop(port.C)
                    aux_running = False
            except OSError:
                has_aux = False
                aux_running = False

        # Cross button (bit 0) = horn beep
        if (btns & 1) and not horn_on:
            horn_on = True
            sound.beep(660, 140, 80)
        elif not (btns & 1):
            horn_on = False

        await runloop.sleep_ms(30)

runloop.run(main())
`,
  },
  {
    id: "car-rc",
    title: "Steering car RC",
    subtitle: "For the Steering car: port A drives the rear axle, port B steers the front wheels (±30°).",
    robotId: "car",
    programRoute: "#/code/rc-car-rc",
    controls: [
      ["R2 / L2 triggers", "Accelerate forward / reverse (or Left stick ↑ / ↓)"],
      ["Left stick ← / →", "Steer front axle up to ±30°"],
      ["✕ Cross", "Horn beep"],
    ],
    code: `from hub import port, light_matrix, sound
import hub, motor, runloop, struct, time

tunnel = hub.config["module_tunnel"]
state = [0, 0, 0, 0, 0, 0, 0]
last_rx = time.ticks_ms()

def on_tunnel(data):
    global last_rx
    if len(data) >= 10 and data[0] == 0x47 and data[1] == 1:
        _, _, lx, ly, rx, ry, l2, r2, btns = struct.unpack("<BBbbbbBBH", data[:10])
        state[0], state[1], state[2], state[3] = lx, ly, rx, ry
        state[4], state[5], state[6] = l2, r2, btns
        last_rx = time.ticks_ms()

tunnel.callback(on_tunnel)

async def main():
    motor.reset_relative_position(port.B, 0)
    light_matrix.show_image(light_matrix.IMAGE_ARROW_N)
    print("PS5 Steering Car RC ready (A=drive, B=steer)")
    horn_on = False
    while True:
        if time.ticks_diff(time.ticks_ms(), last_rx) > 600:
            motor.stop(port.A)
            motor.stop(port.B)
            await runloop.sleep_ms(50)
            continue

        lx, ly, rx, ry, l2, r2, btns = state
        # Drive with triggers (R2 forward, L2 reverse) or left stick Y
        pedal = (r2 - l2) if (r2 > 5 or l2 > 5) else ly
        speed = int((pedal / 100) * 720)
        if abs(speed) < 30:
            motor.stop(port.A)
        else:
            motor.run(port.A, speed)

        # Proportional steering on port B (+30 left, -30 right)
        target_angle = int((-lx / 100) * 30)
        err = target_angle - motor.relative_position(port.B)
        if abs(err) > 2:
            motor.run(port.B, max(-240, min(240, err * 12)))
        else:
            motor.stop(port.B)

        if (btns & 1) and not horn_on:
            horn_on = True
            sound.beep(520, 120, 80)
        elif not (btns & 1):
            horn_on = False

        await runloop.sleep_ms(30)

runloop.run(main())
`,
  },
  {
    id: "custom-rc",
    title: "Minimal tunnel starter",
    subtitle: "Unpacks the 10-byte PS5 packet, lights a cursor on the 5×5 matrix, and prints button presses.",
    robotId: "rover",
    programRoute: "#/code/rc-custom-rc",
    controls: [
      ["Left stick", "Moves a bright dot across the hub 5×5 light matrix"],
      ["Any button", "Prints the button bitmask to the console"],
    ],
    code: `from hub import light_matrix
import hub, runloop, struct

tunnel = hub.config["module_tunnel"]
latest = [0, 0, 0]

def on_tunnel(data):
    if len(data) >= 10 and data[0] == 0x47 and data[1] == 1:
        _, _, lx, ly, rx, ry, l2, r2, btns = struct.unpack("<BBbbbbBBH", data[:10])
        latest[0], latest[1], latest[2] = lx, ly, btns

tunnel.callback(on_tunnel)

async def main():
    print("Waiting for PS5 controller packets...")
    prev_btns = 0
    while True:
        lx, ly, btns = latest
        x = max(0, min(4, int((lx + 100) / 40)))
        y = max(0, min(4, int((100 - ly) / 40)))
        pixels = [0] * 25
        pixels[y * 5 + x] = 100
        light_matrix.show(pixels)
        if btns != prev_btns:
            print("buttons:", hex(btns), "stick:", lx, ly)
            prev_btns = btns
        await runloop.sleep_ms(50)

runloop.run(main())
`,
  },
];
