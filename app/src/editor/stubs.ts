/**
 * The hub's Python API as typed stubs with docstrings, for the editor's language
 * server (completions, hover, signatures). They mirror src/sim/python.ts.
 */
export const STUBS: Record<string, string> = {
  "hub/__init__.py": `"""The hub: ports, buttons, light matrix, motion sensor and sound."""
from . import button, light_matrix, motion_sensor, sound

class port:
    """The six ports on the hub, A to F."""
    A: int = 0
    B: int = 1
    C: int = 2
    D: int = 3
    E: int = 4
    F: int = 5

class _Tunnel:
    """Bidirectional byte tunnel between the hub and a connected app (TunnelMessage 0x32)."""
    def callback(self, fn) -> None:
        """Register a function fn(data: bytes) called when a tunnel message arrives."""
    def send(self, data: bytes) -> None:
        """Send raw bytes back to the connected app over the tunnel."""

config: dict[str, _Tunnel] = {"module_tunnel": _Tunnel()}
`,
  "hub/button.py": `"""The left and the right button of the hub."""
LEFT: int
RIGHT: int

def pressed(button: int) -> int:
    """For how many milliseconds button.LEFT or button.RIGHT has been pressed. 0 means that it isn't pressed."""
`,
  "hub/light_matrix.py": `"""The 5×5 light matrix on the hub."""
IMAGE_HEART: int
IMAGE_HAPPY: int
IMAGE_SMILE: int
IMAGE_SAD: int
IMAGE_ANGRY: int
IMAGE_ASLEEP: int
IMAGE_YES: int
IMAGE_NO: int
IMAGE_ARROW_N: int

def write(text: str, intensity: int = 100, time_per_character: int = 500) -> None:
    """Scroll text across the light matrix."""

def clear() -> None:
    """Turn every light off."""

def show_image(image: int) -> None:
    """Show a built-in picture, like light_matrix.IMAGE_HEART."""

def set_pixel(x: int, y: int, intensity: int) -> None:
    """Set one light (x, y from 0 to 4) to a brightness from 0 to 100."""

def show(pixels: list[int]) -> None:
    """Set all 25 lights at once: 25 brightnesses from 0 to 100, row by row from the top left."""

def set_orientation(top: int) -> int:
    """Choose which side of the hub is the top of the picture, like orientation.LEFT."""

def get_orientation() -> int:
    """Which side of the hub is the top of the picture."""
`,
  "hub/motion_sensor.py": `"""The motion sensor in the hub: which way it is turned, and how it leans."""
def tilt_angles() -> tuple[int, int, int]:
    """Yaw, pitch and roll, in tenths of a degree."""

def reset_yaw(angle: int = 0) -> None:
    """Count the yaw from here."""

def stable() -> bool:
    """True while the hub lies still."""
`,
  "orientation.py": `"""The sides of the hub, for light_matrix.set_orientation()."""
UP: int = 0
RIGHT: int = 1
DOWN: int = 2
LEFT: int = 3
`,
  "hub/sound.py": `"""The hub's speaker."""
async def beep(freq: int = 440, duration: int = 500, volume: int = 100) -> None:
    """Play a beep: frequency in Hz, duration in milliseconds. Use with await. A new beep ends the one before it."""
def stop() -> None:
    """Silence: end the beep that sounds now."""
`,
  "motor.py": `"""One motor on a port: turn it by degrees, for a time, or until stopped."""
READY: int = 0
RUNNING: int = 1
STALLED: int = 2
COAST: int = 0
BRAKE: int = 1
HOLD: int = 2
CONTINUE: int = 3
SMART_COAST: int = 4
SMART_BRAKE: int = 5
CLOCKWISE: int = 0
COUNTERCLOCKWISE: int = 1
SHORTEST_PATH: int = 2

async def run_for_degrees(port: int, degrees: int, velocity: int, *, stop: int = 1, acceleration: int = 1000, deceleration: int = 1000) -> int:
    """Turn the motor by a number of degrees at a speed in degrees per second.

    Use with await to wait until it gets there. A blocked motor gives up after a moment."""

def run(port: int, velocity: int, *, acceleration: int = 1000) -> None:
    """Start turning at a speed in degrees per second, until motor.stop()."""

def stop(port: int, *, stop: int = 1) -> None:
    """Stop the motor and hold it. With stop=motor.COAST, let go of it: at the curling stone the wheels can turn it then."""

async def run_for_time(port: int, duration: int, velocity: int, *, stop: int = 1, acceleration: int = 1000, deceleration: int = 1000) -> int:
    """Turn for a time in milliseconds at a speed in degrees per second. Use with await."""

async def run_to_relative_position(port: int, position: int, velocity: int, *, stop: int = 1, acceleration: int = 1000, deceleration: int = 1000) -> int:
    """Turn to an angle counted from the last reset. Use with await."""

async def run_to_absolute_position(port: int, position: int, velocity: int, *, direction: int = 2, stop: int = 1, acceleration: int = 1000, deceleration: int = 1000) -> int:
    """Turn to an angle on the motor's dial (0–359). Use with await."""

def relative_position(port: int) -> int:
    """Degrees turned since the program started (or the last reset)."""

def reset_relative_position(port: int, position: int) -> None:
    """Set the counted angle to a number, usually 0."""

def absolute_position(port: int) -> int:
    """The angle on the motor's dial, from -180 to 179."""

def velocity(port: int) -> int:
    """How fast the motor is turning, in degrees per second."""
`,
  "motor_pair.py": `"""Two motors that drive together, like a robot's wheels."""
PAIR_1: int = 0
PAIR_2: int = 1
PAIR_3: int = 2

def pair(pair: int, left_motor: int, right_motor: int) -> None:
    """Join two motors into a pair: motor_pair.pair(motor_pair.PAIR_1, port.A, port.B)."""

def unpair(pair: int) -> None:
    """Undo a pair."""

def move(pair: int, steering: int, *, velocity: int = 360, acceleration: int = 1000) -> None:
    """Drive until stopped. Steering 0 is straight, -100 and 100 spin on the spot."""

def move_tank(pair: int, left_velocity: int, right_velocity: int, *, acceleration: int = 1000) -> None:
    """Drive with a speed for each wheel, until stopped."""

async def move_for_degrees(pair: int, degrees: int, steering: int, *, velocity: int = 360, stop: int = 1, acceleration: int = 1000, deceleration: int = 1000) -> int:
    """Drive until the wheels have turned this many degrees. Use with await."""

async def move_tank_for_degrees(pair: int, degrees: int, left_velocity: int, right_velocity: int, *, stop: int = 1, acceleration: int = 1000, deceleration: int = 1000) -> int:
    """Drive with a speed for each wheel, for a number of degrees. Use with await."""

async def move_for_time(pair: int, duration: int, steering: int, *, velocity: int = 360, stop: int = 1, acceleration: int = 1000, deceleration: int = 1000) -> int:
    """Drive for a time in milliseconds. Use with await."""

def stop(pair: int, *, stop: int = 1) -> None:
    """Stop both motors."""
`,
  "distance_sensor.py": `"""The distance sensor: how far away the nearest thing is."""
def distance(port: int) -> int:
    """Distance in millimetres, or -1 when nothing is in range (50 mm to 2 m)."""

def show(port: int, pixels: list) -> None:
    """Light the sensor's four eye lights."""

def clear(port: int) -> None:
    """Turn the eye lights off."""
`,
  "runloop.py": `"""Running a program: start it, and wait inside it."""
def run(*functions) -> None:
    """Start the program: runloop.run(main())."""

async def sleep_ms(duration: int) -> None:
    """Wait a number of milliseconds. Use with await."""

async def until(function, timeout: int = 0) -> bool:
    """Wait until a function returns True (or the timeout in ms runs out). Use with await."""
`,
  "app/__init__.py": `"""The hub's app on the screen: its line graph and its bar graph."""
from . import bargraph as bargraph
from . import linegraph as linegraph
`,
  "app/bargraph.py": `"""The bar graph of the hub's app."""
def show(fullscreen: bool) -> None:
    """Show the graph."""

def hide() -> None:
    """Hide the graph."""

def change(color: int, value: float) -> None:
    """Make the bar of this colour higher by a number, or lower by a negative one: bargraph.change(color.RED, 1)."""

def set_value(color: int, value: float) -> None:
    """Make the bar of this colour as high as this number."""

def clear_all() -> None:
    """Take every bar away."""

async def get_value(color: int) -> float:
    """How high the bar of this colour is. Use with await."""
`,
  "app/linegraph.py": `"""The line graph of the hub's app."""
def show(fullscreen: bool) -> None:
    """Show the graph."""

def hide() -> None:
    """Hide the graph."""

def plot(color: int, x: float, y: float) -> None:
    """Put a point on the line of this colour, and join it to the last one: linegraph.plot(color.RED, seconds, speed)."""

def clear(color: int) -> None:
    """Rub out the line of this colour."""

def clear_all() -> None:
    """Rub out every line."""

async def get_max(color: int) -> float:
    """The greatest height on the line of this colour. Use with await."""

async def get_min(color: int) -> float:
    """The smallest height on the line of this colour. Use with await."""

async def get_last(color: int) -> float:
    """The height of the last point on the line of this colour. Use with await."""

async def get_average(color: int) -> float:
    """The average height of the points on the line of this colour. Use with await."""
`,
  "color.py": `"""Colour names."""
BLACK: int = 0
MAGENTA: int = 1
PURPLE: int = 2
BLUE: int = 3
AZURE: int = 4
TURQUOISE: int = 5
GREEN: int = 6
YELLOW: int = 7
ORANGE: int = 8
RED: int = 9
WHITE: int = 10
`,
};

/** The hub's stopwatch. The language server knows Python's own `time` and never looks for another one: this is added to it. */
export const TIME = `
def ticks_ms() -> int:
    """The hub's stopwatch now, in milliseconds."""

def ticks_diff(end: int, start: int) -> int:
    """The milliseconds from start to end, both from ticks_ms()."""
`;
