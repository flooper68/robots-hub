---
title: Programs and lessons with an agent
description: Ask an agent to write a robot's Python program, or to put together a lesson of your own. What to ask for, what to check, and what it can't do.
---

An agent is an AI program that can use tools. Connected to Robots Hub, it can write programs for a robot, and make small lessons with a model, an explanation, something to try and a program. You get the result as a link.

It can't run the programs. You do that in the app, and tell it what happened.

## 1. Connect it

You need an account with a chat app such as Claude or ChatGPT. Claude's is for people of 18 and over, ChatGPT's from 13 with a parent's permission. With a child, do this together, on the adult's account.

Copy this address, where the agent finds the tools of Robots Hub, and add it to your chat app as a connector:

```
https://robots.flooper.me/mcp
```

[Make a library with an agent](/docs/make-a-library/#in-a-chat-app) has the steps for Claude, ChatGPT, Claude Code and Codex. It also has two ways that send nothing to this site.

## 2. Ask for a program

Say which robot, what it should do, and how you will see that it worked. For example:

> Use Robots Hub to make me a library with a copy of the buggy. Write it a program that drives a square with sides of 20 cm and ends where it started.

The buggy, the windmill and the arm are good [robots](/app/#/build) to copy. A copy has the robot but not what stands around it, so there is no line for the line follower and no ball for the grabber. It has no weight or contact either: a copy of the walker moves its legs but stays where it is. An agent can use the motors and sensors that the robot has. The tools warn it about a port that nothing is on.

## 3. Read it, then run it

1. Open the link and press **Open library**.
2. Open the robot, then **See the code**. Read the program first. If you don't understand a line, ask the agent what it does.
3. Press **Run**, and watch the robot and the console.

If the robot does something else, tell the agent what you saw: "It turned too far at every corner." If there is an error, copy the message from the console. After the agent has changed the program, press **Check for changes** in the library, and then **Open the new version**.

To change the program yourself, press **Copy to your plans** first. [Write and run a program](/docs/programs/) explains the editor.

The simulator isn't a table. On a real floor the wheels slip a little, so a square that closes here may not close there. [What it does not tell you](/docs/limits/) has more.

## 4. Ask for a lesson

A lesson here is a mechanism with words around it. Say what it should teach and to whom:

> Use Robots Hub to add a lesson to that library. It should teach a ten-year-old how to work out the turns of a gear from its teeth. Use a gear train, explain it in three short points, ask one question to try, and write a program that checks the answer.

You get a page with:

| Part | What the agent writes |
|---|---|
| The model | A copy of one of the 50 mechanisms, or one that it builds |
| How it works | Up to six short points, and a formula if there is one |
| Try this | A question, or something to change |
| Programs | One or more, each with a sentence about what it does |

For several lessons, ask for several mechanisms, and give them numbers in their names. The library shows them in the order in which they were added.

Agents make mistakes, also in explanations. Count the teeth, turn the motor, and work out the answer yourself before you give the lesson to somebody.

## What it can't do

- **Run a program.** The tools find unclosed brackets and ports with nothing on them. The rest shows when you press Run.
- **Copy the surroundings.** A copied robot has no scenery, no gravity and contact, and one program.
- **Add to the course.** Your lessons stay in your library. The [course](/docs/course/) is part of the source code.
- **Make a video,** or a goal that the app checks by itself.

## Add a lesson to the course itself

This needs the source code, and an agent that works with code can help. [Run it locally](/docs/run-locally/) first. A lesson is one entry in `app/src/library/course.ts`:

```ts
{ id: "ratio", title: "Slower and stronger, faster and weaker",
  goal: "A gear with three times the teeth of the one that drives it …",
  mechanisms: ["gear", "gearup"], robots: ["windmill"] },
```

The words in `mechanisms` and `robots` are the ids of models that are in the app. Every model is in one lesson, so a new lesson needs a new model, or one moved from another lesson. [Add a robot](/docs/add-a-robot/) shows how to make a new one. `bun run check` finds an id with a typing mistake, and a model that is in no lesson or in two.

A lesson has no video until one is made. `scripts/videos/README.md` says how.
