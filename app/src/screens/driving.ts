import type { Project } from "../projects/types";

/** One turn of a small driving wheel, in centimetres. */
export const WHEEL_CM = Math.PI * 5.6;
/** Does it drive on wheels? The small ones of 24 mm only run along. Without driving wheels a pair of motors moves legs, feet or flippers. */
export const rolls = (project: Project) => project.placements.some(p => p.part === "wheel" && !p.prop && +(p.args?.d ?? 56) >= 56);

const way = (degrees: number) => (degrees >= 0 ? "forward" : "backward");

/** What the console says when a pair of motors has finished a move. `spins` is false when the reader has to find out whether the robot turned. */
export function drove(e: { degrees: number; steering: number }, onWheels: boolean, spins = true) {
  const a = Math.abs(e.degrees), against = Math.abs(e.steering) >= 100;
  if (!onWheels) return against ? `The two motors turned ${a}° in opposite directions` : e.steering === 0 ? `Both motors turned ${a}° ${way(e.degrees)}` : `The motors turned ${a}° ${way(e.degrees)} with steering ${e.steering}`;
  if (against) return spins ? `Spun ${e.steering > 0 ? "right" : "left"} on the spot (${a}° of wheel turn)` : `The two wheels turned ${a}° in opposite directions`;
  return `Drove ${a}° ${way(e.degrees)} (${(a / 360).toFixed(1)} wheel turns, about ${((a / 360) * WHEEL_CM).toFixed(0)} cm)`;
}

/** What it says when they start and don't stop by themselves. */
export function drives(e: { velocity: number; steering: number }, onWheels: boolean) {
  if (!onWheels) return e.steering === 0 ? `Both motors run at ${e.velocity}°/s` : `Both motors run with steering ${e.steering} at ${e.velocity}°/s`;
  return e.steering === 0 ? `Driving straight at ${e.velocity}°/s` : `Driving with steering ${e.steering} at ${e.velocity}°/s`;
}

/** What a number of degrees means that both motors of a pair turn. */
export function degreesMean(x: number, onWheels: boolean) {
  const turns = Math.abs(x) / 360;
  return `Both ${onWheels ? "wheels" : "motors"} turn ${Math.abs(x)}° ${way(x)}: ${turns.toFixed(2)} turns${onWheels ? `, about ${(turns * WHEEL_CM).toFixed(1)} cm` : ""}.`;
}

/** What a steering number means. */
export function steeringMeans(x: number, onWheels: boolean) {
  const side = x > 0 ? "right" : "left";
  if (!onWheels) return x === 0 ? "Steering 0: both motors at the same speed." : Math.abs(x) === 100 ? `Steering ${x}: the motors turn opposite ways.` : `Steering ${x}: the ${side} motor goes slower.`;
  return x === 0 ? "Steering 0: both wheels at the same speed, straight ahead." : Math.abs(x) === 100 ? `Steering ${x}: the wheels turn opposite ways and the robot spins ${side} on the spot.` : `Steering ${x}: the ${side} wheel goes slower, so it curves ${side}.`;
}
