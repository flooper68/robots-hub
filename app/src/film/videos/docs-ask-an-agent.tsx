import type { Video } from "../types";
import { Row, Title } from "../cards";
import { openHash, pack } from "../../plans/link";
import library from "../turns-and-corners.json";

/** The library in this video was made with the agents' tool (app/agent), from the two requests that the video shows. */
const link = openHash({ packed: await pack(JSON.stringify(library)) });

const video: Video = {
  id: "docs-ask-an-agent", kicker: "Docs", title: "Programs and lessons with an agent",
  scenes: [
    { show: "app", say: "An agent is an AI program that can use tools. Connect one here, and it can write a robot's program, or put together a lesson of your own.", hold: 0.4,
      acts: [{ go: "#/libraries" }] },
    { say: "First, copy this address, and add it to a chat app as a connector. That is how a chat app gets new tools. The app needs an account, with an age limit, so do this part with an adult.", hold: 0.8,
      acts: [{ zoom: ".libbox:last-of-type" }, { on: "copy this", point: "text=https://robots.flooper.me/mcp" }] },
    { show: "card", say: "Then ask for a program. Say which robot, what it should do, and how you will see that it worked.", hold: 0.8,
      card: r => <><Title>Ask for a program</Title><Row at={r} items={[{ t: "Which robot", d: "“Use Robots Hub to make a copy of the buggy.”", c: "sky" }, { t: "What it should do", d: "“Drive a square with sides of 20 cm.”", c: "sky" }, { t: "How you will see it", d: "“End where it started.”", c: "sky" }]} /></>,
      acts: [{ reveal: 1 }, { on: "what it should", reveal: 2 }, { on: "and how you", reveal: 3 }] },
    { show: "app", say: "The agent gives you a link. It shows what is inside, and you decide whether to open it.", hold: 1.2,
      acts: [{ zoom: null }, { go: link }, { on: "you decide", wait: 0.6, click: "button.btn.primary.tool" }] },
    { say: "Open the robot, and look at its program before you run it. Here it works out one side and one corner. Then it drives both, four times.", hold: 0.8,
      acts: [{ click: "text=Square buggy" }, { on: "look at", click: "text=See the code" }, { on: "Here it works", wait: -0.6, zoom: ".monaco-editor" }, { on: "Here it works", point: "text=SIDE = round(" }, { on: "and one corner", point: "text=CORNER = round(" }, { on: "Then it drives", point: "text=for" }] },
    { say: "Press Run, and watch. This part is yours, because the agent's tools can't run programs.", hold: 4.2,
      acts: [{ zoom: null }, { wheel: { sel: ".viewport canvas", by: 1000 } }, { wait: 1.2, click: "text=Run" }] },
    { say: "This one ends where it began. Look at the robot, not only at the message. If yours does something else, tell the agent what you saw.", hold: 0.6,
      acts: [{ on: "not only", zoom: null }, { on: "not only", wait: 0.2, point: "text=Console" }] },
    { show: "card", say: "You can ask for a lesson in the same way. Say what it should teach, to whom, and what should be in it.", hold: 1.8,
      card: r => <><Title>Ask for a lesson</Title><Row at={r} items={[{ t: "What it teaches", d: "“How to work out the turns of a gear from its teeth.”", c: "sky" }, { t: "To whom", d: "“To a ten-year-old.”", c: "sky" }, { t: "What is in it", d: "“Three short points, one question, and a program that checks the answer.”", c: "sky" }]} /></>,
      acts: [{ reveal: 1 }, { on: "to whom", reveal: 2 }, { on: "and what should", reveal: 3 }] },
    { show: "app", say: "It becomes a page like this. It says how it works, gives you something to try, and has a program that turns the motor.", hold: 1.6,
      acts: [{ go: "#/libraries" }, { wait: 0.3, click: "text=Turns and corners" }, { wait: 1.2, click: "text=Count the turns" }, { on: "how it works", point: "text=How it works" }, { on: "gives you something", point: "text=Try this" }, { on: "and has a program", click: "[aria-label^=\"Run\"], .progrow button" }] },
    { say: "Agents make mistakes, also in explanations, so check the lesson before you share it. It stays in your library, and doesn't join the course.", hold: 0.4,
      acts: [{ on: "It stays in", point: "text=Libraries" }] },
    { show: "card", say: "Try it: ask for a lesson about two gears, with twelve teeth on the motor and twenty on the other. How many times does the big gear go round in five turns of the motor? Work it out, then compare.", hold: 1.2,
      card: () => <><Title>Check the agent's lesson</Title><Row arrows items={[{ t: "Ask", d: "For a lesson about gears: 12 teeth on the motor, 20 on the other" }, { t: "Work it out", d: "5 turns of the motor: how many of the big gear?" }, { t: "Compare", d: "With what the lesson says", c: "yellow" }]} /></> },
  ],
};
export default video;
