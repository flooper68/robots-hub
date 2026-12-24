import type { Video } from "../types";
import { Row, Title } from "../cards";
import { openHash, pack } from "../../plans/link";
import library from "../turns-and-corners.json";

/** Made with the agents' tool (app/agent). */
const link = openHash({ packed: await pack(JSON.stringify(library)) });

const video: Video = {
  id: "docs-make-a-library", kicker: "Docs", title: "Make a library with an agent",
  scenes: [
    { show: "app", say: "A library is a collection of robots and mechanisms with a name, shared as a link. You can make one yourself, or ask an agent to.", hold: 0.4,
      acts: [{ go: link }, { on: "shared as a link", click: "button.btn.primary.tool" }] },
    { show: "card", say: "An agent here is an AI program that can use tools. These tools let it place parts, check what isn't joined, turn a motor and read what moves.", hold: 0.6,
      card: r => <><Title>What the agent can do</Title><Row at={r} items={[{ t: "Place parts", d: "Only where they fit" }, { t: "Check", d: "What is loose or overlaps" }, { t: "Turn a motor", d: "And read what moves" }]} /></>,
      acts: [{ reveal: 0 }, { on: "These tools", reveal: 1 }, { on: "check what", reveal: 2 }, { on: "turn a motor", reveal: 3 }] },
    { show: "app", say: "There are three ways. The Libraries page has the steps for each. The first is a chat app. Copy this address, and add it there as a connector. That is how a chat app gets new tools. You need an account there, and it has an age limit, so do this part with an adult.", hold: 0.8,
      acts: [{ go: "#/libraries" }, { on: "The first is", zoom: ".libbox:last-of-type" }, { on: "Copy this address", point: "text=https://robots.flooper.me/mcp" }] },
    { say: "The second works inside this page, in a few browsers. The page says whether yours can. You watch the parts appear in the editor. The third is for an agent that runs on your computer.", hold: 0.6,
      acts: [{ click: "text=In this page" }, { on: "The third is", click: "text=On your computer" }] },
    { show: "card", say: "Then ask for something small. For example, three pairs of gears, each with a different speed. The agent builds them and checks them. In a chat app or on your computer, it then gives you a link.", hold: 0.5,
      card: r => <><Title>Ask for something small first</Title><Row at={r} items={[{ t: "You", d: "“Use Robots Hub to make me a library with three pairs of gears, each with a different speed.”", c: "sky" }, { t: "The agent", d: "Builds them and checks them. Then it gives you a link, or saves them in this browser.", c: "yellow" }]} /></>,
      acts: [{ reveal: 1 }, { on: "The agent builds", reveal: 2 }] },
    { say: "Two more things to know. Everybody with the link can see the library, so put nothing private in it. And agents make mistakes.", hold: 0.4,
      card: r => <><Title>Good to know</Title><Row at={r} items={[{ t: "It is not private", d: "Everybody with the link can see it" }, { t: "It can be wrong", d: "Agents make mistakes" }]} /></>,
      acts: [{ reveal: 0 }, { on: "Everybody with", reveal: 1 }, { on: "And agents make", reveal: 2 }] },
    { show: "app", say: "This is the library from the start again. An agent made it. Turn the motors yourself, and see whether the words are true. Read a program before you run it.", hold: 1.6,
      acts: [{ zoom: null }, { go: "#/libraries" }, { wait: 0.3, click: "text=Turns and corners" }, { wait: 1.4, click: "text=Count the turns" }, { on: "and see whether", drag: { sel: "input[type=range]", to: 0.75, over: 1.6 } }, { on: "Read a program", click: "text=Edit code" }] },
    { show: "card", say: "Try it: ask for gears that make the last one turn five times slower than the motor. Then open the link, and turn the motor once. The last gear should go a fifth of a turn. That is seventy-two degrees.", hold: 1.4,
      card: () => <><Title>Check the agent's work</Title><Row arrows items={[{ t: "Ask", d: "For gears, the last one 5 times slower" }, { t: "Open", d: "The link it gives you" }, { t: "Turn the motor", d: "360° in, 72° out?", c: "yellow" }]} /></> },
  ],
};
export default video;
