import type { SimHub, Port } from "./hub";

/** Where the app is served from ("/" in development; a sub-folder when built for a site). */
const BASE = import.meta.env?.BASE_URL ?? "/";

/**
 * Runs real Python (CPython via Pyodide) against the simulated hub.
 * The hub's Python modules (hub, motor, motor_pair, distance_sensor, runloop…)
 * are thin Python wrappers that call into SimHub; every `await` resolves in
 * simulation time when the motor actually gets there.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Pyodide = any;
let loading: Promise<Pyodide> | null = null;

const SHIM = String.raw`
import sys, types, asyncio
import _sim as _simjs

# an empty port fails the way it does on the hub: OSError [Errno 19] ENODEV ("no device")
class _Sim:
    def __getattr__(self, name):
        f = getattr(_simjs, name)
        def call(*a):
            try:
                return f(*a)
            except Exception as e:
                m = str(e)
                if "ENODEV" in m:
                    hint = m.split("ENODEV: ", 1)[-1].splitlines()[0]
                    print(hint[:1].upper() + hint[1:] + ".")
                    raise OSError(19, "ENODEV") from None
                raise
        return call
_sim = _Sim()

def _module(name):
    m = types.ModuleType(name)
    sys.modules[name] = m
    return m

_LETTERS = "ABCDEF"
def _p(port):
    if not isinstance(port, int) or not 0 <= port <= 5:
        raise ValueError("Use a port like port.A")
    return _LETTERS[port]

# hub -------------------------------------------------------------------------
hub = _module("hub")
class port:
    A, B, C, D, E, F = range(6)
hub.port = port

def _write(text, intensity=100, time_per_character=500):
    _sim.write(str(text))
    text = str(text)
    # it can be waited for, like on the hub: until a longer text has run through
    return _sim.sleep(time_per_character * len(text) if len(text) > 1 else 0)
def _set_pixel(x, y, intensity):
    if x not in range(5) or y not in range(5):
        raise ValueError("x and y go from 0 to 4")
    _sim.light(int(y) * 5 + int(x), int(intensity))
def _show(pixels):
    pixels = [int(p) for p in pixels]
    if len(pixels) != 25:
        raise ValueError("show() needs 25 numbers, one for each light")
    _sim.show(",".join(map(str, pixels)))
light_matrix = types.SimpleNamespace(
    write=_write,
    clear=lambda: _sim.clear(),
    show_image=lambda image: _sim.write("img:" + str(image)),
    set_pixel=_set_pixel,
    show=_show,
    set_orientation=lambda top: _orient(top),
    get_orientation=lambda: int(_sim.top()),
)
def _orient(top):
    if top not in (0, 1, 2, 3):
        raise ValueError("Use a side like orientation.LEFT")
    _sim.orient(top)
    return top
for _i, _n in enumerate(["HEART", "HAPPY", "SMILE", "SAD", "ANGRY", "ASLEEP", "YES", "NO", "ARROW_N"]):
    setattr(light_matrix, "IMAGE_" + _n, _n)
hub.light_matrix = light_matrix
def _pressed(button):
    if button not in (1, 2):
        raise ValueError("Use button.LEFT or button.RIGHT")
    return int(_sim.button("left" if button == 1 else "right"))
hub.button = types.SimpleNamespace(LEFT=1, RIGHT=2, pressed=_pressed)
sys.modules["hub.button"] = hub.button
def _tilt():
    t = _sim.tilt()
    return (int(t[0]), int(t[1]), int(t[2]))
hub.motion_sensor = types.SimpleNamespace(tilt_angles=_tilt, reset_yaw=lambda angle=0: _sim.resetYaw(angle), stable=lambda: True)
sys.modules["hub.motion_sensor"] = hub.motion_sensor
hub.sound = types.SimpleNamespace(beep=lambda freq=440, duration=500, volume=100: _sim.beep(freq, duration, volume), stop=lambda: _sim.hush())
sys.modules["hub.light_matrix"] = light_matrix
orientation = _module("orientation")
orientation.UP, orientation.RIGHT, orientation.DOWN, orientation.LEFT = range(4)
sys.modules["hub.sound"] = hub.sound

# module_tunnel: matches SPIKE Prime 3 hub.config["module_tunnel"]
_tunnel_cb = None
def _set_tunnel_cb(fn):
    global _tunnel_cb
    _tunnel_cb = fn
    _sim.setTunnel(fn is not None)
def _tunnel_deliver(csv):
    if _tunnel_cb is not None:
        data = bytes(int(x) for x in csv.split(",")) if csv else b""
        _tunnel_cb(data)
def _tunnel_send(data):
    if isinstance(data, str):
        data = data.encode("utf-8")
    elif not isinstance(data, (bytes, bytearray)):
        raise TypeError("tunnel.send() expects bytes")
    _sim.tunnelOut(",".join(str(b) for b in data))
_module_tunnel = types.SimpleNamespace(callback=_set_tunnel_cb, send=_tunnel_send)
hub.config = {"module_tunnel": _module_tunnel}
hub._tunnel_deliver = _tunnel_deliver

# motor -----------------------------------------------------------------------
motor = _module("motor")
motor.READY, motor.RUNNING, motor.STALLED = 0, 1, 2
motor.COAST, motor.BRAKE, motor.HOLD, motor.CONTINUE, motor.SMART_COAST, motor.SMART_BRAKE = range(6)
motor.CLOCKWISE, motor.COUNTERCLOCKWISE, motor.SHORTEST_PATH = 0, 1, 2
def _run_for_degrees(port, degrees, velocity, *, stop=1, acceleration=1000, deceleration=1000):
    return _sim.runForDegrees(_p(port), degrees, velocity, acceleration, deceleration)
motor.run_for_degrees = _run_for_degrees
motor.run = lambda port, velocity, *, acceleration=1000: _sim.run(_p(port), velocity, acceleration)
motor.stop = lambda port, *, stop=1: _sim.stop(_p(port), stop in (0, 4))
motor.run_for_time = lambda port, duration, velocity, *, stop=1, acceleration=1000, deceleration=1000: _sim.runForTime(_p(port), duration, velocity, acceleration)
motor.run_to_relative_position = lambda port, position, velocity, *, stop=1, acceleration=1000, deceleration=1000: _sim.runToRelativePosition(_p(port), position, velocity, acceleration, deceleration)
def _run_to_absolute_position(port, position, velocity, *, direction=2, stop=1, acceleration=1000, deceleration=1000):
    cur = _sim.absolutePosition(_p(port))
    delta = ((position - cur + 180) % 360) - 180
    if direction == 0 and delta < 0: delta += 360
    if direction == 1 and delta > 0: delta -= 360
    return _sim.runForDegrees(_p(port), delta, abs(velocity), acceleration, deceleration)
motor.run_to_absolute_position = _run_to_absolute_position
motor.relative_position = lambda port: _sim.relativePosition(_p(port))
motor.reset_relative_position = lambda port, position: _sim.resetRelativePosition(_p(port), position)
motor.absolute_position = lambda port: _sim.absolutePosition(_p(port))
motor.velocity = lambda port: _sim.velocity(_p(port))

# motor_pair --------------------------------------------------------------------
motor_pair = _module("motor_pair")
motor_pair.PAIR_1, motor_pair.PAIR_2, motor_pair.PAIR_3 = 0, 1, 2
motor_pair.pair = lambda pair, left, right: _sim.pair(pair, _p(left), _p(right))
motor_pair.unpair = lambda pair: None
motor_pair.move = lambda pair, steering, *, velocity=360, acceleration=1000: _sim.move(pair, steering, velocity, acceleration)
motor_pair.move_tank = lambda pair, left_velocity, right_velocity, *, acceleration=1000: _sim.moveTank(pair, left_velocity, right_velocity, acceleration)
motor_pair.move_for_degrees = lambda pair, degrees, steering, *, velocity=360, stop=1, acceleration=1000, deceleration=1000: _sim.moveForDegrees(pair, degrees, steering, velocity, acceleration, deceleration)
motor_pair.move_tank_for_degrees = lambda pair, degrees, left_velocity, right_velocity, *, stop=1, acceleration=1000, deceleration=1000: _sim.moveTankForDegrees(pair, degrees, left_velocity, right_velocity, acceleration, deceleration)
motor_pair.move_for_time = lambda pair, duration, steering, *, velocity=360, stop=1, acceleration=1000, deceleration=1000: _sim.moveForTime(pair, duration, steering, velocity, acceleration)
motor_pair.stop = lambda pair, *, stop=1: _sim.stopPair(pair)

# sensors -------------------------------------------------------------------------
distance_sensor = _module("distance_sensor")
distance_sensor.distance = lambda port: int(_sim.distance(_p(port)))
distance_sensor.show = lambda port, pixels: None
distance_sensor.clear = lambda port: None

color_sensor = _module("color_sensor")
color_sensor.color = lambda port: int(_sim.colour(_p(port)).colour)
color_sensor.reflection = lambda port: int(_sim.colour(_p(port)).light)
def _rgbi(port):
    c = _sim.colour(_p(port))
    return tuple(int(x * 1024 / 255) for x in c.rgb) + (int(c.light * 1024 / 100),)
color_sensor.rgbi = _rgbi
force_sensor = _module("force_sensor")
force_sensor.force = lambda port: int(round(_sim.force(_p(port)) * 10))
force_sensor.raw = lambda port: int(round(_sim.force(_p(port)) * 100))
force_sensor.pressed = lambda port: _sim.force(_p(port)) > 0.2

# runloop -------------------------------------------------------------------------
runloop = _module("runloop")
runloop._tasks = []
def _run(*coros):
    t = asyncio.ensure_future(asyncio.gather(*coros))
    runloop._tasks.append(t)
    return t
runloop.run = _run
runloop.sleep_ms = lambda ms: _sim.sleep(ms)
async def _until(fn, timeout=0):
    since = _sim.now()
    while not fn():
        await _sim.sleep(10)
        if timeout and _sim.now() - since >= timeout:
            return False
    return True
runloop.until = _until
async def _wait():
    while runloop._tasks:
        t = runloop._tasks.pop(0)
        await t
runloop._wait = _wait
def _cancel():
    for t in runloop._tasks:
        t.cancel()
    runloop._tasks.clear()
runloop._cancel = _cancel

# time: a stopwatch, by the hub's own clock
import time as _time
_time.ticks_ms = lambda: int(_sim.now())
_time.ticks_diff = lambda end, start: end - start

# color, for programs that import it
color = _module("color")
for _i, _n in enumerate(["BLACK", "MAGENTA", "PURPLE", "BLUE", "AZURE", "TURQUOISE", "GREEN", "YELLOW", "ORANGE", "RED", "WHITE"]):
    setattr(color, _n, _i)
color.UNKNOWN = -1

# the line graph of the app
app = _module("app")
def _colour(c):
    if c not in range(11):
        raise ValueError("Use a colour like color.RED")
    return int(c)
async def _heights(c, of):
    h = [float(y) for y in _sim.heights(_colour(c)).split(",") if y]
    return of(h) if h else 0
app.linegraph = types.SimpleNamespace(
    plot=lambda c, x, y: _sim.plot(_colour(c), float(x), float(y)),
    show=lambda fullscreen=False: _sim.showGraph(True),
    hide=lambda: _sim.showGraph(False),
    clear=lambda c: _sim.clearGraph(_colour(c)),
    clear_all=lambda: _sim.clearGraph(),
    get_average=lambda c: _heights(c, lambda h: sum(h) / len(h)),
    get_last=lambda c: _heights(c, lambda h: h[-1]),
    get_max=lambda c: _heights(c, max),
    get_min=lambda c: _heights(c, min),
)
sys.modules["app.linegraph"] = app.linegraph

# and its bar graph
async def _bar(c):
    return _sim.bar(_colour(c))
app.bargraph = types.SimpleNamespace(
    change=lambda c, value: _sim.setBar(_colour(c), _sim.bar(_colour(c)) + float(value)),
    set_value=lambda c, value: _sim.setBar(_colour(c), float(value)),
    get_value=_bar,
    show=lambda fullscreen=False: _sim.showBars(True),
    hide=lambda: _sim.showBars(False),
    clear_all=lambda: _sim.clearBars(),
)
sys.modules["app.bargraph"] = app.bargraph
`;

/** Use a Python that is already running (the tests load it in Node). */
export const usePython = (py: Pyodide) => { loading = Promise.resolve(py); };

/** Load Pyodide once, from public/pyodide (a plain script tag: Vite must not bundle it). */
export async function loadPython(): Promise<Pyodide> {
  if (!loading) {
    loading = new Promise<void>((res, rej) => {
      const w = window as unknown as { loadPyodide?: unknown };
      if (w.loadPyodide) return res();
      const s = document.createElement("script");
      s.src = `${BASE}pyodide/pyodide.js`;
      s.onload = () => res();
      s.onerror = () => rej(new Error("Couldn't load Python. Run `bun install` to copy it into public/pyodide."));
      document.head.appendChild(s);
    }).then(() => (window as unknown as { loadPyodide: (o: object) => Promise<Pyodide> }).loadPyodide({ indexURL: `${BASE}pyodide/` }));
    loading.catch(() => { loading = null; });
  }
  return loading;
}

export interface RunHandle { done: Promise<void>; stop: () => void }

/** Run a hub program. Resolves when it finishes, rejects with a readable error. Python says when a command never
 *  got its await. The hub doesn't, and `silent` keeps it back in a program whose mistakes somebody has to find. */
export async function runProgram(code: string, sim: SimHub, out: (line: string) => void, silent = false): Promise<RunHandle> {
  const py = await loadPython();
  py.setStdout({ batched: (s: string) => out(s) });
  py.setStderr({ batched: (s: string) => out(s) });
  // fresh modules every run
  await py.runPythonAsync(`
import sys, warnings
warnings.simplefilter("${silent ? "ignore" : "default"}", RuntimeWarning)
for _m in ["hub", "hub.button", "hub.light_matrix", "hub.sound", "hub.motion_sensor", "motor", "motor_pair", "distance_sensor", "color_sensor", "force_sensor", "runloop", "color", "orientation", "app", "app.linegraph", "app.bargraph", "_sim"]:
    sys.modules.pop(_m, None)
`);
  const P = (p: string) => p as Port;
  py.registerJsModule("_sim", {
    write: (t: string) => sim.write(t), clear: () => sim.clear(), light: (i: number, bright: number) => sim.light([[i, bright]]), show: (list: string) => sim.light(list.split(",").map((b, i) => [i, +b])), orient: (top: number) => sim.orient(top), top: () => sim.top, beep: (f: number, d: number, v: number) => sim.beep(f, d, v), hush: () => { sim.hush(); },
    run: (p: string, v: number, acc?: number) => sim.run(P(p), v, { acc }), stop: (p: string, coast?: boolean) => sim.stop(P(p), coast),
    runForDegrees: (p: string, d: number, v: number, acc?: number, dec?: number) => sim.runForDegrees(P(p), d, v, { acc, dec }),
    runForTime: (p: string, ms: number, v: number, acc?: number) => sim.runForTime(P(p), ms, v, { acc }),
    runToRelativePosition: (p: string, pos: number, v: number, acc?: number, dec?: number) => sim.runToRelativePosition(P(p), pos, v, { acc, dec }),
    relativePosition: (p: string) => sim.relativePosition(P(p)), resetRelativePosition: (p: string, pos: number) => sim.resetRelativePosition(P(p), pos),
    absolutePosition: (p: string) => sim.absolutePosition(P(p)), velocity: (p: string) => sim.velocity(P(p)),
    pair: (id: number, l: string, r: string) => sim.pair(id, P(l), P(r)),
    move: (id: number, s: number, v: number, acc?: number) => sim.move(id, s, v, { acc }), moveTank: (id: number, l: number, r: number, acc?: number) => sim.moveTank(id, l, r, { acc }),
    moveForDegrees: (id: number, d: number, s: number, v: number, acc?: number, dec?: number) => sim.moveForDegrees(id, d, s, v, { acc, dec }),
    moveTankForDegrees: (id: number, d: number, l: number, r: number, acc?: number, dec?: number) => sim.moveTankForDegrees(id, d, l, r, { acc, dec }),
    moveForTime: (id: number, ms: number, s: number, v: number, acc?: number) => sim.moveForTime(id, ms, s, v, { acc }),
    stopPair: (id: number) => sim.stopPair(id),
    distance: (p: string) => sim.distance(P(p)),
    colour: (p: string) => sim.colour(P(p)), force: (p: string) => sim.force(P(p)), button: (which: "left" | "right") => sim.button(which),
    tilt: () => sim.tilt(), resetYaw: (a: number) => sim.resetYaw(a),
    plot: (c: number, x: number, y: number) => sim.plot(c, x, y), showGraph: (on: boolean) => sim.showGraph(on), clearGraph: (c?: number) => sim.clearGraph(c), heights: (c: number) => sim.heights(c).join(","),
    setBar: (c: number, v: number) => sim.setBar(c, v), bar: (c: number) => sim.bar(c), showBars: (on: boolean) => sim.showBars(on), clearBars: () => sim.clearBars(),
    setTunnel: (on: boolean) => {
      if (!on) { sim.setTunnelCallback(null); return; }
      sim.setTunnelCallback(bytes => {
        let fn: { (csv: string): void; destroy?: () => void } | null = null;
        try {
          fn = py.runPython("import hub\nhub._tunnel_deliver");
          fn?.(Array.from(bytes).join(","));
        } catch { /* program ended or callback threw */ } finally {
          try { fn?.destroy?.(); } catch { /* ignore */ }
        }
      });
    },
    tunnelOut: (csv: string) => sim.emitTunnelOut(csv ? Uint8Array.from(csv.split(",").map(Number)) : new Uint8Array(0)),
    sleep: (ms: number) => sim.sleep(ms), now: () => sim.time * 1000,
  });
  return start(py, code, sim);
}

async function start(py: Pyodide, code: string, sim: SimHub): Promise<RunHandle> {
  const globals = py.globals.get("dict")();
  await py.runPythonAsync(SHIM, { globals });
  const user = py.globals.get("dict")();
  let stopped = false;
  const done = (async () => {
    try {
      await py.runPythonAsync(code, { globals: user, filename: "program.py" });
      await py.runPythonAsync("import runloop\nawait runloop._wait()", { globals: user });
    } catch (e) {
      if (stopped) return;
      throw new Error(cleanError(String(e)));
    } finally {
      sim.stopAll();
    }
  })();
  return {
    done,
    stop: () => {
      stopped = true;
      try { py.runPython("import runloop\nrunloop._cancel()", { globals: user }); } catch { /* not started */ }
      sim.stopAll();
    },
  };
}

/** Keep the part of a Python traceback that points at the user's code. */
function cleanError(msg: string) {
  const lines = msg.split("\n");
  const i = lines.findIndex(l => l.includes('File "program.py"'));
  // drop the simulator's own frames (File "<exec>", and the line under each)
  const out = (i >= 0 ? lines.slice(i) : lines.slice(-3)).filter((l, k, all) => !l.includes("_pyodide") && !l.includes('File "<exec>"') && !(k > 0 && all[k - 1].includes('File "<exec>"') && /^\s{4}/.test(l)));
  return out.join("\n").trim();
}
