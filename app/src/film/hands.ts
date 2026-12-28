import type { World } from "../sim/World";
import type { Act } from "./types";

/** What somebody does in a clip with their hands: a push, a dial, a tile or a brick, a lever, a visit, a call button. */
export function hands(world: World, a: Act) {
  if (a.push !== undefined) world.pusher?.push(a.push);
  if (a.thing !== undefined) world.things?.want(a.thing < 0 ? null : a.thing);
  if (a.load !== undefined) world.load(a.load);
  if (a.balls !== undefined) world.rounds?.want(a.balls);
  if (a.finger !== undefined) world.finger?.want(a.finger < 0 ? null : a.finger);
  a.dial?.forEach(n => world.dial?.to(n));
  if (a.lay) world.tiles?.lay(...a.lay);
  if (a.flip) world.flip();
  if (a.call !== undefined) world.calls?.press(a.call, world.hub.time, true);
  if (a.visit !== undefined) world.passers?.send(a.visit);
}
