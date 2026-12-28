import type { ReactNode } from "react";
import type { Readout } from "../library/mechanisms";
import type { World } from "../sim/World";
import type { GraphNames } from "../components/Graph";

/** When an action happens: at the start of these words in the scene's narration (or at the scene's start), plus some seconds. */
interface When { on?: string; wait?: number }
export interface Label { /** A tagged part of a mechanism, or a component's ref on a robot. */ tag: string; text: string; /** Where on the part, in its own holes. */ hole?: [number, number, number]; /** From the point to the label, in pixels. */ by?: [number, number] }
export interface Look { /** Look at this part; without it, at the whole model. */ tag?: string; /** A place on that part, or without a tag, how far beside the model's middle (in holes). */ hole?: [number, number, number]; /** 1.12 shows the whole model; 2 is close. */ zoom?: number; /** Let a robot drive through the picture; without this the camera goes with it. */ still?: boolean; /** Degrees round and up, added to the model's own view. */ az?: number; el?: number; over?: number }
export type Act = When & {
  turn?: { port?: string; to: number; over?: number; steady?: boolean };
  program?: string | number;
  reset?: true;
  /** What the finger under the arm wants, by its place in the list. −1: it lets go. */
  finger?: number;
  /** What is put on the table for the hand next, by its place in the list. −1: one after the other. */
  thing?: number;
  /** So many parcels lie on the robot from now on. */
  load?: number;
  /** So many balls are to go round on the tray. */
  balls?: number;
  /** Push the robot, with the push at this place in its list. Nobody else pushes it then. */
  push?: number;
  /** Turn the dial to these numbers, one after the other. Nobody else turns it then. */
  dial?: number[];
  /** Lay this kind of tile or brick at this place, or none: `[place, kind]`. */
  lay?: [number, number | null];
  /** Somebody flips the lever. Nobody else flips it then. */
  flip?: true;
  /** Somebody comes past, by their place in the list. Nobody else comes then. */
  visit?: number;
  /** Somebody presses the call button at this place in the list. Nobody else presses then. */
  call?: number;
  /** How fast the model's time goes: 0 stands still, 0.5 is slow motion (then say so in the text). */
  rate?: number;
  /** Draw only this many of the lines a mechanism draws. */
  lines?: number;
  /** The colour of the first line, where red would not show on the part behind it. */
  ink?: string;
  /** The lines lie on the table, under the model. */
  under?: true;
  label?: Label | Label[]; unlabel?: true;
  focus?: string[] | null;
  big?: ReactNode | null;
  look?: Look;
  code?: { file?: string; text: string } | null; mark?: number[];
  /** The live numbers: all of them, or only those with these names. */
  readouts?: boolean | string[];
  /** What the axes and the lines of a program's line graph are called, and how far the axes go. */
  graph?: GraphNames;
  /** Show a model as it is after this build step. With `keep`, the camera stays where it was for the step before. */
  step?: number; keep?: true;
  /** How much of a card is shown. */
  reveal?: number;
  tryit?: ReactNode;
  // in the app
  /** Stops the film if this isn't on the page now, so that the words are true. */
  see?: string;
  go?: string; point?: string; click?: string; zoom?: string | null; type?: string; key?: string; drag?: { sel: string; to: number; over?: number }; wheel?: { sel: string; by: number };
};
export interface Scene {
  say: string;
  /** Silence after the words, in seconds. */
  hold?: number;
  /** "mech:gear", "robot:rover", "app" (the workshop itself), or "card". Stays until another is named. */
  show?: string;
  /** `t`: seconds since the scene began, for drawings that move. */
  card?: (reveal: number, t: number) => ReactNode;
  acts?: Act[];
}
export interface Video { /** A clip without a voice: scenes last as long as their `hold`, and have no title or captions. */ silent?: true; /** The second of the film that makes the best still picture; otherwise 1.6. */ poster?: number; id: string; kicker: string; title: string; reads?: (w: World) => Readout[]; scenes: Scene[] }
export interface Timing { scenes: { start: number; end: number; sentences: { start: number; end: number; text: string }[] }[]; seconds: number }
