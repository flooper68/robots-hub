import { expect, test } from "bun:test";
import { PROJECTS } from "../projects";
import { degreesMean, drives, drove, rolls, steeringMeans } from "./driving";

test("a robot that walks, hops or crawls has no driving wheels", () => {
  const on = (id: string) => rolls(PROJECTS.find(p => p.id === id)!);
  for (const id of ["buggy", "forklift", "puppy", "cart", "grabber"]) expect(on(id)).toBe(true);
  for (const id of ["walker", "rabbit", "seaturtle"]) expect(on(id)).toBe(false);
});

test("the words speak of wheels and centimetres only when there are wheels", () => {
  expect(drove({ degrees: 360, steering: 0 }, true)).toBe("Drove 360° forward (1.0 wheel turns, about 18 cm)");
  expect(drove({ degrees: -90, steering: 100 }, true)).toBe("Spun right on the spot (90° of wheel turn)");
  expect(drove({ degrees: -90, steering: 100 }, true, false)).toBe("The two wheels turned 90° in opposite directions");
  expect(drives({ velocity: 300, steering: 0 }, true)).toBe("Driving straight at 300°/s");
  expect(degreesMean(-360, true)).toBe("Both wheels turn 360° backward: 1.00 turns, about 17.6 cm.");
  expect(steeringMeans(30, true)).toBe("Steering 30: the right wheel goes slower, so it curves right.");
  const all = [0, 30, -100, 100].flatMap(steering => [drove({ degrees: 360, steering }, false), drives({ velocity: 300, steering }, false), steeringMeans(steering, false)]).concat(degreesMean(720, false));
  for (const words of all) expect(words).not.toMatch(/wheel|cm|driv|drove|spin|spun|straight/i);
  expect(drove({ degrees: 360, steering: 0 }, false)).toBe("Both motors turned 360° forward");
});
