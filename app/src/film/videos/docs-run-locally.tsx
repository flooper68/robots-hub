import type { Video } from "../types";
import { Row, Term, Title } from "../cards";

const video: Video = {
  id: "docs-run-locally", kicker: "Docs", title: "Run it locally",
  scenes: [
    { show: "card", say: "You can run the whole workshop on your own computer. It is useful when you want to read the code or change it.", hold: 0.4,
      card: () => <><Title>On your own computer</Title><Row arrows items={[{ t: "Get the code" }, { t: "Install" }, { t: "Run" }, { t: "Check", c: "yellow" }]} /></> },
    { say: "Three programs have to be there first. Git copies the code. Bun installs the packages, ready-made code that the workshop uses, and runs the scripts. Node runs some of the tools.", hold: 0.5,
      card: r => <><Title>First, three programs</Title><Row at={r} items={[{ t: "Git", d: "Copies the code" }, { t: "Bun", d: "Installs the packages and runs the scripts" }, { t: "Node.js 22.23.4 or newer", d: "Runs some of the tools" }]} /></>,
      acts: [{ reveal: 0 }, { on: "Git copies", reveal: 1 }, { on: "Bun installs", reveal: 2 }, { on: "Node runs", reveal: 3 }] },
    { say: "You type commands in the terminal, a window for text commands. Copy the repository, which is the folder with all the code, and go into it. Then bun install. That one command fetches the packages for the site and for the app.", hold: 0.6,
      card: r => <><Title>Get it and install it</Title><Term at={r} lines={["$ git clone https://github.com/flooper68/robots-hub.git", "$ cd robots-hub", "$ bun install"]} /></>,
      acts: [{ reveal: 0 }, { on: "Copy the repository", reveal: 1 }, { on: "and go into", reveal: 2 }, { on: "Then bun install", reveal: 3 }] },
    { say: "Now bun run dev. It starts the site and the app together. Open the address in a browser. When you save a file, the page changes by itself.", hold: 0.6,
      card: r => <><Title>Run it</Title><Term at={r} lines={["$ bun run dev", "http://localhost:4321        the site", "http://localhost:4321/app/   the workshop"]} /></>,
      acts: [{ reveal: 1 }, { on: "It starts the site", reveal: 3 }] },
    { show: "app", say: "This is the workshop, served from your own machine. It needs no account, and your programs run in your own browser.", hold: 0.6, acts: [{ go: "#/build" }, { on: "It needs", click: "text=Windmill" }] },
    { show: "card", say: "Before you share a change, run two more commands. Check looks for mistakes in the code and runs the tests. Build makes the finished site, and stops at a broken link.", hold: 0.6,
      card: r => <><Title>Before you share a change</Title><Term at={r} lines={["$ bun run check", "types for the site and the app, and the app's tests", "$ bun run build", "the finished site in dist/, with its links checked"]} /></>,
      acts: [{ reveal: 1 }, { on: "Check looks", reveal: 2 }, { on: "Build makes", reveal: 4 }] },
    { say: "Try it: start it, and change the sentence about the buggy in its file. Watch it change on the page.", hold: 1.4,
      card: () => <><Title>A first change</Title><Row arrows items={[{ t: "Open", d: <code>app/src/projects/buggy.ts</code> }, { t: "Change", d: "the sentence after blurb" }, { t: "Look", d: <code>/app/#/robot/buggy</code>, c: "yellow" }]} /></> },
  ],
};
export default video;
