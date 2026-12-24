import type { Look, Video } from "../types";

const near: Look = { tag: "frame", hole: [6.2, 1.1, 0], zoom: 1.55, az: -9, el: -5 };
const PARTS = ["handle", "link", "jaw", "anvil"];

const video: Video = {
  id: "toggles", kicker: "Lesson 7.3", title: "Nearly straight, very strong",
  scenes: [
    { show: "mech:toggle", say: "A clamp has to press hard, and go on pressing when you let go. This one does both, with two bars that come into one line.",
      acts: [{ look: { hole: [0, 1, 0], zoom: 1.2 } }, { wait: 2.6, turn: { to: 96, over: 2.4 } }, { wait: 6.4, turn: { to: 0, over: 2 } }] },
    { say: "The handle and the crank are one bent beam. A link joins the crank to the jaw. The jaw slides towards the anvil, the part that stays still.", hold: 0.6,
      acts: [
        { look: near }, { focus: PARTS },
        { on: "The handle and", label: { tag: "handle", hole: [2, 0, 0.5], text: "Handle", by: [150, -20] } },
        { on: "the crank are", label: { tag: "handle", hole: [7.1, 1.45, 0.5], text: "Crank", by: [-130, 60] } },
        { on: "A link joins", unlabel: true },
        { on: "A link joins", label: { tag: "link", hole: [2, 0, 0.5], text: "Link", by: [110, -120] } },
        { on: "The jaw slides", unlabel: true },
        { on: "The jaw slides", label: { tag: "jaw", hole: [5, 0, 0.5], text: "Jaw", by: [0, -150] } },
        { on: "the anvil", label: { tag: "anvil", hole: [2, 0, 0.5], text: "Anvil", by: [20, -110] } },
      ] },
    { say: "Turn the handle fifteen degrees. The gap closes by about four and a half millimetres. Keep turning.", hold: 1.4,
      acts: [{ readouts: ["Gap"] }, { on: "Turn the handle", turn: { to: 15, over: 2 } }, { on: "The gap closes", wait: 1, big: "First 15°: 20.3 − 15.8 = 4.5 mm" }, { on: "Keep turning", big: null }, { on: "Keep turning", turn: { to: 75, over: 3 } }] },
    { say: "Now the last fifteen degrees, until crank and link are in one line. The jaw moves less than one millimetre. The crank's pin goes down here, and hardly along.", hold: 0.6,
      acts: [
        { on: "Now the last", wait: 0.8, turn: { to: 90, over: 3.4 } }, { on: "The jaw moves", big: "Last 15°: 0.8 mm" },
        { on: "The crank's pin", label: { tag: "link", hole: [0, 0, 1], text: "This pin went down", by: [-60, 130] } },
      ] },
    { say: "As with a lever, the less the jaw moves, the harder it presses. With a gap of one millimetre, that is more than eight times your push. This leaves out friction.", hold: 0.6,
      acts: [{ turn: { to: 73, over: 2.5 } }, { on: "the harder", readouts: ["Gap", "Force ×"] }, { on: "the less", big: <>Force × = how far the handle goes ÷ how far the jaw goes</> }] },
    { say: "A little past the line, the crank rests on a stop. Its pin is now below the line, so pushing the jaw back presses the crank further down, onto the stop. So the clamp stays shut by itself.", hold: 0.6,
      acts: [
        { readouts: false }, { focus: ["handle", "stop"] }, { on: "Its pin is", focus: [...PARTS, "stop"] }, { turn: { to: 96, over: 2.4 } }, { look: { tag: "frame", hole: [8, 0.2, 0], zoom: 1.85, az: -9, el: -5 } },
        { on: "the crank rests", label: { tag: "stop", hole: [0, -0.3, 1.2], text: "Stop", by: [-90, 110] } },
        { on: "so pushing the jaw", label: { tag: "jaw", hole: [6, 0, 0.5], text: "Jaw", by: [0, -130] } },
      ] },
    { say: "Locking pliers hold a bolt this way. The force has a limit, because real beams bend a little.", hold: 0.4, acts: [{ focus: null }, { look: { hole: [0, 1, 0], zoom: 1.2 } }, { turn: { to: 0, over: 5 } }] },
    { say: "Try it: close the clamp five degrees at a time. How small is the gap when it first presses more than ten times as hard as you?", hold: 0.8,
      acts: [{ look: { hole: [0, 0.5, 0], zoom: 1.1 } }, { readouts: ["Gap", "Force ×"] }, { tryit: "Close the clamp 5° at a time and watch “Force ×”. How small is the gap when it first goes above 10?" }] },
  ],
};
export default video;
