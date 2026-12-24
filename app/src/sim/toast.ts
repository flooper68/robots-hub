/** Seconds in the heat, and the colour of the bread then. In between the colours run into each other. */
const COLOURS: [number, string][] = [[0, "#f0dfb8"], [2.5, "#ecc98a"], [5, "#d08a3a"], [7.5, "#8c4f20"], [11, "#2b1a12"]];
const NAMES: [number, string][] = [[3, "pale"], [7, "golden"], [10, "dark"], [Infinity, "burnt"]];
/** Down means: raised by less than this many holes from where the slice was built. */
const HEAT = 1;

/** A slice of bread that browns for as long as it is down in a toaster. No real bread is that quick. */
export class Toast {
  /** Seconds in the heat since the start. */
  seconds = 0;
  /** Holes above where it was built. */
  raised = 0;
  /** Whether it is down in the heat. */
  get down() { return this.raised < HEAT; }
  /** `dt` seconds with the toaster on, the slice this high. */
  step(dt: number, raised: number) { this.raised = raised; if (this.down) this.seconds += dt; }
  reset() { this.seconds = 0; this.raised = 0; }
  get name() { return NAMES.find(([until]) => this.seconds < until)![1]; }
  get color() {
    const k = COLOURS.findIndex(([t]) => t > this.seconds);
    if (k < 0) return COLOURS[COLOURS.length - 1][1];
    const [t0, a] = COLOURS[k - 1], [t1, b] = COLOURS[k], f = (this.seconds - t0) / (t1 - t0), at = (hex: string, i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
    return "#" + [0, 1, 2].map(i => Math.round(at(a, i) + (at(b, i) - at(a, i)) * f).toString(16).padStart(2, "0")).join("");
  }
}
