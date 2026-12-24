import type { Video } from "../types";
import { Row, Title } from "../cards";

const Folders = ({ at }: { at: number }) => <Row at={at} items={[{ t: "projects/", d: "Which parts, and where" }, { t: "parts/", d: "Shapes and connectors" }, { t: "kinematics/", d: "What turns, and how far" }, { t: "sim/", d: "The hub, Python, gravity" }, { t: "scene/ and screens/", d: "The 3D picture, and the pages round it" }]} />;

const video: Video = {
  id: "docs-structure", kicker: "Docs", title: "Project structure",
  scenes: [
    { show: "card", say: "One repository, the folder with all the code, holds two things. The site is the pages you read: the landing page, the docs and the credits. The app is the workshop itself.", hold: 0.5,
      card: r => <><Title>One repository, two builds</Title><Row at={r} items={[{ t: "The site", d: <>In <code>src/</code>. Astro makes plain pages from it</>, c: "sky" }, { t: "The app", d: <>In <code>app/</code>. Vite and React, with its own packages</>, c: "yellow" }]} /></>,
      acts: [{ reveal: 0 }, { on: "The site is", reveal: 1 }, { on: "The app is", reveal: 2 }] },
    { say: "Both are built into one folder called dist, and that folder is served as files. One small program runs on the server. Agents use it to make libraries, and it sends the videos.", hold: 0.5,
      card: r => <><Title>What gets served</Title><Row at={r} items={[{ t: "dist/", d: "The site and the app, built. Files, sent as they are", c: "yellow" }, { t: "The Worker", d: "A small program on the server: agents' libraries, and the videos" }]} /></>,
      acts: [{ reveal: 1 }, { on: "One small program", reveal: 2 }] },
    { say: "In the app, follow a robot through the folders of app, source. Projects says where its parts are. Parts knows the shape of each one, and where it can connect.", hold: 0.5,
      card: r => <><Title>A robot, through app/src/</Title><Folders at={r} /></>,
      acts: [{ reveal: 0 }, { on: "Projects says", reveal: 1 }, { on: "Parts knows", reveal: 2 }] },
    { say: "Kinematics finds out what can turn, and moves it. Sim is the pretend hub: it runs the Python program, and the physics where it is needed.", hold: 0.5,
      card: r => <><Title>A robot, through app/src/</Title><Folders at={r} /></>,
      acts: [{ reveal: 2 }, { reveal: 3 }, { on: "Sim is", reveal: 4 }] },
    { say: "Then scene draws it, and screens puts the buttons and lists around it.", hold: 0.3, acts: [{ reveal: 5 }] },
    { show: "app", say: "And this is what comes out: the page of the buggy.", hold: 1, acts: [{ go: "#/robot/buggy" }, { wait: 0.8, point: "text=Buggy" }] },
    { show: "card", say: "So where do you start? To change a robot, look in projects. For a mechanism or a lesson, look in library. For these pages, look in the docs folder, inside source and content.", hold: 0.6,
      card: r => <><Title>Where to look first</Title><Row at={r} items={[{ t: "A robot", d: <code>app/src/projects/</code> }, { t: "A mechanism, a lesson", d: <code>app/src/library/</code> }, { t: "These pages", d: <code>src/content/docs/</code> }]} /></>,
      acts: [{ reveal: 0 }, { on: "To change a robot", reveal: 1 }, { on: "For a mechanism", reveal: 2 }, { on: "For these pages", reveal: 3 }] },
    { say: "Try it: open the buggy's file and its page side by side. Find a sentence that is in both.", hold: 1.4,
      card: () => <><Title>Side by side</Title><Row items={[{ t: "The file", d: <code>app/src/projects/buggy.ts</code> }, { t: "The page", d: <code>/app/#/robot/buggy</code> }]} /></> },
  ],
};
export default video;
